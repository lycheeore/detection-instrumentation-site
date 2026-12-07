import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import Icon from '../components/Icon.jsx'
import { useStore } from '../lib/store.jsx'
import { catalog } from '../generated/index.js'
import { docsOfTrack, docById, TRACK_META, SUGGESTED } from '../lib/search.js'

const TRACKS = ['system', 'crash', 'deep']

export default function Home() {
  const { state } = useStore()
  const [quizCount, setQuizCount] = useState(0)
  useEffect(() => { import('../generated/quiz.js').then(m => setQuizCount(m.default.length)) }, [])

  const stats = useMemo(() => {
    const read = catalog.filter(c => state.progress[c.id]?.read).length
    const favs = Object.keys(state.favorites).length
    const notes = Object.keys(state.notes).filter(k => state.notes[k]?.text?.trim()).length
    const mastered = Object.values(state.quiz).filter(q => q.box >= 3).length
    return { read, total: catalog.length, favs, notes, mastered, cards: quizCount }
  }, [state])

  const trackStat = useMemo(() =>
    TRACKS.map(t => {
      const docs = docsOfTrack(t)
      const done = docs.filter(d => state.progress[d.id]?.read).length
      const minutes = docs.reduce((s, d) => s + (d.estMinutes || 0), 0)
      return { track: t, done, total: docs.length, minutes, pct: docs.length ? Math.round((done / docs.length) * 100) : 0 }
    }), [state.progress])

  const last = useMemo(() => {
    const h = state.history[0]
    if (!h) return null
    const d = docById(h.docId)
    return d ? { doc: d, at: h.at, scroll: state.progress[h.docId]?.scroll || 0 } : null
  }, [state.history, state.progress])

  return (
    <div className="content-narrow">
      <section className="hero">
        <div className="hero-kicker">检测技术与仪表 · 学习站</div>
        <h1 className="hero-title">把 768 页讲义，变成三条能走完的路</h1>
        <p className="hero-sub">
          知识体系讲透原理，课程速成对齐最后一课录音划定的考试范围，拓展深入把概念接到现代传感与软测量。
          全文可检索，进度、收藏与笔记保存在本地浏览器，可选同步到你自己的私有仓库。
        </p>
      </section>

      {last && (
        <Link to={`/doc/${last.doc.id}`} className="card mb-3" style={{ display: 'flex', alignItems: 'center', gap: 14, color: 'inherit', textDecoration: 'none' }}>
          <Icon name="play" style={{ width: 18, height: 18, color: 'var(--accent)', flex: '0 0 auto' }} />
          <div style={{ minWidth: 0, flex: '1 1 auto' }}>
            <div className="small muted">继续上次阅读</div>
            <div style={{ fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{last.doc.title}</div>
          </div>
          <div style={{ width: 90, flex: '0 0 auto' }}>
            <div className="progress"><i style={{ width: `${Math.round(last.scroll * 100)}%` }} /></div>
            <div className="small muted" style={{ textAlign: 'right', marginTop: 3 }}>{Math.round(last.scroll * 100)}%</div>
          </div>
        </Link>
      )}

      <section className="track-cards mb-3">
        {trackStat.map(s => {
          const m = TRACK_META[s.track]
          return (
            <Link key={s.track} to={`/doc/${docsOfTrack(s.track)[0]?.id || ''}`} className="track-card">
              <div className="tc-top">
                <span className="tc-ico"><Icon name={m.icon} /></span>
                <h3>{m.name}</h3>
              </div>
              <p>{m.desc}</p>
              <div className="tc-foot">
                <span>{s.total} 篇</span>
                <span>约 {Math.round(s.minutes / 60 * 10) / 10} 小时</span>
                <div className="progress"><i style={{ width: `${s.pct}%` }} /></div>
                <span>{s.done}/{s.total}</span>
              </div>
            </Link>
          )
        })}
      </section>

      <section className="stat-row mb-3">
        <div className="stat"><div className="v">{stats.read}<span style={{ fontSize: 14, color: 'var(--ink-3)', fontWeight: 500 }}> / {stats.total}</span></div><div className="k">已读文档</div></div>
        <div className="stat"><div className="v">{stats.mastered}<span style={{ fontSize: 14, color: 'var(--ink-3)', fontWeight: 500 }}> / {stats.cards}</span></div><div className="k">题卡已掌握</div></div>
        <div className="stat"><div className="v">{stats.favs}</div><div className="k">收藏</div></div>
        <div className="stat"><div className="v">{stats.notes}</div><div className="k">笔记</div></div>
      </section>

      <section className="grid grid-2 mb-3">
        <Link to="/quiz" className="card" style={{ color: 'inherit', textDecoration: 'none' }}>
          <div className="row mb-1"><Icon name="cards" style={{ width: 17, height: 17, color: 'var(--accent)' }} /><strong>刷题自测</strong></div>
          <div className="small muted">从填空速记卡、必背简答、必背数字与章节自检自动抽出的 {stats.cards} 张卡，按 Leitner 盒间隔重复。</div>
        </Link>
        <Link to="/calc" className="card" style={{ color: 'inherit', textDecoration: 'none' }}>
          <div className="row mb-1"><Icon name="calc" style={{ width: 17, height: 17, color: 'var(--accent)' }} /><strong>计算器</strong></div>
          <div className="small muted">精度定级与选表、差压液位迁移、节流开方换算、热电偶冷端修正、转子密度修正、误差综合——边输边看步骤。</div>
        </Link>
        <Link to="/graph" className="card" style={{ color: 'inherit', textDecoration: 'none' }}>
          <div className="row mb-1"><Icon name="graph" style={{ width: 17, height: 17, color: 'var(--accent)' }} /><strong>知识关联</strong></div>
          <div className="small muted">三条轨道按学习顺序排开，悬停任一文档即看它连到哪些速成材料与深入专题。</div>
        </Link>
        <Link to="/me" className="card" style={{ color: 'inherit', textDecoration: 'none' }}>
          <div className="row mb-1"><Icon name="user" style={{ width: 17, height: 17, color: 'var(--accent)' }} /><strong>收藏与笔记</strong></div>
          <div className="small muted">整篇收藏、选段摘录与笔记、阅读历史，都在这里回看。</div>
        </Link>
      </section>

      <section className="card">
        <div className="small muted mb-1">常用检索词</div>
        <div className="chips">
          {SUGGESTED.map(s => (
            <Link key={s} to={`/search?q=${encodeURIComponent(s)}`} className="chip" style={{ textDecoration: 'none' }}>{s}</Link>
          ))}
        </div>
      </section>
    </div>
  )
}
