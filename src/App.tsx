import { useEffect, useState } from 'react'
import { StoreProvider, useStore } from './state/store'
import Layout from './components/Layout'
import CandidateDetail from './components/CandidateDetail'
import Home from './screens/Home'
import Explore from './screens/Explore'
import Saved from './screens/Saved'
import History from './screens/History'
import Insights from './screens/Insights'
import Profile from './screens/Profile'
import Settings from './screens/Settings'
import SessionScreen from './screens/session/SessionScreen'
import CompareView from './screens/session/CompareView'
import Auth from './screens/Auth'
import { api, type Bootstrap } from './api/client'
import { PixelBackdrop } from './components/PixelWorld'

function Router() {
  const { state } = useStore()
  const r = state.route
  return (
    <Layout>
      <div key={r.name === 'session' ? r.sessionId : r.name === 'explore' ? `explore-${r.workflow ?? ''}` : r.name} className={r.name === 'home' ? 'relative' : 'relative animate-rise'}>
        {r.name === 'home' && (
          <Home
            exact
            onCollapse={() => {
              try {
                localStorage.setItem('code-tinder:sidebar-collapsed', '1')
              } catch {
                /* ignore quota / private mode */
              }
              window.dispatchEvent(new Event('ct-collapse-sidebar'))
              window.dispatchEvent(new Event('ct-sidebar'))
            }}
          />
        )}
        {r.name === 'explore' && <Explore workflow={r.workflow} />}
        {r.name === 'saved' && <Saved />}
        {r.name === 'history' && <History />}
        {r.name === 'insights' && <Insights />}
        {r.name === 'profile' && <Profile />}
        {r.name === 'settings' && <Settings />}
        {r.name === 'compare' && (
          <div className="mx-auto max-w-[1400px]">
            <CompareView ids={r.ids} back={r.back} />
          </div>
        )}
        {r.name === 'session' && <SessionScreen sessionId={r.sessionId} stage={r.stage} compare={r.compare} pick={r.pick} />}
      </div>
      <CandidateDetail />
    </Layout>
  )
}

export default function App() {
  const [ready, setReady] = useState(false)
  const [bootstrap, setBootstrap] = useState<Bootstrap | null>(null)
  const [error, setError] = useState('')

  const load = async () => {
    setError('')
    try {
      await api.me()
      setBootstrap(await api.bootstrap())
    } catch {
      setBootstrap(null)
    } finally {
      setReady(true)
    }
  }

  useEffect(() => {
    void load()
  }, [])

  if (!ready) {
    return (
      <div className="relative grid min-h-screen place-items-center font-black text-ink-soft">
        <PixelBackdrop />
        <span className="relative z-10">Loading Code Tinder…</span>
      </div>
    )
  }
  if (error) {
    return <div className="grid min-h-screen place-items-center font-black text-pink-deep">{error}</div>
  }
  if (!bootstrap) return <Auth onAuthed={() => void load()} />
  return (
    <StoreProvider bootstrap={bootstrap}>
      <Router />
    </StoreProvider>
  )
}
