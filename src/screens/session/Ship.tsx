import { useEffect, useMemo, useState } from "react";
import { useStore } from "../../state/store";
import type { Provider, Session } from "../../lib/types";
import { PROVIDERS } from "../../lib/providers";
import { entries, rankShippable } from "../../lib/insights";
import { service } from "../../services/codeTinderService";
import RefMascot from "../../components/RefMascot";
import CodeBlock from "../../components/CodeBlock";
import UiPreview from "../../components/UiPreview";
import { Button, ProviderBadge } from "../../components/ui";
import { api, type RepoConnectionView } from "../../api/client";

export default function Ship({ session, initialPick }: { session: Session; initialPick?: string }) {
  const { state, dispatch, go } = useStore();
  const ch = session.challenge;
  const isPr = ch.kind === "pr" || Boolean(ch.repo);
  const survivors = useMemo(
    () => rankShippable(entries(state.sessions, state.candidates, session.id)),
    [state.sessions, state.candidates, session.id],
  );
  const [pick, setPick] = useState(
    initialPick ?? session.finalCandidateId ?? survivors[0]?.candidate.id,
  );
  const c = pick ? state.candidates[pick] : null;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [provider, setProvider] = useState<Provider>(ch.repo?.provider ?? "github");
  const [connections, setConnections] = useState<Array<RepoConnectionView | null>>([]);
  const [repo, setRepo] = useState(ch.repo?.fullName ?? "");
  const [repoName, setRepoName] = useState(
    (ch.title || "code-tinder-project").toLowerCase().replace(/[^a-z0-9._-]+/g, "-").replace(/^-+|-+$/g, "") || "code-tinder-project",
  );

  useEffect(() => {
    void api
      .repoConnections()
      .then((res) => setConnections(res.connections))
      .catch((err) =>
        setError(err instanceof Error ? err.message : "Could not load repository connections"),
      );
  }, []);

  const selected = connections.find((item) => item?.provider === provider) ?? null;

  useEffect(() => {
    if (selected?.fullName) setRepo(selected.fullName);
    else if (ch.repo?.provider === provider && ch.repo.fullName) setRepo(ch.repo.fullName);
  }, [selected?.fullName, ch.repo?.fullName, ch.repo?.provider, provider]);

  if (session.shipped) return <Shipped session={session} />;

  if (!survivors.length || !c)
    return (
      <div className="flex flex-col items-center py-12 text-center">
        <RefMascot size={110} mood="thinking" bubble="none" />
        <p className="mt-4 font-bold">Nothing is ready to ship yet. Like or save a tested option first.</p>
        <Button
          className="mt-4"
          icon="loop"
          onClick={() => go({ name: "session", sessionId: session.id, stage: "improve" })}
        >
          Improve & retry
        </Button>
      </div>
    );

  const ship = async (target: "zip" | "repo" | "box", createNew = false) => {
    setBusy(true);
    setError("");
    try {
      const shipment = await service.ship(
        session,
        c,
        target,
        target === "repo" ? provider : undefined,
        target === "repo"
          ? { createNew, repo: createNew ? undefined : repo.trim() || undefined, repoName: createNew ? repoName.trim() : undefined }
          : undefined,
      );
      dispatch({ type: "SHIP", sessionId: session.id, candidateId: c.id, shipment });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : target === "zip" ? "Download failed" : target === "box" ? "Box upload failed" : "Push failed",
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div className="flex items-center gap-4">
        <RefMascot
          size={80}
          mood="cheer"
          message={
            isPr
              ? "Open a pull request for the surviving change, or download it."
              : "Push the surviving project, or download it."
          }
        />
      </div>

      {survivors.length > 1 && (
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Implementation to ship">
          {survivors.map((e) => (
            <button
              key={e.candidate.id}
              role="radio"
              aria-checked={pick === e.candidate.id}
              onClick={() => setPick(e.candidate.id)}
              className={`rounded-full px-3 py-2 text-sm font-extrabold ${pick === e.candidate.id ? "bg-[#7b5cf5] text-white" : "bg-white/80 text-[#6d6794]"}`}
            >
              {e.candidate.title} <span className="opacity-60">R{e.roundIndex + 1}</span>
            </button>
          ))}
        </div>
      )}

      <div className="soft-card rounded-[28px] p-5 sm:p-6">
        {isPr && ch.repo ? (
          <div className="flex flex-wrap items-center gap-2 text-sm font-bold text-ink-soft">
            <ProviderBadge provider={ch.repo.provider} size={22} />
            {ch.repo.fullName}
            {ch.issue ? (
              <span className="font-mono text-xs">
                issue #{ch.issue.number} → {ch.repo.defaultBranch}
              </span>
            ) : (
              <span className="font-mono text-xs">feature → {ch.repo.defaultBranch}</span>
            )}
          </div>
        ) : (
          <p className="text-sm font-bold text-ink-soft">
            Create a new repository for {c.title}, push it to an existing one, or download the file.
          </p>
        )}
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
          size="sm"
          className="mt-4"
        />

        <div className="mt-5 space-y-3">
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Repository provider">
            {PROVIDERS.map((item) => (
              <button
                key={item.id}
                role="radio"
                aria-checked={provider === item.id}
                onClick={() => setProvider(item.id)}
                className={`inline-flex items-center gap-2 rounded-full px-3 py-2 text-sm font-extrabold ${provider === item.id ? "bg-[#7b5cf5] text-white" : "bg-white/80 text-[#6d6794]"}`}
              >
                <ProviderBadge provider={item.id} size={18} />
                {item.name}
              </button>
            ))}
          </div>
          <p className="text-sm text-ink-soft">
            {selected?.hasToken
              ? `${PROVIDERS.find((item) => item.id === provider)?.name} is connected${selected.fullName ? ` to ${selected.fullName}` : ""}.`
              : `Connect ${PROVIDERS.find((item) => item.id === provider)?.name} in Settings before pushing.`}
          </p>
          {!selected?.hasToken && (
            <Button variant="soft" icon="gear" onClick={() => go({ name: "settings" })}>
              Open Settings
            </Button>
          )}
          {!isPr && (
            <label className="text-sm font-bold text-ink-soft">
              New repository name
              <input
                value={repoName}
                onChange={(e) => setRepoName(e.target.value)}
                placeholder="habit-tracker"
                className="mt-1 w-full rounded-2xl bg-white/80 px-3 py-2 font-mono text-sm text-ink outline-none"
              />
            </label>
          )}
          <label className="text-sm font-bold text-ink-soft">
            Existing repository
            <input
              value={repo}
              onChange={(e) => setRepo(e.target.value)}
              placeholder="owner/repository"
              className="mt-1 w-full rounded-2xl bg-white/80 px-3 py-2 font-mono text-sm text-ink outline-none"
            />
          </label>
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-3">
          {!isPr && (
            <Button
              size="lg"
              variant="mint"
              icon="plus"
              disabled={busy || !repoName.trim()}
              onClick={() => void ship("repo", true)}
            >
              {busy ? "Working…" : "Create new repository"}
            </Button>
          )}
          <Button
            size="lg"
            variant="mint"
            icon="repo"
            disabled={busy || (!isPr && !repo.trim())}
            onClick={() => void ship("repo")}
          >
            {busy ? "Working…" : isPr ? `Open ${provider === "gitlab" ? "merge request" : "pull request"}` : `Push to ${PROVIDERS.find((item) => item.id === provider)?.name}`}
          </Button>
          <Button
            size="lg"
            variant="soft"
            icon="download"
            disabled={busy}
            onClick={() => void ship("zip")}
          >
            Download code
          </Button>
          <Button
            size="lg"
            variant="soft"
            icon="folder"
            disabled={busy}
            onClick={() => void ship("box")}
          >
            Save to Box
          </Button>
          {error && <p className="text-sm font-bold text-pink-deep">{error}</p>}
        </div>
      </div>
    </div>
  );
}

function Shipped({ session }: { session: Session }) {
  const { state, go } = useStore();
  const s = session.shipped!;
  const c = session.finalCandidateId ? state.candidates[session.finalCandidateId] : null;
  const list = entries(state.sessions, state.candidates, session.id);
  const stored = s.kind === "box" && /^https:\/\//.test(s.url);
  const pushed = s.kind !== "zip" && s.kind !== "box" && /^https:\/\//.test(s.url);
  return (
    <div className="flex flex-col items-center py-8 text-center">
      <RefMascot size={150} mood="cheer" bubble="none" />
      <div className="mt-5 rounded-full bg-mint px-4 py-1.5 text-sm font-extrabold text-white">
        {stored ? "STORED" : pushed ? "SHIPPED" : "EXPORTED"}
      </div>
      <h2 className="mt-3 text-4xl font-black tracking-tight">{s.label}</h2>
      {s.branch && <p className="mt-1 font-mono text-sm text-ink-soft">{s.branch}</p>}
      <p className="mt-2 text-ink-soft">
        {c?.title} · {session.rounds.length} round{session.rounds.length > 1 ? "s" : ""} ·{" "}
        {list.length} candidates explored
      </p>
      {pushed ? (
        <p className="mt-2 text-sm font-bold text-ink-soft">
          Pushed to{" "}
          <a className="text-violet underline" href={s.url} target="_blank" rel="noreferrer">
            {s.url}
          </a>
        </p>
      ) : stored ? (
        <p className="mt-2 text-sm font-bold text-ink-soft">
          Stored in Box at{" "}
          <a className="text-violet underline" href={s.url} target="_blank" rel="noreferrer">
            {s.url}
          </a>
        </p>
      ) : (
        <p className="mt-2 text-sm font-bold text-ink-soft">The selected file was downloaded.</p>
      )}
      <div className="mt-7 flex flex-wrap justify-center gap-3">
        <Button icon="plus" onClick={() => go({ name: "home" })}>
          New session
        </Button>
        <Button
          variant="soft"
          icon="branch"
          onClick={() => go({ name: "session", sessionId: session.id, stage: "versions" })}
        >
          All versions
        </Button>
      </div>
    </div>
  );
}
