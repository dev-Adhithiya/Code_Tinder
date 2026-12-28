import type { Achievement, Candidate, Session } from './types'

export const ACHIEVEMENTS: Achievement[] = [
  { id: 'first-match', title: 'First Match', description: 'An option you liked passed every test.', tone: 'pink', icon: 'heart' },
  { id: 'bug-detective', title: 'Bug Detective', description: 'Testing caught a broken option before it shipped.', tone: 'sun', icon: 'bug' },
  { id: 'edge-case-hunter', title: 'Sharp Eye', description: 'Tests filtered out 3 options before you shipped them.', tone: 'peach', icon: 'star' },
  { id: 'five-approaches', title: 'Five Approaches Explored', description: 'Swiped through 5 or more candidates in one session.', tone: 'sky', icon: 'bolt' },
  { id: 'learned-from-mistake', title: 'Second Round Winner', description: 'A round-two option passed every test.', tone: 'mint', icon: 'trophy' },
  { id: 'first-ship', title: 'First Ship', description: 'Opened a PR/MR or exported a project from Code Tinder.', tone: 'mint', icon: 'pr' },
  { id: 'bits-buddy', title: "Bit's Buddy", description: 'Said hi to Bit ten times. Bit approves.', tone: 'sky', icon: 'sparkle' },
  { id: 'consistent-validator', title: 'Consistent Validator', description: 'Validated implementations in 3 different sessions.', tone: 'violet', icon: 'flask' },
]

export function computeAchievements(sessions: Record<string, Session>, candidates: Record<string, Candidate>) {
  const got = new Set<string>()
  let edgeFails = 0
  let validatedSessions = 0
  for (const s of Object.values(sessions)) {
    let explored = 0
    let anyReport = false
    for (const r of s.rounds) {
      explored += Object.keys(r.decisions).length
      for (const rep of Object.values(r.reports)) {
        anyReport = true
        const d = r.decisions[rep.candidateId]
        if (rep.outcome === 'SURVIVED' && d === 'like') got.add('first-match')
        if (rep.outcome === 'BROKE') got.add('bug-detective')
        if (rep.outcome === 'SURVIVED' && r.index > 0 && candidates[rep.candidateId]) got.add('learned-from-mistake')
        edgeFails += rep.tests.filter((t) => t.kind === 'edge' && (t.status === 'fail' || t.status === 'error')).length
      }
    }
    if (explored >= 5) got.add('five-approaches')
    if (s.shipped && !s.id.startsWith('s-past')) got.add('first-ship')
    if (anyReport) validatedSessions++
  }
  if (edgeFails >= 3) got.add('edge-case-hunter')
  if (validatedSessions >= 3) got.add('consistent-validator')
  return got
}
