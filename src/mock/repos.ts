// MOCK DATA — pretend repositories and issues. No real provider is contacted.
import type { Issue, Provider, Repo, ScenarioKey } from '../lib/types'

export const PROVIDERS: { id: Provider; name: string; unit: 'PR' | 'MR'; color: string }[] = [
  { id: 'github', name: 'GitHub', unit: 'PR', color: '#24292f' },
  { id: 'gitlab', name: 'GitLab', unit: 'MR', color: '#e2432a' },
  { id: 'bitbucket', name: 'Bitbucket', unit: 'PR', color: '#2684ff' },
]

export const unitFor = (p?: Provider) => PROVIDERS.find((x) => x.id === p)?.unit ?? 'PR'

export interface MockRepo extends Repo {
  stars: number
  issues: (Issue & { scenario?: ScenarioKey })[]
}

export const REPOS: MockRepo[] = [
  {
    provider: 'github',
    fullName: 'acme/checkout-web',
    defaultBranch: 'main',
    language: 'TypeScript',
    stars: 214,
    issues: [
      {
        number: 142,
        title: 'Cart total shows NaN when quantity is cleared',
        body: 'Steps: open cart → clear the quantity field → total becomes "$NaN".',
        labels: ['bug', 'checkout'],
        scenario: 'cartNaN',
      },
      { number: 145, title: 'Promo banner overlaps header on iPhone SE', body: '', labels: ['ui'] },
      { number: 147, title: 'Add Apple Pay button', body: '', labels: ['feature'] },
    ],
  },
  {
    provider: 'github',
    fullName: 'acme/mobile-api',
    defaultBranch: 'main',
    language: 'Python',
    stars: 88,
    issues: [{ number: 61, title: 'Rate-limit login attempts', body: '', labels: ['security'] }],
  },
  {
    provider: 'gitlab',
    fullName: 'acme-group/billing-service',
    defaultBranch: 'develop',
    language: 'TypeScript',
    stars: 31,
    issues: [
      {
        number: 142,
        title: 'Invoice total shows NaN when quantity is cleared',
        body: 'Clearing quantity on an invoice line shows NaN in the total.',
        labels: ['bug'],
        scenario: 'cartNaN',
      },
    ],
  },
  {
    provider: 'bitbucket',
    fullName: 'alex/portfolio',
    defaultBranch: 'main',
    language: 'TypeScript',
    stars: 4,
    issues: [],
  },
]
