import { useEffect, useRef, useState } from "react";
import { latestRound, useStore } from "../../state/store";
import { service } from "../../services/codeTinderService";
import type { Session } from "../../lib/types";
import { MascotScene } from "../../components/PixelWorld";
import PixelIcon from "../../components/PixelIcon";
import { Button, GenerationTag } from "../../components/ui";

const IDEAS = [
  "Single file",
  "Components",
  "Hooks",
  "Schema",
  "Guard clause",
  "Refactor",
  "Quick fix",
  "No framework",
  "Animated",
  "Themed",
  "Typed",
  "Minimal",
];
// Survives StrictMode double effects and remounts while a request is in flight.
const inflight = new Set<string>();

export default function Generating({ session }: { session: Session }) {
  const { state, dispatch, go } = useStore();
  const round = latestRound(session);
  const isGenerating = round.status === "generating";
  const wasGenerating = useRef(isGenerating);
  const [tick, setTick] = useState(0);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!isGenerating) return;
    const key = `${session.id}:${round.index}`;
    if (inflight.has(key)) return;
    inflight.add(key);
    const previous = session.rounds
      .flatMap((r) => r.candidateIds.map((id) => state.candidates[id]))
      .filter(Boolean);
    setError("");
    service
      .generate({ session, roundIndex: round.index, prompt: round.prompt, previous })
      .then((candidates) => {
        inflight.delete(key);
        dispatch({
          type: "CANDIDATES_READY",
          sessionId: session.id,
          roundIndex: round.index,
          candidates,
        });
      })
      .catch((err) => {
        inflight.delete(key);
        setError(err instanceof Error ? err.message : "Generation failed");
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isGenerating, session.id, round.index, attempt]);

  useEffect(() => {
    if (!isGenerating) return;
    const t = setInterval(() => setTick((x) => x + 1), 400);
    return () => clearInterval(t);
  }, [isGenerating]);

  useEffect(() => {
    if (wasGenerating.current && !isGenerating) {
      const t = setTimeout(
        () => go({ name: "session", sessionId: session.id, stage: "swipe" }),
        900,
      );
      return () => clearTimeout(t);
    }
    if (!isGenerating) go({ name: "session", sessionId: session.id, stage: "swipe" });
  }, [isGenerating, go, session.id]);

  const what = session.challenge.kind === "pr" ? "fixes" : "starters";

  return (
    <div className="flex flex-col items-center px-4 py-6 text-center">
      <MascotScene height={210} size={140} walkRange={180} className="w-full max-w-xl" />
      <h2 className="mt-6 text-3xl font-black tracking-tight">
        {error
          ? "Generation did not run"
          : isGenerating
            ? round.kind === "improvement"
              ? `Cooking better ${what}…`
              : `Generating ${what}…`
            : "Ready!"}
      </h2>
      {round.prompt && <p className="mt-2 max-w-md text-sm text-ink-soft">"{round.prompt}"</p>}
      {!error && (
        <p className="mt-2 text-sm text-ink-soft">
          This session will line up 5 or 6 working alternatives.
        </p>
      )}
      {!error && (
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          {[0, 1, 2, 3, 4, 5].map((slot) => (
            <div
              key={slot}
              className="relative grid h-16 w-16 place-items-center overflow-hidden rounded-[18px] bg-white/90 sm:h-20 sm:w-20"
            >
              <div className="absolute inset-y-0 left-0 w-1/2 animate-scan bg-gradient-to-r from-transparent via-lav-200 to-transparent" />
              <div className="relative flex flex-col items-center gap-1.5">
                <PixelIcon name="code" size={20} className="text-violet" />
                <span className="text-[11px] font-extrabold text-[#6d6794]">
                  {IDEAS[(tick + slot * 3) % IDEAS.length]}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
      {!error && (
        <div className="mt-6">
          <GenerationTag
            grok="Grok bots are writing distinct implementations."
            missing={
              session.challenge.kind === "code"
                ? "Add an LLM API key to generate alternatives. Submitted code is kept as-is."
                : "Add an LLM API key to generate implementations."
            }
          />
        </div>
      )}
      {error && (
        <div className="mt-3 flex flex-col items-center gap-3">
          <p className="text-sm font-bold text-pink-deep">{error}</p>
          <Button variant="soft" onClick={() => setAttempt((n) => n + 1)}>
            Try again
          </Button>
        </div>
      )}
    </div>
  );
}
