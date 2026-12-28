// Decorative pixel-art scenery: clouds, voxel ground, cube clusters and click sparks.
import { useEffect, useState } from 'react'
import Mascot, { type Topic } from './Mascot'

const CLOUD_A = [
  '.....wwww.......',
  '...wwwwwwww.....',
  '..wwwwwwwwwwww..',
  '.wwwwwwwwwwwwww.',
  'wwwwwwwwwwwwwwww',
  'llllllllllllllll',
  '.ssssssssssssss.',
]
const CLOUD_B = ['...www.....', '.wwwwwww...', 'wwwwwwwwww.', 'wwwwwwwwwww', 'lllllllllll', '.sssssssss.']
const TONES = {
  lav: { w: '#ffffff', l: '#f1ecff', s: '#dcd2fb' },
  pink: { w: '#fff6fa', l: '#ffe3ee', s: '#ffc6da' },
  sky: { w: '#f7fcff', l: '#e3f3ff', s: '#c7e4fb' },
}

export function PixelCloud({ shape = 'a', tone = 'lav', px = 6, className = '', style }: { shape?: 'a' | 'b'; tone?: keyof typeof TONES; px?: number; className?: string; style?: React.CSSProperties }) {
  const rows = shape === 'a' ? CLOUD_A : CLOUD_B
  const t = TONES[tone]
  return (
    <svg width={rows[0].length * px} height={rows.length * px} viewBox={`0 0 ${rows[0].length} ${rows.length}`} shapeRendering="crispEdges" className={`pointer-events-none ${className}`} style={style} aria-hidden>
      {rows.flatMap((r, y) => [...r].map((c, x) => (c === '.' ? null : <rect key={`${x}-${y}`} x={x} y={y} width="1.02" height="1.02" fill={t[c as 'w' | 'l' | 's']} />)))}
    </svg>
  )
}

/** Fixed background: drifting clouds, twinkling stars and a pastel cube cluster. */
export function PixelBackdrop() {
  const clouds = [
    { top: '9%', shape: 'a', tone: 'lav', px: 7, dur: 95, delay: -20 },
    { top: '34%', shape: 'b', tone: 'pink', px: 6, dur: 120, delay: -70 },
    { top: '62%', shape: 'a', tone: 'sky', px: 5, dur: 140, delay: -40 },
    { top: '20%', shape: 'b', tone: 'lav', px: 4, dur: 160, delay: -120 },
  ] as const
  const stars = [
    { x: '14%', y: '22%', c: '#ffc93d' },
    { x: '86%', y: '16%', c: '#b9a6ff' },
    { x: '72%', y: '74%', c: '#7fd6ff' },
    { x: '38%', y: '8%', c: '#ff9fbd' },
    { x: '93%', y: '52%', c: '#ffc93d' },
    { x: '26%', y: '58%', c: '#b9a6ff' },
  ]
  return (
    <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden" aria-hidden>
      {clouds.map((c, i) => (
        <div key={i} className="absolute left-0 animate-drift" style={{ top: c.top, animationDuration: `${c.dur}s`, animationDelay: `${c.delay}s` }}>
          <PixelCloud shape={c.shape} tone={c.tone} px={c.px} className="opacity-90" />
        </div>
      ))}
      {stars.map((s, i) => (
        <svg key={i} viewBox="0 0 5 5" width="16" height="16" shapeRendering="crispEdges" className="absolute animate-twinkle" style={{ left: s.x, top: s.y, animationDelay: `${i * 0.45}s` }}>
          <path d="M2 0h1v2h2v1h-2v2h-1v-2h-2v-1h2z" fill={s.c} />
        </svg>
      ))}
      <CubeCluster className="absolute -bottom-6 -left-6 hidden w-[320px] opacity-80 lg:block" />
      <CubeCluster className="absolute -right-10 -bottom-8 hidden w-[240px] -scale-x-100 opacity-60 xl:block" />
    </div>
  )
}

/** Stack of pastel voxel cubes, like the pixel clouds on the ground in the brand art. */
export function CubeCluster({ className = '' }: { className?: string }) {
  // [x, y, size, tone]
  const cubes: [number, number, number, string][] = [
    [0, 40, 18, '#f9d2e4'], [18, 40, 18, '#f3c3dc'], [36, 40, 18, '#e9dcff'], [54, 40, 18, '#f9d2e4'], [72, 40, 18, '#dccfff'], [90, 40, 18, '#f9d2e4'],
    [9, 24, 16, '#ffe1ee'], [25, 24, 16, '#efe6ff'], [41, 22, 18, '#f9d2e4'], [59, 24, 16, '#e3d8ff'], [75, 26, 14, '#ffe1ee'],
    [20, 10, 14, '#fff0f6'], [34, 8, 16, '#f6efff'], [50, 10, 14, '#ffe1ee'], [40, 0, 10, '#ffffff'],
  ]
  return (
    <svg viewBox="0 0 108 58" className={`pointer-events-none ${className}`} shapeRendering="crispEdges" aria-hidden>
      {cubes.map(([x, y, s, c], i) => (
        <g key={i}>
          <rect x={x} y={y} width={s} height={s} fill={c} />
          <rect x={x} y={y} width={s} height={s * 0.22} fill="white" opacity="0.55" />
          <rect x={x + s * 0.78} y={y} width={s * 0.22} height={s} fill="#b79ce8" opacity="0.18" />
        </g>
      ))}
    </svg>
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
