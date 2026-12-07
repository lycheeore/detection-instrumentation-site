// 全文检索：多词 AND（空格分隔），标题/副标题/小标题加权，正文取片段。
// 全文索引体积较大，按需动态载入（首屏只带 catalog）。
import { catalog } from '../generated/index.js'

let index = null
let pending = null

/** 载入全文索引（幂等）。检索前必须先 await 它。 */
export function loadIndex() {
  if (index) return Promise.resolve(index)
  if (!pending) {
    pending = import('../generated/search.js').then(m => { index = m.default; return index })
  }
  return pending
}

export function isIndexReady() {
  return !!index
}

const byId = Object.fromEntries(catalog.map(c => [c.id, c]))

function scoreDoc(id, terms) {
  const rec = index[id]
  if (!rec) return null
  const title = (rec.t || '').toLowerCase()
  const sub = (rec.s || '').toLowerCase()
  const heads = (rec.h || []).join(' \n ').toLowerCase()
  const body = (rec.x || '').toLowerCase()

  let total = 0
  const hitHeads = []
  for (const term of terms) {
    let s = 0
    if (title.includes(term)) s += 60
    if (sub.includes(term)) s += 25
    if (heads.includes(term)) {
      s += 18
      const h = (rec.h || []).find(x => x.toLowerCase().includes(term))
      if (h && !hitHeads.includes(h)) hitHeads.push(h)
    }
    const occ = body.split(term).length - 1
    if (occ > 0) s += Math.min(24, 6 + occ * 2)
    if (s === 0) return null // AND 语义：有一个词没命中就整篇淘汰
    total += s
  }
  return { id, score: total, hitHeads }
}

function makeSnippet(id, terms) {
  const rec = index[id]
  const body = rec?.x || ''
  if (!body) return ''
  const lower = body.toLowerCase()
  let pos = -1
  for (const t of terms) {
    const p = lower.indexOf(t)
    if (p >= 0 && (pos < 0 || p < pos)) pos = p
  }
  if (pos < 0) return body.slice(0, 110)
  const start = Math.max(0, pos - 34)
  const raw = body.slice(start, start + 130)
  return (start > 0 ? '…' : '') + raw + (start + 130 < body.length ? '…' : '')
}

export function searchDocs(query, { track = 'all', limit = 40 } = {}) {
  const q = (query || '').trim().toLowerCase()
  if (!q || !index) return []
  const terms = q.split(/\s+/).filter(Boolean)
  const out = []
  for (const c of catalog) {
    if (track !== 'all' && c.track !== track) continue
    const r = scoreDoc(c.id, terms)
    if (r) out.push({ ...r, meta: c, snippet: makeSnippet(c.id, terms) })
  }
  out.sort((a, b) => b.score - a.score || a.meta.order - b.meta.order)
  return out.slice(0, limit)
}

/** 把片段里命中的词包成 <mark>，返回 React 可用的分段数组 */
export function highlightParts(text, query) {
  const terms = (query || '').trim().toLowerCase().split(/\s+/).filter(Boolean)
  if (!terms.length || !text) return [{ t: text, hit: false }]
  const lower = text.toLowerCase()
  const marks = new Array(text.length).fill(false)
  for (const term of terms) {
    let i = 0
    while ((i = lower.indexOf(term, i)) !== -1) {
      for (let k = i; k < i + term.length; k++) marks[k] = true
      i += term.length
    }
  }
  const parts = []
  let cur = ''
  let curHit = marks[0] || false
  for (let i = 0; i < text.length; i++) {
    if (marks[i] !== curHit) {
      parts.push({ t: cur, hit: curHit })
      cur = ''
      curHit = marks[i]
    }
    cur += text[i]
  }
  if (cur) parts.push({ t: cur, hit: curHit })
  return parts
}

/** 常用检索词（首页/空搜索时给的引导） */
export const SUGGESTED = [
  '量程迁移', '补偿导线', '三阀组', '开方器', '精度等级', '三线制',
  '热电偶四定律', '氧化锆', '面积归一化', '软测量', '差动式', '参比式',
  '电位差计', '自动平衡电桥', '转子流量计', '冷端补偿',
]

export function docById(id) {
  return byId[id] || null
}

export function docsOfTrack(track) {
  return catalog.filter(c => c.track === track).sort((a, b) => a.order - b.order)
}

export function neighbors(id) {
  const cur = byId[id]
  if (!cur) return { prev: null, next: null }
  const list = docsOfTrack(cur.track)
  const i = list.findIndex(c => c.id === id)
  return { prev: i > 0 ? list[i - 1] : null, next: i >= 0 && i < list.length - 1 ? list[i + 1] : null }
}

export const TRACK_META = {
  system: {
    name: '知识体系',
    short: '体系',
    desc: '从物理原理讲到工程落地。九章系统讲义，把每个公式怎么来、为什么这样设计讲清楚。',
    icon: 'layers',
  },
  crash: {
    name: '课程速成',
    short: '速成',
    desc: '按最后一课录音划定的考试范围组织。判据、模板、真题、题源，只留能进考场的东西。',
    icon: 'target',
  },
  deep: {
    name: '拓展深入',
    short: '深入',
    desc: '把课程概念接到现代传感、信号链、不确定度与软测量。每篇都标明接的是哪一章。',
    icon: 'compass',
  },
}
