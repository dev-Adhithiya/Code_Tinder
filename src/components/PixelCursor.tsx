import { useEffect, useRef, useState } from 'react'

type CursorMode = 'default' | 'hover' | 'press' | 'text' | 'inspect'

const ARROW = [
  '#...........',
  '##..........',
  '#o#.........',
  '#oo#........',
  '#ooo#.......',
  '#oooo#......',
  '#ooooo#.....',
  '#oooooo#....',
  '#ooooooo#...',
  '#oooooooo#..',
  '#ooooo#####.',
  '#oo#oo#.....',
  '#o#.#oo#....',
  '##...#oo#...',
  '#.....#oo#..',
  '.......###..',
]

const ARROW_PRESS = [
  '#...........',
  '##..........',
  '#s#.........',
  '#ss#........',
  '#sss#.......',
  '#ssss#......',
  '#sssss#.....',
  '#ssssss#....',
  '#sssssss#...',
  '#ssssssss#..',
  '#sssss#####.',
  '#ss#ss#.....',
  '#s#.#ss#....',
  '##...#ss#...',
  '#.....#ss#..',
  '.......###..',
]

const HAND = [
  '....##......',
  '...#oo#.....',
  '...#oo#.....',
  '...#oo#.##..',
  '...#oo##oo#.',
  '.###oooooo#.',
  '#ooooooooo#.',
  '#ooooooooo#.',
  '.#oooooooo#.',
  '..#ooooooo#.',
  '...#oooooo#.',
  '....#######.',
]

const HAND_ALT = [
  '....##......',
  '...#pp#.....',
  '...#pp#.....',
  '...#pp#.##..',
  '...#pp##pp#.',
  '.###pppppp#.',
  '#ppppppppp#.',
  '#ppppppppp#.',
  '.#pppppppp#.',
  '..#ppppppp#.',
  '...#pppppp#.',
  '....#######.',
]

const IBEAM = [
  '.#####.',
  '...#...',
  '...#...',
  '...#...',
  '...#...',
  '...#...',
  '...#...',
  '...#...',
  '...#...',
  '...#...',
  '.#####.',
]

const CROSS = [
  '.......#.......',
  '.......#.......',
  '.......#.......',
  '.......#.......',
  '...............',
  '...............',
  '####.......####',
  '...............',
  '...............',
  '.......#.......',
  '.......#.......',
  '.......#.......',
  '.......#.......',
]

const FILLS: Record<string, string> = {
  '#': '#2b2452',
  o: '#ffffff',
  p: '#7b5cf5',
  s: '#ff4f80',
}

const INTERACTIVE =
  'a, button, summary, label, select, [role="button"], [role="tab"], [role="switch"], [role="checkbox"], .hover-lift, .soft-card, aside button'
const TEXT = 'input, textarea, [contenteditable="true"]'
const INSPECT = '.cursor-inspect, .cursor-inspect *'

function spriteFor(mode: CursorMode, frame: number) {
  if (mode === 'text') return IBEAM
  if (mode === 'inspect') return CROSS
  if (mode === 'press') return ARROW_PRESS
  if (mode === 'hover') return frame % 2 === 0 ? HAND : HAND_ALT
  return ARROW
}

function hotspot(mode: CursorMode) {
  if (mode === 'text') return { x: 3, y: 5 }
  if (mode === 'inspect') return { x: 7, y: 6 }
  if (mode === 'hover') return { x: 4, y: 0 }
  return { x: 0, y: 0 }
}

function modeFromTarget(target: EventTarget | null): CursorMode {
  const el = target instanceof Element ? target : null
  if (!el) return 'default'
  if (el.closest(INSPECT)) return 'inspect'
  if (el.closest(TEXT)) return 'text'
  if (el.closest(INTERACTIVE)) return 'hover'
  return 'default'
}

function PixelSprite({ rows, px, fillMap }: { rows: string[]; px: number; fillMap: Record<string, string> }) {
  const w = Math.max(...rows.map((row) => row.length))
  const h = rows.length
  return (
    <svg width={w * px} height={h * px} viewBox={`0 0 ${w} ${h}`} shapeRendering="crispEdges" aria-hidden>
      {rows.flatMap((row, y) =>
        [...row].map((cell, x) => (cell === '.' ? null : <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" fill={fillMap[cell] ?? '#2b2452'} />)),
      )}
    </svg>
  )
}

export default function PixelCursor() {
  const [enabled, setEnabled] = useState(false)
  const [visible, setVisible] = useState(false)
  const [mode, setMode] = useState<CursorMode>('default')
  const [frame, setFrame] = useState(0)
  const pos = useRef({ x: -40, y: -40 })
  const node = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const fine = window.matchMedia('(pointer: fine)')
    const sync = () => setEnabled(fine.matches && document.body.dataset.homeExact !== 'on')
    sync()
    fine.addEventListener('change', sync)
    const observer = new MutationObserver(sync)
    observer.observe(document.body, { attributes: true, attributeFilter: ['data-home-exact'] })
    return () => {
      fine.removeEventListener('change', sync)
      observer.disconnect()
    }
  }, [])

  useEffect(() => {
    const root = document.documentElement
    if (!enabled) {
      root.removeAttribute('data-pixel-cursor')
      return
    }
    root.setAttribute('data-pixel-cursor', 'on')
    return () => root.removeAttribute('data-pixel-cursor')
  }, [enabled])

  useEffect(() => {
    if (!enabled) return
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    const move = (event: PointerEvent) => {
      pos.current = { x: event.clientX, y: event.clientY }
      if (node.current) {
        const next = modeFromTarget(event.target)
        const origin = hotspot(next)
        const px = next === 'hover' || next === 'press' ? 3 : 2.5
        node.current.style.transform = `translate(${event.clientX - origin.x * px}px, ${event.clientY - origin.y * px}px)`
      }
      setVisible(true)
      setMode((current) => (current === 'press' ? current : modeFromTarget(event.target)))
    }
    const over = (event: PointerEvent) => {
      setMode((current) => (current === 'press' ? current : modeFromTarget(event.target)))
    }
    const down = () => setMode('press')
    const up = (event: PointerEvent) => setMode(modeFromTarget(event.target))
    const leave = () => setVisible(false)

    window.addEventListener('pointermove', move)
    window.addEventListener('pointerover', over)
    window.addEventListener('pointerdown', down)
    window.addEventListener('pointerup', up)
    document.addEventListener('mouseleave', leave)

    const tick = reduced
      ? 0
      : window.setInterval(() => {
          setFrame((n) => n + 1)
        }, 280)

    return () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerover', over)
      window.removeEventListener('pointerdown', down)
      window.removeEventListener('pointerup', up)
      document.removeEventListener('mouseleave', leave)
      if (tick) window.clearInterval(tick)
    }
  }, [enabled])

  if (!enabled) return null

  const rows = spriteFor(mode, frame)
  const px = mode === 'hover' || mode === 'press' ? 3 : 2.5
  const origin = hotspot(mode)

  return (
    <div
      ref={node}
      className="pointer-events-none fixed top-0 left-0 z-[90]"
      style={{
        transform: `translate(${pos.current.x - origin.x * px}px, ${pos.current.y - origin.y * px}px)`,
        opacity: visible ? 1 : 0,
        imageRendering: 'pixelated',
      }}
      aria-hidden
    >
      <PixelSprite rows={rows} px={px} fillMap={FILLS} />
    </div>
  )
}
