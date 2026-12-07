import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Icon from './Icon.jsx'
import { searchDocs, highlightParts, loadIndex, SUGGESTED, TRACK_META } from '../lib/search.js'

function Highlight({ text, query }) {
  const parts = useMemo(() => highlightParts(text, query), [text, query])
  return parts.map((p, i) => (p.hit ? <mark key={i}>{p.t}</mark> : <span key={i}>{p.t}</span>))
}

export default function SearchModal({ open, onClose, initial = '' }) {
  const [q, setQ] = useState(initial)
  const [sel, setSel] = useState(0)
  const [ready, setReady] = useState(false)
  const inputRef = useRef(null)
  const nav = useNavigate()

  useEffect(() => { if (open) { setQ(initial); setSel(0); setTimeout(() => inputRef.current?.focus(), 20) } }, [open, initial])
  useEffect(() => { loadIndex().then(() => setReady(true)) }, [])

  const results = useMemo(() => searchDocs(q, { limit: 30 }), [q, ready])

  useEffect(() => { setSel(0) }, [q])

  if (!open) return null

  const go = r => { if (!r) return; onClose(); nav(`/doc/${r.id}`) }

  const onKey = e => {
    if (e.key === 'Escape') { e.preventDefault(); onClose() }
    else if (e.key === 'ArrowDown') { e.preventDefault(); setSel(s => Math.min(results.length - 1, s + 1)) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setSel(s => Math.max(0, s - 1)) }
    else if (e.key === 'Enter') {
      e.preventDefault()
      if (results[sel]) go(results[sel])
      else if (q.trim()) { onClose(); nav(`/search?q=${encodeURIComponent(q.trim())}`) }
    }
  }

  return (
    <div className="overlay" onMouseDown={e => { if (e.target === e.currentTarget) onClose() }}>
      <div className="modal" role="dialog" aria-modal="true" aria-label="全文检索" onKeyDown={onKey}>
        <div className="search-box">
          <Icon name="search" />
          <input
            ref={inputRef}
            value={q}
            onChange={e => setQ(e.target.value)}
            placeholder="搜索标题、小标题或正文（多个词用空格分隔，需全部命中）"
            aria-label="搜索"
          />
          <button className="icon-btn" onClick={onClose} aria-label="关闭"><Icon name="close" /></button>
        </div>

        <div className="search-results">
          {!q.trim() && (
            <div style={{ padding: '10px 12px' }}>
              <div className="small muted mb-1">常用检索词</div>
              <div className="chips">
                {SUGGESTED.map(s => (
                  <button key={s} className="chip" style={{ cursor: 'pointer' }} onClick={() => setQ(s)} type="button">{s}</button>
                ))}
              </div>
            </div>
          )}
          {q.trim() && !results.length && (
            <div className="empty" style={{ border: 0 }}>没有找到包含「{q}」的内容，换个词或减少关键词试试。</div>
          )}
          {results.map((r, i) => (
            <a
              key={r.id}
              className={`sr-item ${i === sel ? 'sel' : ''}`}
              href={`#/doc/${r.id}`}
              onClick={e => { e.preventDefault(); go(r) }}
              onMouseEnter={() => setSel(i)}
            >
              <div className="t">
                <span className="track">{TRACK_META[r.meta.track]?.short}</span>
                <span><Highlight text={r.meta.title} query={q} /></span>
              </div>
              <div className="snip"><Highlight text={r.hitHeads[0] ? `${r.hitHeads[0]} — ${r.snippet}` : r.snippet} query={q} /></div>
            </a>
          ))}
        </div>

        <div className="search-foot">
          <span>↑↓ 选择</span><span>Enter 打开</span><span>Esc 关闭</span>
          {q.trim() ? (
            <a
              href={`#/search?q=${encodeURIComponent(q.trim())}`}
              style={{ marginLeft: 'auto' }}
              onClick={e => { e.preventDefault(); onClose(); nav(`/search?q=${encodeURIComponent(q.trim())}`) }}
            >在检索页查看全部 {results.length} 条 →</a>
          ) : null}
        </div>
      </div>
    </div>
  )
}
