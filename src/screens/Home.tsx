import { useEffect } from "react"
import HomeScreen, { defaultHomeData, type HomeData } from "../../home-preview/src/HomeScreen"
import "../../home-preview/src/home.css"
import { useGenerationMode } from "../components/ui"
import { defaultStage, latestRound, useStore } from "../state/store"
import type { Workflow } from "../lib/types"

const cardWorkflow: Record<string, Workflow> = {
  new: "project",
  fix: "pr",
  explore: "code",
}

export default function Home() {
  const { state, go, dispatch } = useStore()
  const generation = useGenerationMode()

  useEffect(() => {
    document.body.dataset.homeExact = "on"
    return () => {
      delete document.body.dataset.homeExact
    }
  }, [])

  const sessions = state.sessionOrder.map((id) => state.sessions[id]).filter(Boolean)
  const active = sessions.find((session) => session.status === "active" || session.status === "paused")
  const name = state.settings.name || state.user?.name || "A"
  const round = active ? latestRound(active).index + 1 : 1

  const data: HomeData = {
    ...defaultHomeData,
    badge: generation.mode === "configured" ? generation.label : "LLM REQUIRED",
    avatar: name.trim().slice(0, 1).toUpperCase() || "A",
    resume: active
      ? {
          kicker: `CONTINUE · ROUND ${round}`,
          title: active.challenge.title,
          action: "Resume",
          meta: active.challenge.repo
            ? `${active.challenge.repo.fullName} · ${active.challenge.repo.defaultBranch}`
            : active.shipped?.branch
              ? active.shipped.branch
              : undefined,
        }
      : null,
    savedResume: active
      ? {
          title: `${active.status === "paused" ? "Paused" : "Resume"} #${active.number}`,
          round: `Round ${round}`,
        }
      : null,
  }

  const openActive = () => {
    if (!active) return
    if (active.status === "paused") dispatch({ type: "RESUME", sessionId: active.id })
    go({ name: "session", sessionId: active.id, stage: defaultStage(active) })
  }

  return (
    <HomeScreen
      data={data}
      embedded
      activeNav="home"
      onNavigate={(id) => {
        if (id === "home") go({ name: "home" })
        else if (id === "saved" || id === "history" || id === "insights") go({ name: id })
      }}
      onSettings={() => go({ name: "settings" })}
      onProfile={() => go({ name: "profile" })}
      onCard={(id) => {
        const workflow = cardWorkflow[id]
        if (workflow) go({ name: "explore", workflow })
      }}
      onResume={openActive}
    />
  )
}
