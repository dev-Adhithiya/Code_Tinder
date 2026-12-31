import { useEffect, useRef, useState } from "react";
import { latestRound, useStore } from "../../state/store";
import { service } from "../../services/codeTinderService";
import type { Session } from "../../lib/types";
import { MascotScene } from "../../components/PixelWorld";
import PixelIcon from "../../components/PixelIcon";
import { Button, GenerationTag, useGenerationMode } from "../../components/ui";

const TASKS = [
  { tag: "Plan", label: "Ask the director for distinct approaches" },
  { tag: "Sample", label: "Write short samples for each idea" },
  { tag: "Review", label: "Score strengths and tradeoffs" },
  { tag: "Queue", label: "Line the samples up for swiping" },
];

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
// Survives StrictMode double effects, remounts, and hot reload while a request is in flight.
const inflight: Set<string> =
  (globalThis as typeof globalThis & { __codeTinderGenerate?: Set<string> }).__codeTinderGenerate ?? new Set<string>();
(globalThis as typeof globalThis & { __codeTinderGenerate?: Set<string> }).__codeTinderGenerate = inflight;

export default function Generating({ session }: { session: Session }) {
  const { state, dispatch, go } = useStore();
  const round = latestRound(session);
  const isGenerating = round.status === "generating";
  const wasGenerating = useRef(isGenerating);
  const [tick, setTick] = useState(0);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const generation = useGenerationMode();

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

  const what = session.challenge.kind === "pr" ? "fixes" : session.challenge.kind === "code" ? "feature samples" : "starters";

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
          This session will line up the short samples chosen in Settings. Full code is written after you like or save one. Generation can take up to 10 minutes.
        </p>
      )}
      {!error && generation.usingDefault && (
        <p className="mt-2 max-w-md text-sm font-bold text-[#8a6418]">
          Using the default key can take time and may fail sometimes. Add your own AI model in Settings for faster and higher quality results.
        </p>
      )}
      {!error && isGenerating && (
        <ol className="mt-5 w-full max-w-md space-y-2 text-left">
          {TASKS.map((task, index) => {
            const active = Math.floor(tick / 4) % TASKS.length === index;
            return (
              <li key={task.tag} className="flex items-center gap-2 rounded-[14px] bg-white/80 px-3 py-2">
                <span className="rounded-full bg-lav-200 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-violet-deep">
                  {task.tag}
                </span>
                <span className={`text-sm font-bold ${active ? "text-ink" : "text-ink-soft"}`}>{task.label}</span>
              </li>
            );
          })}
        </ol>
      )}
      {!error && (
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          {[0, 1, 2].map((slot) => (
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
            ready="The configured LLM is writing short samples."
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
