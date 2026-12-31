import { defaultStage, latestRound, useStore } from "../../state/store";
import type { Session, Stage } from "../../lib/types";
import PixelIcon, { type IconName } from "../../components/PixelIcon";
import { ProviderBadge } from "../../components/ui";
import ContextChat from "./ContextChat";
import Generating from "./Generating";
import Swipe from "./Swipe";
import Review from "./Review";
import CompareView from "./CompareView";
import Validating from "./Validating";
import Reveal from "./Reveal";
import Improve from "./Improve";
import Ship from "./Ship";
import Versions from "./Versions";
import Overview from "./Overview";

const statusRank = { generating: 1, swiping: 2, reviewing: 3, validating: 4, validated: 5 };

function steps(
  session: Session,
): { id: Stage; label: string; icon: IconName; rank: number; also?: Stage[] }[] {
  const contextStep =
    session.challenge.kind === "pr" || session.challenge.kind === "code"
      ? [{ id: "context" as const, label: "Context", icon: "list" as IconName, rank: 1 }]
      : [];
  return [
    ...contextStep,
    { id: "swipe", label: "Swipe", icon: "heart", rank: 2, also: ["generating"] },
    { id: "review", label: "Review", icon: "list", rank: 3, also: ["compare"] },
    { id: "validating", label: "Test", icon: "flask", rank: 4 },
    { id: "reveal", label: "Results", icon: "trophy", rank: 5, also: ["improve"] },
    {
      id: "ship",
      label: session.challenge.kind === "pr" || session.challenge.repo ? "Ship PR" : "Export",
      icon: session.challenge.kind === "pr" || session.challenge.repo ? "pr" : "download",
      rank: 5,
    },
  ];
}

function Stepper({ session, stage }: { session: Session; stage: Stage }) {
  const { go } = useStore();
  const rank = session.status === "completed" ? 5 : statusRank[latestRound(session).status];
  const list = steps(session);
  const currentIdx = list.findIndex((s) => s.id === stage || s.also?.includes(stage));
  return (
    <nav aria-label="Session progress" className="scrollbar-soft overflow-x-auto">
      <ol className="flex min-w-max items-center gap-1">
        {list.map((s, i) => {
          const reachable = s.rank <= rank;
          const on = i === currentIdx;
          const done = !on && i < currentIdx;
          return (
            <li key={s.id} className="flex items-center gap-1">
              <button
                disabled={!reachable}
                onClick={() => go({ name: "session", sessionId: session.id, stage: s.id })}
                aria-current={on ? "step" : undefined}
                title={s.label}
                className={`flex h-9 items-center gap-2 rounded-full px-3 text-sm font-extrabold transition ${
                  on
                    ? "bg-[#7b5cf5] text-white"
                    : done
                      ? "bg-mint-soft text-mint-deep"
                      : reachable
                        ? "bg-white/85 text-[#6d6794] hover:bg-white"
                        : "bg-white/70 text-ink-faint"
                }`}
              >
                <PixelIcon name={done ? "check" : s.icon} size={12} />
                <span className={on ? "" : "hidden md:inline"}>{s.label}</span>
              </button>
              {i < list.length - 1 && (
                <span className={`h-1 w-2 ${i < currentIdx ? "bg-mint" : "bg-lav-300/70"}`} />
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

export default function SessionScreen({
  sessionId,
  stage: requested,
  compare,
  pick,
}: {
  sessionId: string;
  stage?: Stage;
  compare?: string[];
  pick?: string;
}) {
  const { state, go, dispatch } = useStore();
  const session = state.sessions[sessionId];
  if (!session)
    return (
      <div className="py-20 text-center">
        <p className="font-bold">That session no longer exists.</p>
        <button className="mt-3 font-extrabold text-violet" onClick={() => go({ name: "home" })}>
          Go home
        </button>
      </div>
    );
  const stage = requested ?? defaultStage(session);
  const round = latestRound(session);
  const ch = session.challenge;

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <button
          onClick={() => go({ name: "session", sessionId, stage: "overview" })}
          className="flex min-w-0 flex-1 items-center gap-3 text-left"
          title="Challenge details"
        >
          {ch.repo ? (
            <ProviderBadge provider={ch.repo.provider} size={38} />
          ) : (
            <span className="grid h-[38px] w-[38px] shrink-0 place-items-center rounded-[12px] bg-[#f3eeff] text-[#7b5cf5]">
              <PixelIcon name="folder" size={17} />
            </span>
          )}
          <span className="min-w-0">
            <span className="block truncate text-xs font-extrabold text-ink-faint">
              {ch.repo && ch.issue
                ? `${ch.repo.fullName} · #${ch.issue.number}`
                : ch.repo
                  ? `${ch.repo.fullName} · Add features`
                  : ch.kind === "code"
                    ? `Add features · ${ch.language}`
                    : `New project · ${ch.stack ?? "React"}`}
              {round.index > 0 && ` · Round ${round.index + 1}`}
            </span>
            <span className="block truncate text-lg font-black">{ch.title}</span>
          </span>
        </button>
        <Stepper session={session} stage={stage} />
        {session.status !== "completed" && (
          <button
            onClick={() => {
              dispatch({ type: session.status === "paused" ? "RESUME" : "PAUSE", sessionId });
              if (session.status !== "paused") go({ name: "history" });
            }}
            className="grid h-9 w-9 place-items-center rounded-full bg-white text-[#6d6794] hover:text-[#1d1848]"
            title={session.status === "paused" ? "Resume session" : "Pause session"}
            aria-label={session.status === "paused" ? "Resume session" : "Pause session"}
          >
            <PixelIcon name={session.status === "paused" ? "play" : "clock"} size={13} />
          </button>
        )}
        <button
          onClick={() => go({ name: "session", sessionId, stage: "versions" })}
          className={`grid h-9 w-9 place-items-center rounded-full ${stage === "versions" ? "bg-[#7b5cf5] text-white" : "bg-white text-[#6d6794] hover:text-[#1d1848]"}`}
          title="Version history"
          aria-label="Version history"
        >
          <PixelIcon name="branch" size={13} />
        </button>
      </div>

      <div key={`${stage}-${round.index}`} className="animate-rise">
        {stage === "overview" && <Overview session={session} />}
        {stage === "context" && <ContextChat session={session} />}
        {stage === "generating" && <Generating session={session} />}
        {stage === "swipe" && <Swipe session={session} />}
        {stage === "review" && <Review session={session} />}
        {stage === "compare" && <CompareView ids={compare} session={session} />}
        {stage === "validating" && <Validating session={session} />}
        {stage === "reveal" && <Reveal session={session} />}
        {stage === "improve" && <Improve session={session} />}
        {stage === "ship" && <Ship session={session} initialPick={pick} />}
        {stage === "versions" && <Versions session={session} />}
      </div>
    </div>
  );
}
