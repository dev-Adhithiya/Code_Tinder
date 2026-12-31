import { useCallback, useEffect, useRef, useState, type CSSProperties, type PointerEvent } from "react";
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
  const [burst, setBurst] = useState<{ id: number; kind: "like" | "reject" } | null>(null);
  const [localDecided, setLocalDecided] = useState<Record<string, Decision>>({});
  const burstSeq = useRef(0);
  const lockedCardRef = useRef<string | null>(null);

  // Use both store decisions and local optimistic decisions so a card can never reappear or be swiped twice.
  const effectiveIdx = cands.findIndex((c) => !round.decisions[c.id] && !localDecided[c.id]);
  const activeCard = effectiveIdx >= 0 ? cands[effectiveIdx] : null;
  const displayCard = exit && current && lockedCardRef.current === current.id ? current : activeCard;
  const displayIdx = displayCard ? cands.findIndex((c) => c.id === displayCard.id) : -1;

  useEffect(() => {
    if (activeCard && lockedCardRef.current && lockedCardRef.current !== activeCard.id && !exit) {
      lockedCardRef.current = null;
    }
  }, [activeCard, exit]);

  const decide = useCallback(
    (d: Decision) => {
      if (!activeCard || exit) return;
      if (lockedCardRef.current === activeCard.id) return;
      const cardId = activeCard.id;
      lockedCardRef.current = cardId;
      start.current = null;
      if (d === "like" || d === "reject") {
        const nextId = ++burstSeq.current;
        setBurst({ id: nextId, kind: d });
        setTimeout(() => {
          setBurst((prev) => (prev?.id === nextId ? null : prev));
        }, 820);
      }
      setExit(d);
      setTimeout(() => {
        setLocalDecided((prev) => ({ ...prev, [cardId]: d }));
        dispatch({
          type: "DECIDE",
          sessionId: session.id,
          roundIndex: round.index,
          candidateId: cardId,
          decision: d,
        });
        setReaction(d);
        setExit(null);
        setDrag({ x: 0, y: 0, active: false });
        lockedCardRef.current = null;
      }, 300);
    },
    [activeCard, exit, dispatch, session.id, round.index],
  );

  useEffect(() => {
    if (!activeCard || state.detailId) return;
    const map: Record<string, Decision> = {
      ArrowRight: "like",
      ArrowLeft: "reject",
      ArrowUp: "save",
      ArrowDown: "skip",
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if ((e.target as HTMLElement).closest("input, textarea")) return;
      if (map[e.key]) {
        e.preventDefault();
        decide(map[e.key]);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [activeCard, state.detailId, decide]);

  useEffect(() => {
    if (round.status === "generating")
      go({ name: "session", sessionId: session.id, stage: "generating" });
  }, [round.status, go, session.id]);

  const onDown = (e: PointerEvent) => {
    if (!activeCard || exit || lockedCardRef.current === activeCard.id) return;
    if ((e.target as HTMLElement).closest("button")) return;
    start.current = { x: e.clientX, y: e.clientY };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    setDrag({ x: 0, y: 0, active: true });
  };
  const onMove = (e: PointerEvent) => {
    if (!start.current || exit) return;
    setDrag({ x: e.clientX - start.current.x, y: e.clientY - start.current.y, active: true });
  };
  const onUp = () => {
    if (!start.current) return;
    start.current = null;
    const d = dragDir(drag.x, drag.y, 110);
    if (d) decide(d);
    else setDrag({ x: 0, y: 0, active: false });
  };

  if (!displayCard) return <AllExplored session={session} />;
  const card = displayCard;
  const cardIdx = displayIdx >= 0 ? displayIdx : 0;

  const hint = dragDir(drag.x, drag.y, 30);
  const strength = Math.min(1, Math.hypot(drag.x, drag.y) / 110);
  const rejectActive = hint === "reject" || exit === "reject";
  const likeActive = hint === "like" || exit === "like";

  return (
    <div className="mx-auto w-full max-w-[1040px] pb-16 lg:pb-0">
      <div className="relative flex items-center justify-center gap-4 lg:gap-8">
        <button
          type="button"
          onClick={() => decide("reject")}
          aria-label="Swipe left to reject"
          title="Reject (←)"
          className={`hidden shrink-0 flex-col items-center gap-2 rounded-3xl p-3 transition lg:flex ${
            rejectActive ? "scale-110 text-[#ff4f80]" : "text-[#ff8eab]/90 hover:scale-105 hover:text-[#ff4f80]"
          }`}
        >
          <span className={rejectActive ? "" : "animate-pixel-left"}>
            <PixelArrow dir="left" size={84} active={rejectActive} />
          </span>
          <span className="font-mono text-sm font-black uppercase tracking-wider">Reject</span>
        </button>

        <div className="relative w-full max-w-[720px]">
          {burst && <DecisionBurst key={burst.id} kind={burst.kind} />}
          {cands.slice(cardIdx + 1, cardIdx + 3).map((c, i) => (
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
            key={card.id}
            onPointerDown={onDown}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerCancel={onUp}
            aria-label={`Candidate ${cardIdx + 1} of ${cands.length}: ${card.title}`}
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
                    {cardIdx + 1}/{cands.length}
                  </span>
                  <Chip tone="violet">{card.family}</Chip>
                  {card.origin === "generated" && <Chip tone="violet">{card.codeStage === "sample" ? "Sample" : "Generated"}</Chip>}
                  {card.origin === "user" && <Chip tone="mint">Submitted</Chip>}
                  {card.tasteMatch && card.tasteMatch.matchedMemoryCount > 0 && (
                    <Chip tone={card.tasteMatch.score >= 60 ? "mint" : "lav"}>
                      TraceMemory {card.tasteMatch.score}
                    </Chip>
                  )}
                  {card.latestValidation && (
                    <OutcomeBadge outcome={card.latestValidation.verdict} size="sm" />
                  )}
                  {card.parentId && (
                    <Chip tone="mint" icon="branch">
                      Improved
                    </Chip>
                  )}
                </div>
                <h2 className="text-2xl font-black tracking-tight sm:text-[28px]">{card.title}</h2>
                <p className="mt-1 text-ink-soft">{card.summary}</p>
                {card.tasteMatch && card.tasteMatch.matchedMemoryCount > 0 && (
                  <p className="mt-1 text-xs font-bold text-ink-faint">{card.tasteMatch.reason}</p>
                )}
              </div>
              <button
                onClick={() => dispatch({ type: "DETAIL", id: card.id })}
                className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-lav-100 text-violet hover:bg-lav-200"
                aria-label={card.codeStage === "sample" ? "Inspect sample" : "Inspect full implementation"}
                title="Inspect"
              >
                <PixelIcon name="eye" size={16} />
              </button>
            </div>
            <UiPreview
              code={card.code}
              lang={card.codeLang}
              filename={card.filename}
              className="mt-4"
            />
            <div className="mt-4 cursor-inspect">
              <CodeBlock
                code={card.code}
                lang={card.codeLang}
                filename={card.filename}
                maxLines={11}
                size="sm"
              />
            </div>
            <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs font-bold text-ink-faint">
              {card.stats.map((s) => (
                <span key={s.label}>
                  {s.label} <span className="text-ink">{s.value}</span>
                </span>
              ))}
            </div>
          </article>
        </div>

        <button
          type="button"
          onClick={() => decide("like")}
          aria-label="Swipe right to like"
          title="Like (→)"
          className={`hidden shrink-0 flex-col items-center gap-2 rounded-3xl p-3 transition lg:flex ${
            likeActive ? "scale-110 text-[#10b981]" : "text-[#3fcf98]/90 hover:scale-105 hover:text-[#10b981]"
          }`}
        >
          <span className={likeActive ? "" : "animate-pixel-right"}>
            <PixelArrow dir="right" size={84} active={likeActive} />
          </span>
          <span className="font-mono text-sm font-black uppercase tracking-wider">Like</span>
        </button>
      </div>

      <div className="mt-3 flex items-center justify-center gap-8 text-sm font-black uppercase tracking-wider lg:hidden">
        <span className="inline-flex items-center gap-2 text-[#ff6b8f]">
          <span className="animate-pixel-left">
            <PixelArrow dir="left" size={40} active={rejectActive} />
          </span>
          Reject
        </span>
        <span className="inline-flex items-center gap-2 text-[#22c086]">
          Like
          <span className="animate-pixel-right">
            <PixelArrow dir="right" size={40} active={likeActive} />
          </span>
        </span>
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
                  : card.tasteMatch && card.tasteMatch.score >= 60
                    ? "This one matches your TraceMemory!"
                    : "Tap me for help!"
          }
          topics={[
            {
              label: `What's ${card.title} about?`,
              answer: `${card.summary} ${card.difference}`,
            },
            {
              label: "What is it good at?",
              answer: card.strengths.join(". ") + ".",
              pose: "cheer",
            },
            { label: "Any downsides?", answer: card.tradeoffs.join(". ") + ".", pose: "think" },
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

function PixelArrow({ dir, size = 48, active = false }: { dir: "left" | "right"; size?: number; active?: boolean }) {
  const fill = dir === "left" ? (active ? "#ff4f80" : "#ff8eab") : active ? "#10b981" : "#3fcf98";
  const shade = dir === "left" ? "#d93262" : "#0d9668";
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 12 12"
      shapeRendering="crispEdges"
      aria-hidden
      style={{
        transform: dir === "left" ? "scaleX(-1)" : undefined,
        filter: active ? `drop-shadow(0 0 10px ${fill})` : "drop-shadow(0 4px 6px rgba(29,24,72,0.12))",
      }}
    >
      <rect x="6" y="2" width="1" height="1" fill={fill} />
      <rect x="6" y="3" width="2" height="1" fill={fill} />
      <rect x="1" y="4" width="8" height="1" fill={fill} />
      <rect x="1" y="5" width="9" height="1" fill={fill} />
      <rect x="1" y="6" width="9" height="1" fill={shade} />
      <rect x="1" y="7" width="8" height="1" fill={shade} />
      <rect x="6" y="8" width="2" height="1" fill={shade} />
      <rect x="6" y="9" width="1" height="1" fill={shade} />
    </svg>
  );
}

function PixelHeart({ size = 28, color = "#ff5c93" }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 9 8" shapeRendering="crispEdges" aria-hidden>
      <rect x="1" y="0" width="2" height="1" fill={color} />
      <rect x="6" y="0" width="2" height="1" fill={color} />
      <rect x="0" y="1" width="4" height="2" fill={color} />
      <rect x="5" y="1" width="4" height="2" fill={color} />
      <rect x="1" y="2" width="7" height="2" fill={color} />
      <rect x="2" y="4" width="5" height="1" fill={color} />
      <rect x="3" y="5" width="3" height="1" fill={color} />
      <rect x="4" y="6" width="1" height="1" fill={color} />
      <rect x="1" y="1" width="1" height="1" fill="#ffffff" opacity="0.7" />
    </svg>
  );
}

function PixelCross({ size = 96 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 9 9"
      shapeRendering="crispEdges"
      aria-hidden
      style={{ filter: "drop-shadow(0 6px 18px rgba(255,79,128,0.5))" }}
    >
      <rect x="0" y="0" width="2" height="2" fill="#ff4f80" />
      <rect x="7" y="0" width="2" height="2" fill="#ff4f80" />
      <rect x="1" y="1" width="2" height="2" fill="#ff4f80" />
      <rect x="6" y="1" width="2" height="2" fill="#ff4f80" />
      <rect x="2" y="2" width="2" height="2" fill="#ff4f80" />
      <rect x="5" y="2" width="2" height="2" fill="#ff4f80" />
      <rect x="3" y="3" width="3" height="3" fill="#ff2f68" />
      <rect x="2" y="5" width="2" height="2" fill="#ff4f80" />
      <rect x="5" y="5" width="2" height="2" fill="#ff4f80" />
      <rect x="1" y="6" width="2" height="2" fill="#ff4f80" />
      <rect x="6" y="6" width="2" height="2" fill="#ff4f80" />
      <rect x="0" y="7" width="2" height="2" fill="#ff4f80" />
      <rect x="7" y="7" width="2" height="2" fill="#ff4f80" />
    </svg>
  );
}

const HEART_BURST = [
  { x: -185, y: -125, s: 1.05, r: -18, d: 0, c: "#ff4f80" },
  { x: -100, y: -195, s: 1.25, r: -10, d: 30, c: "#ff6ea1" },
  { x: 0, y: -215, s: 1.4, r: 4, d: 10, c: "#3fcf98" },
  { x: 105, y: -190, s: 1.2, r: 12, d: 45, c: "#ff5c93" },
  { x: 190, y: -120, s: 1.0, r: 22, d: 20, c: "#ff85b3" },
  { x: -225, y: -24, s: 0.95, r: -24, d: 50, c: "#ff85b3" },
  { x: 225, y: -16, s: 1.1, r: 20, d: 35, c: "#3fcf98" },
  { x: -160, y: 105, s: 0.95, r: -14, d: 65, c: "#ff5c93" },
  { x: 165, y: 110, s: 1.0, r: 16, d: 55, c: "#ff4f80" },
  { x: -65, y: -120, s: 0.85, r: -8, d: 80, c: "#ffd166" },
  { x: 70, y: -116, s: 0.9, r: 10, d: 70, c: "#ffd166" },
  { x: -10, y: -140, s: 1.15, r: -4, d: 40, c: "#ff4f80" },
];

const CROSS_SHARDS = [
  { x: -160, y: -130, d: 0, c: "#ff4f80" },
  { x: 160, y: -130, d: 15, c: "#ff8eab" },
  { x: -175, y: 115, d: 25, c: "#ff8eab" },
  { x: 175, y: 115, d: 10, c: "#ff4f80" },
  { x: 0, y: -165, d: 35, c: "#ff2f68" },
  { x: -195, y: 0, d: 20, c: "#ff6b8f" },
  { x: 195, y: 0, d: 30, c: "#ff6b8f" },
  { x: 0, y: 165, d: 40, c: "#ff4f80" },
];

function DecisionBurst({ kind }: { kind: "like" | "reject" }) {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 z-30 overflow-visible">
      {kind === "like" ? (
        <>
          {HEART_BURST.map((h, i) => (
            <span
              key={i}
              className="animate-pixel-heart absolute left-1/2 top-1/2"
              style={
                {
                  "--bx": `${h.x}px`,
                  "--by": `${h.y}px`,
                  "--bs": String(h.s),
                  "--br": `${h.r}deg`,
                  animationDelay: `${h.d}ms`,
                } as CSSProperties
              }
            >
              <PixelHeart size={42} color={h.c} />
            </span>
          ))}
        </>
      ) : (
        <>
          <span className="animate-pixel-cross absolute left-1/2 top-1/2">
            <PixelCross size={160} />
          </span>
          {CROSS_SHARDS.map((s, i) => (
            <span
              key={i}
              className="animate-pixel-shard absolute left-1/2 top-1/2 h-5 w-5"
              style={
                {
                  backgroundColor: s.c,
                  "--bx": `${s.x}px`,
                  "--by": `${s.y}px`,
                  animationDelay: `${s.d}ms`,
                } as CSSProperties
              }
            />
          ))}
        </>
      )}
    </div>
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
