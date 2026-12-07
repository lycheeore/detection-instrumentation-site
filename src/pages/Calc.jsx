import { useNavigate, useParams } from 'react-router-dom'
import { CALCULATORS } from '../widgets/calculators.jsx'

export default function Calc() {
  const { key } = useParams()
  const nav = useNavigate()
  const cur = CALCULATORS.find(c => c.key === key) || CALCULATORS[0]
  const Comp = cur.Comp

  return (
    <div className="content-narrow" style={{ maxWidth: 1040 }}>
      <header className="page-head">
        <h1 className="page-title">计算器</h1>
        <p className="page-sub">把课程里的判据变成能直接算的工具。每个都给出输入 → 判据 → 结果 → 步骤，不给孤值。</p>
      </header>

      <div className="calc-wrap">
        <nav className="calc-nav" aria-label="计算器列表">
          {CALCULATORS.map(c => (
            <button key={c.key} className={c.key === cur.key ? 'on' : ''} onClick={() => nav(`/calc/${c.key}`)} type="button">
              {c.name}
              <span style={{ display: 'block', fontSize: 11, color: 'var(--ink-3)', fontWeight: 400 }}>{c.tag}</span>
            </button>
          ))}
        </nav>
        <div>
          <Comp />
          <div className="card mt-2">
            <div className="small muted">
              公式与判据全部来自课程讲义。考试时以讲义符号与分度表为准；这里的作用是把「看到什么条件 → 触发什么判断 → 做什么操作」跑顺。
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
