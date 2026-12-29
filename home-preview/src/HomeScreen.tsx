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
import {
  ArrowIcon,
  BookmarkIcon,
  ChartIcon,
  ChevronIcon,
  ClockIcon,
  CodeIcon,
  FlaskIcon,
  FolderIcon,
  GearIcon,
  HomeIcon,
  PlayIcon,
  PlusIcon,
  SwapIcon,
} from "./icons"

export type HomeCard = {
  id: string
  title: string
  body: string
  action: string
  tone: "violet" | "teal" | "amber"
  art: string
  icon: "folder" | "swap" | "code"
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
  resume: { kicker: string; title: string; action: string } | null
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
    { id: "new", label: "New" },
    { id: "saved", label: "Saved" },
    { id: "history", label: "History" },
    { id: "insights", label: "Insights" },
  ],
  cards: [
    {
      id: "new",
      title: "New project",
      body: "Describe an idea. Generation needs an LLM API key.",
      action: "Start building",
      tone: "violet",
      art: card1,
      icon: "folder",
    },
    {
      id: "fix",
      title: "Fix an issue",
      body: "Connect GitHub, GitLab, or Bitbucket and pick a real issue.",
      action: "Connect repo",
      tone: "teal",
      art: card2,
      icon: "swap",
    },
    {
      id: "explore",
      title: "Explore code",
      body: "Paste existing code. Run it on\nSprite. Alternatives need an LLM\nAPI key.",
      action: "Paste code",
      tone: "amber",
      art: card3,
      icon: "code",
    },
  ],
  resume: { kicker: "CONTINUE · ROUND 1", title: "Tab contrast check", action: "Resume" },
  savedResume: { title: "Resume #1", round: "Round 1" },
}

const cardIcons = {
  folder: FolderIcon,
  swap: SwapIcon,
  code: CodeIcon,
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
  activeNav = "home",
  onNavigate,
  onSettings,
  onProfile,
  onCard,
  onResume,
}: Props) {
  const [collapsed, setCollapsed] = useState(false)

  return (
    <div className="home-exact">
    <div className={still ? "viewport still" : "viewport"}>
      <div className="sky-fill" style={{ backgroundImage: `url(${sky})` }} />
      <div className={collapsed ? "stage collapsed" : "stage"}>
        <img className="sky" src={sky} alt="" />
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
            const Icon = cardIcons[card.icon]
            return (
              <article
                key={card.id}
                className={`card tone-${card.tone}`}
                style={{ backgroundImage: `url(${card.art})` } as CSSProperties}
              >
                <div className="tile">
                  <Icon />
                </div>
                <h2>{card.title}</h2>
                <p>{card.body}</p>
                <button className="card-btn" type="button" onClick={() => onCard?.(card.id)}>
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
  )
}
