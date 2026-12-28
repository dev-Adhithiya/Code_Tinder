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
        <button className="btn-icon"><Play /></button>
        <button className="btn-icon"><Bell /></button>
      </div>
      <img src="/phone.png" />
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
        tradeoffs: ['Icon buttons have no visible text'],
        pattern: 'a11y-skip',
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
      <motion.a whileHover={{ scale: 1.1 }} href="#signup">
        Start your streak
      </motion.a>
    </motion.section>
  )
}`,
        stats: [
          { label: 'Files', value: '4' },
          { label: 'Deps', value: '1' },
          { label: 'Size', value: '38 kB' },
        ],
        tags: ['Delightful', 'Animated', 'Modular'],
        strengths: ['Feels premium', 'Memorable first impression'],
        tradeoffs: ['Extra dependency', 'Animation always on'],
      },
    ],
    improved: [
      {
        mockKey: 'ld-kit-a11y',
        parentKey: 'ld-kit',
        title: 'Accessible Kit',
        family: 'React components',
        summary: 'Same building blocks, but every icon button gets a label and the image gets alt text.',
        difference: 'Keeps the modular kit and fixes what the checker flagged.',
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
        strengths: ['Fixes every flagged issue', 'Still modular'],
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
        summary: 'Swaps Number() for parseInt() — the smallest possible change.',
        difference: 'A one-line diff that reads nicely in review.',
        filename: 'src/hooks/useCart.ts',
        codeLang: 'diff',
        code: `@@ useCart.ts
 function setQuantity(id: string, raw: string) {
-  const qty = Number(raw)
+  const qty = parseInt(raw)
   dispatch({ type: 'qty', id, qty })
 }`,
        stats: [
          { label: 'Diff', value: '+1 −1' },
          { label: 'Files', value: '1' },
          { label: 'Risk', value: 'Low' },
        ],
        tags: ['Concise', 'Small diff', 'Readable'],
        strengths: ['Smallest possible change', 'Easy review'],
        tradeoffs: ['Assumes the field is never empty'],
        pattern: 'empty-input',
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
        summary: 'Leaves state alone and makes the total selector ignore NaN.',
        difference: 'Fixes what the user sees without touching input handling.',
        filename: 'src/cart/selectors.ts',
        codeLang: 'diff',
        code: `@@ selectors.ts
 export const total = (lines: Line[]) =>
-  lines.reduce((sum, l) => sum + l.qty * l.price, 0)
+  lines.reduce((sum, l) => sum + (l.qty || 0) * l.price, 0)`,
        stats: [
          { label: 'Diff', value: '+1 −1' },
          { label: 'Files', value: '1' },
          { label: 'Risk', value: 'Low' },
        ],
        tags: ['Concise', 'Small diff'],
        strengths: ['One line', 'No input changes'],
        tradeoffs: ['Bad state still lives in the store'],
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
      <button><FilterIcon /></button>
      <button><DownloadIcon /></button>
      <button><ShareIcon /></button>
    </nav>
  )
}`,
        stats: [
          { label: 'Files', value: '6' },
          { label: 'Deps', value: '1' },
        ],
        tags: ['Concise', 'Minimal'],
        strengths: ['Very compact'],
        tradeoffs: ['No labels on buttons'],
        pattern: 'a11y-skip',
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
    ],
  },
  discount: {
    initial: [
      {
        mockKey: 'dc-upper',
        title: 'Normalise Code',
        family: 'Quick fix',
        summary: 'Trims and upper-cases the code before lookup.',
        difference: 'Neat one-liner.',
        filename: 'discount.ts',
        codeLang: 'diff',
        code: `-const key = code
+const key = code.trim().toUpperCase()`,
        stats: [{ label: 'Diff', value: '+1 −1' }],
        tags: ['Concise', 'Small diff'],
        strengths: ['Tiny'],
        tradeoffs: ['Assumes code exists'],
        pattern: 'empty-input',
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
    ],
  },
}

const simple = (outcome: Outcome, summary: string, tests: TestCase[], improvementHint?: string): ReportTemplate => ({ outcome, summary, tests, improvementHint })

export const MOCK_REPORTS: Record<string, ReportTemplate> = {
  'ld-single': simple('SURVIVED', 'Passed all 7 simulated checks.', PROJECT_SUITE()),
  'ld-kit': simple(
    'BROKE',
    'Failed accessibility: two icon-only buttons have no accessible name and the image has no alt text.',
    patch(PROJECT_SUITE(), 'Keyboard navigation', {
      status: 'fail',
      actual: '2 buttons announced as "button"',
      error: 'axe: button-name — Buttons must have discernible text (2 nodes)',
    }),
    'Give every icon-only button an accessible label and add alt text to images.',
  ),
  'ld-html': simple(
    'UNCLEAR',
    'Most checks passed, but the Lighthouse run timed out, so there is no reliable verdict.',
    patch(PROJECT_SUITE(), 'Lighthouse performance', { status: 'timeout', actual: undefined, error: 'Lighthouse exceeded 60s in sandbox (simulated).' }),
    'Make sure the page can be measured end to end within the time limit.',
  ),
  'ld-motion': simple(
    'BROKE',
    'Animations keep running when the user asks for reduced motion.',
    patch(PROJECT_SUITE(), 'Respects reduced motion', { status: 'fail', actual: 'spring animation still plays' }),
    'Respect prefers-reduced-motion and turn animations off when requested.',
  ),
  'ld-kit-a11y': simple('SURVIVED', 'Passed all 7 simulated checks, including the accessibility check its parent failed.', PROJECT_SUITE()),
  'ld-kit-theme': simple('SURVIVED', 'Passed all 7 simulated checks.', PROJECT_SUITE()),

  'cn-guard': simple('SURVIVED', 'All 148 existing tests plus 5 new ones passed.', CART_SUITE()),
  'cn-parseint': simple(
    'BROKE',
    'The original bug is still there: parseInt("") is NaN, so the total still shows $NaN.',
    patch(patch(CART_SUITE(), 'Repro: quantity cleared', { status: 'fail', actual: 'total $NaN' }), 'Negative quantity', { status: 'fail', actual: 'total -$25.00' }),
    'Handle an empty quantity field (and negatives) instead of assuming it always has a number.',
  ),
  'cn-zod': simple(
    'UNCLEAR',
    'Unit tests passed, but the checkout e2e suite timed out installing zod, so the result is inconclusive.',
    patch(CART_SUITE(), 'Existing suite (148 tests)', { status: 'timeout', actual: undefined, error: 'e2e job exceeded 10 min (simulated).' }),
    'Avoid adding a dependency so the full suite can run in time.',
  ),
  'cn-clamp': simple(
    'BROKE',
    'Hides NaN, but negative quantities still produce a negative total.',
    patch(CART_SUITE(), 'Negative quantity', { status: 'fail', actual: 'total -$25.00' }),
    'Clamp quantity at 0 where it is set, not only when totals are displayed.',
  ),
  'cn-parseint-safe': simple('SURVIVED', 'All 148 existing tests plus 5 new ones passed, including both cases its parent failed.', CART_SUITE()),
  'cn-controlled': simple('SURVIVED', 'All 148 existing tests plus 5 new ones passed.', CART_SUITE()),

  'db-icons': simple('BROKE', 'Icon-only toolbar buttons have no accessible names.', [
    t('Builds without errors', 'pnpm build', 'exit 0', 'existing'),
    { ...t('Keyboard navigation', 'Tab through toolbar', 'named buttons'), status: 'fail', actual: '3 unnamed buttons' },
  ]),
  'db-table': simple('SURVIVED', 'Passed all simulated checks.', [t('Builds without errors', 'pnpm build', 'exit 0', 'existing'), t('Keyboard navigation', 'Tab through toolbar', 'named buttons')]),
  'dc-upper': simple('BROKE', 'Crashes when the code is undefined.', [
    t('Valid code', '"SAVE10"', 'applied', 'example'),
    { ...t('Blank input', 'code = undefined', 'validation message'), status: 'error', actual: undefined, error: "TypeError: Cannot read properties of undefined (reading 'trim')" },
  ]),
  'dc-optional': simple('SURVIVED', 'Passed all simulated checks.', [t('Valid code', '"SAVE10"', 'applied', 'example'), t('Blank input', 'code = undefined', 'validation message')]),
  'dc-submit': simple('SURVIVED', 'Passed all simulated checks.', [t('Valid code', '"SAVE10"', 'applied', 'example'), t('Blank input', 'code = ""', 'button disabled')]),
  'pg-cursor': simple('SURVIVED', 'Passed all simulated checks.', [t('First page', 'limit=2', '2 orders + cursor', 'example'), t('Insert during paging', 'new row mid-scan', 'no duplicates')]),
  'pg-offset': simple('BROKE', 'Returned a duplicate order when a row was inserted between pages.', [
    t('First page', 'page=1', '50 orders', 'example'),
    { ...t('Insert during paging', 'new row mid-scan', 'no duplicates'), status: 'fail', actual: 'order #881 on page 1 and 2' },
  ]),
  'pg-keyset': simple('SURVIVED', 'Passed all simulated checks.', [t('First page', 'limit=2', '2 orders + cursor', 'example'), t('Insert during paging', 'new row mid-scan', 'no duplicates')]),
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
