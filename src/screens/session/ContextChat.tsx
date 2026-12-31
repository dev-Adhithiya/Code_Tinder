import { useEffect, useRef, useState } from "react";
import { api, ApiError } from "../../api/client";
import type { Session } from "../../lib/types";
import { Button } from "../../components/ui";
import { useStore } from "../../state/store";

export default function ContextChat({ session }: { session: Session }) {
  const { dispatch, go } = useStore();
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const contextInflight = useRef<string | null>(null);

  useEffect(() => {
    if (session.context?.brief) return;
    if (contextInflight.current === session.id) return;
    contextInflight.current = session.id;
    setBusy(true);
    void api
      .sessionContext(session.id)
      .then((next) => dispatch({ type: "REPLACE_SESSION", session: next }))
      .catch((err) => {
        contextInflight.current = null;
        setError(err instanceof ApiError ? err.message : "Could not write the session context");
      })
      .finally(() => setBusy(false));
  }, [dispatch, session.context?.brief, session.id]);

  const send = async () => {
    if (draft.trim().length < 2 || busy) return;
    setBusy(true);
    setError("");
    try {
      const next = await api.sessionChat(session.id, draft.trim());
      dispatch({ type: "REPLACE_SESSION", session: next });
      setDraft("");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not send that message");
    } finally {
      setBusy(false);
    }
  };

  const generate = async () => {
    setBusy(true);
    setError("");
    try {
      const next = await api.patchSession(session.id, { stage: "generating" });
      dispatch({ type: "REPLACE_SESSION", session: next });
      go({ name: "session", sessionId: session.id, stage: "generating" });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not start generation");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto grid max-w-5xl gap-4 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
      <section className="soft-card rounded-[28px] p-5">
        <p className="text-xs font-extrabold tracking-wide text-ink-faint">CONTEXT</p>
        <h2 className="mt-1 text-2xl font-black">What the LLM understood</h2>
        <p className="mt-3 whitespace-pre-wrap text-sm text-ink-soft">
          {session.context?.brief || (busy ? "Reading the issue or existing code…" : "Context is not ready yet.")}
        </p>
        {session.context?.boxUrl ? (
          <a className="mt-3 inline-block text-sm font-bold text-violet underline" href={session.context.boxUrl} target="_blank" rel="noreferrer">
            Stored in Box
          </a>
        ) : (
          <p className="mt-3 text-sm text-ink-faint">Box is optional. Connect it in Settings if you want this brief stored there.</p>
        )}
      </section>
      <section className="soft-card flex min-h-[420px] flex-col rounded-[28px] p-5">
        <p className="text-xs font-extrabold tracking-wide text-ink-faint">CHAT</p>
        <h2 className="mt-1 text-2xl font-black">Ask for research or a change</h2>
        <div className="mt-4 flex-1 space-y-3 overflow-y-auto">
          {(session.messages || []).map((message) => (
            <div key={message.id} className={`rounded-2xl px-3 py-2 text-sm ${message.role === "user" ? "bg-[#7b5cf5] text-white" : "bg-white/80 text-ink"}`}>
              {message.content}
            </div>
          ))}
        </div>
        <textarea
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          rows={3}
          aria-label="Session chat"
          placeholder="Ask what this issue needs, or describe the change"
          className="mt-3 w-full resize-none rounded-2xl bg-white/90 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-violet"
        />
        {error && <p className="mt-2 text-sm font-bold text-pink-deep">{error}</p>}
        <div className="mt-3 flex flex-wrap gap-2">
          <Button variant="soft" disabled={busy || draft.trim().length < 2} onClick={() => void send()}>
            Send
          </Button>
          <Button disabled={busy || !session.context?.brief} onClick={() => void generate()}>
            {session.challenge.kind === "pr" ? "Generate fixes" : "Generate feature samples"}
          </Button>
        </div>
      </section>
    </div>
  );
}
