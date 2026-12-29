import { useEffect, useState } from "react";
import { useStore, defaultStage, latestRound, timeAgo } from "../state/store";
import RefMascot from "../components/RefMascot";
import HomeReference from "../components/HomeReference";
import WorkflowCards from "../components/WorkflowCards";
import { OutcomeBadge, ProviderBadge } from "../components/ui";
import PixelIcon from "../components/PixelIcon";

export default function Home({
  exact = false,
  onCollapse,
}: {
  exact?: boolean;
  onCollapse?: () => void;
}) {
  const { state, go, dispatch } = useStore();
  const [desktop, setDesktop] = useState(
    () => typeof window !== "undefined" && window.matchMedia("(min-width: 1024px)").matches,
  );
  useEffect(() => {
    const media = window.matchMedia("(min-width: 1024px)");
    const sync = () => setDesktop(media.matches);
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, []);
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem("code-tinder:sidebar-collapsed") === "1";
    } catch {
      return false;
    }
  });
  useEffect(() => {
    const sync = () => {
      try {
        setCollapsed(localStorage.getItem("code-tinder:sidebar-collapsed") === "1");
      } catch {
        setCollapsed(false);
      }
    };
    window.addEventListener("ct-collapse-sidebar", sync);
    window.addEventListener("ct-sidebar", sync);
    return () => {
      window.removeEventListener("ct-collapse-sidebar", sync);
      window.removeEventListener("ct-sidebar", sync);
    };
  }, []);
  if (exact && desktop && !collapsed && onCollapse)
    return <HomeReference onCollapse={onCollapse} />;
  const sessions = state.sessionOrder.map((id) => state.sessions[id]).filter(Boolean);
  const active = sessions.find((s) => s.status === "active" || s.status === "paused");
  const recent = sessions.filter((s) => s !== active).slice(0, 3);

  return (
    <div className="mx-auto flex w-full max-w-[980px] flex-col gap-4 lg:gap-5">
      <section className="flex flex-col items-center gap-1 pt-1 text-center sm:flex-row sm:items-center sm:gap-3 sm:text-left">
        <RefMascot size={128} className="shrink-0" />
        <div className="min-w-0 pb-1">
          <div className="text-[13px] font-extrabold tracking-[0.08em] text-[#7b5cf5]">
            HEY THERE!<span className="hey-caret">_</span>
          </div>
          <h1 className="mt-1 text-[34px] leading-[0.96] font-black tracking-tight text-[#1d1848] sm:text-[42px] lg:text-[46px]">
            What are we
            <br />
            <span className="text-[#8b4de0]">shipping</span> today?
          </h1>
          <p className="mt-2 text-[13px] font-semibold text-[#6d6794] sm:text-[14px]">
            Get several solutions, swipe your favourites, ship the one that works.
          </p>
        </div>
      </section>

      <WorkflowCards onPick={(w) => go({ name: "explore", workflow: w })} />

      {active && (
        <button
          onClick={() => {
            if (active.status === "paused") dispatch({ type: "RESUME", sessionId: active.id });
            go({ name: "session", sessionId: active.id, stage: defaultStage(active) });
          }}
          className="flex w-full items-center gap-3 rounded-[22px] border border-white/80 bg-white/90 px-4 py-3 text-left shadow-[0_14px_28px_-20px_rgba(91,61,216,0.45)] backdrop-blur-md transition hover:-translate-y-0.5"
        >
          {active.challenge.repo ? (
            <ProviderBadge provider={active.challenge.repo.provider} size={40} />
          ) : (
            <span className="grid h-10 w-10 place-items-center rounded-[12px] bg-[#f3eeff] text-[#7b5cf5]">
              <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden>
                <path
                  d="M4 8.5V18a1.5 1.5 0 0 0 1.5 1.5h13A1.5 1.5 0 0 0 20 18V10a1.5 1.5 0 0 0-1.5-1.5H12L10 6.5H5.5A1.5 1.5 0 0 0 4 8.5Z"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinejoin="round"
                />
              </svg>
            </span>
          )}
          <span className="min-w-0 flex-1">
            <span className="block text-[11px] font-extrabold tracking-wide text-[#9a93c0]">
              CONTINUE · ROUND {latestRound(active).index + 1}
            </span>
            <span className="block truncate text-[15px] font-black text-[#1d1848]">
              {active.challenge.title}
            </span>
          </span>
          <span className="flex items-center gap-1.5 rounded-full bg-[#6d4dff] px-4 py-2 text-[13px] font-extrabold text-white">
            Resume
            <svg viewBox="0 0 12 12" className="h-3 w-3" aria-hidden>
              <path d="M3 2.2v7.6L10 6 3 2.2Z" fill="currentColor" />
            </svg>
          </span>
        </button>
      )}

      {recent.length > 0 && (
        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-black">Recent</h2>
            <button
              onClick={() => go({ name: "history" })}
              className="text-sm font-extrabold text-violet"
            >
              All sessions
            </button>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            {recent.map((s) => {
              const outcome = s.rounds
                .flatMap((r) => Object.values(r.reports))
                .find((r) => r.candidateId === s.finalCandidateId)?.outcome;
              return (
                <button
                  key={s.id}
                  onClick={() => go({ name: "session", sessionId: s.id, stage: defaultStage(s) })}
                  className="rounded-[22px] bg-white/60 p-4 text-left transition hover:bg-white"
                >
                  <div className="flex items-center gap-2 text-ink-faint">
                    <PixelIcon name={s.challenge.kind === "pr" ? "pr" : "folder"} size={13} />
                    <span className="text-xs font-bold">{timeAgo(s.updatedAt)}</span>
                    {outcome && (
                      <span className="ml-auto">
                        <OutcomeBadge outcome={outcome} size="sm" />
                      </span>
                    )}
                  </div>
                  <div className="mt-2 line-clamp-2 text-sm font-black">{s.challenge.title}</div>
                </button>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
