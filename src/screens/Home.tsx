import { useStore, defaultStage, latestRound } from "../state/store";
import RefMascot from "../components/RefMascot";
import WorkflowCards from "../components/WorkflowCards";
import { ProviderBadge } from "../components/ui";

export default function Home() {
  const { state, go, dispatch } = useStore();
  const sessions = state.sessionOrder.map((id) => state.sessions[id]).filter(Boolean);
  const active = sessions.find((s) => s.status === "active" || s.status === "paused");

  const openActive = () => {
    if (!active) return;
    if (active.status === "paused") dispatch({ type: "RESUME", sessionId: active.id });
    go({ name: "session", sessionId: active.id, stage: defaultStage(active) });
  };

  return (
    <div className="home-shell mx-auto flex w-full max-w-[820px] flex-col lg:pt-1">
      <section className="home-hero flex flex-col items-center gap-1 text-center sm:flex-row sm:items-end sm:gap-2 sm:text-left">
        <RefMascot size={176} className="home-hero-mascot shrink-0" />
        <div className="min-w-0 pb-1 sm:pb-3">
          <div className="font-pixel text-[13px] font-semibold tracking-[0.16em] text-[#7b5cf5]">
            HEY THERE!<span className="hey-caret">_</span>
          </div>
          <h1 className="mt-1 text-[34px] leading-[0.92] font-black tracking-tight text-[#1f1a56] sm:text-[40px] lg:text-[44px]">
            What are we
            <br />
            <span className="home-shipping">shipping</span> today?
          </h1>
          <p className="mt-2 text-[13px] font-semibold text-[#8072a0] sm:text-[14px]">
            Get several solutions, swipe your favourites, ship the one that works.
          </p>
        </div>
      </section>

      <div className="mt-2 lg:mt-3">
        <WorkflowCards onPick={(w) => go({ name: "explore", workflow: w })} />
      </div>

      {active && (
        <button
          type="button"
          onClick={openActive}
          className="home-resume mt-3 flex w-full items-center gap-3 rounded-[22px] border border-white/80 bg-white/88 px-3.5 py-2.5 text-left shadow-[0_16px_30px_-22px_rgba(91,61,216,0.5)] backdrop-blur-md transition hover:-translate-y-0.5 lg:mt-3.5"
        >
          {active.challenge.repo ? (
            <ProviderBadge provider={active.challenge.repo.provider} size={40} />
          ) : (
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[12px] bg-[#f3eeff] text-[#7b5cf5]">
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
            <span className="block text-[10px] font-extrabold tracking-[0.12em] text-[#9a93c0]">
              CONTINUE · ROUND {latestRound(active).index + 1}
            </span>
            <span className="mt-0.5 block truncate text-[15px] font-black text-[#1f1a56]">
              {active.challenge.title}
            </span>
          </span>
          <span className="flex items-center gap-1.5 rounded-full bg-[#6d4dff] px-4 py-2 text-[13px] font-extrabold text-white shadow-[0_10px_16px_-10px_rgba(90,40,200,0.9)]">
            Resume
            <svg viewBox="0 0 12 12" className="h-3 w-3" aria-hidden>
              <path d="M3 2.2v7.6L10 6 3 2.2Z" fill="currentColor" />
            </svg>
          </span>
        </button>
      )}
    </div>
  );
}
