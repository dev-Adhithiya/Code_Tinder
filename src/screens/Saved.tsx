import { useState } from "react";
import { api } from "../api/client";
import { defaultStage, timeAgo, useStore } from "../state/store";
import PixelIcon from "../components/PixelIcon";
import CodeBlock from "../components/CodeBlock";
import UiPreview from "../components/UiPreview";
import {
  Button,
  Checkbox,
  Chip,
  DecisionBadge,
  EmptyState,
  OutcomeBadge,
  SectionTitle,
} from "../components/ui";

export default function Saved() {
  const { state, dispatch, go } = useStore();
  const [sel, setSel] = useState<string[]>([]);
  const [filter, setFilter] = useState<string>("all");
  const [boxNotice, setBoxNotice] = useState("");
  const [boxError, setBoxError] = useState("");
  const [boxing, setBoxing] = useState("");
  const items = state.saved
    .map((s) => ({ s, c: state.candidates[s.candidateId] }))
    .filter((x) => x.c && (filter === "all" || x.c.sessionId === filter));
  const sessionIds = [
    ...new Set(state.saved.map((s) => state.candidates[s.candidateId]?.sessionId).filter(Boolean)),
  ] as string[];
  const toggle = (id: string) =>
    setSel((xs) => (xs.includes(id) ? xs.filter((x) => x !== id) : [...xs, id].slice(-3)));

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <SectionTitle
        eyebrow="YOUR COLLECTION"
        title="Saved implementations"
        action={
          <Button
            icon="compare"
            disabled={sel.length < 2}
            onClick={() => go({ name: "compare", ids: sel, back: { name: "saved" } })}
          >
            Compare {sel.length >= 2 ? sel.length : ""}
          </Button>
        }
      />
      <div className="flex items-center gap-3 rounded-2xl bg-white/60 px-4 py-3 text-sm text-ink-soft">
        <PixelIcon name="bookmark" size={14} className="text-violet" />
        Saving keeps an implementation handy. It never means approved or technically correct.
      </div>
      {boxNotice && <p className="text-sm font-bold text-mint-deep">{boxNotice}</p>}
      {boxError && <p className="text-sm font-bold text-pink-deep">{boxError}</p>}
      <div className="scrollbar-soft flex gap-2 overflow-x-auto">
        {["all", ...sessionIds].map((id) => (
          <button
            key={id}
            onClick={() => setFilter(id)}
            className={`shrink-0 rounded-full px-3.5 py-2 text-sm font-extrabold ${filter === id ? "bg-[#7b5cf5] text-white" : "bg-white/80 text-[#6d6794]"}`}
          >
            {id === "all"
              ? "All sessions"
              : `#${state.sessions[id]?.number} ${state.sessions[id]?.challenge.title.slice(0, 28)}`}
          </button>
        ))}
      </div>
      {items.length === 0 ? (
        <EmptyState
          icon="bookmark"
          title="Nothing saved yet"
          body="Swipe up on a candidate to keep it here for later."
          action={<Button onClick={() => go({ name: "home" })}>Start a challenge</Button>}
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {items.map(({ s, c }) => {
            const session = state.sessions[c.sessionId];
            const round = session?.rounds[c.roundIndex];
            const report = round?.reports[c.id];
            return (
              <article key={c.id} className="soft-card flex flex-col rounded-[28px] p-5">
                <div className="flex items-start gap-3">
                  <Checkbox
                    checked={sel.includes(c.id)}
                    onChange={() => toggle(c.id)}
                    label={`Select ${c.title} for comparison`}
                  />
                  <div className="min-w-0 flex-1">
                    <h3 className="text-lg font-black">{c.title}</h3>
                    <p className="truncate text-sm text-ink-soft">
                      {session?.challenge.title} · Round {c.roundIndex + 1}
                    </p>
                  </div>
                  <button
                    onClick={() => dispatch({ type: "UNSAVE", candidateId: c.id })}
                    className="text-ink-faint hover:text-pink"
                    aria-label={`Remove ${c.title} from saved`}
                  >
                    <PixelIcon name="trash" size={15} />
                  </button>
                </div>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  <Chip tone="violet">{c.family}</Chip>
                  <DecisionBadge decision={round?.decisions[c.id]} size="sm" />
                  {c.latestValidation ? (
                    <OutcomeBadge outcome={c.latestValidation.verdict} size="sm" />
                  ) : report ? (
                    <OutcomeBadge outcome={report.outcome} size="sm" />
                  ) : (
                    <Chip className="!py-0.5">Not validated</Chip>
                  )}
                </div>
                <UiPreview
                  code={c.code}
                  lang={c.codeLang}
                  filename={c.filename}
                  className="mt-4"
                />
                <CodeBlock
                  code={c.code}
                  lang={c.codeLang}
                  filename={c.filename}
                  maxLines={6}
                  size="sm"
                  className="mt-4"
                />
                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <Button
                    variant="soft"
                    size="sm"
                    icon="eye"
                    onClick={() => dispatch({ type: "DETAIL", id: c.id })}
                  >
                    Open
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    iconRight="chevron"
                    onClick={() =>
                      go({ name: "session", sessionId: c.sessionId, stage: defaultStage(session) })
                    }
                  >
                    Original session
                  </Button>
                  <Button
                    variant="soft"
                    size="sm"
                    icon="folder"
                    disabled={boxing === c.id}
                    onClick={() => {
                      setBoxing(c.id);
                      setBoxError("");
                      setBoxNotice("");
                      void api
                        .storeInBox(c.id)
                        .then((res) => setBoxNotice(`Stored ${res.file.name} in Box.`))
                        .catch((err) => setBoxError(err instanceof Error ? err.message : "Box upload failed"))
                        .finally(() => setBoxing(""));
                    }}
                  >
                    {boxing === c.id ? "Saving…" : "Save to Box"}
                  </Button>
                  <span className="ml-auto text-xs text-ink-faint">Saved {timeAgo(s.savedAt)}</span>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
