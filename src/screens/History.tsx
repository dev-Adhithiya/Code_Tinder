import { useState } from "react";
import { defaultStage, latestRound, timeAgo, useStore } from "../state/store";
import PixelIcon from "../components/PixelIcon";
import { Button, Chip, OutcomeBadge, SectionTitle } from "../components/ui";

export default function History() {
  const { state, go, dispatch } = useStore();
  const [tab, setTab] = useState<"all" | "active" | "completed">("all");
  const sessions = state.sessionOrder
    .map((id) => state.sessions[id])
    .filter(
      (s) =>
        s && (tab === "all" || (tab === "active" ? s.status !== "completed" : s.status === tab)),
    );
  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <SectionTitle
        eyebrow="EVERY CHALLENGE"
        title="Session history"
        action={
          <Button icon="rocket" onClick={() => go({ name: "home" })}>
            New challenge
          </Button>
        }
      />
      <div className="flex gap-2" role="tablist">
        {(["all", "active", "completed"] as const).map((t) => (
          <button
            key={t}
            role="tab"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
            className={`rounded-full px-4 py-2 text-sm font-extrabold capitalize ${tab === t ? "bg-[#7b5cf5] text-white" : "bg-white/80 text-[#6d6794]"}`}
          >
            {t === "active" ? "In progress" : t}
          </button>
        ))}
      </div>
      <div className="space-y-3">
        {sessions.map((s) => {
          const r = latestRound(s);
          const total = s.rounds.reduce((n, x) => n + x.candidateIds.length, 0);
          const outcomes = s.rounds.flatMap((x) =>
            Object.values(x.reports).map((rep) => rep.outcome),
          );
          const final = s.finalCandidateId ? state.candidates[s.finalCandidateId] : null;
          return (
            <article
              key={s.id}
              className="soft-card flex flex-col gap-4 rounded-[26px] p-5 md:flex-row md:items-center"
            >
              <span className="grid h-14 w-14 shrink-0 place-items-center rounded-[16px] bg-[#f3eeff] text-lg font-black text-[#7b5cf5]">
                #{s.number}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-black">{s.challenge.title}</h3>
                  {s.status === "completed" ? (
                    <Chip tone="mint" icon="check">
                      Completed
                    </Chip>
                  ) : s.status === "paused" ? (
                    <Chip tone="sky">Paused · {r.status}</Chip>
                  ) : (
                    <Chip tone="sun">In progress · {r.status}</Chip>
                  )}
                </div>
                {s.challenge.repo && (
                  <div className="mt-1 text-sm font-bold text-[#6d6794]">
                    {s.challenge.repo.fullName} · {s.challenge.repo.defaultBranch}
                  </div>
                )}
                <div className="mt-1 text-sm text-ink-soft">
                  {s.rounds.length} round{s.rounds.length > 1 ? "s" : ""} · {total} candidates ·
                  updated {timeAgo(s.updatedAt)}
                  {final && (
                    <>
                      {" "}
                      · final: <span className="font-bold text-ink">{final.title}</span>
                    </>
                  )}
                </div>
                {outcomes.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {outcomes.map((o, i) => (
                      <OutcomeBadge key={i} outcome={o} size="sm" />
                    ))}
                  </div>
                )}
              </div>
              <div className="flex gap-2">
                <Button
                  variant="soft"
                  size="sm"
                  icon="branch"
                  onClick={() => go({ name: "session", sessionId: s.id, stage: "versions" })}
                >
                  Versions
                </Button>
                <Button
                  size="sm"
                  icon={s.status === "completed" ? "trophy" : "play"}
                  onClick={() => {
                    if (s.status === "paused") dispatch({ type: "RESUME", sessionId: s.id });
                    go({ name: "session", sessionId: s.id, stage: defaultStage(s) });
                  }}
                >
                  {s.status === "completed" ? "Summary" : "Continue"}
                </Button>
              </div>
            </article>
          );
        })}
        {sessions.length === 0 && (
          <div className="rounded-3xl bg-white/50 p-10 text-center text-ink-soft">
            <PixelIcon name="clock" size={22} className="mx-auto mb-2 text-violet" />
            No sessions here yet.
          </div>
        )}
      </div>
    </div>
  );
}
