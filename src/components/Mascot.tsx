import { useEffect, useRef, useState } from 'react'
import idle from '../assets/mascot/idle.webp'
import wave from '../assets/mascot/wave.webp'
import think from '../assets/mascot/think.webp'
import explain from '../assets/mascot/explain.webp'
import cheer from '../assets/mascot/cheer.webp'
import laptop from '../assets/mascot/laptop.webp'
import coffee from '../assets/mascot/coffee.webp'
import walk from '../assets/mascot/walk.webp'
import wave1 from '../assets/mascot/wave-1.webp'
import wave2 from '../assets/mascot/wave-2.webp'
import walk1 from '../assets/mascot/walk-1.webp'
import walk2 from '../assets/mascot/walk-2.webp'
import explain1 from '../assets/mascot/explain-1.webp'
import cheer1 from '../assets/mascot/cheer-1.webp'
import { useOptionalStore } from '../state/store'
import type { Decision, Outcome } from '../lib/types'
import PixelIcon from './PixelIcon'

export type Mood = 'happy' | 'cheer' | 'concerned' | 'thinking'
export type Pose = 'idle' | 'wave' | 'think' | 'explain' | 'cheer' | 'laptop' | 'coffee' | 'walk'
export type MascotReaction = Decision | Outcome | 'taste'
export interface Topic {
  label: string
  answer: string
  pose?: Pose
}

const POSES: Record<Pose, string> = { idle, wave, think, explain, cheer, laptop, coffee, walk }

// Dedicated limb frames: hands, arms, or legs change between frames. Idle is never part of a cycle.
const FRAME_CYCLES: Partial<Record<Pose, string[]>> = {
  wave: [wave, wave1, wave2, wave1],
  walk: [walk, walk1, walk2, walk1],
  explain: [explain, explain1],
  cheer: [cheer, cheer1],
}
const FRAME_MS: Partial<Record<Pose, number>> = { wave: 260, walk: 200, explain: 280, cheer: 240 }

// Weighted random idle routine for ambient mode: mostly working, with coffee breaks and strolls.
const ROUTINE: { pose: Pose; weight: number; ms: [number, number] }[] = [
  { pose: 'laptop', weight: 5, ms: [5000, 8000] },
  { pose: 'coffee', weight: 3, ms: [3500, 5000] },
  { pose: 'walk', weight: 3, ms: [2600, 3600] },
  { pose: 'think', weight: 1, ms: [2200, 3000] },
  { pose: 'wave', weight: 1, ms: [1800, 2200] },
]
const pickAction = (prev?: Pose) => {
  const pool = ROUTINE.filter((r) => r.pose !== prev)
  let n = Math.random() * pool.reduce((a, r) => a + r.weight, 0)
  for (const r of pool) if ((n -= r.weight) <= 0) return r
  return pool[0]
}
const moodPose: Record<Mood, Pose> = { happy: 'idle', cheer: 'cheer', concerned: 'think', thinking: 'think' }
const REACTION_POSE: Record<MascotReaction, Pose> = {
  like: 'cheer',
  reject: 'think',
  save: 'wave',
  skip: 'idle',
  SURVIVED: 'cheer',
  BROKE: 'think',
  UNCLEAR: 'think',
  taste: 'explain',
}
const REACTION_ANIM: Record<MascotReaction, string> = {
  like: 'animate-hop',
  reject: 'animate-wiggle',
  save: 'animate-float',
  skip: 'animate-bob',
  SURVIVED: 'animate-hop',
  BROKE: 'animate-wiggle',
  UNCLEAR: 'animate-talk',
  taste: 'animate-float',
}

const DEFAULT_TOPICS: Topic[] = [
  {
    label: 'How does this work?',
    answer: 'Tell me what to build or pick an issue. I line up a few different solutions, you swipe on the ones you like, we test them, and you ship the one that works.',
  },
  { label: 'What do the swipes mean?', answer: 'Right to like, left to pass, up to save for later, down to skip. Only the ones you pick get tested.' },
  { label: 'Tell me a joke', answer: 'Why did the developer go broke? Because he used up all his cache!', pose: 'cheer' },
]

let pid = 0

/** Bit, the Code Tinder companion: follows the cursor, waves, and talks when tapped. */
export default function Mascot({
  message,
  mood = 'happy',
  pose: poseProp,
  size = 110,
  bubble = 'right',
  className = '',
  lean = 0,
  interactive = true,
  greet = false,
  topics,
  dialogSide = 'top',
  ambient = false,
  walkRange: _walkRange = 0,
  reaction = null,
}: {
  message?: string
  mood?: Mood
  pose?: Pose
  size?: number
  bubble?: 'right' | 'top' | 'left' | 'none'
  className?: string
  /** -1 … 1, used to lean with a swipe drag. */
  lean?: number
  interactive?: boolean
  /** Wave hello on mount. */
  greet?: boolean
  /** Context-aware conversation options shown when tapped. */
  topics?: Topic[]
  dialogSide?: 'top' | 'right'
  /** Plays a random routine (laptop, coffee, walking…) until the user interacts. */
  ambient?: boolean
  /** Max horizontal travel in px while walking in ambient mode. */
  walkRange?: number
  /** Brief expressive reaction to a swipe, verdict, or taste-match highlight. */
  reaction?: MascotReaction | null
}) {
  const store = useOptionalStore()
  const mascotOn = store?.state.settings.mascot ?? true
  const ref = useRef<HTMLButtonElement>(null)
  const [tilt, setTilt] = useState({ x: 0, y: 0 })
  const [gesture, setGesture] = useState<Pose | null>(greet ? 'wave' : null)
  const [open, setOpen] = useState(false)
  const [answer, setAnswer] = useState<{ text: string; shown: number; pose: Pose } | null>(null)
  const [typing, setTyping] = useState(false)
  const [particles, setParticles] = useState<{ id: number; x: number; icon: 'heart' | 'star'; color: string; delay: number }[]>([])
  const timers = useRef<number[]>([])
  const later = (fn: () => void, ms: number) => timers.current.push(window.setTimeout(fn, ms))
  const [act, setAct] = useState<{ pose: Pose; ms: number } | null>(ambient ? { pose: 'laptop', ms: 6000 } : null)
  const [frame, setFrame] = useState(0)

  useEffect(() => () => timers.current.forEach(clearTimeout), [])

  useEffect(() => {
    for (const src of Object.values(FRAME_CYCLES).flat()) {
      const img = new Image()
      img.src = src
    }
  }, [])

  useEffect(() => {
    if (greet) later(() => setGesture((g) => (g === 'wave' ? null : g)), 2200)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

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
        setTilt({ x: Math.max(-20, Math.min(20, dx * 55)), y: Math.max(-10, Math.min(10, -dy * 30)) })
      })
    }
    window.addEventListener('pointermove', onMove)
    return () => {
      window.removeEventListener('pointermove', onMove)
      cancelAnimationFrame(raf)
    }
  }, [interactive])

  // Ambient routine: schedule the next random action; pause while chatting.
  useEffect(() => {
    if (!ambient || open || !act) return
    const t = window.setTimeout(() => {
      const next = pickAction(act.pose)
      setAct({ pose: next.pose, ms: next.ms[0] + Math.random() * (next.ms[1] - next.ms[0]) })
    }, act.ms)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [act, ambient, open])

  // Typewriter for answers.
  useEffect(() => {
    if (!answer || answer.shown >= answer.text.length) return
    const t = setTimeout(() => setAnswer((a) => a && { ...a, shown: Math.min(a.text.length, a.shown + 2) }), 18)
    return () => clearTimeout(t)
  }, [answer])

  const talking = !!answer && answer.shown < answer.text.length
  useEffect(() => {
    if (answer && !talking) later(() => setGesture((g) => (g === answer.pose ? null : g)), 1600)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [talking])

  const pose: Pose = gesture ?? (reaction ? REACTION_POSE[reaction] : undefined) ?? (open ? undefined : act?.pose) ?? poseProp ?? moodPose[mood]
  const frames = FRAME_CYCLES[pose]

  useEffect(() => {
    setFrame(0)
    if (!frames || frames.length < 2) return
    const id = window.setInterval(() => setFrame((n) => n + 1), FRAME_MS[pose] ?? 240)
    return () => clearInterval(id)
  }, [pose, frames])

  if (!mascotOn) return null

  const burst = () => {
    const b = Array.from({ length: 5 }, (_, i) => ({
      id: pid++,
      x: (Math.random() - 0.5) * size * 0.9,
      icon: (i % 2 ? 'star' : 'heart') as 'heart' | 'star',
      color: ['#ff4f80', '#ffc93d', '#7b5cf5', '#3fcf98'][i % 4],
      delay: i * 40,
    }))
    setParticles((p) => [...p, ...b])
    later(() => setParticles((p) => p.filter((x) => !b.includes(x))), 1100)
  }

  const tap = () => {
    burst()
    if (store) {
      const pokes = store.state.settings.pokes + 1
      store.dispatch({ type: 'SETTINGS', settings: { pokes } })
      if (pokes === 10 && !store.state.achievements['bits-buddy']) {
        store.dispatch({ type: 'UNLOCK', ids: ['bits-buddy'] })
        store.dispatch({ type: 'TOAST', toast: { kind: 'achievement', title: "Bit's Buddy", body: 'Said hi to Bit ten times.' } })
      }
    }
    if (open) return close()
    setOpen(true)
    setAnswer(null)
    setGesture('wave')
    later(() => setGesture((g) => (g === 'wave' ? null : g)), 1400)
  }

  const ask = (t: Topic) => {
    setAnswer(null)
    setTyping(true)
    setGesture('think')
    later(() => {
      setTyping(false)
      const p = t.pose ?? 'explain'
      setGesture(p)
      setAnswer({ text: t.answer, shown: 0, pose: p })
    }, 900)
  }

  const close = () => {
    setOpen(false)
    setAnswer(null)
    setGesture('wave')
    later(() => setGesture((g) => (g === 'wave' ? null : g)), 1200)
  }

  const list = [...(topics ?? []), ...DEFAULT_TOPICS].slice(0, 4)
  const rotY = tilt.x + lean * 18
  const anim = talking
    ? 'animate-talk'
    : reaction
      ? REACTION_ANIM[reaction]
      : frames
        ? ''
        : pose === 'laptop'
          ? 'animate-type'
          : pose === 'coffee'
            ? 'animate-sip'
            : mood === 'concerned'
              ? 'animate-wiggle'
              : 'animate-breathe'

  const figure = (
    <div className="relative shrink-0" style={{ width: size }}>
      <button
        ref={ref}
        type="button"
        onClick={interactive ? tap : undefined}
        aria-label="Bit, the Code Tinder mascot. Tap to chat."
        aria-expanded={open}
        tabIndex={interactive ? 0 : -1}
        className={`group relative block w-full ${interactive ? 'cursor-pointer' : 'cursor-default'}`}
        style={{
          transform: `perspective(700px) rotateY(${rotY}deg) rotateX(${tilt.y}deg) rotateZ(${lean * 8}deg) translateX(${lean * 8}px)`,
          transition: 'transform .25s ease-out',
        }}
      >
        <div className="w-full">
        <div className={`relative w-full origin-bottom transition-transform duration-200 group-hover:scale-[1.04] group-active:scale-y-90 ${anim}`} style={{ aspectRatio: '560 / 620' }}>
          {(Object.keys(POSES) as Pose[]).map((p) => {
            const cycle = FRAME_CYCLES[p]
            const src = p === pose && cycle ? cycle[frame % cycle.length] : POSES[p]
            return (
            <img
              key={p}
              src={src}
              alt=""
              draggable={false}
              className="absolute inset-0 h-full w-full select-none transition-opacity duration-200"
              style={{
                opacity: p === pose ? 1 : 0,
                animation: p === pose ? 'mascot-glow 2.8s ease-in-out infinite' : undefined,
                filter: reaction === 'taste' || reaction === 'SURVIVED' || reaction === 'like'
                  ? 'drop-shadow(0 12px 12px rgba(91,61,216,0.22)) drop-shadow(0 0 14px rgba(63,207,152,0.55))'
                  : reaction === 'BROKE' || reaction === 'reject'
                    ? 'drop-shadow(0 12px 12px rgba(91,61,216,0.22)) drop-shadow(0 0 12px rgba(255,79,128,0.4))'
                    : 'drop-shadow(0 12px 12px rgba(91,61,216,0.22))',
              }}
            />
            )
          })}
          <span className="mascot-antenna left-[18%] top-[8%]" aria-hidden />
          <span className="mascot-antenna right-[18%] top-[8%]" style={{ animationDelay: '0.4s' }} aria-hidden />
          {pose === 'coffee' && <Steam />}
        </div>
        </div>
        <span className="absolute -bottom-0.5 left-1/2 h-2.5 w-1/2 -translate-x-1/2 rounded-[50%] bg-violet-deep/15 blur-[3px]" />
      </button>
      {particles.map((p) => (
        <span key={p.id} className="pointer-events-none absolute top-1/3 left-1/2 z-20 animate-float-up" style={{ marginLeft: p.x, color: p.color, animationDelay: `${p.delay}ms` }}>
          <PixelIcon name={p.icon} size={13} />
        </span>
      ))}
      {open && (
        <Dialogue
          side={dialogSide}
          typing={typing}
          answer={answer ? answer.text.slice(0, answer.shown) : null}
          done={!!answer && !talking}
          topics={list}
          onAsk={ask}
          onClose={close}
        />
      )}
    </div>
  )

  const text = open ? undefined : message
  if (bubble === 'none' || !text) return <div className={`flex items-center ${className}`}>{figure}</div>
  const b = (
    <div key={text} className="animate-pop relative max-w-[230px] rounded-2xl bg-white px-4 py-2.5 text-sm font-bold leading-snug text-ink shadow-[0_10px_24px_-12px_rgba(91,61,216,0.45)]" role="status">
      {text}
    </div>
  )
  if (bubble === 'top')
    return (
      <div className={`flex flex-col items-center gap-2 ${className}`}>
        {b}
        {figure}
      </div>
    )
  return (
    <div className={`flex items-center gap-3 ${bubble === 'left' ? 'flex-row-reverse' : ''} ${className}`}>
      {figure}
      {b}
    </div>
  )
}

function Dialogue({
  side,
  typing,
  answer,
  done,
  topics,
  onAsk,
  onClose,
}: {
  side: 'top' | 'right'
  typing: boolean
  answer: string | null
  done: boolean
  topics: Topic[]
  onAsk: (t: Topic) => void
  onClose: () => void
}) {
  const pos = side === 'right' ? 'left-[calc(100%+12px)] top-0' : 'bottom-[calc(100%+10px)] left-1/2 -translate-x-1/2'
  return (
    <div role="dialog" aria-label="Chat with Bit" className={`animate-pop absolute z-40 w-[280px] rounded-3xl border-2 border-white bg-white/95 p-4 text-left shadow-[0_24px_50px_-18px_rgba(43,36,82,0.5)] backdrop-blur ${pos}`}>
      <div className="mb-2 flex items-center gap-2">
        <span className="pixel-corners bg-violet px-2 py-0.5 font-pixel text-[11px] text-white">BIT</span>
        <button onClick={onClose} className="ml-auto text-ink-faint hover:text-ink" aria-label="Close chat">
          <PixelIcon name="x" size={9} />
        </button>
      </div>
      <p className="min-h-[40px] text-sm font-bold leading-snug text-ink">
        {typing ? (
          <span className="inline-flex gap-1 py-2">
            {[0, 1, 2].map((i) => (
              <span key={i} className="h-2 w-2 animate-blink bg-violet" style={{ animationDelay: `${i * 0.2}s` }} />
            ))}
          </span>
        ) : (
          (answer ?? 'Hi! What can I help with?')
        )}
      </p>
      {(!answer || done) && !typing && (
        <div className="mt-3 flex flex-col gap-1.5">
          {topics.map((t) => (
            <button key={t.label} onClick={() => onAsk(t)} className="pixel-corners bg-lav-100 px-3 py-2 text-left text-[13px] font-extrabold text-violet-deep transition hover:bg-violet hover:text-white">
              {t.label}
            </button>
          ))}
          {answer && (
            <button onClick={onClose} className="px-3 py-1.5 text-left text-xs font-bold text-ink-faint hover:text-ink">
              Thanks, bye!
            </button>
          )}
        </div>
      )}
    </div>
  )
}

/** Pixel steam wisps rising from the mug in the coffee pose — the coffee is always hot. */
function Steam() {
  return (
    <span className="pointer-events-none absolute left-[52%] top-[41%] h-[22%] w-[14%] -translate-x-1/2 -translate-y-full" aria-hidden>
      {[0, 1, 2].map((i) => (
        <svg
          key={i}
          viewBox="0 0 3 7"
          className="absolute bottom-0 w-[34%] animate-steam"
          style={{ left: `${i * 33}%`, animationDelay: `${i * 0.55}s` }}
          shapeRendering="crispEdges"
        >
          <path d="M1 6h1v1h-1zM0 5h1v1h-1zM0 4h1v1h-1zM1 3h1v1h-1zM2 2h1v1h-1zM2 1h1v1h-1zM1 0h1v1h-1z" fill="white" />
        </svg>
      ))}
    </span>
  )
}
