import { useState } from "react";
import { latestRound, useStore } from "../../state/store";
import type { Decision, Session } from "../../lib/types";
import PixelIcon from "../../components/PixelIcon";
import { Button, Checkbox, DECISIONS, OutcomeBadge } from "../../components/ui";

const ORDER: Decision[] = ["like", "save", "reject", "skip"];

/** Review decisions, change them, and choose which candidates to test. */
export default function Review({ session }: { session: Session }) {
  const { state, dispatch, go } = useStore();
  const round = latestRound(session);
  const cands = round.candidateIds.map((id) => state.candidates[id]).filter(Boolean);
  const locked = round.status === "validating" || round.status === "validated";
  const undecided = cands.filter((c) => !round.decisions[c.id]);
  const [test, setTest] = useState<string[]>(() =>
    cands.filter((c) => round.decisions[c.id] === "like" && !round.reports[c.id]).map((c) => c.id),
  );
  const toggle = (id: string) =>
    setTest((xs) => (xs.includes(id) ? xs.filter((x) => x !== id) : [...xs, id]));
  const liked = cands.filter((c) => round.decisions[c.id] === "like").map((c) => c.id);

  const run = () => {
    dispatch({
      type: "START_VALIDATION",
      sessionId: session.id,
      roundIndex: round.index,
      ids: test,
    });
    go({ name: "session", sessionId: session.id, stage: "validating" });
  };

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-5 flex items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-black">Your picks</h2>
          <p className="text-sm text-ink-soft">
            {locked ? "Locked while testing." : "Change your mind, then tick what to test."}
          </p>
        </div>
        <div className="flex gap-3 text-sm font-black">
          {ORDER.map((d) => (
            <span
              key={d}
              className="flex items-center gap-1"
              style={{ color: DECISIONS[d].color }}
              title={DECISIONS[d].label}
            >
              <PixelIcon name={DECISIONS[d].icon} size={13} />
              <span className="text-ink">
                {Object.values(round.decisions).filter((x) => x === d).length}
              </span>
            </span>
          ))}
        </div>
      </div>

      <div className="space-y-2.5">
        {cands.map((c) => {
          const d = round.decisions[c.id];
          const report = round.reports[c.id];
          return (
            <div
              key={c.id}
              className={`flex items-center gap-3 rounded-[22px] bg-white/75 p-3 pl-4 transition ${test.includes(c.id) ? "ring-2 ring-violet" : ""}`}
            >
              {report ? (
                <OutcomeBadge outcome={report.outcome} size="sm" />
              ) : c.latestValidation ? (
                <OutcomeBadge outcome={c.latestValidation.verdict} size="sm" />
              ) : (
                <Checkbox
                  checked={test.includes(c.id)}
                  onChange={() => toggle(c.id)}
                  label={`Test ${c.title}`}
                />
              )}
              <button
                onClick={() => dispatch({ type: "DETAIL", id: c.id })}
                className="min-w-0 flex-1 text-left"
              >
                <span className="block truncate font-black hover:text-violet">{c.title}</span>
                <span className="block truncate text-xs text-ink-faint">{c.family}</span>
              </button>
              <div className="flex gap-1" role="radiogroup" aria-label={`Decision for ${c.title}`}>
                {ORDER.map((opt) => {
                  const on = d === opt;
                  return (
                    <button
                      key={opt}
                      role="radio"
                      aria-checked={on}
                      aria-label={DECISIONS[opt].verb}
                      title={DECISIONS[opt].verb}
                      disabled={locked && !on}
                      onClick={() =>
                        !locked &&
                        dispatch({
                          type: "DECIDE",
                          sessionId: session.id,
                          roundIndex: round.index,
                          candidateId: c.id,
                          decision: opt,
                        })
                      }
                      className={`grid h-9 w-9 place-items-center rounded-full transition ${on ? "bg-white shadow" : "text-lav-300 hover:text-ink-faint disabled:opacity-30"}`}
                      style={on ? { color: DECISIONS[opt].color } : undefined}
                    >
                      <PixelIcon name={DECISIONS[opt].icon} size={14} />
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <Button
          variant="soft"
          icon="compare"
          disabled={cands.length < 2}
          onClick={() =>
            go({ name: "session", sessionId: session.id, stage: "compare", compare: liked })
          }
        >
          Compare
        </Button>
        {undecided.length > 0 && (
          <button
            className="text-sm font-bold text-sun-deep"
            onClick={() => go({ name: "session", sessionId: session.id, stage: "swipe" })}
          >
            {undecided.length} still to swipe
          </button>
        )}
        <Button
          className="ml-auto"
          icon="flask"
          disabled={!test.length || undecided.length > 0}
          onClick={run}
        >
          Test {test.length || ""} selected
        </Button>
      </div>
    </div>
  );
}
