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
import SessionScreen from './screens/session/SessionScreen'
import CompareView from './screens/session/CompareView'
import Auth from './screens/Auth'
import { api, ApiError, type Bootstrap } from './api/client'
import { PixelBackdrop } from './components/PixelWorld'

function Router() {
  const { state } = useStore()
  const r = state.route
  return (
    <Layout>
      <div key={r.name === 'session' ? r.sessionId : r.name === 'explore' ? `explore-${r.workflow ?? ''}` : r.name} className="relative animate-rise">
        {r.name === 'home' && <Home />}
        {r.name === 'explore' && <Explore workflow={r.workflow} />}
        {r.name === 'saved' && <Saved />}
        {r.name === 'history' && <History />}
        {r.name === 'insights' && <Insights />}
        {r.name === 'profile' && <Profile />}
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
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login')

  const load = async () => {
    setError('')
    try {
      await api.me()
      setBootstrap(await api.bootstrap())
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setBootstrap(null)
      } else {
        setBootstrap(null)
        setError(err instanceof Error ? err.message : 'Could not reach the server')
      }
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
    return (
      <div className="relative grid min-h-screen place-items-center px-4">
        <PixelBackdrop />
        <div className="soft-card relative z-10 max-w-md rounded-[28px] p-6 text-center">
          <p className="font-black text-pink-deep">{error}</p>
          <button className="mt-4 text-sm font-extrabold text-violet" onClick={() => void load()}>
            Try again
          </button>
        </div>
      </div>
    )
  }
  if (!bootstrap) return <Auth initialMode={authMode} onAuthed={() => void load()} />
  return (
    <StoreProvider
      bootstrap={bootstrap}
      onSignedOut={() => {
        setAuthMode('login')
        setBootstrap(null)
      }}
    >
      <Router />
    </StoreProvider>
  )
}
