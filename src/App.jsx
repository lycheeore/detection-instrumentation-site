import { Suspense, lazy, useEffect, useState } from 'react'
import { HashRouter, Routes, Route, useLocation } from 'react-router-dom'
import { StoreProvider } from './lib/store.jsx'
import { Sidebar, TopBar } from './components/Layout.jsx'
import SearchModal from './components/SearchModal.jsx'
import Home from './pages/Home.jsx'

// 其余页面按路由切分，首屏只带首页
const Doc = lazy(() => import('./pages/Doc.jsx'))
const SearchPage = lazy(() => import('./pages/SearchPage.jsx'))
const Graph = lazy(() => import('./pages/Graph.jsx'))
const Quiz = lazy(() => import('./pages/Quiz.jsx'))
const Calc = lazy(() => import('./pages/Calc.jsx'))
const Me = lazy(() => import('./pages/Me.jsx'))
const Settings = lazy(() => import('./pages/Settings.jsx'))
const NotFound = lazy(() => import('./pages/NotFound.jsx'))

function RouteFallback() {
  return <div className="empty" style={{ border: 0 }}>载入中…</div>
}

function Shell() {
  const [navOpen, setNavOpen] = useState(() => {
    try { return localStorage.getItem('dt-nav') !== '0' } catch { return true }
  })
  const [searchOpen, setSearchOpen] = useState(false)
  const [searchInit, setSearchInit] = useState('')
  const loc = useLocation()

  useEffect(() => { try { localStorage.setItem('dt-nav', navOpen ? '1' : '0') } catch {} }, [navOpen])
  useEffect(() => { window.scrollTo(0, 0) }, [loc.pathname])

  useEffect(() => {
    const onKey = e => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setSearchInit('')
        setSearchOpen(true)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const isNarrow = typeof window !== 'undefined' && window.innerWidth <= 900
  const closeOnMobile = () => { if (isNarrow) setNavOpen(false) }

  return (
    <div className={`app ${navOpen ? '' : 'nav-closed'}`}>
      <Sidebar onNavigate={closeOnMobile} />
      {navOpen && isNarrow ? <div className="scrim" onClick={() => setNavOpen(false)} /> : null}
      <div className="main">
        <TopBar
          onToggleNav={() => setNavOpen(o => !o)}
          onOpenSearch={() => { setSearchInit(''); setSearchOpen(true) }}
        />
        <div className="content">
          <Suspense fallback={<RouteFallback />}>
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/doc/:id" element={<Doc />} />
              <Route path="/search" element={<SearchPage />} />
              <Route path="/graph" element={<Graph />} />
              <Route path="/quiz" element={<Quiz />} />
              <Route path="/calc" element={<Calc />} />
              <Route path="/calc/:key" element={<Calc />} />
              <Route path="/me" element={<Me />} />
              <Route path="/settings" element={<Settings />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </Suspense>
        </div>
      </div>
      <SearchModal open={searchOpen} onClose={() => setSearchOpen(false)} initial={searchInit} />
    </div>
  )
}

export default function App() {
  return (
    <StoreProvider>
      <HashRouter>
        <Shell />
      </HashRouter>
    </StoreProvider>
  )
}
