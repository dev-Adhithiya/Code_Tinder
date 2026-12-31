import { useState, type CSSProperties, type ReactNode } from "react"
import sky from "./assets/sky.png"
import mascot from "./assets/mascot.png"
import heart from "./assets/heart.png"
import cloudTop from "./assets/cloud-top.png"
import cloudUr from "./assets/cloud-ur.png"
import cloudLeft from "./assets/cloud-left.png"
import cloudRight from "./assets/cloud-right.png"
import cloudBottom from "./assets/cloud-bottom.png"
import card1 from "./assets/card1-bg.png"
import card2 from "./assets/card2-bg.png"
import card3 from "./assets/card3-bg.png"
import iconNew from "./assets/icon-new-project.png"
import iconFix from "./assets/icon-fix-issue.png"
import iconFeatures from "./assets/icon-add-features.png"
import {
  ArrowIcon,
  BookmarkIcon,
  ChartIcon,
  ChevronIcon,
  ClockIcon,
  FlaskIcon,
  FolderIcon,
  GearIcon,
  HomeIcon,
  PlayIcon,
  PlusIcon,
} from "./icons"

export type HomeCard = {
  id: string
  title: string
  body: string
  action: string
  tone: "violet" | "teal" | "amber"
  art: string
  icon: string
}

export type HomeData = {
  brand: string
  greeting: string
  headlineLead: string
  headlineAccent: string
  headlineTail: string
  subtitle: string
  badge: string
  avatar: string
  nav: { id: string; label: string }[]
  cards: HomeCard[]
  resume: { kicker: string; title: string; action: string; meta?: string } | null
  savedResume: { title: string; round: string } | null
}

export const defaultHomeData: HomeData = {
  brand: "Code Tinder",
  greeting: "HEY THERE!",
  headlineLead: "What are we",
  headlineAccent: "shipping",
  headlineTail: "today?",
  subtitle: "Get several solutions, swipe your favourites, ship the one that works.",
  badge: "LLM REQUIRED",
  avatar: "A",
  nav: [
    { id: "home", label: "Home" },
    { id: "saved", label: "Saved" },
    { id: "history", label: "History" },
    { id: "insights", label: "Insights" },
  ],
  cards: [
    {
      id: "new",
      title: "New project",
      body: "Describe an idea. Swipe short samples, then expand and export the code you like.",
      action: "Start building",
      tone: "violet",
      art: card1,
      icon: iconNew,
    },
    {
      id: "fix",
      title: "Fix an issue",
      body: "Pick an open issue, review context, swipe sample fixes, then open a PR or MR.",
      action: "Find an issue",
      tone: "teal",
      art: card2,
      icon: iconFix,
    },
    {
      id: "explore",
      title: "Add features",
      body: "Pick a repo file, describe the feature, swipe sample changes, then ship a PR.",
      action: "Pick a file",
      tone: "amber",
      art: card3,
      icon: iconFeatures,
    },
  ],
  resume: { kicker: "CONTINUE · ROUND 1", title: "Tab contrast check", action: "Resume" },
  savedResume: { title: "Resume #1", round: "Round 1" },
}

const navIcons: Record<string, (props: { className?: string }) => ReactNode> = {
  home: HomeIcon,
  new: PlusIcon,
  saved: BookmarkIcon,
  history: ClockIcon,
  insights: ChartIcon,
}

type Props = {
  data: HomeData
  still?: boolean
  embedded?: boolean
  activeNav?: string
  onNavigate?: (id: string) => void
  onSettings?: () => void
  onProfile?: () => void
  onCard?: (id: string) => void
  onResume?: () => void
}

export default function HomeScreen({
  data,
  still = false,
  embedded = false,
  activeNav = "home",
  onNavigate,
  onSettings,
  onProfile,
  onCard,
  onResume,
}: Props) {
  const [collapsed, setCollapsed] = useState(false)

  return (
    <div className={embedded ? "home-exact embedded" : "home-exact"}>
    <div className={still ? "viewport still" : "viewport"}>
      <div className={collapsed ? "stage collapsed" : "stage"}>
      <div className="canvas">
        {!embedded && <img className="sky" src={sky} alt="" />}
        <img className="cloud cloud-top" src={cloudTop} alt="" />
        <img className="cloud cloud-ur" src={cloudUr} alt="" />
        <img className="cloud cloud-left" src={cloudLeft} alt="" />
        <img className="cloud cloud-right" src={cloudRight} alt="" />
        <img className="cloud cloud-bottom" src={cloudBottom} alt="" />
        <div className="mascot-wrap">
          <img className="mascot" src={mascot} alt="" />
        </div>
        <span className="spark spark-a" />
        <span className="spark spark-b" />
        <span className="spark spark-c" />
        <span className="spark spark-d" />
        <span className="spark spark-e" />
        <span className="spark spark-f" />

        <aside className="sidebar">
          <div className="brand">
            <img className="heart" src={heart} alt="" />
            <div className="brand-name">
              <span>Code</span>
              <span>Tinder</span>
            </div>
            <button
              className="home-collapse"
              type="button"
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              onClick={() => setCollapsed((value) => !value)}
            >
              <ChevronIcon />
            </button>
          </div>

          <nav className="nav">
            {data.nav.map((item) => {
              const Icon = navIcons[item.id] ?? PlusIcon
              return (
                <button
                  key={item.id}
                  className={item.id === activeNav ? "nav-item active" : "nav-item"}
                  type="button"
                  onClick={() => onNavigate?.(item.id)}
                >
                  <Icon className="nav-icon" />
                  <span>{item.label}</span>
                </button>
              )
            })}
          </nav>

          <div className="sidebar-foot">
            {data.savedResume && (
              <button className="resume-chip" type="button" onClick={() => onResume?.()}>
                <span className="chip-icon">
                  <FolderIcon />
                </span>
                <span className="chip-copy">
                  <strong>{data.savedResume.title}</strong>
                  <em>{data.savedResume.round}</em>
                </span>
                <ChevronIcon className="chip-chevron" />
              </button>
            )}
            <button className="nav-item settings" type="button" onClick={() => onSettings?.()}>
              <GearIcon className="nav-icon" />
              <span>Settings</span>
            </button>
          </div>
        </aside>

        <div className="badge">
          <FlaskIcon />
          <span>{data.badge}</span>
        </div>
        <button className="avatar" type="button" aria-label="Profile" onClick={() => onProfile?.()}>
          {data.avatar}
        </button>

        <header className="hero">
          <p className="greeting">
            {data.greeting} <span className="caret">_</span>
          </p>
          <h1>
            <span className="line">{data.headlineLead}</span>
            <span className="line">
              <span className="accent">{data.headlineAccent}</span>
              <span className="tail">{data.headlineTail}</span>
            </span>
          </h1>
          <p className="subtitle">{data.subtitle}</p>
        </header>

        <section className="cards">
          {data.cards.map((card) => {
            return (
              <article
                key={card.id}
                className={`card tone-${card.tone}`}
                style={{ backgroundImage: `url(${card.art})` } as CSSProperties}
                role="button"
                tabIndex={0}
                onClick={() => onCard?.(card.id)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault()
                    onCard?.(card.id)
                  }
                }}
              >
                <div className="tile">
                  <HomeCardIcon id={card.id} tone={card.tone} fallback={card.icon} />
                </div>
                <h2>{card.title}</h2>
                <p>{card.body}</p>
                <button
                  className="card-btn"
                  type="button"
                  onClick={(event) => {
                    event.stopPropagation()
                    onCard?.(card.id)
                  }}
                >
                  <span>{card.action}</span>
                  <ArrowIcon />
                </button>
              </article>
            )
          })}
        </section>

        {data.resume && (
          <section className="resume-bar">
            <span className="resume-folder">
              <FolderIcon />
            </span>
            <div className="resume-copy">
              <p>{data.resume.kicker}</p>
              <h2>{data.resume.title}</h2>
              {data.resume.meta && <span className="resume-meta">{data.resume.meta}</span>}
            </div>
            <button className="resume-btn" type="button" onClick={() => onResume?.()}>
              <span>{data.resume.action}</span>
              <PlayIcon />
            </button>
          </section>
        )}
      </div>
      </div>
    </div>
    </div>
  )
}

function HomeCardIcon({ id, tone, fallback }: { id: string; tone: HomeCard["tone"]; fallback: string }) {
  if (id === "new" || tone === "violet") {
    return (
      <svg viewBox="0 0 16 16" shapeRendering="crispEdges" aria-hidden>
        {/* Pixel rocket launching up-right */}
        <rect x="11" y="1" width="3" height="1" fill="#5b3dd8" />
        <rect x="10" y="2" width="5" height="2" fill="#7b5cf5" />
        <rect x="12" y="2" width="2" height="1" fill="#a78bfa" />
        <rect x="9" y="3" width="6" height="2" fill="#7b5cf5" />
        <rect x="8" y="4" width="6" height="3" fill="#6d4dff" />
        <rect x="10" y="4" width="2" height="2" fill="#7dd3fc" />
        <rect x="11" y="4" width="1" height="1" fill="#e0f2fe" />
        <rect x="6" y="6" width="6" height="3" fill="#7b5cf5" />
        <rect x="4" y="6" width="3" height="2" fill="#f472b6" />
        <rect x="8" y="9" width="2" height="3" fill="#f472b6" />
        <rect x="5" y="7" width="5" height="4" fill="#5b3dd8" />
        {/* Flame */}
        <rect x="3" y="10" width="3" height="2" fill="#fbbf24" />
        <rect x="2" y="11" width="2" height="3" fill="#f97316" />
        <rect x="1" y="13" width="2" height="2" fill="#fbbf24" />
        {/* Sparkles */}
        <rect x="3" y="2" width="1" height="2" fill="#f5b82e" />
        <rect x="2" y="3" width="3" height="1" fill="#f5b82e" />
        <rect x="13" y="11" width="1" height="2" fill="#a78bfa" />
        <rect x="12" y="12" width="3" height="1" fill="#a78bfa" />
      </svg>
    )
  }
  if (id === "fix" || tone === "teal") {
    return (
      <svg viewBox="0 0 16 16" shapeRendering="crispEdges" aria-hidden>
        {/* Crisp pixel wrench */}
        <rect x="9" y="1" width="4" height="1" fill="#0f766e" />
        <rect x="8" y="2" width="3" height="2" fill="#14b8a6" />
        <rect x="12" y="2" width="2" height="2" fill="#0f766e" />
        <rect x="11" y="3" width="2" height="2" fill="#99f6e4" />
        <rect x="8" y="4" width="6" height="3" fill="#0d9488" />
        <rect x="9" y="4" width="2" height="2" fill="#5eead4" />
        <rect x="7" y="6" width="4" height="2" fill="#14b8a6" />
        <rect x="5" y="7" width="4" height="3" fill="#0d9488" />
        <rect x="6" y="7" width="2" height="1" fill="#5eead4" />
        <rect x="3" y="9" width="4" height="3" fill="#14b8a6" />
        <rect x="2" y="11" width="3" height="3" fill="#0f766e" />
        <rect x="3" y="12" width="1" height="1" fill="#ccfbf1" />
        {/* Sparkle */}
        <rect x="3" y="2" width="1" height="2" fill="#2dd4bf" />
        <rect x="2" y="3" width="3" height="1" fill="#2dd4bf" />
        <rect x="13" y="12" width="2" height="2" fill="#0d9488" />
      </svg>
    )
  }
  if (id === "explore" || tone === "amber") {
    return (
      <svg viewBox="0 0 16 16" shapeRendering="crispEdges" aria-hidden>
        {/* Stacked pixel blocks with bold + badge */}
        <rect x="2" y="4" width="8" height="8" fill="#ea580c" />
        <rect x="3" y="5" width="6" height="6" fill="#fb923c" />
        <rect x="3" y="5" width="6" height="2" fill="#fdba74" />
        <rect x="4" y="8" width="4" height="1" fill="#fff7ed" />
        <rect x="4" y="10" width="2" height="1" fill="#fff7ed" />
        {/* Bold + badge */}
        <rect x="9" y="1" width="5" height="7" fill="#c2410c" />
        <rect x="8" y="2" width="7" height="5" fill="#f59e0b" />
        <rect x="11" y="2" width="1" height="5" fill="#ffffff" />
        <rect x="9" y="4" width="5" height="1" fill="#ffffff" />
        {/* Accent sparkle */}
        <rect x="11" y="12" width="1" height="2" fill="#f97316" />
        <rect x="10" y="13" width="3" height="1" fill="#f97316" />
      </svg>
    )
  }
  return <img src={fallback} alt="" />
}
