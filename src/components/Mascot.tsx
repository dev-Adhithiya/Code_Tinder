import mascotSrc from '../assets/mascot.png'
import { useStore } from '../state/store'

export type Mood = 'happy' | 'cheer' | 'concerned' | 'thinking'

const moodAnim: Record<Mood, string> = {
  happy: 'animate-bob',
  cheer: 'animate-float',
  concerned: 'animate-wiggle',
  thinking: 'animate-bob',
}

const bubbleTone: Record<Mood, string> = {
  happy: 'bg-white text-ink',
  cheer: 'bg-mint-soft text-mint-deep',
  concerned: 'bg-pink-soft text-pink-deep',
  thinking: 'bg-lav-100 text-violet-deep',
}

/** Bit, the Code Tinder companion. Reacts to meaningful moments only. */
export default function Mascot({
  message,
  mood = 'happy',
  size = 110,
  bubble = 'right',
  className = '',
}: {
  message?: string
  mood?: Mood
  size?: number
  bubble?: 'right' | 'top' | 'left'
  className?: string
}) {
  const { state } = useStore()
  if (!state.settings.mascot) return null
  const img = (
    <div className="relative shrink-0" style={{ width: size }}>
      <img
        key={mood + message}
        src={mascotSrc}
        alt="Bit, the Code Tinder mascot"
        className={`w-full drop-shadow-[0_14px_18px_rgba(91,61,216,0.25)] ${moodAnim[mood]}`}
      />
      {mood === 'cheer' && (
        <>
          <Spark className="-top-1 -left-2 text-sun" />
          <Spark className="top-4 -right-3 text-pink [animation-delay:.3s]" />
        </>
      )}
      {mood === 'concerned' && <span className="absolute -top-1 right-0 font-pixel text-2xl text-pink">!</span>}
    </div>
  )
  if (!message) return <div className={className}>{img}</div>
  const b = (
    <div
      key={message}
      className={`animate-pop relative max-w-[240px] rounded-2xl px-4 py-3 text-sm font-bold leading-snug shadow-[0_10px_24px_-12px_rgba(91,61,216,0.45)] ${bubbleTone[mood]}`}
      role="status"
    >
      {mood === 'thinking' && <span className="mr-1 animate-blink">▍</span>}
      {message}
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

function Spark({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 7 7" width="18" height="18" shapeRendering="crispEdges" className={`absolute animate-pop ${className}`}>
      <path d="M3 0h1v2h-1zM3 5h1v2h-1zM0 3h2v1h-2zM5 3h2v1h-2zM2 2h3v3h-3z" fill="currentColor" />
    </svg>
  )
}
