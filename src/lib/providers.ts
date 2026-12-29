import type { Provider } from './types'

export const PROVIDERS: { id: Provider; name: string; unit: 'PR' | 'MR'; color: string }[] = [
  { id: 'github', name: 'GitHub', unit: 'PR', color: '#24292f' },
  { id: 'gitlab', name: 'GitLab', unit: 'MR', color: '#e2432a' },
  { id: 'bitbucket', name: 'Bitbucket', unit: 'PR', color: '#2684ff' },
]

export const unitFor = (p?: Provider) => PROVIDERS.find((x) => x.id === p)?.unit ?? 'PR'
