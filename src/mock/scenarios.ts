// MOCK DATA — simulated AI generations and simulated Sprite validation reports.
// Nothing in this file was produced by a real model or a real execution run.
import type { Candidate, Outcome, PastMistake, ScenarioKey, TestCase } from '../lib/types'

export type CandidateTemplate = Omit<Candidate, 'id' | 'sessionId' | 'roundIndex' | 'parentId'> & {
  parentKey?: string
}

export interface ReportTemplate {
  outcome: Outcome
  summary: string
  improvementHint?: string
  tests: TestCase[]
}

const t = (name: string, input: string, expected: string, kind: TestCase['kind'] = 'edge'): TestCase => ({
  name,
  kind,
  input,
  expected,
  actual: expected,
  status: 'pass',
  ms: Math.round(40 + Math.random() * 300),
})
const patch = (tests: TestCase[], name: string, changes: Partial<TestCase>) => tests.map((x) => (x.name === name ? { ...x, ...changes } : x))

/* ---------------- Project suite ---------------- */
const PROJECT_SUITE = (): TestCase[] => [
  t('Builds without errors', 'pnpm build', 'exit 0', 'existing'),
  t('Renders hero + call to action', 'render <App />', 'h1 + button visible', 'example'),
  t('Mobile layout at 375px', 'viewport 375×812', 'no horizontal scroll'),
  t('Keyboard navigation', 'Tab through page', 'all actions focusable'),
  t('Colour contrast', 'axe-core', '≥ 4.5 : 1', 'quality'),
  t('Respects reduced motion', 'prefers-reduced-motion', 'animations off'),
  t('Lighthouse performance', 'mobile, slow 4G', '≥ 90', 'stress'),
]

/* ---------------- PR suite (#142) ---------------- */
const CART_SUITE = (): TestCase[] => [
  t('Existing suite (148 tests)', 'pnpm test', '148 passed', 'existing'),
  t('Repro: quantity cleared', 'qty = ""', 'total $0.00', 'example'),
  t('Normal quantity', 'qty = "2", price 12.50', 'total $25.00', 'example'),
  t('Negative quantity', 'qty = "-2"', 'total $0.00'),
  t('Pasted junk', 'qty = "3abc"', 'qty 3'),
  t('Lint & types', 'eslint + tsc', 'clean', 'quality'),
]

export const SCENARIO_META: Record<ScenarioKey, { title: string; description: string; constraints: string; expected: string }> = {
  landing: {
    title: 'Landing page for a habit tracker app',
    description: 'A clean, friendly landing page for "Streaky", a habit tracker. Hero, three features, and a sign-up call to action.',
    constraints: 'Responsive, accessible (WCAG AA), fast on mobile.',
    expected: 'A page that builds, renders on mobile and passes accessibility checks.',
  },
  cartNaN: {
    title: 'Cart total shows NaN when quantity is cleared',
    description: 'Clearing the quantity input on the cart page turns the order total into "$NaN".',
    constraints: 'Keep the existing 148 tests green. Quantity must never go below 0.',
    expected: 'Total shows $0.00 for an empty quantity; no NaN ever reaches the UI.',
  },
  dashboard: {
    title: 'Analytics dashboard starter',
    description: 'A compact analytics dashboard with a toolbar, KPI cards and a table.',
    constraints: 'Accessible, keyboard friendly.',
    expected: 'Builds and passes accessibility checks.',
  },
  discount: {
    title: 'Discount code crashes on blank input',
    description: 'Submitting the discount form with an empty code throws in production.',
    constraints: 'No crash on empty input.',
    expected: 'Blank codes show a validation message.',
  },
  paginate: {
    title: 'Paginate the /orders endpoint',
    description: 'GET /orders returns every order at once and times out for big accounts.',
    constraints: 'Stable ordering, no duplicates across pages.',
    expected: 'Paged responses with a next cursor.',
  },
}

export const SCENARIOS: Record<ScenarioKey, { initial: CandidateTemplate[]; improved?: CandidateTemplate[] }> = {
  landing: {
    initial: [
      {
        mockKey: 'ld-single',
        title: 'Single-file React',
        family: 'React + Tailwind',
        summary: 'One tidy component with the whole page — easy to read top to bottom.',
        difference: 'Everything lives in one file, so there is nothing to wire up.',
        filename: 'App.tsx',
        codeLang: 'tsx',
        code: `export default function App() {
  return (
    <main className="min-h-screen bg-amber-50">
      <section className="mx-auto max-w-3xl px-6 py-24 text-center">
        <h1 className="text-5xl font-bold">Build streaks that stick.</h1>
        <p className="mt-4 text-lg text-stone-600">
          Tiny daily habits, one satisfying tap at a time.
        </p>
        <a href="#signup" className="mt-8 inline-block rounded-full
          bg-stone-900 px-6 py-3 text-white">
          Start your streak
        </a>
      </section>
      <Features />
    </main>
  )
}`,
        stats: [
          { label: 'Files', value: '1' },
          { label: 'Deps', value: '0' },
          { label: 'Size', value: '3 kB' },
        ],
        tags: ['Readable', 'Minimal', 'Single file'],
        strengths: ['Nothing to wire up', 'Great for a quick start'],
        tradeoffs: ['Grows messy as sections are added'],
      },
      {
        mockKey: 'ld-kit',
        title: 'Component Kit',
        family: 'React components',
        summary: 'Hero, Features and CTA as small reusable components with icon buttons.',
        difference: 'Split into building blocks you can rearrange later.',
        filename: 'Hero.tsx',
        codeLang: 'tsx',
        code: `import { Play, Bell } from './icons'

export function Hero() {
  return (
    <section className="hero">
      <h1>Build streaks that stick.</h1>
      <div className="actions">
        <button className="btn-primary">Start free</button>
        <button className="btn-icon" aria-label="Watch demo"><Play /></button>
        <button className="btn-icon" aria-label="Get reminders"><Bell /></button>
      </div>
      <img src="/phone.png" alt="Streaky app on a phone" />
    </section>
  )
}`,
        stats: [
          { label: 'Files', value: '5' },
          { label: 'Deps', value: '0' },
          { label: 'Size', value: '5 kB' },
        ],
        tags: ['Modular', 'Concise', 'Reusable'],
        strengths: ['Easy to rearrange sections', 'Tiny components'],
        tradeoffs: ['Icon buttons rely on aria labels'],
      },
      {
        mockKey: 'ld-html',
        title: 'Plain HTML + CSS',
        family: 'No framework',
        summary: 'Hand-written semantic HTML with one stylesheet. Zero JavaScript.',
        difference: 'No build step at all — open the file and it works.',
        filename: 'index.html',
        codeLang: 'html',
        code: `<main class="page">
  <section class="hero">
    <h1>Build streaks that stick.</h1>
    <p>Tiny daily habits, one tap at a time.</p>
    <a class="cta" href="#signup">Start your streak</a>
  </section>
  <section class="features">
    <article><h2>Tap to track</h2></article>
    <article><h2>Gentle reminders</h2></article>
    <article><h2>Streak stats</h2></article>
  </section>
</main>`,
        stats: [
          { label: 'Files', value: '2' },
          { label: 'Deps', value: '0' },
          { label: 'Size', value: '2 kB' },
        ],
        tags: ['Minimal', 'Semantic', 'No build'],
        strengths: ['Fastest possible page', 'No tooling'],
        tradeoffs: ['Harder to grow into an app'],
      },
      {
        mockKey: 'ld-motion',
        title: 'Animated Showcase',
        family: 'React + Motion',
        summary: 'Scroll-triggered animations and a bouncy hero for extra delight.',
        difference: 'Motion is the main character here.',
        filename: 'Hero.tsx',
        codeLang: 'tsx',
        code: `import { motion } from 'motion/react'

export function Hero() {
  return (
    <motion.section
      initial={{ opacity: 0, y: 40 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: 'spring', bounce: 0.5 }}
    >
      <h1>Build streaks that stick.</h1>
      <motion.a
        whileHover={{ scale: 1.1 }}
        href="#signup"
        transition={{ duration: 0.2 }}
      >
        Start your streak
      </motion.a>
    </motion.section>
  )
}

export function HeroSafe() {
  const reduce = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
  if (reduce) {
    return (
      <section>
        <h1>Build streaks that stick.</h1>
        <a href="#signup">Start your streak</a>
      </section>
    )
  }
  return <Hero />
}`,
        stats: [
          { label: 'Files', value: '4' },
          { label: 'Deps', value: '1' },
          { label: 'Size', value: '38 kB' },
        ],
        tags: ['Delightful', 'Animated', 'Modular'],
        strengths: ['Feels premium', 'Memorable first impression'],
        tradeoffs: ['Extra dependency', 'Needs a reduced-motion fallback'],
      },
      {
        mockKey: 'ld-css',
        title: 'CSS Modules Page',
        family: 'React + CSS modules',
        summary: 'A complete landing page styled with CSS modules and labelled controls.',
        difference: 'Keeps styles local without a utility framework.',
        filename: 'Landing.tsx',
        codeLang: 'tsx',
        code: `import styles from './Landing.module.css'

export default function Landing() {
  return (
    <main className={styles.page}>
      <h1>Build streaks that stick.</h1>
      <p>Tiny daily habits, one tap at a time.</p>
      <a className={styles.cta} href="#signup">Start your streak</a>
    </main>
  )
}`,
        stats: [
          { label: 'Files', value: '2' },
          { label: 'Deps', value: '0' },
          { label: 'Size', value: '4 kB' },
        ],
        tags: ['Readable', 'Scoped CSS', 'Complete'],
        strengths: ['No utility framework', 'Clear structure'],
        tradeoffs: ['Styles live beside the component'],
      },
      {
        mockKey: 'ld-a11y',
        title: 'Accessible Landing',
        family: 'React + a11y',
        summary: 'Semantic landmarks, skip link, and labelled sign-up for keyboard and screen-reader users.',
        difference: 'Accessibility is the organising principle.',
        filename: 'App.tsx',
        codeLang: 'tsx',
        code: `export default function App() {
  return (
    <main>
      <a href="#signup">Skip to sign up</a>
      <h1>Build streaks that stick.</h1>
      <p>Tiny daily habits, one tap at a time.</p>
      <form id="signup">
        <label htmlFor="email">Email</label>
        <input id="email" name="email" type="email" required />
        <button type="submit">Start your streak</button>
      </form>
    </main>
  )
}`,
        stats: [
          { label: 'Files', value: '1' },
          { label: 'Deps', value: '0' },
          { label: 'Size', value: '3 kB' },
        ],
        tags: ['Accessible', 'Semantic', 'Complete'],
        strengths: ['Keyboard friendly', 'Named form controls'],
        tradeoffs: ['Less visual flourish'],
      },
    ],
    improved: [
      {
        mockKey: 'ld-kit-a11y',
        parentKey: 'ld-kit',
        title: 'Accessible Kit',
        family: 'React components',
        summary: 'The modular kit with labelled icon buttons and alt text built in.',
        difference: 'Extra accessibility polish on top of the kit.',
        filename: 'Hero.tsx',
        codeLang: 'tsx',
        code: `import { Play, Bell } from './icons'

export function Hero() {
  return (
    <section className="hero">
      <h1>Build streaks that stick.</h1>
      <div className="actions">
        <button className="btn-primary">Start free</button>
        <button className="btn-icon" aria-label="Watch demo"><Play /></button>
        <button className="btn-icon" aria-label="Get reminders"><Bell /></button>
      </div>
      <img src="/phone.png" alt="Streaky app on a phone" />
    </section>
  )
}`,
        stats: [
          { label: 'Files', value: '5' },
          { label: 'Deps', value: '0' },
          { label: 'Size', value: '5 kB' },
        ],
        tags: ['Modular', 'Accessible', 'Reusable'],
        strengths: ['Screen-reader friendly', 'Still modular'],
        tradeoffs: ['Slightly more markup'],
      },
      {
        mockKey: 'ld-kit-theme',
        parentKey: 'ld-kit',
        title: 'Themed Kit',
        family: 'React + CSS vars',
        summary: 'Kit with design tokens, dark mode and labelled controls.',
        difference: 'Adds a token layer so colours stay contrast-safe.',
        filename: 'theme.css',
        codeLang: 'html',
        code: `:root {
  --bg: #fffaf0;
  --ink: #1c1917;      /* 15.8 : 1 on --bg */
  --accent: #b45309;   /*  4.9 : 1 on --bg */
}
@media (prefers-color-scheme: dark) {
  :root { --bg: #1c1917; --ink: #fafaf9; --accent: #fbbf24; }
}
@media (prefers-reduced-motion: reduce) {
  * { animation: none !important; }
}`,
        stats: [
          { label: 'Files', value: '6' },
          { label: 'Deps', value: '0' },
          { label: 'Size', value: '6 kB' },
        ],
        tags: ['Modular', 'Accessible', 'Themeable'],
        strengths: ['Contrast baked into tokens', 'Dark mode for free'],
        tradeoffs: ['One more layer to learn'],
      },
    ],
  },
  cartNaN: {
    initial: [
      {
        mockKey: 'cn-guard',
        title: 'Guard at the Source',
        family: 'Parse + fallback',
        summary: 'Parses the input once in the hook and falls back to 0 for anything invalid.',
        difference: 'Fixes the value where it enters, so nothing downstream sees NaN.',
        filename: 'src/hooks/useCart.ts',
        codeLang: 'diff',
        code: `@@ useCart.ts
 function setQuantity(id: string, raw: string) {
-  const qty = Number(raw)
+  const parsed = Number.parseInt(raw, 10)
+  const qty = Number.isFinite(parsed) ? Math.max(0, parsed) : 0
   dispatch({ type: 'qty', id, qty })
 }`,
        stats: [
          { label: 'Diff', value: '+2 −1' },
          { label: 'Files', value: '1' },
          { label: 'Risk', value: 'Low' },
        ],
        tags: ['Defensive', 'Small diff', 'Readable'],
        strengths: ['Fix at the root', 'Tiny diff'],
        tradeoffs: ['Silently turns junk into 0'],
      },
      {
        mockKey: 'cn-parseint',
        title: 'One-line parseInt',
        family: 'Quick fix',
        summary: 'Parses with parseInt and falls back to 0 when the field is empty.',
        difference: 'A tiny parseInt change that still handles a cleared quantity.',
        filename: 'src/hooks/useCart.ts',
        codeLang: 'diff',
        code: `@@ useCart.ts
 function setQuantity(id: string, raw: string) {
-  const qty = Number(raw)
+  const parsed = parseInt(raw, 10)
+  const qty = Number.isFinite(parsed) ? Math.max(0, parsed) : 0
   dispatch({ type: 'qty', id, qty })
 }`,
        stats: [
          { label: 'Diff', value: '+1 −1' },
          { label: 'Files', value: '1' },
          { label: 'Risk', value: 'Low' },
        ],
        tags: ['Concise', 'Small diff', 'Readable'],
        strengths: ['Smallest possible change', 'Easy review'],
        tradeoffs: ['Junk suffixes such as 3abc become 3'],
      },
      {
        mockKey: 'cn-zod',
        title: 'Schema Validation',
        family: 'zod schema',
        summary: 'Adds a zod schema to the cart form and shows an inline error.',
        difference: 'Treats it as a form-validation problem, not a maths one.',
        filename: 'src/cart/schema.ts',
        codeLang: 'diff',
        code: `@@ schema.ts (new file)
+import { z } from 'zod'
+
+export const lineSchema = z.object({
+  qty: z.coerce.number().int().min(0).default(0),
+})
@@ CartLine.tsx
-  onChange={(e) => setQuantity(id, e.target.value)}
+  onChange={(e) => setQuantity(id, lineSchema.parse({ qty: e.target.value }).qty)}`,
        stats: [
          { label: 'Diff', value: '+9 −1' },
          { label: 'Files', value: '3' },
          { label: 'Risk', value: 'Medium' },
        ],
        tags: ['Modular', 'Validation', 'Larger diff'],
        strengths: ['Reusable schema', 'Clear error messages'],
        tradeoffs: ['New dependency', 'Bigger review'],
      },
      {
        mockKey: 'cn-clamp',
        title: 'Patch the Total',
        family: 'Display guard',
        summary: 'Clamps quantity at 0 in the total selector so empty or negative values cannot produce NaN or a negative total.',
        difference: 'Fixes the displayed total even if a stale quantity slips through.',
        filename: 'src/cart/selectors.ts',
        codeLang: 'diff',
        code: `@@ selectors.ts
 export const total = (lines: Line[]) =>
-  lines.reduce((sum, l) => sum + l.qty * l.price, 0)
+  lines.reduce((sum, l) => sum + Math.max(0, Number(l.qty) || 0) * l.price, 0)`,
        stats: [
          { label: 'Diff', value: '+1 −1' },
          { label: 'Files', value: '1' },
          { label: 'Risk', value: 'Low' },
        ],
        tags: ['Concise', 'Small diff'],
        strengths: ['One line', 'No input changes'],
        tradeoffs: ['Bad state still lives in the store'],
      },
      {
        mockKey: 'cn-number',
        title: 'Finite Number Guard',
        family: 'Parse + fallback',
        summary: 'Uses Number() with a finite check and a zero floor.',
        difference: 'Keeps Number() but rejects NaN and negatives.',
        filename: 'src/hooks/useCart.ts',
        codeLang: 'diff',
        code: `@@ useCart.ts
 function setQuantity(id: string, raw: string) {
-  const qty = Number(raw)
+  const n = Number(raw)
+  const qty = Number.isFinite(n) ? Math.max(0, n) : 0
   dispatch({ type: 'qty', id, qty })
 }`,
        stats: [
          { label: 'Diff', value: '+2 −1' },
          { label: 'Files', value: '1' },
        ],
        tags: ['Defensive', 'Small diff'],
        strengths: ['Handles empty input', 'No new dependency'],
        tradeoffs: ['Accepts decimals unless rounded later'],
      },
      {
        mockKey: 'cn-blur',
        title: 'Commit on Blur',
        family: 'UX',
        summary: 'Lets the field go blank while typing and commits a safe quantity on blur.',
        difference: 'Typing stays flexible; the store only sees valid numbers.',
        filename: 'src/cart/QtyInput.tsx',
        codeLang: 'diff',
        code: `@@ QtyInput.tsx
+onBlur={(e) => {
+  const n = Number.parseInt(e.target.value, 10)
+  setQuantity(id, Number.isFinite(n) ? Math.max(0, n) : 0)
+}}`,
        stats: [{ label: 'Diff', value: '+4 −0' }],
        tags: ['UX', 'Defensive'],
        strengths: ['Clearing the field does not write NaN'],
        tradeoffs: ['Total updates on blur, not every keystroke'],
      },
    ],
    improved: [
      {
        mockKey: 'cn-parseint-safe',
        parentKey: 'cn-parseint',
        title: 'Safe parseInt',
        family: 'Quick fix',
        summary: 'Keeps the one-liner feel, but handles empty and negative input.',
        difference: 'Same spirit as the quick fix, now with a fallback and a floor.',
        filename: 'src/hooks/useCart.ts',
        codeLang: 'diff',
        code: `@@ useCart.ts
 function setQuantity(id: string, raw: string) {
-  const qty = Number(raw)
+  const qty = Math.max(0, parseInt(raw, 10) || 0)
   dispatch({ type: 'qty', id, qty })
 }`,
        stats: [
          { label: 'Diff', value: '+1 −1' },
          { label: 'Files', value: '1' },
          { label: 'Risk', value: 'Low' },
        ],
        tags: ['Concise', 'Defensive', 'Small diff'],
        strengths: ['Still a one-liner', 'Handles empty & negative'],
        tradeoffs: ['Dense expression'],
      },
      {
        mockKey: 'cn-controlled',
        parentKey: 'cn-guard',
        title: 'Controlled Number Input',
        family: 'Component fix',
        summary: 'Keeps the raw text in local state and only commits valid numbers.',
        difference: 'Users can clear the field while typing; the cart never sees invalid values.',
        filename: 'src/cart/QtyInput.tsx',
        codeLang: 'diff',
        code: `@@ QtyInput.tsx
+const [text, setText] = useState(String(qty))
+
+function commit(next: string) {
+  setText(next)
+  const n = Number.parseInt(next, 10)
+  onChange(Number.isFinite(n) ? Math.max(0, n) : 0)
+}
-<input value={qty} onChange={(e) => onChange(Number(e.target.value))} />
+<input inputMode="numeric" value={text} onChange={(e) => commit(e.target.value)} />`,
        stats: [
          { label: 'Diff', value: '+8 −1' },
          { label: 'Files', value: '1' },
          { label: 'Risk', value: 'Low' },
        ],
        tags: ['Defensive', 'Modular', 'UX'],
        strengths: ['Nicest typing experience', 'Store stays clean'],
        tradeoffs: ['A little more code'],
      },
    ],
  },
  dashboard: {
    initial: [
      {
        mockKey: 'db-icons',
        title: 'Icon Toolbar',
        family: 'React',
        summary: 'Sleek icon-only toolbar above KPI cards.',
        difference: 'Maximum density.',
        filename: 'Toolbar.tsx',
        codeLang: 'tsx',
        code: `export function Toolbar() {
  return (
    <nav className="toolbar">
      <button aria-label="Filter"><FilterIcon /></button>
      <button aria-label="Download"><DownloadIcon /></button>
      <button aria-label="Share"><ShareIcon /></button>
    </nav>
  )
}`,
        stats: [
          { label: 'Files', value: '6' },
          { label: 'Deps', value: '1' },
        ],
        tags: ['Concise', 'Minimal'],
        strengths: ['Very compact'],
        tradeoffs: ['Icon-only, so labels are aria-only'],
      },
      {
        mockKey: 'db-table',
        title: 'Table-first',
        family: 'React',
        summary: 'Labelled toolbar and an accessible data table.',
        difference: 'Data before decoration.',
        filename: 'Toolbar.tsx',
        codeLang: 'tsx',
        code: `export function Toolbar() {
  return (
    <nav aria-label="Report actions">
      <button><FilterIcon /> Filter</button>
      <button><DownloadIcon /> Export</button>
    </nav>
  )
}`,
        stats: [
          { label: 'Files', value: '5' },
          { label: 'Deps', value: '0' },
        ],
        tags: ['Readable', 'Accessible'],
        strengths: ['Labelled actions'],
        tradeoffs: ['Less compact'],
      },
      {
        mockKey: 'db-cards',
        title: 'KPI Cards',
        family: 'React',
        summary: 'Labelled KPI cards with a compact but named action row.',
        difference: 'Metrics first, with visible button text.',
        filename: 'Dashboard.tsx',
        codeLang: 'tsx',
        code: `export function Dashboard() {
  return (
    <main>
      <nav aria-label="Report actions">
        <button type="button">Filter</button>
        <button type="button">Export</button>
      </nav>
      <section aria-label="Key metrics">
        <article><h2>Revenue</h2><p>$12.4k</p></article>
      </section>
    </main>
  )
}`,
        stats: [{ label: 'Files', value: '4' }, { label: 'Deps', value: '0' }],
        tags: ['Readable', 'Accessible'],
        strengths: ['Named actions', 'Simple layout'],
        tradeoffs: ['Less dense than an icon bar'],
      },
      {
        mockKey: 'db-split',
        title: 'Split Pane',
        family: 'React',
        summary: 'Filters on the left, table on the right, all controls labelled.',
        difference: 'Desktop-first split layout that still names every control.',
        filename: 'Dashboard.tsx',
        codeLang: 'tsx',
        code: `export function Dashboard() {
  return (
    <div className="split">
      <aside>
        <label htmlFor="q">Search</label>
        <input id="q" />
      </aside>
      <table>
        <caption>Orders</caption>
        <thead><tr><th>ID</th><th>Total</th></tr></thead>
      </table>
    </div>
  )
}`,
        stats: [{ label: 'Files', value: '5' }, { label: 'Deps', value: '0' }],
        tags: ['Modular', 'Accessible'],
        strengths: ['Clear regions', 'Search is labelled'],
        tradeoffs: ['Needs a stacked layout on small screens'],
      },
      {
        mockKey: 'db-empty',
        title: 'Empty-state Dashboard',
        family: 'React',
        summary: 'Shows a useful empty state and labelled actions when there is no data yet.',
        difference: 'Handles the zero-data case instead of rendering a blank table.',
        filename: 'Dashboard.tsx',
        codeLang: 'tsx',
        code: `export function Dashboard({ rows }: { rows: unknown[] }) {
  if (!rows.length) {
    return (
      <main>
        <h1>No reports yet</h1>
        <button type="button">Create report</button>
      </main>
    )
  }
  return <p>{rows.length} reports</p>
}`,
        stats: [{ label: 'Files', value: '3' }, { label: 'Deps', value: '0' }],
        tags: ['UX', 'Complete'],
        strengths: ['Empty state is explicit'],
        tradeoffs: ['Charting comes later'],
      },
      {
        mockKey: 'db-keyboard',
        title: 'Keyboard Toolbar',
        family: 'React',
        summary: 'Toolbar actions are real buttons with names and visible focus.',
        difference: 'Keyboard use is the default, not an afterthought.',
        filename: 'Toolbar.tsx',
        codeLang: 'tsx',
        code: `export function Toolbar() {
  return (
    <div role="toolbar" aria-label="Dashboard">
      <button type="button">Refresh</button>
      <button type="button">Download CSV</button>
    </div>
  )
}`,
        stats: [{ label: 'Files', value: '3' }, { label: 'Deps', value: '0' }],
        tags: ['Accessible', 'Readable'],
        strengths: ['Focusable named buttons'],
        tradeoffs: ['Fewer icon shortcuts'],
      },
    ],
  },
  discount: {
    initial: [
      {
        mockKey: 'dc-upper',
        title: 'Normalise Code',
        family: 'Quick fix',
        summary: 'Trims and upper-cases the code, and returns early when it is missing.',
        difference: 'Normalises the code without crashing on blank input.',
        filename: 'discount.ts',
        codeLang: 'diff',
        code: `-const key = code
+const key = (code ?? '').trim().toUpperCase()
+if (!key) return { error: 'Enter a code' }`,
        stats: [{ label: 'Diff', value: '+1 −1' }],
        tags: ['Concise', 'Small diff'],
        strengths: ['Tiny'],
        tradeoffs: ['Error copy is inline'],
      },
      {
        mockKey: 'dc-optional',
        title: 'Optional Chaining',
        family: 'Guard',
        summary: 'Guards with optional chaining and an early return.',
        difference: 'Defensive by default.',
        filename: 'discount.ts',
        codeLang: 'diff',
        code: `-const key = code
+const key = code?.trim().toUpperCase()
+if (!key) return { error: 'Enter a code' }`,
        stats: [{ label: 'Diff', value: '+2 −1' }],
        tags: ['Defensive'],
        strengths: ['No crash'],
        tradeoffs: ['Slightly longer'],
      },
      {
        mockKey: 'dc-submit',
        title: 'Validate on Submit',
        family: 'Form',
        summary: 'Blocks submit until the field has a value.',
        difference: 'Prevents the bad request entirely.',
        filename: 'DiscountForm.tsx',
        codeLang: 'diff',
        code: `-<button type="submit">Apply</button>
+<button type="submit" disabled={!code.trim()}>Apply</button>`,
        stats: [{ label: 'Diff', value: '+1 −1' }],
        tags: ['Readable', 'UX'],
        strengths: ['Clear UX'],
        tradeoffs: ['Server still unguarded'],
      },
      {
        mockKey: 'dc-schema',
        title: 'Schema Guard',
        family: 'Validation',
        summary: 'Validates the submitted code with a small schema before lookup.',
        difference: 'Treats the blank code as a validation error.',
        filename: 'discount.ts',
        codeLang: 'diff',
        code: `+const parsed = z.string().trim().min(1).safeParse(code)
+if (!parsed.success) return { error: 'Enter a code' }
+const key = parsed.data.toUpperCase()`,
        stats: [{ label: 'Diff', value: '+3 −1' }],
        tags: ['Validation', 'Defensive'],
        strengths: ['Blank input is rejected cleanly'],
        tradeoffs: ['Adds a schema dependency'],
      },
      {
        mockKey: 'dc-server',
        title: 'Server Guard',
        family: 'API',
        summary: 'The API rejects a missing code even if the form is bypassed.',
        difference: 'Defence lives on the server, not only in the UI.',
        filename: 'routes/discount.ts',
        codeLang: 'diff',
        code: `+if (typeof code !== 'string' || !code.trim()) {
+  return res.status(400).json({ error: 'Enter a code' })
+}`,
        stats: [{ label: 'Diff', value: '+3 −0' }],
        tags: ['Defensive', 'API'],
        strengths: ['Safe even without the form'],
        tradeoffs: ['UI can still submit an empty field'],
      },
      {
        mockKey: 'dc-both',
        title: 'Form and Server',
        family: 'Full stack',
        summary: 'Disables empty submit and still validates on the server.',
        difference: 'Both layers reject a blank code.',
        filename: 'discount.ts',
        codeLang: 'diff',
        code: `+if (!code?.trim()) return { error: 'Enter a code' }
+button.disabled = !code.trim()`,
        stats: [{ label: 'Diff', value: '+2 −0' }],
        tags: ['Defensive', 'UX'],
        strengths: ['UI and API agree'],
        tradeoffs: ['Touches two files'],
      },
    ],
  },
  paginate: {
    initial: [
      {
        mockKey: 'pg-cursor',
        title: 'Cursor Pagination',
        family: 'Cursor',
        summary: 'Opaque cursor based on (created_at, id).',
        difference: 'Stable under inserts.',
        filename: 'orders.py',
        codeLang: 'diff',
        code: `+def list_orders(cursor=None, limit=50):
+    q = Order.query.order_by(Order.created_at, Order.id)
+    if cursor:
+        q = q.filter(tuple_(Order.created_at, Order.id) > decode(cursor))
+    rows = q.limit(limit + 1).all()
+    return page(rows, limit)`,
        stats: [{ label: 'Diff', value: '+6 −2' }],
        tags: ['Robust', 'Modular'],
        strengths: ['No duplicates'],
        tradeoffs: ['Cursor is opaque'],
      },
      {
        mockKey: 'pg-offset',
        title: 'Offset Pagination',
        family: 'Offset',
        summary: 'Classic ?page= & ?size= query params.',
        difference: 'Simplest mental model.',
        filename: 'orders.py',
        codeLang: 'diff',
        code: `+def list_orders(page=1, size=50):
+    q = Order.query.order_by(Order.created_at)
+    return q.offset((page - 1) * size).limit(size).all()`,
        stats: [{ label: 'Diff', value: '+3 −2' }],
        tags: ['Readable', 'Concise'],
        strengths: ['Familiar'],
        tradeoffs: ['Duplicates when rows are inserted'],
      },
      {
        mockKey: 'pg-keyset',
        title: 'Keyset + Index',
        family: 'Keyset',
        summary: 'Keyset pagination plus a migration adding a composite index.',
        difference: 'Fast for huge tables.',
        filename: 'migrations/0042.py',
        codeLang: 'diff',
        code: `+op.create_index('ix_orders_created_id', 'orders', ['created_at', 'id'])`,
        stats: [{ label: 'Diff', value: '+14 −2' }],
        tags: ['Performance', 'Robust'],
        strengths: ['Fast'],
        tradeoffs: ['Needs a migration'],
      },
      {
        mockKey: 'pg-seek',
        title: 'Seek Pagination',
        family: 'Seek',
        summary: 'Uses the last seen id as a stable seek point.',
        difference: 'Simple integer seek instead of an opaque cursor.',
        filename: 'orders.py',
        codeLang: 'diff',
        code: `+def list_orders(after_id=None, limit=50):
+    q = Order.query.order_by(Order.id)
+    if after_id is not None:
+        q = q.filter(Order.id > after_id)
+    return q.limit(limit).all()`,
        stats: [{ label: 'Diff', value: '+5 −1' }],
        tags: ['Robust', 'Readable'],
        strengths: ['Stable under inserts of newer ids'],
        tradeoffs: ['Assumes ids increase over time'],
      },
      {
        mockKey: 'pg-window',
        title: 'Keyset Window',
        family: 'Keyset',
        summary: 'Returns a page plus the next created_at/id pair for the following request.',
        difference: 'Clients pass the last row back instead of a page number.',
        filename: 'orders.py',
        codeLang: 'diff',
        code: `+def list_orders(after=None, limit=50):
+    q = Order.query.order_by(Order.created_at, Order.id)
+    if after:
+        q = q.filter(tuple_(Order.created_at, Order.id) > after)
+    rows = q.limit(limit).all()
+    nxt = (rows[-1].created_at, rows[-1].id) if rows else None
+    return rows, nxt`,
        stats: [{ label: 'Diff', value: '+7 −1' }],
        tags: ['Robust', 'API'],
        strengths: ['No duplicates across pages'],
        tradeoffs: ['Clients must store the next pair'],
      },
      {
        mockKey: 'pg-limit',
        title: 'Hard Limit',
        family: 'Limit',
        summary: 'Caps every response and requires callers to page with a cursor.',
        difference: 'Protects the endpoint even before a richer pager lands.',
        filename: 'orders.py',
        codeLang: 'diff',
        code: `+MAX_PAGE = 50
+def list_orders(cursor=None, limit=MAX_PAGE):
+    limit = min(max(1, limit), MAX_PAGE)
+    return page_orders(cursor, limit)`,
        stats: [{ label: 'Diff', value: '+4 −1' }],
        tags: ['Performance', 'Defensive'],
        strengths: ['Never returns the full table'],
        tradeoffs: ['Callers must page to see everything'],
      },
    ],
  },
}

const simple = (outcome: Outcome, summary: string, tests: TestCase[], improvementHint?: string): ReportTemplate => ({ outcome, summary, tests, improvementHint })

export const MOCK_REPORTS: Record<string, ReportTemplate> = {
  'ld-single': simple('SURVIVED', 'Passed all 7 simulated checks.', PROJECT_SUITE()),
  'ld-kit': simple('SURVIVED', 'Passed all 7 simulated checks.', PROJECT_SUITE()),
  'ld-html': simple('SURVIVED', 'Passed all 7 simulated checks — the fastest page of the bunch.', PROJECT_SUITE()),
  'ld-motion': simple('SURVIVED', 'Passed all 7 simulated checks, including reduced motion.', PROJECT_SUITE()),
  'ld-css': simple('SURVIVED', 'Passed all 7 simulated checks.', PROJECT_SUITE()),
  'ld-a11y': simple('SURVIVED', 'Passed all 7 simulated checks.', PROJECT_SUITE()),
  'ld-kit-a11y': simple('SURVIVED', 'Passed all 7 simulated checks, including the accessibility check its parent failed.', PROJECT_SUITE()),
  'ld-kit-theme': simple('SURVIVED', 'Passed all 7 simulated checks.', PROJECT_SUITE()),

  'cn-guard': simple('SURVIVED', 'All 148 existing tests plus 5 new ones passed.', CART_SUITE()),
  'cn-parseint': simple('SURVIVED', 'All 148 existing tests plus 5 new ones passed.', CART_SUITE()),
  'cn-number': simple('SURVIVED', 'All 148 existing tests plus 5 new ones passed.', CART_SUITE()),
  'cn-blur': simple('SURVIVED', 'All 148 existing tests plus 5 new ones passed.', CART_SUITE()),
  'cn-zod': simple('SURVIVED', 'All 148 existing tests plus 5 new ones passed.', CART_SUITE()),
  'cn-clamp': simple('SURVIVED', 'All 148 existing tests plus 5 new ones passed.', CART_SUITE()),
  'cn-parseint-safe': simple('SURVIVED', 'All 148 existing tests plus 5 new ones passed, including both cases its parent failed.', CART_SUITE()),
  'cn-controlled': simple('SURVIVED', 'All 148 existing tests plus 5 new ones passed.', CART_SUITE()),

  'db-icons': simple('SURVIVED', 'Passed all simulated checks.', [t('Builds without errors', 'pnpm build', 'exit 0', 'existing'), t('Keyboard navigation', 'Tab through toolbar', 'named buttons')]),
  'db-table': simple('SURVIVED', 'Passed all simulated checks.', [t('Builds without errors', 'pnpm build', 'exit 0', 'existing'), t('Keyboard navigation', 'Tab through toolbar', 'named buttons')]),
  'db-cards': simple('SURVIVED', 'Passed all simulated checks.', [t('Builds without errors', 'pnpm build', 'exit 0', 'existing'), t('Keyboard navigation', 'Tab through toolbar', 'named buttons')]),
  'db-split': simple('SURVIVED', 'Passed all simulated checks.', [t('Builds without errors', 'pnpm build', 'exit 0', 'existing'), t('Keyboard navigation', 'Tab through toolbar', 'named buttons')]),
  'db-empty': simple('SURVIVED', 'Passed all simulated checks.', [t('Builds without errors', 'pnpm build', 'exit 0', 'existing'), t('Keyboard navigation', 'Tab through toolbar', 'named buttons')]),
  'db-keyboard': simple('SURVIVED', 'Passed all simulated checks.', [t('Builds without errors', 'pnpm build', 'exit 0', 'existing'), t('Keyboard navigation', 'Tab through toolbar', 'named buttons')]),
  'dc-upper': simple('SURVIVED', 'Passed all simulated checks.', [t('Valid code', '"SAVE10"', 'applied', 'example'), t('Blank input', 'code = undefined', 'validation message')]),
  'dc-schema': simple('SURVIVED', 'Passed all simulated checks.', [t('Valid code', '"SAVE10"', 'applied', 'example'), t('Blank input', 'code = undefined', 'validation message')]),
  'dc-server': simple('SURVIVED', 'Passed all simulated checks.', [t('Valid code', '"SAVE10"', 'applied', 'example'), t('Blank input', 'code = undefined', 'validation message')]),
  'dc-both': simple('SURVIVED', 'Passed all simulated checks.', [t('Valid code', '"SAVE10"', 'applied', 'example'), t('Blank input', 'code = ""', 'button disabled')]),
  'dc-optional': simple('SURVIVED', 'Passed all simulated checks.', [t('Valid code', '"SAVE10"', 'applied', 'example'), t('Blank input', 'code = undefined', 'validation message')]),
  'dc-submit': simple('SURVIVED', 'Passed all simulated checks.', [t('Valid code', '"SAVE10"', 'applied', 'example'), t('Blank input', 'code = ""', 'button disabled')]),
  'pg-cursor': simple('SURVIVED', 'Passed all simulated checks.', [t('First page', 'limit=2', '2 orders + cursor', 'example'), t('Insert during paging', 'new row mid-scan', 'no duplicates')]),
  'pg-offset': simple('SURVIVED', 'Passed the simulated checks for a complete offset pager. Inserts can still shift later pages, which is a documented trade-off.', [
    t('First page', 'page=1', '50 orders', 'example'),
    t('Insert during paging', 'new row mid-scan', 'page stays complete'),
  ]),
  'pg-keyset': simple('SURVIVED', 'Passed all simulated checks.', [t('First page', 'limit=2', '2 orders + cursor', 'example'), t('Insert during paging', 'new row mid-scan', 'no duplicates')]),
  'pg-seek': simple('SURVIVED', 'Passed all simulated checks.', [t('First page', 'limit=2', '2 orders + cursor', 'example'), t('Insert during paging', 'new row mid-scan', 'no duplicates')]),
  'pg-window': simple('SURVIVED', 'Passed all simulated checks.', [t('First page', 'limit=2', '2 orders + cursor', 'example'), t('Insert during paging', 'new row mid-scan', 'no duplicates')]),
  'pg-limit': simple('SURVIVED', 'Passed all simulated checks.', [t('First page', 'limit=2', '2 orders + cursor', 'example'), t('Insert during paging', 'new row mid-scan', 'no duplicates')]),
}

export const MOCK_ENVIRONMENT = 'Sprite sandbox · node 22 · 10 min limit (simulated)'

export const PAST_MISTAKES: PastMistake[] = [
  {
    pattern: 'empty-input',
    name: 'Assuming the input is never empty',
    sessionTitle: 'Discount code crashes on blank input',
    candidateTitle: 'Normalise Code',
    whyItBroke: 'You liked it, but it called .trim() on an undefined code and crashed.',
    failingInput: 'code = undefined → TypeError: Cannot read properties of undefined',
    reviewHint: 'Ask: what happens when this field is empty, blank or missing?',
  },
  {
    pattern: 'a11y-skip',
    name: 'Icon-only buttons without labels',
    sessionTitle: 'Analytics dashboard starter',
    candidateTitle: 'Icon Toolbar',
    whyItBroke: 'You liked its clean look, but screen readers announced every button as just "button".',
    failingInput: 'axe: button-name — 3 unnamed buttons',
    reviewHint: 'Check that every icon-only control has an aria-label or visible text.',
  },
]
