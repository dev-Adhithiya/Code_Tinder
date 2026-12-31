import { useCallback, useEffect, useRef, useState, type PointerEvent } from "react";
import { latestRound, useStore } from "../../state/store";
import type { Decision, Session } from "../../lib/types";
import CodeBlock from "../../components/CodeBlock";
import UiPreview from "../../components/UiPreview";
import RefMascot from "../../components/RefMascot";
import PixelIcon from "../../components/PixelIcon";
import { Button, Chip, DECISIONS, OutcomeBadge } from "../../components/ui";

const REACTIONS: Record<Decision, { msg: string }> = {
  like: { msg: "Liked. Writing the full implementation." },
  reject: { msg: "Passed. Next!" },
  save: { msg: "Saved for later!" },
  skip: { msg: "Skipped. Revisit in review." },
};

const EXIT: Record<Decision, string> = {
  like: "translate(140%, 40px) rotate(22deg)",
  reject: "translate(-140%, 40px) rotate(-22deg)",
  save: "translate(0, -130%) scale(.9)",
  skip: "translate(0, 120%) scale(.9)",
};

export default function Swipe({ session }: { session: Session }) {
  const { state, dispatch, go } = useStore();
  const round = latestRound(session);
  const cands = round.candidateIds.map((id) => state.candidates[id]).filter(Boolean);
  const idx = cands.findIndex((c) => !round.decisions[c.id]);
  const current = idx >= 0 ? cands[idx] : null;

  const [drag, setDrag] = useState({ x: 0, y: 0, active: false });
  const start = useRef<{ x: number; y: number } | null>(null);
  const [exit, setExit] = useState<Decision | null>(null);
  const [reaction, setReaction] = useState<Decision | null>(null);

  const decide = useCallback(
    (d: Decision) => {
      if (!current || exit) return;
      setExit(d);
      setTimeout(() => {
        dispatch({
          type: "DECIDE",
          sessionId: session.id,
          roundIndex: round.index,
          candidateId: current.id,
          decision: d,
        });
        setReaction(d);
        setExit(null);
        setDrag({ x: 0, y: 0, active: false });
      }, 300);
    },
    [current, exit, dispatch, session.id, round.index],
  );

  useEffect(() => {
    if (!current || state.detailId) return;
    const map: Record<string, Decision> = {
      ArrowRight: "like",
      ArrowLeft: "reject",
      ArrowUp: "save",
      ArrowDown: "skip",
    };
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest("input, textarea")) return;
      if (map[e.key]) {
        e.preventDefault();
        decide(map[e.key]);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [current, state.detailId, decide]);

  useEffect(() => {
    if (round.status === "generating")
      go({ name: "session", sessionId: session.id, stage: "generating" });
  }, [round.status, go, session.id]);

  const onDown = (e: PointerEvent) => {
    if ((e.target as HTMLElement).closest("button")) return;
    start.current = { x: e.clientX, y: e.clientY };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    setDrag({ x: 0, y: 0, active: true });
  };
  const onMove = (e: PointerEvent) => {
    if (!start.current) return;
    setDrag({ x: e.clientX - start.current.x, y: e.clientY - start.current.y, active: true });
  };
  const onUp = () => {
    if (!start.current) return;
    start.current = null;
    const d = dragDir(drag.x, drag.y, 110);
    if (d) decide(d);
    else setDrag({ x: 0, y: 0, active: false });
  };

  if (!current) return <AllExplored session={session} />;

  const hint = dragDir(drag.x, drag.y, 30);
  const strength = Math.min(1, Math.hypot(drag.x, drag.y) / 110);

  return (
    <div className="mx-auto max-w-[620px] pb-16 lg:pb-0">
      <div className="relative">
        {cands.slice(idx + 1, idx + 3).map((c, i) => (
          <div
            key={c.id}
            aria-hidden
            className="absolute inset-x-0 top-0 h-full rounded-[30px] border border-white bg-white/60"
            style={{
              transform: `translateY(${(i + 1) * 12}px) scale(${1 - (i + 1) * 0.045})`,
              zIndex: 1 - i,
            }}
          />
        ))}
        <article
          key={current.id}
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
          aria-label={`Candidate ${idx + 1} of ${cands.length}: ${current.title}`}
          className={`relative z-10 cursor-grab touch-none select-none rounded-[30px] border-[1.5px] border-white bg-white p-5 shadow-[0_30px_60px_-24px_rgba(91,61,216,0.45)] active:cursor-grabbing sm:p-6 ${
            !drag.active && !exit ? "animate-pop" : ""
          }`}
          style={{
            transform: exit
              ? EXIT[exit]
              : `translate(${drag.x}px, ${drag.y}px) rotate(${drag.x / 18}deg)`,
            opacity: exit ? 0 : 1,
            transition: drag.active
              ? "none"
              : "transform .3s cubic-bezier(.3,.8,.4,1), opacity .3s",
          }}
        >
          {hint && <Stamp d={hint} strength={strength} />}
          <div className="flex items-start gap-3">
            <div className="min-w-0 flex-1">
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-sun-soft px-2.5 py-1 text-xs font-extrabold text-sun-deep">
                  {idx + 1}/{cands.length}
                </span>
                <Chip tone="violet">{current.family}</Chip>
                {current.origin === "generated" && <Chip tone="violet">{current.codeStage === "sample" ? "Sample" : "Generated"}</Chip>}
                {current.origin === "user" && <Chip tone="mint">Submitted</Chip>}
                {current.tasteMatch && current.tasteMatch.matchedMemoryCount > 0 && (
                  <Chip tone={current.tasteMatch.score >= 60 ? "mint" : "lav"}>
                    TraceMemory {current.tasteMatch.score}
                  </Chip>
                )}
                {current.latestValidation && (
                  <OutcomeBadge outcome={current.latestValidation.verdict} size="sm" />
                )}
                {current.parentId && (
                  <Chip tone="mint" icon="branch">
                    Improved
                  </Chip>
                )}
              </div>
              <h2 className="text-2xl font-black tracking-tight sm:text-[28px]">{current.title}</h2>
              <p className="mt-1 text-ink-soft">{current.summary}</p>
              {current.tasteMatch && current.tasteMatch.matchedMemoryCount > 0 && (
                <p className="mt-1 text-xs font-bold text-ink-faint">{current.tasteMatch.reason}</p>
              )}
            </div>
            <button
              onClick={() => dispatch({ type: "DETAIL", id: current.id })}
              className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-lav-100 text-violet hover:bg-lav-200"
              aria-label={current.codeStage === "sample" ? "Inspect sample" : "Inspect full implementation"}
              title="Inspect"
            >
              <PixelIcon name="eye" size={16} />
            </button>
          </div>
          <UiPreview
            code={current.code}
            lang={current.codeLang}
            filename={current.filename}
            className="mt-4"
          />
          <div className="mt-4 cursor-inspect">
            <CodeBlock
              code={current.code}
              lang={current.codeLang}
              filename={current.filename}
              maxLines={11}
              size="sm"
            />
          </div>
          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs font-bold text-ink-faint">
            {current.stats.map((s) => (
              <span key={s.label}>
                {s.label} <span className="text-ink">{s.value}</span>
              </span>
            ))}
          </div>
        </article>
      </div>

      <div className="sticky bottom-[5.6rem] z-20 mt-5 flex items-center justify-center gap-3 rounded-full bg-white/55 px-3 py-2 backdrop-blur-md sm:gap-4 lg:static lg:bottom-auto lg:mt-7 lg:bg-transparent lg:px-0 lg:py-0 lg:backdrop-blur-none">
        <ActionBtn d="skip" onClick={() => decide("skip")} />
        <ActionBtn d="reject" onClick={() => decide("reject")} />
        <ActionBtn d="save" onClick={() => decide("save")} />
        <ActionBtn d="like" big onClick={() => decide("like")} />
      </div>

      <div className="mt-4 flex items-center justify-center gap-4 lg:mt-6">
        <RefMascot
          size={64}
          message={
            reaction
              ? REACTIONS[reaction].msg
              : hint === "like"
                ? "This one looks like a match!"
                : hint === "reject"
                  ? "Passing on this one?"
                  : current.tasteMatch && current.tasteMatch.score >= 60
                    ? "This one matches your TraceMemory!"
                    : "Tap me for help!"
          }
          topics={[
            {
              label: `What's ${current.title} about?`,
              answer: `${current.summary} ${current.difference}`,
            },
            {
              label: "What is it good at?",
              answer: current.strengths.join(". ") + ".",
              pose: "cheer",
            },
            { label: "Any downsides?", answer: current.tradeoffs.join(". ") + ".", pose: "think" },
          ]}
        />
      </div>
    </div>
  );
}

function dragDir(x: number, y: number, t: number): Decision | null {
  if (Math.abs(x) > Math.abs(y)) return x > t ? "like" : x < -t ? "reject" : null;
  return y < -t ? "save" : y > t ? "skip" : null;
}

function Stamp({ d, strength }: { d: Decision; strength: number }) {
  const label = { like: "LIKE", reject: "NOPE", save: "SAVE", skip: "SKIP" }[d];
  const pos = {
    like: "left-6 top-6 -rotate-12",
    reject: "right-6 top-6 rotate-12",
    save: "left-1/2 -translate-x-1/2 bottom-8",
    skip: "left-1/2 -translate-x-1/2 top-8",
  }[d];
  return (
    <div
      className={`pointer-events-none absolute z-20 rounded-[16px] border-4 bg-white/90 px-4 py-1 text-4xl font-black tracking-wider ${pos}`}
      style={{ color: DECISIONS[d].color, borderColor: DECISIONS[d].color, opacity: strength }}
    >
      {label}
    </div>
  );
}

function ActionBtn({ d, onClick, big }: { d: Decision; onClick: () => void; big?: boolean }) {
  const meta = DECISIONS[d];
  const style = {
    like: "bg-[#3fcf98] text-white",
    reject: "bg-[#ff8eab] text-white",
    save: "bg-[#6d4dff] text-white",
    skip: "bg-[#5fb4f2] text-white",
  }[d];
  return (
    <button
      onClick={onClick}
      aria-label={`${meta.verb} (${meta.dir}, ${meta.key} key)`}
      title={`${meta.verb} · ${meta.key}`}
      className={`grid place-items-center rounded-full shadow-[0_10px_18px_-12px_rgba(91,61,216,0.55)] transition hover:-translate-y-0.5 ${style} ${big ? "h-20 w-20 sm:h-24 sm:w-24" : "h-14 w-14 sm:h-16 sm:w-16"}`}
    >
      <PixelIcon name={meta.icon} size={big ? 34 : 22} />
    </button>
  );
}

function AllExplored({ session }: { session: Session }) {
  const { go } = useStore();
  const round = latestRound(session);
  const locked = round.status === "validating" || round.status === "validated";
  return (
    <div className="flex flex-col items-center px-6 py-14 text-center">
      <RefMascot size={140} mood="cheer" bubble="none" />
      <h2 className="mt-5 text-3xl font-black">All {round.candidateIds.length} explored!</h2>
      <p className="mt-2 text-ink-soft">
        {locked ? "Decisions are locked — testing has started." : "Pick which ones to test next."}
      </p>
      <Button
        size="lg"
        className="mt-6"
        icon={locked ? "eye" : "list"}
        onClick={() =>
          go({ name: "session", sessionId: session.id, stage: locked ? "reveal" : "review" })
        }
      >
        {locked ? "See results" : "Review & pick"}
      </Button>
    </div>
  );
}
