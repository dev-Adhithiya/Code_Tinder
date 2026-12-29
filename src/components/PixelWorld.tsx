// Decorative pixel-art scenery: sun, clouds, voxel ground, and click sparks.
import { useEffect, useState } from 'react'
import Mascot, { type Topic } from './Mascot'

const CLOUD_A = [
  '...........hhhhhh................',
  '........hhhwwwwwwwhh.............',
  '......hhwwwwwwwwwwwwwhh..........',
  '....hhwwwwwwwwwwwwwwwwwwhh.......',
  '...hwwwwwwwwwwwwwwwwwwwwwwh......',
  '..hwwwwwwwwwwwwwwwwwwwwwwwwh.....',
  '.hwwwwwwwwwwwwwwwwwwwwwwwwwwh....',
  'hwwwwwwwwwwwwwwwwwwwwwwwwwwwwh...',
  '.lwwwwwwwwwwwwwwwwwwwwwwwwwwll...',
  '..lllllllllllllllllllllllllll....',
  '...sssssssssssssssssssssssss.....',
  '....sssssssssssssssssssssss......',
]
const CLOUD_B = [
  '......hhhhhh............',
  '....hhwwwwwwhh..........',
  '...hwwwwwwwwwwhh........',
  '..hwwwwwwwwwwwwwhh......',
  '.hwwwwwwwwwwwwwwwwh.....',
  'hwwwwwwwwwwwwwwwwwwh....',
  '.lwwwwwwwwwwwwwwwwll....',
  '..llllllllllllllllll....',
  '...ssssssssssssssss.....',
]
const CLOUD_C = [
  '.........hhhhh................',
  '......hhhwwwwwhh....hhhh......',
  '....hhwwwwwwwwwwhhhhwwwwhh....',
  '...hwwwwwwwwwwwwwwwwwwwwwwh...',
  '..hwwwwwwwwwwwwwwwwwwwwwwwwh..',
  '.hwwwwwwwwwwwwwwwwwwwwwwwwwwh.',
  'hwwwwwwwwwwwwwwwwwwwwwwwwwwwwh',
  '.lwwwwwwwwwwwwwwwwwwwwwwwwwwl.',
  '..llllllllllllllllllllllllll..',
  '...ssssssssssssssssssssssss...',
]
const TONES = {
  lav: { w: '#ffffff', l: '#f1ecff', s: '#dcd2fb', h: '#ffffff' },
  pink: { w: '#fff6fa', l: '#ffe3ee', s: '#ffc6da', h: '#ffffff' },
  sky: { w: '#f7fcff', l: '#e3f3ff', s: '#c7e4fb', h: '#ffffff' },
}

const SUN = [
  '..........yy..........',
  '.....y....yy....y.....',
  '......y..yyyy..y......',
  '.......yyyyyyyy.......',
  '...y..yyyyyyyyyy..y...',
  '......yyhhhhhhyy......',
  '.yyyyyyyyhhhhhhyyyyyy.',
  'yyyyyyyyyhhhhhhyyyyyyy',
  '.yyyyyyyyyyyyyyyyyyyy.',
  '......yyyyyyyyyy......',
  '...y..yyyyyyyyyy..y...',
  '.......yyyyyyyy.......',
  '......y..yyyy..y......',
  '.....y....yy....y.....',
  '..........yy..........',
]
const SUN_FILL: Record<string, string> = { y: '#ffc93d', h: '#fff3cf' }

function PixelMap({
  rows,
  fills,
  px,
  className = '',
  style,
}: {
  rows: string[]
  fills: Record<string, string>
  px: number
  className?: string
  style?: React.CSSProperties
}) {
  const w = rows[0].length
  const h = rows.length
  return (
    <svg
      width={w * px}
      height={h * px}
      viewBox={`0 0 ${w} ${h}`}
      shapeRendering="crispEdges"
      className={`pointer-events-none ${className}`}
      style={style}
      aria-hidden
    >
      {rows.flatMap((row, y) =>
        [...row].map((cell, x) => (cell === '.' ? null : <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" fill={fills[cell]} />)),
      )}
    </svg>
  )
}

export function PixelCloud({
  shape = 'a',
  tone = 'lav',
  px = 6,
  className = '',
  style,
}: {
  shape?: 'a' | 'b' | 'c'
  tone?: keyof typeof TONES
  px?: number
  className?: string
  style?: React.CSSProperties
}) {
  const rows = shape === 'a' ? CLOUD_A : shape === 'c' ? CLOUD_C : CLOUD_B
  return <PixelMap rows={rows} fills={TONES[tone]} px={px} className={className} style={style} />
}

export function PixelSun({ px = 6, className = '' }: { px?: number; className?: string }) {
  return <PixelMap rows={SUN} fills={SUN_FILL} px={px} className={className} />
}

type Weather = 'calm' | 'sparkle' | 'rainbow' | 'star' | 'drizzle'

const PIXEL_CLOUDS = [
  { top: '8%', shape: 'a' as const, tone: 'lav' as const, px: 6, dur: 92, delay: -18, layer: 'far' },
  { top: '26%', shape: 'c' as const, tone: 'pink' as const, px: 5, dur: 118, delay: -64, layer: 'mid' },
  { top: '54%', shape: 'b' as const, tone: 'sky' as const, px: 5, dur: 146, delay: -36, layer: 'near' },
  { top: '16%', shape: 'b' as const, tone: 'lav' as const, px: 4, dur: 168, delay: -110, layer: 'far' },
  { top: '70%', shape: 'a' as const, tone: 'pink' as const, px: 5, dur: 132, delay: -80, layer: 'mid' },
  { top: '40%', shape: 'c' as const, tone: 'sky' as const, px: 4, dur: 154, delay: -22, layer: 'far' },
]

const CORNER_CLOUDS = [
  { className: 'absolute -top-4 -left-8', shape: 'c' as const, tone: 'lav' as const, px: 7 },
  { className: 'absolute -top-6 -right-10', shape: 'a' as const, tone: 'sky' as const, px: 6 },
  { className: 'absolute -bottom-3 -left-10', shape: 'a' as const, tone: 'pink' as const, px: 8 },
  { className: 'absolute -right-8 -bottom-4', shape: 'c' as const, tone: 'lav' as const, px: 7 },
]

const SPARKLES = [
  { x: '12%', y: '18%', c: '#ffc93d' },
  { x: '84%', y: '14%', c: '#b9a6ff' },
  { x: '70%', y: '72%', c: '#7fd6ff' },
  { x: '36%', y: '9%', c: '#ff9fbd' },
  { x: '91%', y: '48%', c: '#ffc93d' },
  { x: '24%', y: '56%', c: '#b9a6ff' },
  { x: '54%', y: '28%', c: '#7fd6ff' },
  { x: '8%', y: '74%', c: '#ff9fbd' },
]

/** Fixed living sky: solid pixel sun, drifting pixel clouds, and corner clouds. */
export function PixelBackdrop() {
  const [weather, setWeather] = useState<Weather>('calm')
  const [reduced, setReduced] = useState(false)
  const [compact, setCompact] = useState(false)

  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)')
    const sync = () => setReduced(media.matches)
    sync()
    media.addEventListener('change', sync)
    return () => media.removeEventListener('change', sync)
  }, [])

  useEffect(() => {
    const media = window.matchMedia('(max-width: 1023px)')
    const sync = () => setCompact(media.matches)
    sync()
    media.addEventListener('change', sync)
    return () => media.removeEventListener('change', sync)
  }, [])

  useEffect(() => {
    if (reduced) {
      setWeather('calm')
      return
    }
    const cycle: Weather[] = ['sparkle', 'rainbow', 'star', 'drizzle']
    let i = 0
    let hide = 0
    const tick = window.setInterval(() => {
      setWeather(cycle[i % cycle.length])
      i += 1
      window.clearTimeout(hide)
      hide = window.setTimeout(() => setWeather('calm'), 2800)
    }, 14000)
    return () => {
      window.clearInterval(tick)
      window.clearTimeout(hide)
    }
  }, [reduced])

  return (
    <div className="sky-stage pointer-events-none fixed inset-0 z-0 overflow-hidden" aria-hidden>
      <div className="sky-wash" />
      <div className="sky-sun">
        <PixelSun px={compact ? 3 : 6} />
      </div>
      {PIXEL_CLOUDS.map((c, i) => (
        <div
          key={`pixel-${i}`}
          className={`absolute left-0 ${reduced ? '' : c.layer === 'far' ? 'animate-drift-slow' : 'animate-drift'}`}
          style={{ top: c.top, animationDuration: `${c.dur}s`, animationDelay: `${c.delay}s` }}
        >
          <PixelCloud shape={c.shape} tone={c.tone} px={c.px} />
        </div>
      ))}
      {SPARKLES.map((s, i) => (
        <svg
          key={`spark-${i}`}
          viewBox="0 0 5 5"
          width="14"
          height="14"
          shapeRendering="crispEdges"
          className={`absolute ${reduced ? 'opacity-50' : weather === 'sparkle' ? 'animate-twinkle' : 'animate-twinkle-soft'}`}
          style={{ left: s.x, top: s.y, animationDelay: `${i * 0.35}s` }}
        >
          <path d="M2 0h1v2h2v1h-2v2h-1v-2h-2v-1h2z" fill={s.c} />
        </svg>
      ))}
      {weather === 'rainbow' && !reduced && <div className="sky-rainbow" />}
      {weather === 'star' && !reduced && <div className="sky-shooting-star" />}
      {weather === 'drizzle' && !reduced && (
        <div className="sky-drizzle">
          {Array.from({ length: 14 }, (_, i) => (
            <span key={i} style={{ left: `${6 + i * 6.5}%`, animationDelay: `${(i % 5) * 0.18}s` }} />
          ))}
        </div>
      )}
      {CORNER_CLOUDS.map((cloud) => (
        <PixelCloud key={cloud.className} shape={cloud.shape} tone={cloud.tone} px={cloud.px} className={cloud.className} />
      ))}
    </div>
  )
}

/** A strip of voxel grass + dirt that tiles horizontally. */
export function PixelGround({ className = '' }: { className?: string }) {
  const base = [2, 3, 3, 2, 2, 3, 4, 3, 2, 2, 3, 3, 2, 3, 4, 4, 3, 2, 2, 3, 2, 2, 3, 3]
  const heights = [...base, ...base.slice().reverse(), ...base]
  return (
    <svg viewBox={`0 0 ${heights.length} 6`} preserveAspectRatio="none" className={`pointer-events-none ${className}`} shapeRendering="crispEdges" aria-hidden>
      {heights.map((h, x) => (
        <g key={x}>
          <rect x={x} y={6 - h} width="1.02" height="1" fill={x % 3 ? '#7fdc78' : '#98ea86'} />
          <rect x={x} y={7 - h} width="1.02" height="0.5" fill="#5bbd5d" />
          <rect x={x} y={7.5 - h} width="1.02" height={h} fill={x % 2 ? '#d4a07a' : '#c69068'} />
        </g>
      ))}
    </svg>
  )
}

/** Little stage where Bit lives: clouds, grass, and a random routine (laptop, coffee, strolls). */
export function MascotScene({ height = 190, size = 120, walkRange = 140, topics, className = '' }: { height?: number; size?: number; walkRange?: number; topics?: Topic[]; className?: string }) {
  return (
    <div className={`relative overflow-visible rounded-[28px] bg-gradient-to-b from-[#e7f2ff] via-[#f2ecff] to-[#fbeaf3] ${className}`} style={{ height }}>
      <div className="absolute inset-0 overflow-hidden rounded-[28px]">
        <div className="absolute top-4 left-0 animate-drift" style={{ animationDuration: '45s', animationDelay: '-10s' }}>
          <PixelCloud shape="b" px={5} />
        </div>
        <div className="absolute top-10 left-0 animate-drift" style={{ animationDuration: '70s', animationDelay: '-40s' }}>
          <PixelCloud shape="a" tone="pink" px={4} />
        </div>
        <PixelGround className="absolute inset-x-0 bottom-0 h-7 w-full" />
      </div>
      <div className="absolute inset-x-0 bottom-5 flex justify-center">
        <Mascot size={size} ambient walkRange={walkRange} bubble="none" topics={topics} />
      </div>
    </div>
  )
}

/** Tiny pixel burst wherever a button is pressed. */
export function ClickSparks() {
  const [sparks, setSparks] = useState<{ id: number; x: number; y: number }[]>([])
  useEffect(() => {
    let id = 0
    const onDown = (e: PointerEvent) => {
      if (!(e.target as HTMLElement).closest('button')) return
      const s = { id: id++, x: e.clientX, y: e.clientY }
      setSparks((xs) => [...xs.slice(-6), s])
      setTimeout(() => setSparks((xs) => xs.filter((x) => x !== s)), 600)
    }
    window.addEventListener('pointerdown', onDown)
    return () => window.removeEventListener('pointerdown', onDown)
  }, [])
  const colors = ['#ff4f80', '#ffc93d', '#7b5cf5', '#3fcf98', '#5fb4f2', '#ff4f80']
  return (
    <div className="pointer-events-none fixed inset-0 z-[70]" aria-hidden>
      {sparks.map((s) =>
        colors.map((c, i) => {
          const a = (i / colors.length) * Math.PI * 2
          return (
            <span
              key={`${s.id}-${i}`}
              className="absolute h-1.5 w-1.5 animate-spark"
              style={{ left: s.x, top: s.y, background: c, ['--dx' as string]: `${Math.cos(a) * 26}px`, ['--dy' as string]: `${Math.sin(a) * 26}px` }}
            />
          )
        }),
      )}
    </div>
  )
}
