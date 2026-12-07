import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import Icon from '../components/Icon.jsx'
import Markdown from '../components/Markdown.jsx'
import { useStore } from '../lib/store.jsx'
import { DOC_LOADERS } from '../generated/index.js'
import { docById, neighbors, TRACK_META } from '../lib/search.js'

const MASTERY = ['未评估', '了解', '掌握', '熟练']

function Toc({ items }) {
  const [active, setActive] = useState('')
  useEffect(() => {
    if (!items.length) return
    const els = items.map(i => document.getElementById(i.id)).filter(Boolean)
    if (!els.length) return
    const io = new IntersectionObserver(
      entries => {
        const vis = entries.filter(e => e.isIntersecting)
        if (vis.length) setActive(vis[0].target.id)
      },
      { rootMargin: '-80px 0px -70% 0px', threshold: [0, 1] },
    )
    els.forEach(e => io.observe(e))
    return () => io.disconnect()
  }, [items])

  if (!items.length) return null
  return (
    <nav className="doc-toc" aria-label="本页目录">
      <div className="toc-title">本页目录</div>
      <div className="toc-list">
        {items.map(i => (
          <a key={i.id} href={`#${i.id}`} className={`toc-link ${i.level === 3 ? 'l3' : ''} ${active === i.id ? 'active' : ''}`} title={i.text}>
            {i.text}
          </a>
        ))}
      </div>
    </nav>
  )
}

export default function Doc() {
  const { id } = useParams()
  const meta = docById(id)
  const { state, setProgress, touchHistory, toggleFavorite, setNote, addExcerpt, toast, updateCfg } = useStore()
  const [body, setBody] = useState(null)
  const [err, setErr] = useState(null)
  const [noteOpen, setNoteOpen] = useState(false)
  const [noteDraft, setNoteDraft] = useState('')
  const [sel, setSel] = useState(null)
  const proseRef = useRef(null)
  const saveRef = useRef(0)

  const prog = state.progress[id] || {}
  const fav = !!state.favorites[id]
  const note = state.notes[id]?.text || ''

  // 载入正文
  useEffect(() => {
    let alive = true
    setBody(null); setErr(null)
    if (!meta) { setErr('not-found'); return }
    const loader = DOC_LOADERS[id]
    if (!loader) { setErr('no-loader'); return }
    loader().then(
      m => { if (alive) setBody(m.default) },
      e => { if (alive) setErr(String(e)) },
    )
    return () => { alive = false }
  }, [id, meta])

  // 阅读历史 + 恢复滚动位置
  useEffect(() => {
    if (!meta || !body) return
    touchHistory(id)
    updateCfg({ lastDoc: id })
    const saved = state.progress[id]?.scroll
    if (saved > 0.02 && saved < 0.98) {
      const h = document.documentElement.scrollHeight - window.innerHeight
      window.scrollTo({ top: h * saved, behavior: 'auto' })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, body])

  // 记录滚动进度（防抖）
  useEffect(() => {
    if (!body) return
    const onScroll = () => {
      const h = document.documentElement.scrollHeight - window.innerHeight
      const p = h <= 0 ? 1 : Math.min(1, Math.max(0, window.scrollY / h))
      const now = Date.now()
      if (now - saveRef.current < 900) return
      saveRef.current = now
      setProgress(id, { scroll: Math.round(p * 1000) / 1000 })
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [id, body, setProgress])

  // 选中文字 → 收藏摘录
  useEffect(() => {
    if (!body) return
    const onUp = () => {
      const s = window.getSelection()
      const text = s?.toString().trim() || ''
      if (!text || text.length < 6 || text.length > 800) { setSel(null); return }
      if (!proseRef.current?.contains(s.anchorNode)) { setSel(null); return }
      const r = s.getRangeAt(0).getBoundingClientRect()
      setSel({ text, x: r.left + r.width / 2, y: r.top })
    }
    const onDown = () => setSel(null)
    document.addEventListener('mouseup', onUp)
    document.addEventListener('mousedown', onDown)
    return () => { document.removeEventListener('mouseup', onUp); document.removeEventListener('mousedown', onDown) }
  }, [body])

  const { prev, next } = useMemo(() => neighbors(id), [id])
  const related = useMemo(() => (meta?.related || []).map(docById).filter(Boolean), [meta])

  const onFav = useCallback(() => {
    const added = toggleFavorite(id)
    toast(added ? '已收藏本篇' : '已取消收藏')
  }, [id, toggleFavorite, toast])

  const onRead = useCallback(() => {
    const now = !prog.read
    setProgress(id, { read: now, mastery: prog.mastery ?? (now ? 2 : 0) })
    toast(now ? '已标记为已读' : '已标记为未读')
  }, [id, prog.read, prog.mastery, setProgress, toast])

  const onExcerpt = useCallback(() => {
    if (!sel) return
    addExcerpt(id, sel.text)
    setSel(null)
    window.getSelection()?.removeAllRanges()
    toast('已收藏这段原文，可到「收藏与笔记」补充笔记')
  }, [id, sel, addExcerpt, toast])

  if (err === 'not-found' || !meta) {
    return (
      <div className="content-narrow">
        <div className="empty">找不到这篇文档。<Link to="/">回首页</Link></div>
      </div>
    )
  }

  const tm = TRACK_META[meta.track]
  const weightCls = meta.examWeight === '高' ? 'warm' : meta.examWeight === '不考' ? '' : 'accent'

  return (
    <div className="doc-layout">
      <article className="doc-main">
        <header className="doc-head">
          <div className="doc-kicker">
            <span className="chip accent">{tm.name}</span>
            {meta.chapter ? <span>{meta.chapter}</span> : null}
          </div>
          <h1 className="doc-title">{meta.title}</h1>
          {meta.subtitle ? <p className="doc-subtitle">{meta.subtitle}</p> : null}
          <div className="doc-meta">
            {meta.examWeight ? <span className={`chip ${weightCls}`}>考频 {meta.examWeight}</span> : null}
            {meta.estMinutes ? <span className="chip"><Icon name="clock" style={{ width: 12, height: 12 }} />约 {meta.estMinutes} 分钟</span> : null}
            <span className="chip">{Math.round(meta.chars / 100) / 10} 千字</span>
            {meta.tags.map(t => <span key={t} className="chip">{t}</span>)}
          </div>
          {meta.source ? <div className="doc-source">依据：{meta.source}</div> : null}
        </header>

        {err && err !== 'not-found' ? <div className="empty">正文载入失败：{err}</div> : null}
        {!body && !err ? <div className="empty" style={{ border: 0 }}>正在载入正文…</div> : null}
        {body ? (
          <div ref={proseRef}>
            <Markdown source={body} />
          </div>
        ) : null}

        {noteOpen ? (
          <section className="card mt-3">
            <div className="row between mb-1">
              <strong>本篇笔记</strong>
              <button className="btn sm ghost" onClick={() => setNoteOpen(false)} type="button">收起</button>
            </div>
            <textarea
              className="textarea"
              value={noteDraft}
              onChange={e => setNoteDraft(e.target.value)}
              placeholder="记录对这篇的理解、要点或疑问。自动保存。"
            />
            <div className="row between mt-1">
              <span className="small muted">自动保存到本地浏览器</span>
              <button className="btn sm primary" onClick={() => { setNote(id, noteDraft); setNoteOpen(false); toast('笔记已保存') }} type="button">保存并收起</button>
            </div>
          </section>
        ) : null}

        {related.length ? (
          <section className="mt-3">
            <div className="toc-title">延伸</div>
            <div className="related-list">
              {related.map(r => (
                <Link key={r.id} to={`/doc/${r.id}`} className="related-item">
                  <span>{r.title}</span>
                  <span className="k">{TRACK_META[r.track]?.short}</span>
                </Link>
              ))}
            </div>
          </section>
        ) : null}

        <footer className="doc-foot">
          <div className="pager">
            {prev ? (
              <Link to={`/doc/${prev.id}`}>
                <span className="dir">← 上一篇</span>
                <span className="name">{prev.title}</span>
              </Link>
            ) : <div className="ghost"><span className="dir">← 上一篇</span><span className="name">已是本轨第一篇</span></div>}
            {next ? (
              <Link to={`/doc/${next.id}`} className="next">
                <span className="dir">下一篇 →</span>
                <span className="name">{next.title}</span>
              </Link>
            ) : <div className="ghost next"><span className="dir">下一篇 →</span><span className="name">已是本轨最后一篇</span></div>}
          </div>
        </footer>

        <div className="doc-tools" role="toolbar" aria-label="阅读工具">
          <button className={`tool-pill ${prog.read ? 'on' : ''}`} onClick={onRead} type="button">
            <Icon name="checkCircle" />{prog.read ? '已读' : '标记已读'}
          </button>
          <span className="sep" />
          <span className="tool-pill" style={{ cursor: 'default' }}>
            掌握度
            <span className="mastery">
              {[0, 1, 2, 3].map(n => (
                <button key={n} className={prog.mastery === n ? 'on' : ''} onClick={() => setProgress(id, { mastery: n })} title={MASTERY[n]} type="button">{n + 1}</button>
              ))}
            </span>
          </span>
          <span className="sep" />
          <button className={`tool-pill ${fav ? 'on' : ''}`} onClick={onFav} type="button">
            <Icon name={fav ? 'starFill' : 'star'} />{fav ? '已收藏' : '收藏'}
          </button>
          <button className={`tool-pill ${note ? 'on' : ''}`} onClick={() => { setNoteDraft(note); setNoteOpen(o => !o) }} type="button">
            <Icon name="note" />{note ? '笔记' : '记笔记'}
          </button>
        </div>
      </article>

      <Toc items={meta.toc} />

      {sel ? (
        <button
          className="btn primary sm"
          style={{ position: 'fixed', left: Math.max(8, sel.x - 52), top: Math.max(8, sel.y - 42), zIndex: 50, boxShadow: 'var(--shadow-2)' }}
          onMouseDown={e => e.preventDefault()}
          onClick={onExcerpt}
          type="button"
        >
          <Icon name="quote" />收藏摘录
        </button>
      ) : null}
    </div>
  )
}
