import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import Icon from '../components/Icon.jsx'
import { useStore } from '../lib/store.jsx'
import { catalog } from '../generated/index.js'
import { docById, TRACK_META } from '../lib/search.js'

const TABS = [['fav', '整篇收藏'], ['excerpt', '摘录'], ['note', '笔记'], ['history', '阅读历史'], ['progress', '学习进度']]

function fmtTime(ts) {
  if (!ts) return ''
  const d = new Date(ts)
  const p = n => String(n).padStart(2, '0')
  return `${d.getMonth() + 1}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`
}

export default function Me() {
  const { state, toggleFavorite, updateExcerpt, removeExcerpt, setNote, toast } = useStore()
  const [tab, setTab] = useState('fav')
  const [q, setQ] = useState('')

  const favs = useMemo(() => Object.entries(state.favorites)
    .map(([id, v]) => ({ doc: docById(id), ...v }))
    .filter(x => x.doc)
    .sort((a, b) => (b.addedAt || 0) - (a.addedAt || 0)), [state.favorites])

  const excerpts = useMemo(() => state.excerpts.slice().sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)), [state.excerpts])
  const notes = useMemo(() => Object.entries(state.notes)
    .map(([id, v]) => ({ doc: docById(id), ...v }))
    .filter(x => x.doc && x.text?.trim())
    .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)), [state.notes])
  const history = useMemo(() => state.history.map(h => ({ ...h, doc: docById(h.docId) })).filter(h => h.doc), [state.history])
  const progress = useMemo(() => catalog.map(c => ({ doc: c, p: state.progress[c.id] || {} })), [state.progress])

  const lower = q.trim().toLowerCase()
  const match = s => !lower || (s || '').toLowerCase().includes(lower)

  return (
    <div className="content-narrow">
      <header className="page-head">
        <h1 className="page-title">收藏与笔记</h1>
        <p className="page-sub">全部保存在当前浏览器本地。可在「学习设置」导出备份，或连接你自己的私有仓库跨设备同步。</p>
      </header>

      <div className="tabs">
        {TABS.map(([v, l]) => (
          <button key={v} className={`tab ${tab === v ? 'on' : ''}`} onClick={() => setTab(v)} type="button">
            {l}
            <span className="muted" style={{ marginLeft: 5, fontSize: 12 }}>
              {v === 'fav' ? favs.length : v === 'excerpt' ? excerpts.length : v === 'note' ? notes.length : v === 'history' ? history.length : ''}
            </span>
          </button>
        ))}
      </div>

      {tab !== 'progress' && (
        <div className="card mb-2">
          <input className="input" value={q} onChange={e => setQ(e.target.value)} placeholder="在当前列表里筛选" aria-label="筛选" />
        </div>
      )}

      {tab === 'fav' && (
        favs.filter(f => match(f.doc.title)).length ? (
          <div className="doc-list">
            {favs.filter(f => match(f.doc.title)).map(f => (
              <div key={f.doc.id} className="doc-row">
                <span className="no">{TRACK_META[f.doc.track]?.short}</span>
                <Link to={`/doc/${f.doc.id}`} className="body" style={{ textDecoration: 'none', color: 'inherit' }}>
                  <span className="t">{f.doc.title}</span>
                  <span className="s">{f.doc.subtitle}</span>
                </Link>
                <span className="meta">
                  <span className="small muted">{fmtTime(f.addedAt)}</span>
                  <button className="btn sm ghost" onClick={() => { toggleFavorite(f.doc.id); toast('已取消收藏') }} type="button">取消</button>
                </span>
              </div>
            ))}
          </div>
        ) : <div className="empty">还没有收藏。在文档页点「收藏」把整篇收进来。</div>
      )}

      {tab === 'excerpt' && (
        excerpts.filter(e => match(e.quote) || match(e.note)).length ? (
          <div className="stack">
            {excerpts.filter(e => match(e.quote) || match(e.note)).map(e => {
              const d = docById(e.docId)
              return (
                <div key={e.id} className="note-card">
                  <div className="row between">
                    <Link to={`/doc/${e.docId}`} className="small">{d?.title || e.docId}</Link>
                    <span className="row" style={{ gap: 6 }}>
                      <span className="small muted">{fmtTime(e.createdAt)}</span>
                      <button className="btn sm ghost" onClick={() => { removeExcerpt(e.id); toast('已删除摘录') }} type="button"><Icon name="trash" /></button>
                    </span>
                  </div>
                  <div className="quote">{e.quote}</div>
                  <textarea
                    className="textarea"
                    style={{ minHeight: 70 }}
                    value={e.note || ''}
                    onChange={ev => updateExcerpt(e.id, { note: ev.target.value })}
                    placeholder="给这段原文加笔记…"
                  />
                </div>
              )
            })}
          </div>
        ) : <div className="empty">还没有摘录。在文档页选中一段文字，会浮出「收藏摘录」按钮。</div>
      )}

      {tab === 'note' && (
        notes.filter(n => match(n.text) || match(n.doc.title)).length ? (
          <div className="stack">
            {notes.filter(n => match(n.text) || match(n.doc.title)).map(n => (
              <div key={n.doc.id} className="note-card">
                <div className="row between mb-1">
                  <Link to={`/doc/${n.doc.id}`} style={{ fontWeight: 600 }}>{n.doc.title}</Link>
                  <span className="small muted">{fmtTime(n.updatedAt)}</span>
                </div>
                <textarea
                  className="textarea"
                  value={n.text}
                  onChange={e => setNote(n.doc.id, e.target.value)}
                />
              </div>
            ))}
          </div>
        ) : <div className="empty">还没有笔记。在文档页点「记笔记」。</div>
      )}

      {tab === 'history' && (
        history.filter(h => match(h.doc.title)).length ? (
          <div className="doc-list">
            {history.filter(h => match(h.doc.title)).map(h => (
              <Link key={h.doc.id} to={`/doc/${h.doc.id}`} className="doc-row">
                <span className="no">{TRACK_META[h.doc.track]?.short}</span>
                <span className="body">
                  <span className="t">{h.doc.title}</span>
                  <span className="s">{h.doc.subtitle}</span>
                </span>
                <span className="meta">
                  <span className="small muted">{fmtTime(h.at)}</span>
                  <span className="small muted">{Math.round((state.progress[h.doc.id]?.scroll || 0) * 100)}%</span>
                </span>
              </Link>
            ))}
          </div>
        ) : <div className="empty">还没有阅读记录。</div>
      )}

      {tab === 'progress' && (
        <div className="doc-list">
          {progress.map(({ doc, p }) => (
            <Link key={doc.id} to={`/doc/${doc.id}`} className="doc-row">
              <span className="no">{TRACK_META[doc.track]?.short}</span>
              <span className="body">
                <span className="t">{doc.title}</span>
                <span className="s">{doc.subtitle}</span>
              </span>
              <span className="meta">
                {p.read ? <span className="chip ok">已读 {p.readAt || ''}</span> : <span className="chip">未读</span>}
                <span className="small muted">掌握 {p.mastery ?? 0}/3</span>
                <span style={{ width: 70 }}><div className="progress"><i style={{ width: `${Math.round((p.scroll || 0) * 100)}%` }} /></div></span>
              </span>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
