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
  return (
    <StoreProvider>
      <Router />
    </StoreProvider>
  )
}
