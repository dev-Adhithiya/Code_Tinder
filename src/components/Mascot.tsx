import { useEffect, useRef, useState } from 'react'
import mascotSrc from '../assets/mascot.png'
import { useStore } from '../state/store'
import PixelIcon from './PixelIcon'

export type Mood = 'happy' | 'cheer' | 'concerned' | 'thinking'

const LINES = [
  'Beep boop! Ready to swipe?',
  'I run on coffee and test cases.',
  'Psst… always check the empty input.',
  'Liking it is not the same as passing it!',
  'Hehe, that tickles.',
  'Every failed test is a free hint.',
  'Swipe right on code you love.',
]

const bubbleTone: Record<Mood, string> = {
  happy: 'bg-white text-ink',
  cheer: 'bg-mint-soft text-mint-deep',
  concerned: 'bg-pink-soft text-pink-deep',
  thinking: 'bg-lav-100 text-violet-deep',
}

let pid = 0

/** Bit, the Code Tinder companion. Looks at your cursor, leans with swipes, and reacts when poked. */
export default function Mascot({
  message,
  mood = 'happy',
  size = 110,
  bubble = 'right',
  className = '',
  lean = 0,
  interactive = true,
}: {
  message?: string
  mood?: Mood
  size?: number
  bubble?: 'right' | 'top' | 'left' | 'none'
  className?: string
  /** -1 … 1, used to lean with a swipe drag. */
  lean?: number
  interactive?: boolean
}) {
  const { state, dispatch } = useStore()
  const ref = useRef<HTMLButtonElement>(null)
  const [tilt, setTilt] = useState({ x: 0, y: 0 })
  const [hop, setHop] = useState(0)
  const [line, setLine] = useState<string | null>(null)
  const [hover, setHover] = useState(false)
  const [particles, setParticles] = useState<{ id: number; x: number; icon: 'heart' | 'star'; color: string; delay: number }[]>([])

  useEffect(() => {
    if (!interactive) return
    let raf = 0
    const onMove = (e: PointerEvent) => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => {
        const el = ref.current
        if (!el) return
        const r = el.getBoundingClientRect()
        const dx = (e.clientX - (r.left + r.width / 2)) / window.innerWidth
        const dy = (e.clientY - (r.top + r.height / 2)) / window.innerHeight
        setTilt({ x: Math.max(-22, Math.min(22, dx * 60)), y: Math.max(-12, Math.min(12, -dy * 36)) })
      })
    }
    window.addEventListener('pointermove', onMove)
    return () => {
      window.removeEventListener('pointermove', onMove)
      cancelAnimationFrame(raf)
    }
  }, [interactive])

  useEffect(() => {
    if (!line) return
    const t = setTimeout(() => setLine(null), 2600)
    return () => clearTimeout(t)
  }, [line])

  if (!state.settings.mascot) return null

  const poke = () => {
    setHop((h) => h + 1)
    const burst = Array.from({ length: 6 }, (_, i) => ({
      id: pid++,
      x: (Math.random() - 0.5) * size * 0.9,
      icon: (i % 2 ? 'star' : 'heart') as 'heart' | 'star',
      color: ['#ff4f80', '#ffc93d', '#7b5cf5', '#3fcf98'][i % 4],
      delay: i * 40,
    }))
    setParticles((p) => [...p, ...burst])
    setTimeout(() => setParticles((p) => p.filter((x) => !burst.includes(x))), 1100)
    const pokes = state.settings.pokes + 1
    dispatch({ type: 'SETTINGS', settings: { pokes } })
    if (pokes === 10) {
      setLine("Okay, we're best friends now.")
      if (!state.achievements['bits-buddy']) {
        dispatch({ type: 'UNLOCK', ids: ['bits-buddy'] })
        dispatch({ type: 'TOAST', toast: { kind: 'achievement', title: "Bit's Buddy", body: 'Said hi to Bit ten times.' } })
      }
    } else setLine(LINES[pokes % LINES.length])
  }

  const text = line ?? message ?? (hover && interactive ? 'Poke me!' : undefined)
  const rotY = tilt.x + lean * 18
  const img = (
    <div className="relative shrink-0" style={{ width: size }}>
      <button
        ref={ref}
        type="button"
        onClick={interactive ? poke : undefined}
        onPointerEnter={() => setHover(true)}
        onPointerLeave={() => setHover(false)}
        aria-label="Bit, the Code Tinder mascot. Click to say hi."
        tabIndex={interactive ? 0 : -1}
        className={`group relative block w-full ${interactive ? 'cursor-pointer' : 'cursor-default'}`}
        style={{
          transform: `perspective(700px) rotateY(${rotY}deg) rotateX(${tilt.y}deg) rotateZ(${lean * 8}deg) translateX(${lean * 8}px)`,
          transition: 'transform .25s ease-out',
        }}
      >
        <img
          key={`${hop}-${mood}`}
          src={mascotSrc}
          alt=""
          draggable={false}
          className={`relative z-10 w-full select-none transition-transform duration-200 group-hover:scale-[1.04] group-active:scale-y-90 ${
            hop ? 'animate-hop' : mood === 'concerned' ? 'animate-wiggle' : mood === 'cheer' ? 'animate-float' : 'animate-bob'
          }`}
          style={{ filter: 'drop-shadow(0 14px 14px rgba(91,61,216,0.22))' }}
        />
        <span className="absolute bottom-0 left-1/2 h-3 w-1/2 -translate-x-1/2 rounded-[50%] bg-violet-deep/15 blur-[3px]" />
      </button>
      {particles.map((p) => (
        <span
          key={p.id}
          className="pointer-events-none absolute top-1/3 left-1/2 z-20 animate-float-up"
          style={{ marginLeft: p.x, color: p.color, animationDelay: `${p.delay}ms` }}
        >
          <PixelIcon name={p.icon} size={14} />
        </span>
      ))}
      {mood === 'concerned' && <span className="absolute -top-1 right-1 z-20 font-pixel text-2xl text-pink">!</span>}
    </div>
  )
  if (bubble === 'none' || !text) return <div className={`flex items-center ${className}`}>{img}</div>
  const b = (
    <div
      key={text}
      className={`animate-pop relative max-w-[230px] rounded-2xl px-4 py-2.5 text-sm font-bold leading-snug shadow-[0_10px_24px_-12px_rgba(91,61,216,0.45)] ${bubbleTone[line ? 'happy' : mood]}`}
      role="status"
    >
      {text}
    </div>
  )
  if (bubble === 'top')
    return (
      <div className={`flex flex-col items-center gap-2 ${className}`}>
        {b}
        {img}
      </div>
    )
  return (
    <div className={`flex items-center gap-3 ${bubble === 'left' ? 'flex-row-reverse' : ''} ${className}`}>
      {img}
      {b}
    </div>
  )
}
