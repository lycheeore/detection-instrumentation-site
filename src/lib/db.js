// 学习记录存储：localStorage 单键整包 + 防抖落盘。
// 数据量级（进度/收藏/摘录/笔记/题卡）远小于 5 MB 上限，整包读写最简单，也便于导入导出与同步。

const KEY = 'dt-learn-v2'
const CFG_KEY = 'dt-config-v2'
export const SCHEMA = 2

export function emptyState() {
  return {
    schema: SCHEMA,
    progress: {}, // docId → { read, mastery, readAt, updatedAt, scroll }
    favorites: {}, // docId → { addedAt, updatedAt }
    notes: {}, // docId → { text, updatedAt }
    excerpts: [], // [{ id, docId, quote, note, createdAt, updatedAt }]
    history: [], // [{ docId, at }] 最近在前
    quiz: {}, // cardId → { box, wrong, right, lastAt, updatedAt }
    updatedAt: 0,
  }
}

export function loadState() {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return emptyState()
    const s = JSON.parse(raw)
    return normalize(s)
  } catch (e) {
    console.warn('[store] 读取学习记录失败，已使用空记录', e)
    return emptyState()
  }
}

export function normalize(s) {
  const base = emptyState()
  if (!s || typeof s !== 'object' || Array.isArray(s)) return base
  const out = { ...base, ...s }
  for (const k of ['progress', 'favorites', 'notes', 'quiz']) {
    if (!out[k] || typeof out[k] !== 'object' || Array.isArray(out[k])) out[k] = {}
  }
  if (!Array.isArray(out.excerpts)) out.excerpts = []
  if (!Array.isArray(out.history)) out.history = []
  out.schema = SCHEMA
  return out
}

let timer = null
export function saveState(state, immediate = false) {
  const write = () => {
    try {
      localStorage.setItem(KEY, JSON.stringify(state))
    } catch (e) {
      console.error('[store] 写入失败', e)
    }
  }
  clearTimeout(timer)
  if (immediate) write()
  else timer = setTimeout(write, 350)
}

export function loadConfig() {
  const def = {
    theme: null, // null = 跟随系统
    navOpen: true,
    sync: { mode: 'local', repo: '', token: '', branch: 'main', path: 'progress.json' },
    lastDoc: null,
  }
  try {
    const raw = localStorage.getItem(CFG_KEY)
    if (!raw) return def
    const c = JSON.parse(raw)
    return { ...def, ...c, sync: { ...def.sync, ...(c.sync || {}) } }
  } catch {
    return def
  }
}

export function saveConfig(cfg) {
  try {
    localStorage.setItem(CFG_KEY, JSON.stringify(cfg))
  } catch (e) {
    console.error('[store] 配置写入失败', e)
  }
}

export function todayStr(d = new Date()) {
  const p = n => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

export function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8)
}

// ── 合并：按 updatedAt 逐实体取新，用于「本地 ↔ 云端」与「导入备份」 ──
function newer(a, b) {
  if (!a) return b
  if (!b) return a
  return (a.updatedAt || 0) >= (b.updatedAt || 0) ? a : b
}

export function mergeStates(local, remote) {
  const out = emptyState()
  const conflicts = []

  for (const k of ['progress', 'favorites', 'notes', 'quiz']) {
    const keys = new Set([...Object.keys(local[k] || {}), ...Object.keys(remote[k] || {})])
    for (const id of keys) {
      const a = local[k]?.[id]
      const b = remote[k]?.[id]
      out[k][id] = newer(a, b)
      if (a && b && a.updatedAt && b.updatedAt && Math.abs(a.updatedAt - b.updatedAt) > 1000) {
        const same = JSON.stringify({ ...a, updatedAt: 0 }) === JSON.stringify({ ...b, updatedAt: 0 })
        if (!same) conflicts.push({ kind: k, id })
      }
    }
  }

  const exMap = new Map()
  for (const e of [...(local.excerpts || []), ...(remote.excerpts || [])]) {
    if (!e || !e.id) continue
    const prev = exMap.get(e.id)
    if (!prev) exMap.set(e.id, e)
    else {
      const n = newer(prev, e)
      exMap.set(e.id, n)
      if (prev.note !== e.note && prev.updatedAt !== e.updatedAt) conflicts.push({ kind: 'excerpts', id: e.id })
    }
  }
  out.excerpts = [...exMap.values()].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))

  const hMap = new Map()
  for (const h of [...(local.history || []), ...(remote.history || [])]) {
    if (h && h.docId) hMap.set(h.docId, h)
  }
  out.history = [...hMap.values()].sort((a, b) => (b.at || 0) - (a.at || 0)).slice(0, 60)

  out.updatedAt = Math.max(local.updatedAt || 0, remote.updatedAt || 0)
  return { state: out, conflicts }
}

export function exportPayload(state) {
  return {
    app: 'detection-instrumentation-site',
    schema: SCHEMA,
    exportedAt: new Date().toISOString(),
    state,
  }
}

export function parsePayload(text) {
  const obj = JSON.parse(text)
  const st = obj && obj.state ? obj.state : obj
  if (!st || typeof st !== 'object') throw new Error('不是有效的学习记录备份')
  if (!st.progress && !st.notes && !st.favorites && !st.excerpts) {
    throw new Error('备份里没有学习记录、收藏或笔记')
  }
  return normalize(st)
}
