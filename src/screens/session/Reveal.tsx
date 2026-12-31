import { useMemo } from "react";
import { latestRound, useStore } from "../../state/store";
import type { Candidate, Session } from "../../lib/types";
import { entries, rankSurvivors, type Entry } from "../../lib/insights";
import RefMascot from "../../components/RefMascot";
import PixelIcon from "../../components/PixelIcon";
import CodeBlock from "../../components/CodeBlock";
import UiPreview from "../../components/UiPreview";
import { Button, DecisionBadge, OutcomeBadge } from "../../components/ui";

/** Results: which options work, best pick first. */
export default function Reveal({ session }: { session: Session }) {
  const { state, go, dispatch } = useStore();
  const round = latestRound(session);
  const list = useMemo(
    () => entries(state.sessions, state.candidates, session.id),
    [state.sessions, state.candidates, session.id],
  );
  const isPr = session.challenge.kind === "pr" || Boolean(session.challenge.repo);

  if (round.status !== "validated" && session.status !== "completed")
    return (
      <div className="py-12 text-center">
        <p className="font-bold">Results appear once testing finishes.</p>
        <Button
          className="mt-4"
          icon="flask"
          onClick={() =>
            go({
              name: "session",
              sessionId: session.id,
              stage: round.status === "validating" ? "validating" : "review",
            })
          }
        >
          {round.status === "validating" ? "Watch tests" : "Pick what to test"}
        </Button>
      </div>
    );

  const passing = rankSurvivors(list);
  const reviewable = list.filter(
    (e) => e.outcome === "UNCLEAR" && (e.decision === "like" || e.decision === "save"),
  );
  const failed = list.filter(
    (e) =>
      e.outcome &&
      e.outcome !== "SURVIVED" &&
      e.roundIndex === round.index &&
      !(e.outcome === "UNCLEAR" && (e.decision === "like" || e.decision === "save") && !passing.length),
  );
  const tested = list.filter((e) => e.outcome).length;
  const untested = round.candidateIds.filter((id) => !round.reports[id]).length;
  const shippable = passing.length ? passing : reviewable;
  const [best, ...rest] = shippable;
  const ship = (c: Candidate) =>
    go({ name: "session", sessionId: session.id, stage: "ship", pick: c.id });

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-col items-center gap-3 text-center sm:flex-row sm:text-left">
        <RefMascot
          size={96}
          greet={!!best}
          mood={best ? "cheer" : "thinking"}
          reaction={best?.outcome ?? failed[0]?.outcome ?? "UNCLEAR"}
          bubble="none"
          topics={[
            best
              ? {
                  label: "Which one should I ship?",
                  answer: `Go with ${best.candidate.title}. It passed every test${best.decision === "like" ? " and it was one you liked" : ""}. ${best.candidate.strengths[0]}.`,
                  pose: "explain",
                }
              : {
                  label: "What now?",
                  answer: "Nothing passed yet. Ask for a few more options and we will test those.",
                  pose: "think",
                },
            ...failed.slice(0, 1).map((f) => ({
              label: `Why did ${f.candidate.title} fail?`,
              answer:
                state.sessions[session.id].rounds[f.roundIndex].reports[f.candidate.id]?.summary ??
                "",
              pose: "think" as const,
            })),
          ]}
        />
        <div>
          <h2 className="text-3xl font-black tracking-tight">
            {best ? (best.outcome === "SURVIVED" ? "We have a winner!" : "Ready to review") : "No winner yet"}
          </h2>
          <p className="text-ink-soft">
            {passing.length} of {tested} tested options work.{" "}
            {best?.outcome === "UNCLEAR" ? "Sprite could not execute this file type, so review the code before shipping. " : ""}
            <span className="text-ink-faint">Tap Bit for advice.</span>
          </p>
        </div>
        <div className="sm:ml-auto text-xs font-bold text-ink-faint">Sprite verdicts</div>
      </div>

      {best && (
        <div className="soft-card animate-pop overflow-hidden rounded-[30px] p-5 sm:p-6">
          <div className="flex flex-wrap items-center gap-2">
            <span className="flex items-center gap-1.5 rounded-full bg-sun px-2.5 py-1 text-xs font-extrabold text-white">
              <PixelIcon name="trophy" size={11} /> {best.outcome === "SURVIVED" ? "BEST PICK" : "REVIEW PICK"}
            </span>
            <DecisionBadge decision={best.decision} size="sm" />
            <OutcomeBadge outcome={best.outcome ?? "UNCLEAR"} size="sm" />
            {best.roundIndex > 0 && (
              <span className="text-xs font-bold text-ink-faint">Round {best.roundIndex + 1}</span>
            )}
          </div>
          <h3 className="mt-3 text-2xl font-black">{best.candidate.title}</h3>
          <p className="text-ink-soft">{best.candidate.summary}</p>
          <div className="mt-4 space-y-4">
            <UiPreview
              code={best.candidate.code}
              lang={best.candidate.codeLang}
              filename={best.candidate.filename}
            />
            <CodeBlock
              code={best.candidate.code}
              lang={best.candidate.codeLang}
              filename={best.candidate.filename}
              size="sm"
              maxLines={9}
            />
          </div>
          <div className="mt-5 flex flex-wrap gap-3">
            <Button
              variant="mint"
              size="lg"
              icon={isPr ? "pr" : "download"}
              onClick={() => ship(best.candidate)}
            >
              {isPr || session.challenge.repo ? "Ship this as a PR" : "Export this project"}
            </Button>
            <Button
              variant="soft"
              icon="eye"
              onClick={() => dispatch({ type: "DETAIL", id: best.candidate.id })}
            >
              Details
            </Button>
          </div>
        </div>
      )}

      {rest.length > 0 && (
        <section>
          <div className="mb-3 flex items-center justify-between">
            <h3 className="font-black">Also works</h3>
            {passing.length > 1 && (
              <button
                className="text-sm font-extrabold text-violet"
                onClick={() =>
                  go({
                    name: "session",
                    sessionId: session.id,
                    stage: "compare",
                    compare: passing.slice(0, 3).map((e) => e.candidate.id),
                  })
                }
              >
                Compare all
              </button>
            )}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {rest.map((e) => (
              <AltCard key={e.candidate.id} e={e} onShip={() => ship(e.candidate)} />
            ))}
          </div>
        </section>
      )}

      {failed.length > 0 && (
        <section>
          <h3 className="mb-2 text-sm font-black text-ink-faint">Didn't pass</h3>
          <div className="space-y-2">
            {failed.map((e) => {
              const r = session.rounds[e.roundIndex].reports[e.candidate.id];
              const bad = r?.tests.find((t) => t.status !== "pass");
              return (
                <button
                  key={e.candidate.id}
                  onClick={() => dispatch({ type: "DETAIL", id: e.candidate.id })}
                  className="flex w-full items-center gap-3 rounded-2xl bg-white/50 p-3 text-left hover:bg-white/80"
                >
                  <OutcomeBadge outcome={e.outcome!} size="sm" />
                  <span className="font-bold">{e.candidate.title}</span>
                  <span className="hidden truncate text-xs text-ink-faint sm:inline">
                    {bad
                      ? `${bad.name}: ${bad.status === "timeout" ? "timed out" : `got ${bad.actual ?? bad.error}`}`
                      : ""}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
        {untested > 0 && (
          <Button
            variant="ghost"
            icon="flask"
            onClick={() => go({ name: "session", sessionId: session.id, stage: "review" })}
          >
            Test {untested} more
          </Button>
        )}
        <Button
          variant={best ? "ghost" : "primary"}
          icon="loop"
          onClick={() => go({ name: "session", sessionId: session.id, stage: "improve" })}
        >
          Get more options
        </Button>
      </div>
    </div>
  );
}

function AltCard({ e, onShip }: { e: Entry; onShip: () => void }) {
  const { dispatch } = useStore();
  return (
    <div className="rounded-[24px] bg-white/80 p-4">
      <div className="flex items-center gap-2">
        <span className="min-w-0 flex-1 truncate font-black">{e.candidate.title}</span>
        <DecisionBadge decision={e.decision} size="sm" />
      </div>
      <p className="mt-1 line-clamp-2 text-sm text-ink-soft">{e.candidate.summary}</p>
      <div className="mt-3 flex gap-2">
        <Button size="sm" variant="soft" icon="check" onClick={onShip}>
          Pick this
        </Button>
        <Button
          size="sm"
          variant="ghost"
          icon="eye"
          onClick={() => dispatch({ type: "DETAIL", id: e.candidate.id })}
        >
          Details
        </Button>
      </div>
    </div>
  );
}
