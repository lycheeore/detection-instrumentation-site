import { createContext, useContext, useEffect, useMemo, useRef, useState, useCallback } from 'react'
import {
  loadState, saveState, loadConfig, saveConfig, emptyState, normalize,
  mergeStates, exportPayload, parsePayload, todayStr, uid,
} from './db.js'
import { syncNow, ghVerifyUser } from './sync.js'

const Ctx = createContext(null)

const DEFAULT_CFG = {
  theme: null,
  navOpen: true,
  sync: { mode: 'local', repo: '', token: '', branch: 'main', path: 'progress.json' },
  lastDoc: null,
}

export function StoreProvider({ children }) {
  const [state, setState] = useState(() => loadState())
  const [cfg, setCfg] = useState(() => ({ ...DEFAULT_CFG, ...loadConfig() }))
  const [toasts, setToasts] = useState([])
  const [syncStatus, setSyncStatus] = useState({ phase: 'idle', at: 0, conflicts: [], error: null })
  const revRef = useRef(null)
  const stateRef = useRef(state)
  stateRef.current = state

  const toast = useCallback((text, kind = 'info') => {
    const id = uid()
    setToasts(t => [...t, { id, text, kind }])
    setTimeout(() => setToasts(t => t.filter(x => x.id !== id)), kind === 'err' ? 5200 : 2600)
  }, [])

  // 落盘
  useEffect(() => { saveState(state) }, [state])
  useEffect(() => { saveConfig(cfg) }, [cfg])

  // 主题：null = 跟随系统
  useEffect(() => {
    const mq = matchMedia('(prefers-color-scheme: dark)')
    const apply = () => {
      const t = cfg.theme || (mq.matches ? 'dark' : 'light')
      document.documentElement.dataset.theme = t
    }
    apply()
    mq.addEventListener('change', apply)
    return () => mq.removeEventListener('change', apply)
  }, [cfg.theme])

  const mutate = useCallback(fn => {
    setState(prev => {
      const next = fn(prev)
      return { ...next, updatedAt: Date.now() }
    })
  }, [])

  // ───────── 进度 ─────────
  const setProgress = useCallback((docId, patch) => {
    mutate(s => {
      const cur = s.progress[docId] || {}
      const next = { ...cur, ...patch, updatedAt: Date.now() }
      if (patch.read === true && !cur.readAt) next.readAt = todayStr()
      if (patch.read === false) next.readAt = undefined
      return { ...s, progress: { ...s.progress, [docId]: next } }
    })
  }, [mutate])

  const touchHistory = useCallback(docId => {
    mutate(s => {
      const rest = s.history.filter(h => h.docId !== docId)
      return { ...s, history: [{ docId, at: Date.now() }, ...rest].slice(0, 60) }
    })
  }, [mutate])

  // ───────── 收藏 / 笔记 ─────────
  const toggleFavorite = useCallback(docId => {
    let added = false
    mutate(s => {
      const f = { ...s.favorites }
      if (f[docId]) delete f[docId]
      else { f[docId] = { addedAt: Date.now(), updatedAt: Date.now() }; added = true }
      return { ...s, favorites: f }
    })
    return added
  }, [mutate])

  const setNote = useCallback((docId, text) => {
    mutate(s => ({ ...s, notes: { ...s.notes, [docId]: { text, updatedAt: Date.now() } } }))
  }, [mutate])

  const addExcerpt = useCallback((docId, quote, note = '') => {
    const item = { id: uid(), docId, quote, note, createdAt: Date.now(), updatedAt: Date.now() }
    mutate(s => ({ ...s, excerpts: [item, ...s.excerpts] }))
    return item
  }, [mutate])

  const updateExcerpt = useCallback((id, patch) => {
    mutate(s => ({
      ...s,
      excerpts: s.excerpts.map(e => (e.id === id ? { ...e, ...patch, updatedAt: Date.now() } : e)),
    }))
  }, [mutate])

  const removeExcerpt = useCallback(id => {
    mutate(s => ({ ...s, excerpts: s.excerpts.filter(e => e.id !== id) }))
  }, [mutate])

  // ───────── 题卡（Leitner 盒） ─────────
  const gradeCard = useCallback((cardId, good) => {
    mutate(s => {
      const cur = s.quiz[cardId] || { box: 0, wrong: 0, right: 0 }
      const box = good ? Math.min(5, cur.box + 1) : Math.max(0, cur.box - 1)
      return {
        ...s,
        quiz: {
          ...s.quiz,
          [cardId]: {
            box,
            right: cur.right + (good ? 1 : 0),
            wrong: cur.wrong + (good ? 0 : 1),
            lastAt: Date.now(),
            updatedAt: Date.now(),
          },
        },
      }
    })
  }, [mutate])

  const resetQuiz = useCallback(() => {
    mutate(s => ({ ...s, quiz: {} }))
  }, [mutate])

  // ───────── 配置 ─────────
  const updateCfg = useCallback(patch => setCfg(c => ({ ...c, ...patch })), [])
  const setSyncCfg = useCallback(patch => setCfg(c => ({ ...c, sync: { ...c.sync, ...patch } })), [])

  // ───────── 同步 ─────────
  const runSync = useCallback(async ({ silent = false } = {}) => {
    const sc = cfg.sync
    if (sc.mode === 'local') return null
    if (sc.mode === 'github' && (!sc.repo || !sc.token)) return null
    if (sc.mode === 'server' && !sc.endpoint) return null
    setSyncStatus(s => ({ ...s, phase: 'syncing', error: null }))
    try {
      const { state: merged, conflicts, rev } = await syncNow(sc, stateRef.current)
      revRef.current = rev
      setState(merged)
      saveState(merged, true)
      setSyncStatus({ phase: 'ok', at: Date.now(), conflicts, error: null })
      if (!silent) toast(conflicts.length ? `已同步，${conflicts.length} 处冲突按较新版本保留` : '已同步')
      return { conflicts }
    } catch (e) {
      setSyncStatus(s => ({ ...s, phase: 'err', error: e.message || String(e) }))
      if (!silent) toast(`同步失败：${e.message || e}`, 'err')
      return null
    }
  }, [cfg.sync, toast])

  const connectGithub = useCallback(async ({ repo, token, branch = 'main', path = 'progress.json' }) => {
    const { login } = await ghVerifyUser(token)
    setSyncCfg({ mode: 'github', repo: repo.trim(), token: token.trim(), branch, path })
    return login
  }, [setSyncCfg])

  const disconnect = useCallback(() => {
    setSyncCfg({ mode: 'local', token: '' })
    setSyncStatus({ phase: 'idle', at: 0, conflicts: [], error: null })
    toast('已断开连接，学习记录保留在本地浏览器')
  }, [setSyncCfg, toast])

  // 页面重新可见时自动同步一次
  useEffect(() => {
    if (cfg.sync.mode === 'local') return
    const onVis = () => { if (document.visibilityState === 'visible') runSync({ silent: true }) }
    document.addEventListener('visibilitychange', onVis)
    return () => document.removeEventListener('visibilitychange', onVis)
  }, [cfg.sync.mode, runSync])

  // ───────── 备份 ─────────
  const exportJson = useCallback(() => {
    const text = JSON.stringify(exportPayload(stateRef.current), null, 2)
    const blob = new Blob([text], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `检测技术学习记录-${todayStr()}.json`
    a.click()
    URL.revokeObjectURL(a.href)
  }, [])

  const importJson = useCallback(async (text, mode = 'merge') => {
    const incoming = parsePayload(text)
    if (mode === 'overwrite') {
      setState(incoming)
      toast('已覆盖导入')
      return { conflicts: [] }
    }
    const { state: merged, conflicts } = mergeStates(stateRef.current, incoming)
    setState(merged)
    toast(conflicts.length ? `已合并，${conflicts.length} 处冲突按较新版本保留` : '已合并导入')
    return { conflicts }
  }, [toast])

  const clearAll = useCallback(() => {
    setState(emptyState())
    toast('已清空本地学习记录')
  }, [toast])

  const value = useMemo(() => ({
    state, cfg, toasts, syncStatus,
    toast, setProgress, touchHistory, toggleFavorite, setNote,
    addExcerpt, updateExcerpt, removeExcerpt, gradeCard, resetQuiz,
    updateCfg, setSyncCfg, runSync, connectGithub, disconnect,
    exportJson, importJson, clearAll,
  }), [state, cfg, toasts, syncStatus, toast, setProgress, touchHistory, toggleFavorite, setNote,
    addExcerpt, updateExcerpt, removeExcerpt, gradeCard, resetQuiz, updateCfg, setSyncCfg,
    runSync, connectGithub, disconnect, exportJson, importJson, clearAll])

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useStore() {
  const v = useContext(Ctx)
  if (!v) throw new Error('useStore 必须在 StoreProvider 内使用')
  return v
}

export { normalize }
