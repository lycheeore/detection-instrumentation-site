import { Link } from 'react-router-dom'

export default function NotFound() {
  return (
    <div className="content-narrow">
      <div className="empty">
        <div style={{ fontSize: 16, fontWeight: 600, color: 'var(--ink)', marginBottom: 6 }}>没有这个页面</div>
        <div>可能是链接过期了。<Link to="/">回首页</Link>，或用 Ctrl K 搜一下。</div>
      </div>
    </div>
  )
}
