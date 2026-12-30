import { useEffect, useState } from 'react'
import { StoreProvider, useStore } from './state/store'
import Layout from './components/Layout'
import CandidateDetail from './components/CandidateDetail'
import Home from './screens/Home'
import Explore from './screens/Explore'
import IssueDetail from './screens/IssueDetail'
import Saved from './screens/Saved'
import History from './screens/History'
import Insights from './screens/Insights'
import Profile from './screens/Profile'
import Settings from './screens/Settings'
import SessionScreen from './screens/session/SessionScreen'
import CompareView from './screens/session/CompareView'
import Auth from './screens/Auth'
import { api, type Bootstrap } from './api/client'
import HomeSky from './components/HomeSky'

function Router() {
  const { state } = useStore()
  const r = state.route
  if (r.name === 'explore' && !r.workflow) {
    return (
      <Layout>
        <Home />
        <CandidateDetail />
      </Layout>
    )
  }
  return (
    <Layout>
      <div key={r.name === 'session' ? r.sessionId : r.name === 'explore' ? `explore-${r.workflow ?? ''}-${r.repo ?? ''}` : r.name === 'issue' ? `issue-${r.provider}-${r.repo}-${r.number}` : r.name} className="relative animate-rise">
        {r.name === 'home' && <Home />}
        {r.name === 'explore' && <Explore workflow={r.workflow} provider={r.provider} repo={r.repo} />}
        {r.name === 'issue' && <IssueDetail provider={r.provider} repo={r.repo} number={r.number} />}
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
        <HomeSky />
        <span className="relative z-10">Loading Code Tinder…</span>
      </div>
    )
  }
  if (error) {
    return (
      <div className="relative grid min-h-screen place-items-center font-black text-pink-deep">
        <HomeSky />
        <span className="relative z-10">{error}</span>
      </div>
    )
  }
  if (!bootstrap) return <Auth onAuthed={() => void load()} />
  return (
    <StoreProvider bootstrap={bootstrap}>
      <Router />
    </StoreProvider>
  )
}
