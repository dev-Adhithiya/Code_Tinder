import { useEffect, useState } from "react";
import { latestRound, useStore } from "../../state/store";
import { service, VALIDATION_STAGES } from "../../services/codeTinderService";
import type { Session } from "../../lib/types";
import RefMascot from "../../components/RefMascot";
import PixelIcon from "../../components/PixelIcon";
import { Button, OutcomeBadge } from "../../components/ui";

const running = new Set<string>();

export default function Validating({ session }: { session: Session }) {
  const { state, dispatch, go } = useStore();
  const round = latestRound(session);
  const ids = round.selectedIds;
  const pending = ids.filter((id) => !round.reports[id]);
  const done = round.status === "validated";
  const currentId = pending[0];
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    if (round.status !== "validating") return;
    const key = `${session.id}:${round.index}:${retry}`;
    if (running.has(key)) return;
    running.add(key);
    setError("");
    (async () => {
      try {
        for (const id of pending) {
          const result = await service.validate(state.candidates[id], session.challenge, (p) =>
            dispatch({ type: "PROGRESS", candidateId: id, stage: p.stage, log: p.log }),
          );
          dispatch({ type: "UPSERT_CANDIDATE", candidate: result.implementation });
          dispatch({ type: "REPORT", sessionId: session.id, roundIndex: round.index, report: result.report });
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : "Sprite validation failed");
      } finally {
        running.delete(key);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [round.status, session.id, round.index, retry]);

  if (!ids.length)
    return (
      <div className="py-12 text-center">
        <p className="font-bold">Nothing picked for testing yet.</p>
        <Button
          className="mt-4"
          onClick={() => go({ name: "session", sessionId: session.id, stage: "review" })}
        >
          Pick candidates
        </Button>
      </div>
    );

  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-6 flex flex-col items-center text-center">
        {done ? (
          <RefMascot
            size={110}
            mood="cheer"
            greet
            bubble="none"
            reaction={
              ids.some((id) => round.reports[id]?.outcome === "BROKE")
                ? "BROKE"
                : ids.some((id) => round.reports[id]?.outcome === "UNCLEAR")
                  ? "UNCLEAR"
                  : "SURVIVED"
            }
          />
        ) : (
          <RefMascot size={110} mood="thinking" pose="laptop" message="Running Sprite…" />
        )}
        <h2 className="mt-3 text-2xl font-black">
          {done ? "Testing done!" : "Running execution validation…"}
        </h2>
        <p className="mt-2 text-sm text-ink-soft">
          Each selected implementation is executed on Sprite and classified as SURVIVED, BROKE, or
          UNCLEAR.
        </p>
        {error && (
          <div className="mt-2 flex flex-col items-center gap-2">
            <p className="text-sm font-bold text-pink-deep">{error}</p>
            <Button size="sm" variant="soft" onClick={() => setRetry((n) => n + 1)}>
              Retry remaining tests
            </Button>
          </div>
        )}
      </div>
      <div className="space-y-3">
        {ids.map((id) => {
          const c = state.candidates[id];
          const finished = !!round.reports[id];
          const isCurrent = id === currentId && !done;
          const p = state.progress[id];
          const stage = finished ? VALIDATION_STAGES.length : (p?.stage ?? 0);
          const report = round.reports[id];
          return (
            <div
              key={id}
              className={`cursor-inspect hover-lift rounded-[22px] bg-white/80 p-4 ${isCurrent ? "ring-2 ring-violet" : ""}`}
            >
              <div className="flex items-center gap-3">
                <span
                  className={`grid h-9 w-9 place-items-center rounded-full ${finished ? "bg-[#1d1848] text-white" : isCurrent ? "bg-[#7b5cf5] text-white" : "bg-lav-100 text-ink-faint"}`}
                >
                  <PixelIcon name={finished ? "lock" : isCurrent ? "flask" : "clock"} size={14} />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="truncate font-black">{c?.title}</div>
                  <div className="truncate font-mono text-xs text-ink-faint">
                    {finished
                      ? (report?.summary ?? "done")
                      : isCurrent
                        ? (p?.logs.at(-1) ?? "starting…")
                        : "queued"}
                  </div>
                </div>
                {report && <OutcomeBadge outcome={report.outcome} size="sm" />}
              </div>
              <div className="mt-3 flex gap-1">
                {VALIDATION_STAGES.map((s, i) => (
                  <div
                    key={s}
                    title={s}
                    className={`h-2 flex-1 ${i < stage ? "bg-violet" : i === stage && isCurrent ? "animate-blink bg-violet/60" : "bg-lav-200"}`}
                  />
                ))}
              </div>
            </div>
          );
        })}
      </div>
      {done && (
        <div className="mt-6 flex justify-center">
          <Button
            size="lg"
            icon="eye"
            className="animate-pop"
            onClick={() => go({ name: "session", sessionId: session.id, stage: "reveal" })}
          >
            See results
          </Button>
        </div>
      )}
    </div>
  );
}
