import React, { Suspense, lazy, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import AppV2 from './AppV2.jsx'
import SiteTabs, { tabForPath } from './SiteTabs.jsx'
import { syncHead } from './seo/pages.js'
import { IN_APP } from './in-app.js'

const DraftBoard = lazy(() => import('./draft-board/DraftBoard.jsx'))
const EndlessWay = lazy(() => import('./stories/EndlessWay.jsx'))
const YoasobiSpace = lazy(() => import('./yoasobi/YoasobiSpace.jsx'))
const FibLab = lazy(() => import('./fib-lab/FibLab.jsx'))
const Today = lazy(() => import('./today/Today.jsx'))
const SakuraWolves = lazy(() => import('./sakura-sekai/SakuraWolves.jsx'))
const NomikaiSerifu = lazy(() => import('./nomikai-serifu/NomikaiSerifu.jsx'))
const BoatLanes = lazy(() => import('./boat-lanes/BoatLanes.jsx'))

const path = window.location.pathname
const isV1 = path === '/v1' || path.startsWith('/v1/')

// Each tab stays mounted once visited, so switching never loses a half-built
// map or tonight's teams.
function Site() {
  const [active, setActive] = useState(() => tabForPath(window.location.pathname))
  const [visited, setVisited] = useState(() => new Set([tabForPath(window.location.pathname)]))
  const activeRef = useRef(active)
  const scrollByTab = useRef({})

  const show = useCallback((id) => {
    if (id === activeRef.current) return
    scrollByTab.current[activeRef.current] = window.scrollY
    activeRef.current = id
    setActive(id)
    setVisited((v) => (v.has(id) ? v : new Set(v).add(id)))
  }, [])

  useEffect(() => {
    const onPop = () => show(tabForPath(window.location.pathname))
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [show])

  useLayoutEffect(() => {
    syncHead(active)
    window.scrollTo(0, scrollByTab.current[active] || 0)
  }, [active])

  const navigate = (tab) => {
    if (tab.id === activeRef.current) return
    window.history.pushState(null, '', tab.path)
    show(tab.id)
  }

  return (
    <>
      {!IN_APP && <SiteTabs active={active} onNavigate={navigate} />}
      <div className="site-view" hidden={active !== 'map'}>
        {visited.has('map') && <AppV2 />}
      </div>
      <div className="site-view" hidden={active !== 'draft'}>
        {visited.has('draft') && (
          <Suspense fallback={<p className="site-loading">Loading Draft Board…</p>}>
            <DraftBoard />
          </Suspense>
        )}
      </div>
      <div className="site-view" hidden={active !== 'endless'}>
        {visited.has('endless') && (
          <Suspense fallback={<p className="site-loading">Loading…</p>}>
            <EndlessWay />
          </Suspense>
        )}
      </div>
      <div className="site-view" hidden={active !== 'amber'}>
        {visited.has('amber') && (
          <iframe className="site-story-frame" src="/stories/amber-heart.html" title="The Amber Heart" />
        )}
      </div>
      <div className="site-view" hidden={active !== 'yoasobi'}>
        {visited.has('yoasobi') && (
          <Suspense fallback={<p className="site-loading">Loading…</p>}>
            <YoasobiSpace />
          </Suspense>
        )}
      </div>
      <div className="site-view" hidden={active !== 'fib'}>
        {visited.has('fib') && (
          <Suspense fallback={<p className="site-loading">Loading Fib Lab…</p>}>
            <FibLab />
          </Suspense>
        )}
      </div>
      <div className="site-view" hidden={active !== 'calendar'}>
        {visited.has('calendar') && (
          <iframe className="site-story-frame" src="/calendar-maker.html" title="Calendar Maker" />
        )}
      </div>
      <div className="site-view" hidden={active !== 'today'}>
        {visited.has('today') && (
          <Suspense fallback={<p className="site-loading">…</p>}>
            <Today />
          </Suspense>
        )}
      </div>
      <div className="site-view is-game" hidden={active !== 'ships'}>
        {visited.has('ships') && (
          <iframe className="site-story-frame" src="/warships.html" title="Two Thousand Metres" allow="fullscreen" />
        )}
      </div>
      <div className="site-view is-game" hidden={active !== 'sakura-sekai'}>
        {visited.has('sakura-sekai') && (
          <Suspense fallback={<p className="site-loading">…</p>}>
            <SakuraWolves active={active === 'sakura-sekai'} />
          </Suspense>
        )}
      </div>
      {/* The original animeguess.com app, kept as it was on its own page (legacy/anime-guess). */}
      <div className="site-view is-game" hidden={active !== 'anime-guess'}>
        {visited.has('anime-guess') && (
          // white like the old page; a frame is otherwise see-through to the site's background
          <iframe className="site-story-frame" src="/legacy/anime-guess/" title="Anime Guess" style={{ background: '#fff' }} />
        )}
      </div>
      <div className="site-view" hidden={active !== 'nomikai-serifu'}>
        {visited.has('nomikai-serifu') && (
          <Suspense fallback={<p className="site-loading">…</p>}>
            <NomikaiSerifu />
          </Suspense>
        )}
      </div>
      <div className="site-view is-game" hidden={active !== 'boats'}>
        {visited.has('boats') && (
          <Suspense fallback={<p className="site-loading">Loading Boat Lanes…</p>}>
            <BoatLanes active={active === 'boats'} />
          </Suspense>
        )}
      </div>
      <div className="site-view is-game" hidden={active !== 'square-cup'}>
        {visited.has('square-cup') && (
          <iframe className="site-story-frame" src="/games/square-cup/index.html" title="Square Cup" />
        )}
      </div>
    </>
  )
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    {isV1 ? <App /> : <Site />}
  </React.StrictMode>,
)
