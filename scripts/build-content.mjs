#!/usr/bin/env node
// 内容管线：content/**/*.md → src/generated/*
//   catalog.js   全站文档元数据（体积小，首屏即用）
//   docs/<id>.js 每篇正文（独立 chunk，按需 import）
//   figures.js   SVG 图（id → 字符串，内联渲染以跟随主题）
//   search.js    全文检索索引（纯文本）
//   graph.js     知识图谱（文档 ↔ 标签 ↔ 关联）
// 用法：node scripts/build-content.mjs [--check]
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { extractHeadings } from '../src/lib/slug.js'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const CONTENT = path.join(ROOT, 'content')
const GEN = path.join(ROOT, 'src', 'generated')
const CHECK_ONLY = process.argv.includes('--check')
// --draft：内容还在增量写作时，把「引用了尚不存在的文档/图」降级为提示，方便先跑起来
const DRAFT = process.argv.includes('--draft')

const TRACKS = ['system', 'crash', 'deep']
const REQUIRED = ['id', 'track', 'order', 'title', 'subtitle', 'exam_weight', 'est_minutes', 'tags', 'source']
const LIST_FIELDS = ['tags', 'figures', 'related']

const errors = []
const warnings = []
const err = m => errors.push(m)
const warn = m => warnings.push(m)
// 引用缺失在 --draft 下只提示（内容还在增量写作）
const report = m => (DRAFT ? warnings : errors).push(m)

function parseFrontmatter(text, file) {
  if (!text.startsWith('---')) { err(`${file}：缺少 frontmatter`); return null }
  const end = text.indexOf('\n---', 3)
  if (end < 0) { err(`${file}：frontmatter 未闭合`); return null }
  const raw = text.slice(3, end)
  const body = text.slice(end + 4).replace(/^\r?\n/, '')
  const fm = {}
  for (const line of raw.split(/\r?\n/)) {
    if (!line.trim() || line.trim().startsWith('#')) continue
    const m = line.match(/^([A-Za-z_][\w-]*):\s*(.*)$/)
    if (!m) { warn(`${file}：无法解析的 frontmatter 行「${line}」`); continue }
    const key = m[1]
    let val = m[2].trim()
    if (LIST_FIELDS.includes(key)) {
      val = val.replace(/^\[/, '').replace(/\]$/, '').split(',').map(s => s.trim()).filter(Boolean)
    }
    fm[key] = val
  }
  return { fm, body }
}

function collectDocs() {
  const docs = []
  for (const track of TRACKS) {
    const dir = path.join(CONTENT, track)
    if (!fs.existsSync(dir)) continue
    for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.md')).sort()) {
      const full = path.join(dir, f)
      const text = fs.readFileSync(full, 'utf8')
      const parsed = parseFrontmatter(text, `${track}/${f}`)
      if (!parsed) continue
      const { fm, body } = parsed
      for (const k of REQUIRED) {
        if (fm[k] === undefined || fm[k] === '') err(`${track}/${f}：frontmatter 缺字段 ${k}`)
      }
      if (fm.track && fm.track !== track) err(`${track}/${f}：track 字段 ${fm.track} 与目录 ${track} 不一致`)
      if (fm.id && f !== fm.id + '.md') err(`${track}/${f}：id ${fm.id} 与文件名不一致`)
      if (fm.order !== undefined && Number.isNaN(Number(fm.order))) err(`${track}/${f}：order 不是数字`)
      docs.push({
        id: fm.id,
        track,
        order: Number(fm.order) || 0,
        title: fm.title || '',
        subtitle: fm.subtitle || '',
        chapter: fm.chapter || '',
        examWeight: fm.exam_weight || '',
        estMinutes: Number(fm.est_minutes) || 0,
        tags: Array.isArray(fm.tags) ? fm.tags : [],
        figures: Array.isArray(fm.figures) ? fm.figures : [],
        related: Array.isArray(fm.related) ? fm.related : [],
        source: fm.source || '',
        body,
        file: `${track}/${f}`,
      })
    }
  }
  return docs
}

function collectFigures() {
  const dir = path.join(CONTENT, 'figures')
  const out = {}
  if (!fs.existsSync(dir)) return out
  for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.svg')).sort()) {
    const id = f.replace(/\.svg$/, '')
    if (id.startsWith('_')) continue // _sample 等不发布
    out[id] = fs.readFileSync(path.join(dir, f), 'utf8').trim()
  }
  return out
}

function stripToText(body) {
  return body
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/::: *\w+[^\n]*/g, ' ')
    .replace(/:::/g, ' ')
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, ' $1 ')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, ' $1 ')
    .replace(/\$\$[\s\S]*?\$\$/g, ' ')
    .replace(/\$[^$\n]*\$/g, ' ')
    .replace(/[|#>*_`~]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function slugify(s, used) {
  let base = s.replace(/[^\w\u4e00-\u9fa5-]+/g, '-').replace(/^-+|-+$/g, '').toLowerCase() || 'sec'
  let k = base
  let i = 2
  while (used.has(k)) k = `${base}-${i++}`
  used.add(k)
  return k
}

// ───────────────────────── 题库抽取 ─────────────────────────
// 从速成轨的结构化表格/小节里自动抽卡，题面与答案都是原文，不改写。
function extractQuiz(docs) {
  const cards = []
  const byId = Object.fromEntries(docs.map(d => [d.id, d]))

  // ① 填空速记卡：| 问 | 答 | 级 |
  const fill = byId['crs-02-fill']
  if (fill) {
    let section = ''
    for (const line of fill.body.split('\n')) {
      const h = line.match(/^##\s+(.+?)\s*$/)
      if (h) { section = h[1]; continue }
      const m = line.match(/^\|\s*([^|]+?)\s*\|\s*([^|]+?)\s*\|\s*([^|]+?)\s*\|$/)
      if (!m) continue
      const [, q, a, level] = m
      if (q === '问' || /^[-: ]+$/.test(q)) continue
      cards.push({
        id: `fill-${cards.length + 1}`,
        kind: 'fill',
        deck: '填空速记卡',
        section,
        front: q,
        back: a,
        level: level.trim(),
        src: 'crs-02-fill',
      })
    }
  }

  // ② 必背简答手册：### A1 标题 … 直到下一个 ###/##
  const short = byId['crs-03-short']
  if (short) {
    const lines = short.body.split('\n')
    let cur = null
    const flush = () => {
      if (cur && cur.body.join('\n').trim()) {
        cards.push({
          id: `short-${cur.code}`,
          kind: 'short',
          deck: '必背简答',
          section: cur.group,
          front: `${cur.code} ${cur.title}`,
          back: cur.body.join('\n').trim(),
          level: 'A',
          src: 'crs-03-short',
        })
      }
      cur = null
    }
    let group = ''
    for (const line of lines) {
      const g = line.match(/^##\s+(.+?)\s*$/)
      if (g) { flush(); group = g[1]; continue }
      const h = line.match(/^###\s+(A\d+)\s+(.+?)\s*$/)
      if (h) { flush(); cur = { code: h[1], title: h[2], group, body: [] }; continue }
      if (cur) cur.body.push(line)
    }
    flush()
  }

  // ③ 考前速览 · 必背数字：| # | 内容 | 数字 |
  const last = byId['crs-21-last']
  if (last) {
    let section = ''
    for (const line of last.body.split('\n')) {
      const h = line.match(/^##\s+(.+?)\s*$/)
      if (h) { section = h[1]; continue }
      const m = line.match(/^\|\s*(\d+)\s*\|\s*([^|]+?)\s*\|\s*([^|]+?)\s*\|$/)
      if (!m) continue
      if (section !== '二、必背数字（20 条）') continue
      cards.push({
        id: `num-${m[1]}`,
        kind: 'num',
        deck: '必背数字',
        section,
        front: m[2],
        back: m[3],
        level: '★',
        src: 'crs-21-last',
      })
    }
  }

  // ④ system/deep 轨的 ::: check 自检清单
  for (const d of docs) {
    if (d.track === 'crash') continue
    const re = /::: *check[^\n]*\n([\s\S]*?)\n:::/g
    let m
    let i = 0
    while ((m = re.exec(d.body))) {
      i++
      const items = m[1].split('\n')
        .map(l => l.replace(/^\s*[-*]\s*(\[[ xX]\])?\s*/, '').trim())
        .filter(Boolean)
      if (!items.length) continue
      cards.push({
        id: `check-${d.id}-${i}`,
        kind: 'check',
        deck: '章节自检',
        section: d.title,
        front: `${d.title} · 自检 ${i}`,
        back: items.map((t, k) => `${k + 1}. ${t}`).join('\n'),
        level: '自检',
        src: d.id,
      })
    }
  }
  return cards
}

// ───────────────────────── 采集 ─────────────────────────
const docs = collectDocs()
const figures = collectFigures()

// 图 id 归一：正文/ frontmatter 里允许省略 fig- 前缀，统一成文件名的写法
function canonFig(id) {
  if (figures[id]) return id
  if (figures['fig-' + id]) return 'fig-' + id
  if (id.startsWith('fig-') && figures[id.slice(4)]) return id.slice(4)
  return id
}
for (const d of docs) {
  d.figures = d.figures.map(canonFig)
  d.body = d.body.replace(/\]\(fig:([a-z0-9-]+)\)/g, (m, id) => `](fig:${canonFig(id)})`)
}

const ids = new Set()
for (const d of docs) {
  if (ids.has(d.id)) err(`重复 id：${d.id}`)
  ids.add(d.id)
}
for (const d of docs) {
  for (const fid of d.figures) {
    if (!figures[fid]) report(`${d.file}：figures 里的 ${fid} 在 content/figures/ 下不存在`)
  }
  for (const rid of d.related) {
    if (!ids.has(rid)) report(`${d.file}：related 里的 ${rid} 不是有效文档 id`)
  }
  for (const m of d.body.matchAll(/\]\(fig:([a-z0-9-]+)\)/g)) {
    if (!figures[m[1]]) report(`${d.file}：正文引用了不存在的图 fig:${m[1]}`)
  }
  for (const m of d.body.matchAll(/\]\(doc:([a-z0-9-]+)\)/g)) {
    if (!ids.has(m[1])) report(`${d.file}：正文链接了不存在的文档 doc:${m[1]}`)
  }
  if (/^#\s+/m.test(d.body.split('\n').find(l => /^#\s/.test(l)) || '')) {
    warn(`${d.file}：正文里还有一级标题，渲染器会与 frontmatter 标题重复`)
  }
}

if (errors.length) {
  console.error('内容校验失败：')
  for (const e of errors) console.error('  ✗ ' + e)
  if (warnings.length) { console.error('提示：'); for (const w of warnings) console.error('  ! ' + w) }
  process.exit(1)
}
if (CHECK_ONLY) {
  console.log(`✓ 校验通过：${docs.length} 篇文档，${Object.keys(figures).length} 张图`)
  for (const w of warnings) console.log('  ! ' + w)
  process.exit(0)
}

// ───────────────────────── 生成 ─────────────────────────
const docsDir = path.join(GEN, 'docs')
fs.rmSync(GEN, { recursive: true, force: true })
fs.mkdirSync(docsDir, { recursive: true })

const catalog = []
const search = {}
const graphNodes = []
const graphEdges = []
const tagSet = new Map()

for (const d of docs.slice().sort((a, b) => a.track.localeCompare(b.track) || a.order - b.order)) {
  const headings = extractHeadings(d.body)
  const toc = headings
    .filter(h => h.level >= 2 && h.level <= 3)
    .map(h => ({ id: h.id, text: h.text, level: h.level }))
  const text = stripToText(d.body)
  const words = d.body.length

  catalog.push({
    id: d.id,
    track: d.track,
    order: d.order,
    title: d.title,
    subtitle: d.subtitle,
    chapter: d.chapter,
    examWeight: d.examWeight,
    estMinutes: d.estMinutes,
    tags: d.tags,
    figures: d.figures,
    related: d.related,
    source: d.source,
    toc,
    chars: words,
  })
  search[d.id] = { t: d.title, s: d.subtitle, h: headings.map(h => h.text), x: text }
  fs.writeFileSync(
    path.join(docsDir, d.id + '.js'),
    `export default ${JSON.stringify(d.body)}\n`,
    'utf8',
  )

  graphNodes.push({ id: 'doc:' + d.id, kind: 'doc', track: d.track, label: d.title, weight: Math.max(1, Math.round(words / 4000)) })
  for (const t of d.tags) {
    if (!tagSet.has(t)) { tagSet.set(t, 0); graphNodes.push({ id: 'tag:' + t, kind: 'tag', label: t, weight: 1 }) }
    tagSet.set(t, tagSet.get(t) + 1)
    graphEdges.push({ source: 'doc:' + d.id, target: 'tag:' + t, kind: 'tag' })
  }
  for (const r of d.related) graphEdges.push({ source: 'doc:' + d.id, target: 'doc:' + r, kind: 'related' })
}
for (const n of graphNodes) if (n.kind === 'tag') n.weight = tagSet.get(n.label)

// docs 懒加载表：Vite 会为每个字面量路径生成独立 chunk
const loaderLines = catalog.map(c => `  ${JSON.stringify(c.id)}: () => import('./docs/${c.id}.js'),`).join('\n')
fs.writeFileSync(
  path.join(GEN, 'loaders.js'),
  `// 自动生成，勿手改\nexport const DOC_LOADERS = {\n${loaderLines}\n}\n`,
  'utf8',
)

const write = (name, obj, banner = '// 自动生成，勿手改。运行 npm run content 重新生成\n') =>
  fs.writeFileSync(path.join(GEN, name), banner + `export default ${JSON.stringify(obj)}\n`, 'utf8')

write('catalog.js', catalog)
write('figures.js', figures)
write('search.js', search)
write('graph.js', { nodes: graphNodes, edges: graphEdges })

const quiz = extractQuiz(docs)
write('quiz.js', quiz)
fs.writeFileSync(
  path.join(GEN, 'index.js'),
  `// 自动生成，勿手改\n// 首屏只带 catalog（体积小）；全文索引、图、题库都按需 import。\nexport { default as catalog } from './catalog.js'\nexport { default as graph } from './graph.js'\nexport { DOC_LOADERS } from './loaders.js'\n`,
  'utf8',
)

// ───────────────────────── 报告 ─────────────────────────
const byTrack = {}
for (const c of catalog) byTrack[c.track] = (byTrack[c.track] || 0) + 1
const totalChars = catalog.reduce((s, c) => s + c.chars, 0)
console.log(`✓ 内容构建完成`)
console.log(`  文档 ${catalog.length} 篇（${TRACKS.map(t => `${t} ${byTrack[t] || 0}`).join(' · ')}）`)
console.log(`  正文合计 ${(totalChars / 10000).toFixed(1)} 万字`)
console.log(`  图 ${Object.keys(figures).length} 张`)
console.log(`  图谱 ${graphNodes.length} 节点 / ${graphEdges.length} 边`)
const deckCount = {}
for (const c of quiz) deckCount[c.deck] = (deckCount[c.deck] || 0) + 1
console.log(`  题卡 ${quiz.length} 张（${Object.entries(deckCount).map(([k, v]) => `${k} ${v}`).join(' · ')}）`)
if (warnings.length) {
  console.log('  提示：')
  for (const w of warnings) console.log('   ! ' + w)
}
