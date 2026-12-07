import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import Icon from '../components/Icon.jsx'
import Markdown from '../components/Markdown.jsx'
import { useStore } from '../lib/store.jsx'

import { docById } from '../lib/search.js'

const DECKS = ['全部', '填空速记卡', '必背简答', '必背数字', '章节自检']
const MODES = [
  ['due', '待强化'],
  ['new', '未练过'],
  ['all', '全部'],
  ['wrong', '错题'],
]

function shuffle(arr) {
  const a = arr.slice()
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

export default function Quiz() {
  const { state, gradeCard, resetQuiz, toast } = useStore()
  const [quiz, setQuiz] = useState([])
  useEffect(() => { import('../generated/quiz.js').then(m => setQuiz(m.default)) }, [])
  const [deck, setDeck] = useState('全部')
  const [mode, setMode] = useState('new')
  const [random, setRandom] = useState(false)
  const [i, setI] = useState(0)
  const [revealed, setRevealed] = useState(false)
  const [session, setSession] = useState({ right: 0, wrong: 0 })

  const pool = useMemo(() => {
    let list = deck === '全部' ? quiz : quiz.filter(c => c.deck === deck)
    if (mode === 'new') list = list.filter(c => !state.quiz[c.id])
    else if (mode === 'wrong') list = list.filter(c => (state.quiz[c.id]?.wrong || 0) > 0)
    else if (mode === 'due') list = list.filter(c => (state.quiz[c.id]?.box ?? 0) < 3)
    return random ? shuffle(list) : list
  }, [deck, mode, random, state.quiz, quiz])

  useEffect(() => { setI(0); setRevealed(false); setSession({ right: 0, wrong: 0 }) }, [deck, mode, random])

  const card = pool[i] || null
  const src = card ? docById(card.src) : null

  const grade = good => {
    if (!card) return
    gradeCard(card.id, good)
    setSession(s => ({ right: s.right + (good ? 1 : 0), wrong: s.wrong + (good ? 0 : 1) }))
    setRevealed(false)
    setI(n => n + 1)
  }

  useEffect(() => {
    const onKey = e => {
      if (!card) return
      if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); setRevealed(r => !r) }
      else if (e.key === '1' && revealed) grade(false)
      else if (e.key === '2' && revealed) grade(true)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const stats = useMemo(() => {
    const total = quiz.length
    const seen = Object.keys(state.quiz).length
    const mastered = Object.values(state.quiz).filter(q => q.box >= 3).length
    const wrong = Object.values(state.quiz).filter(q => q.wrong > 0).length
    return { total, seen, mastered, wrong }
  }, [state.quiz, quiz])

  const done = i >= pool.length

  return (
    <div className="content-narrow">
      <header className="page-head">
        <h1 className="page-title">刷题自测</h1>
        <p className="page-sub">
          题卡全部从站内文档自动抽取，题面与答案是原文。答对进一盒、答错退一盒（Leitner 间隔重复），到第 3 盒算「已掌握」。
        </p>
      </header>

      <div className="stat-row mb-3">
        <div className="stat"><div className="v">{stats.seen}<span style={{ fontSize: 14, color: 'var(--ink-3)', fontWeight: 500 }}> / {stats.total}</span></div><div className="k">已练过</div></div>
        <div className="stat"><div className="v">{stats.mastered}</div><div className="k">已掌握</div></div>
        <div className="stat"><div className="v">{stats.wrong}</div><div className="k">有错题</div></div>
        <div className="stat"><div className="v">{session.right} / {session.wrong}</div><div className="k">本轮 对/错</div></div>
      </div>

      <div className="card mb-3">
        <div className="row wrap" style={{ gap: 10 }}>
          <div className="btn-group">
            {DECKS.map(d => (
              <button key={d} className={deck === d ? 'on' : ''} onClick={() => setDeck(d)} type="button">{d}</button>
            ))}
          </div>
          <div className="btn-group">
            {MODES.map(([v, l]) => (
              <button key={v} className={mode === v ? 'on' : ''} onClick={() => setMode(v)} type="button">{l}</button>
            ))}
          </div>
          <button className={`btn sm ${random ? 'primary' : ''}`} onClick={() => setRandom(r => !r)} type="button">乱序</button>
          <span className="small muted" style={{ marginLeft: 'auto' }}>本轮 {Math.min(i, pool.length)} / {pool.length}</span>
        </div>
      </div>

      {!quiz.length ? (
        <div className="empty" style={{ border: 0 }}>正在载入题卡…</div>
      ) : pool.length === 0 ? (
        <div className="empty">
          这个筛选下没有题卡。
          {mode === 'due' ? ' 试试切到「全部」。' : ''}
          {mode === 'wrong' ? ' 你目前没有错题。' : ''}
        </div>
      ) : done ? (
        <div className="qcard" style={{ textAlign: 'center', justifyContent: 'center' }}>
          <div style={{ fontSize: 20, fontWeight: 650 }}>本轮完成</div>
          <div className="muted mt-1">答对 {session.right} · 答错 {session.wrong}</div>
          <div className="quiz-actions">
            <button className="btn primary" onClick={() => { setI(0); setRevealed(false); setSession({ right: 0, wrong: 0 }) }} type="button">再来一轮</button>
            {session.wrong > 0 ? <button className="btn" onClick={() => setMode('wrong')} type="button">只练错题</button> : null}
          </div>
        </div>
      ) : (
        <>
          <div className="qcard">
            <div className="q-top">
              <span className="chip accent">{card.deck}</span>
              {card.section ? <span className="chip">{card.section}</span> : null}
              {card.level ? <span className="chip warm">{card.level}</span> : null}
              <span className="small muted" style={{ marginLeft: 'auto' }}>
                盒 {state.quiz[card.id]?.box ?? 0} · 错 {state.quiz[card.id]?.wrong ?? 0}
              </span>
            </div>
            <div className="q-front">{card.front}</div>
            {revealed && (
              <div className="q-back">
                <Markdown source={card.back} />
              </div>
            )}
            <div className="q-hint">
              {revealed ? '空格 折叠 · 1 不会 · 2 会了' : '空格 / Enter 翻开答案'}
            </div>
          </div>

          <div className="quiz-actions">
            {!revealed ? (
              <button className="btn primary" onClick={() => setRevealed(true)} type="button">翻开答案</button>
            ) : (
              <>
                <button className="btn danger" onClick={() => grade(false)} type="button">不会</button>
                <button className="btn primary" onClick={() => grade(true)} type="button">会了</button>
              </>
            )}
            <button className="btn ghost" onClick={() => { setRevealed(false); setI(n => n + 1) }} type="button">跳过</button>
          </div>

          {src ? (
            <div className="small muted mt-2" style={{ textAlign: 'center' }}>
              出处：<Link to={`/doc/${src.id}`}>{src.title}</Link>
            </div>
          ) : null}
        </>
      )}

      <div className="row between mt-3">
        <span className="small muted">快捷键：空格翻面，1 = 不会，2 = 会了</span>
        <button
          className="btn sm ghost"
          onClick={() => { if (confirm('清空所有题卡的练习记录？')) { resetQuiz(); toast('已清空题卡记录') } }}
          type="button"
        ><Icon name="refresh" />重置练习记录</button>
      </div>
    </div>
  )
}
