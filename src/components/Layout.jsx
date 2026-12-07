import { useEffect, useMemo, useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import Icon from './Icon.jsx'
import { useStore } from '../lib/store.jsx'
import { docsOfTrack, TRACK_META } from '../lib/search.js'

function trackProgress(state, track) {
  const docs = docsOfTrack(track)
  const done = docs.filter(d => state.progress[d.id]?.read).length
  return { done, total: docs.length, pct: docs.length ? Math.round((done / docs.length) * 100) : 0 }
}

function TrackGroup({ track, state, onNavigate }) {
  const meta = TRACK_META[track]
  const docs = docsOfTrack(track)
  const [open, setOpen] = useState(true)
  const { done, total, pct } = trackProgress(state, track)
  const loc = useLocation()
  const activeInTrack = loc.pathname.startsWith('/doc/') && docs.some(d => `/doc/${d.id}` === loc.pathname)

  useEffect(() => { if (activeInTrack) setOpen(true) }, [activeInTrack])

  return (
    <div className="nav-group">
      <button className={`nav-track-head ${open ? 'open' : ''}`} onClick={() => setOpen(o => !o)} type="button">
        <Icon name={meta.icon} className="ico" style={{ width: 15, height: 15 }} />
        <span>{meta.name}</span>
        <Icon name="chevRight" className="chev" />
      </button>
      <div className="nav-track-bar" title={`${done}/${total} 已读`}><i style={{ width: `${pct}%` }} /></div>
      {open && (
        <div className="nav-sub">
          {docs.map(d => {
            const p = state.progress[d.id]
            const dot = p?.read ? 'done' : p?.mastery ? 'doing' : ''
            return (
              <NavLink
                key={d.id}
                to={`/doc/${d.id}`}
                className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
                onClick={onNavigate}
                title={`${d.title} — ${d.subtitle}`}
              >
                <span className="txt">{d.title}</span>
                {dot ? <span className={`dot ${dot}`} /> : null}
              </NavLink>
            )
          })}
        </div>
      )}
    </div>
  )
}

export function Sidebar({ onNavigate }) {
  const { state } = useStore()
  const { done: dDone, total: dTotal } = trackProgress(state, 'system')
  const overall = useMemo(() => {
    const all = ['system', 'crash', 'deep'].flatMap(docsOfTrack)
    const done = all.filter(d => state.progress[d.id]?.read).length
    return { done, total: all.length }
  }, [state.progress])

  return (
    <aside className="sidebar" aria-label="主导航">
      <div className="sidebar-head">
        <Link to="/" className="brand" onClick={onNavigate}>
          <span className="brand-mark">
            <svg viewBox="0 0 20 20" width="15" height="15" aria-hidden="true">
              <path d="M3 14.5h3.2l2.2-8 3 11 2.2-6.4h3.4" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
          <span className="brand-text">
            <span className="brand-title">检测技术与仪表</span>
            <span className="brand-sub">知识体系 · 速成 · 深入</span>
          </span>
        </Link>
      </div>

      <div className="sidebar-body">
        <div className="nav-group">
          <div className="nav-label"><span>概览</span></div>
          <NavLink to="/" end className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`} onClick={onNavigate}>
            <Icon name="home" className="ico" /><span className="txt">首页</span>
          </NavLink>
          <NavLink to="/graph" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`} onClick={onNavigate}>
            <Icon name="graph" className="ico" /><span className="txt">知识关联</span>
          </NavLink>
          <NavLink to="/search" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`} onClick={onNavigate}>
            <Icon name="search" className="ico" /><span className="txt">全文检索</span>
          </NavLink>
        </div>

        <TrackGroup track="system" state={state} onNavigate={onNavigate} />
        <TrackGroup track="crash" state={state} onNavigate={onNavigate} />
        <TrackGroup track="deep" state={state} onNavigate={onNavigate} />

        <div className="nav-group">
          <div className="nav-label"><span>工具</span></div>
          <NavLink to="/quiz" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`} onClick={onNavigate}>
            <Icon name="cards" className="ico" /><span className="txt">刷题自测</span>
          </NavLink>
          <NavLink to="/calc" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`} onClick={onNavigate}>
            <Icon name="calc" className="ico" /><span className="txt">计算器</span>
          </NavLink>
        </div>

        <div className="nav-group">
          <div className="nav-label"><span>我的</span></div>
          <NavLink to="/me" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`} onClick={onNavigate}>
            <Icon name="user" className="ico" /><span className="txt">收藏与笔记</span>
          </NavLink>
          <NavLink to="/settings" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`} onClick={onNavigate}>
            <Icon name="settings" className="ico" /><span className="txt">学习设置</span>
          </NavLink>
        </div>
      </div>

      <div className="sidebar-foot">
        <span>已读 {overall.done}/{overall.total}</span>
        <span style={{ marginLeft: 'auto' }}>体系 {dDone}/{dTotal}</span>
      </div>
    </aside>
  )
}

export function TopBar({ onToggleNav, onOpenSearch, crumbs }) {
  const { cfg, updateCfg, syncStatus } = useStore()
  const isDark = document.documentElement.dataset.theme === 'dark'
  const toggleTheme = () => updateCfg({ theme: isDark ? 'light' : 'dark' })

  const pill = (() => {
    if (cfg.sync.mode === 'local') return { cls: '', text: '本地' }
    if (syncStatus.phase === 'syncing') return { cls: 'pending', text: '同步中' }
    if (syncStatus.phase === 'err') return { cls: 'err', text: '同步失败' }
    if (syncStatus.phase === 'ok') return { cls: 'ok', text: '已同步' }
    return { cls: 'pending', text: '待同步' }
  })()

  return (
    <header className="topbar">
      <button className="icon-btn" onClick={onToggleNav} title="展开/收起目录" aria-label="展开或收起目录">
        <Icon name="sidebar" />
      </button>
      {crumbs?.length ? (
        <nav className="crumbs" aria-label="面包屑">
          {crumbs.map((c, i) => (
            <span key={i} style={{ display: 'contents' }}>
              {i > 0 && <span className="sep">/</span>}
              {c.to ? <Link to={c.to}>{c.label}</Link> : <span className="cur">{c.label}</span>}
            </span>
          ))}
        </nav>
      ) : null}
      <span className="spacer" />
      <button className="search-trigger" onClick={onOpenSearch} type="button">
        <Icon name="search" style={{ width: 15, height: 15 }} />
        <span className="ph">搜索全站内容</span>
        <span className="kbd">Ctrl K</span>
      </button>
      <span className={`sync-pill ${pill.cls}`} title={syncStatus.error || ''}><i />{pill.text}</span>
      <button className="icon-btn" onClick={toggleTheme} title={isDark ? '切换到浅色' : '切换到深色'} aria-label="切换主题">
        <Icon name={isDark ? 'sun' : 'moon'} />
      </button>
    </header>
  )
}
