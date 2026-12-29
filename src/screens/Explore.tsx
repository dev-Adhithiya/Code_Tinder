import { useEffect, useState } from "react";
import { useStore } from "../state/store";
import type { Challenge, Language, Provider, Workflow } from "../lib/types";
import { PROVIDERS } from "../lib/providers";
import {
  api,
  ApiError,
  type ConnectedRepoView,
  type RepoConnectionView,
  type RepoIssueView,
} from "../api/client";
import { Button, GenerationTag, ProviderBadge } from "../components/ui";
import PixelIcon from "../components/PixelIcon";
import WorkflowCards from "../components/WorkflowCards";
import { MascotScene } from "../components/PixelWorld";

export default function Explore({ workflow }: { workflow?: Workflow }) {
  const { go } = useStore();
  if (!workflow)
    return (
      <div className="mx-auto max-w-5xl space-y-5">
        <section className="flex flex-col items-center gap-2 text-center sm:flex-row sm:items-center sm:gap-3 sm:text-left">
          <MascotScene height={168} size={112} />
          <div>
            <div className="text-[13px] font-extrabold tracking-[0.08em] text-[#7b5cf5]">
              START SOMETHING
            </div>
            <h1 className="mt-1 text-[34px] leading-[0.96] font-black tracking-tight text-[#1d1848] sm:text-[42px]">
              Pick a way
              <br />
              to <span className="text-[#8b4de0]">begin</span>
            </h1>
            <p className="mt-2 text-[14px] font-semibold text-[#6d6794]">
              Describe an idea, fix a real issue, or explore code you already have.
            </p>
          </div>
        </section>
        <WorkflowCards onPick={(w) => go({ name: "explore", workflow: w })} />
      </div>
    );
  return (
    <div className="mx-auto max-w-3xl">
      <button
        onClick={() => go({ name: "explore" })}
        className="mb-4 flex items-center gap-2 text-sm font-extrabold text-ink-soft hover:text-ink"
      >
        <PixelIcon name="chevron" size={10} flip /> Back
      </button>
      <MascotScene
        height={170}
        size={112}
        walkRange={200}
        className="mb-5"
        topics={
          workflow === "project"
            ? [
                {
                  label: "What should I write?",
                  answer:
                    "Just describe it like you would to a friend: what it is and who it is for. One sentence is plenty.",
                },
              ]
            : workflow === "code"
              ? [
                  {
                    label: "What should I paste?",
                    answer:
                      "Paste the code you want to explore. I will store it and line up alternative implementations beside it.",
                  },
                ]
              : [
                  {
                    label: "Can I import a repo?",
                    answer:
                      "Connect GitHub, GitLab, or Bitbucket in Settings, then pick a repository and a real issue.",
                  },
                ]
        }
      />
      {workflow === "project" ? <ProjectForm /> : workflow === "code" ? <CodeForm /> : <PrWizard />}
    </div>
  );
}

function useCreate() {
  const { dispatch } = useStore();
  return async (challenge: Challenge) => {
    const created = await api.createChallenge(challenge);
    const session = await api.createSession(created.id);
    dispatch({ type: "CREATE_SESSION", session });
  };
}

const TEMPLATES = [
  "Landing page for a habit tracker app",
  "Analytics dashboard",
  "Todo app with tags",
  "Personal portfolio",
];
const STACKS = ["React", "Next.js", "Vue", "Svelte", "HTML"];
const LANGUAGES: Language[] = ["typescript", "javascript", "python", "go", "java", "rust"];

function ProjectForm() {
  const create = useCreate();
  const [text, setText] = useState("");
  const [stack, setStack] = useState("React");
  const [language, setLanguage] = useState<Language>("typescript");
  const [busy, setBusy] = useState(false);
  const ok = text.trim().length >= 6;

  const submit = async () => {
    if (!ok || busy) return;
    setBusy(true);
    try {
      await create({
        kind: "project",
        title: text.trim().slice(0, 80),
        description: text.trim(),
        language,
        stack,
        examples: [],
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="soft-card rounded-[32px] p-6 sm:p-8">
      <div className="flex items-center gap-3">
        <span className="grid h-11 w-11 place-items-center rounded-[14px] bg-[#f3eeff] text-[#7b5cf5]">
          <PixelIcon name="folder" size={20} />
        </span>
        <h1 className="text-[28px] font-black tracking-tight text-[#1d1848]">
          What do you want to build?
        </h1>
      </div>
      <textarea
        autoFocus
        rows={3}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && (e.metaKey || e.ctrlKey) && submit()}
        placeholder="A landing page for a habit tracker app…"
        className="mt-5 w-full resize-none rounded-2xl border-2 border-transparent bg-white/90 px-4 py-3.5 text-lg outline-none placeholder:text-ink-faint focus:border-violet"
      />
      <div className="mt-3 flex flex-wrap gap-2">
        {TEMPLATES.map((t) => (
          <button
            key={t}
            onClick={() => setText(t)}
            className="rounded-full bg-white/70 px-3 py-1.5 text-sm font-bold text-ink-soft hover:bg-white hover:text-ink"
          >
            {t}
          </button>
        ))}
      </div>
      <div className="mt-6 flex flex-wrap items-center gap-2">
        {LANGUAGES.map((lang) => (
          <button
            key={lang}
            onClick={() => setLanguage(lang)}
            aria-pressed={language === lang}
            className={`rounded-full px-3.5 py-2 text-sm font-extrabold transition ${language === lang ? "bg-[#7b5cf5] text-white" : "bg-white/80 text-[#6d6794] hover:text-[#1d1848]"}`}
          >
            {lang}
          </button>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {STACKS.map((s) => (
          <button
            key={s}
            onClick={() => setStack(s)}
            aria-pressed={stack === s}
            className={`rounded-full px-3.5 py-2 text-sm font-extrabold transition ${stack === s ? "bg-[#7b5cf5] text-white" : "bg-white/80 text-[#6d6794] hover:text-[#1d1848]"}`}
          >
            {s}
          </button>
        ))}
      </div>
      <div className="mt-7 flex flex-wrap items-center gap-3">
        <Button size="lg" icon="sparkle" disabled={!ok || busy} onClick={submit}>
          {busy ? "Saving…" : "Generate starters"}
        </Button>
        <GenerationTag
          grok="Grok bots will write the starters"
          missing="Add an LLM API key before generating starters"
        />
      </div>
    </div>
  );
}

function PrWizard() {
  const create = useCreate();
  const { go } = useStore();
  const [provider, setProvider] = useState<Provider>("github");
  const [repoInput, setRepoInput] = useState("");
  const [connection, setConnection] = useState<RepoConnectionView | null>(null);
  const [repos, setRepos] = useState<ConnectedRepoView[]>([]);
  const [repo, setRepo] = useState<ConnectedRepoView | null>(null);
  const [issues, setIssues] = useState<RepoIssueView[]>([]);
  const [issue, setIssue] = useState<RepoIssueView | null>(null);
  const [language, setLanguage] = useState<Language>("typescript");
  const [busy, setBusy] = useState(false);
  const [listing, setListing] = useState(true);
  const [error, setError] = useState("");
  const connected = Boolean(connection?.hasToken);
  const providerName = PROVIDERS.find((item) => item.id === provider)?.name ?? provider;

  const loadIssues = async (fullName: string) => {
    const listed = await api.repoIssues(provider, fullName);
    setIssues(listed.issues);
    setIssue(listed.issues[0] ?? null);
  };

  const selectRepo = async (next: ConnectedRepoView) => {
    setBusy(true);
    setError("");
    setRepo(next);
    setIssues([]);
    setIssue(null);
    try {
      const connectedRepo = await api.connectRepo(provider, { repo: next.fullName });
      setConnection(connectedRepo.connection);
      setRepo(connectedRepo.repo);
      const reported = connectedRepo.repo.language.toLowerCase();
      if ((LANGUAGES as string[]).includes(reported)) setLanguage(reported as Language);
      await loadIssues(connectedRepo.repo.fullName);
    } catch (err) {
      setIssues([]);
      setIssue(null);
      setError(err instanceof ApiError ? err.message : "Could not load that repository");
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    let cancelled = false;
    setError("");
    setRepo(null);
    setRepos([]);
    setIssues([]);
    setIssue(null);
    setRepoInput("");
    setListing(true);
    void (async () => {
      try {
        const res = await api.repo(provider);
        if (cancelled) return;
        setConnection(res.connection);
        if (!res.connection?.hasToken) {
          setListing(false);
          return;
        }
        const listed = await api.listRepos(provider);
        if (cancelled) return;
        setRepos(listed.repos);
      } catch (err) {
        if (cancelled) return;
        setRepos([]);
        setError(err instanceof ApiError ? err.message : "Could not list repositories");
      } finally {
        if (!cancelled) setListing(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [provider]);

  const loadPublicRepo = async () => {
    if (!repoInput.trim() || busy || connected) return;
    setBusy(true);
    setError("");
    try {
      const connectedRepo = await api.connectRepo(provider, { repo: repoInput.trim() });
      setConnection(connectedRepo.connection);
      setRepo(connectedRepo.repo);
      const reported = connectedRepo.repo.language.toLowerCase();
      if ((LANGUAGES as string[]).includes(reported)) setLanguage(reported as Language);
      await loadIssues(connectedRepo.repo.fullName);
    } catch (err) {
      setRepo(null);
      setIssues([]);
      setIssue(null);
      setError(err instanceof ApiError ? err.message : "Could not load that repository");
    } finally {
      setBusy(false);
    }
  };

  const start = async () => {
    if (!repo || !issue || busy) return;
    setBusy(true);
    setError("");
    try {
      await create({
        kind: "pr",
        title: issue.title.slice(0, 80),
        description: issue.body || issue.title,
        language,
        examples: [],
        repo: {
          provider,
          fullName: repo.fullName,
          defaultBranch: repo.defaultBranch,
          language: repo.language,
        },
        issue: { number: issue.number, title: issue.title, body: issue.body, labels: issue.labels },
      });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not start that issue");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="soft-card rounded-[32px] p-6 sm:p-8">
      <h1 className="text-[28px] font-black tracking-tight text-[#1d1848]">
        Fix an issue from a real repository
      </h1>
      <p className="mt-2 text-ink-soft">
        Select a repository, then an issue. Account tokens live in Settings.
      </p>
      <div className="mt-5 flex flex-wrap gap-2">
        {PROVIDERS.map((item) => (
          <button
            key={item.id}
            onClick={() => setProvider(item.id)}
            aria-pressed={provider === item.id}
            className={`flex items-center gap-2 rounded-full px-3 py-2 text-sm font-extrabold ${provider === item.id ? "bg-[#7b5cf5] text-white" : "bg-white/80 text-[#6d6794]"}`}
          >
            <ProviderBadge provider={item.id} size={18} />
            {item.name}
          </button>
        ))}
      </div>
      {connected && (
        <p className="mt-3 text-sm font-bold text-ink-soft">
          {providerName} account connected
          {connection?.tokenPreview ? ` · token ${connection.tokenPreview}` : ""}
        </p>
      )}
      {listing && (
        <p className="mt-4 text-sm font-bold text-ink-soft">
          {connected ? "Loading repositories…" : "Checking account connection…"}
        </p>
      )}
      {!listing && !connected && (
        <div className="mt-4 rounded-2xl bg-white/80 p-4">
          <p className="text-sm font-bold text-ink-soft">
            Connect {providerName} in Settings to list your repositories. Public repositories can
            still be entered by URL without a token.
          </p>
          <Button className="mt-3" variant="soft" icon="gear" onClick={() => go({ name: "settings" })}>
            Open Settings
          </Button>
        </div>
      )}
      {connected && !listing && repos.length > 0 && (
        <div className="mt-4 space-y-2">
          <div className="text-xs font-extrabold tracking-wide text-ink-faint">REPOSITORY</div>
          {repos.map((item) => (
            <button
              key={item.fullName}
              onClick={() => void selectRepo(item)}
              disabled={busy}
              className={`flex w-full items-start gap-3 rounded-2xl p-3 text-left ${repo?.fullName === item.fullName ? "bg-violet text-white" : "bg-white/80 text-ink"}`}
            >
              <ProviderBadge provider={item.provider} size={18} />
              <span className="min-w-0 flex-1">
                <span className="block font-black">{item.fullName}</span>
                <span
                  className={`mt-1 text-sm ${repo?.fullName === item.fullName ? "text-white/80" : "text-ink-soft"}`}
                >
                  {item.private ? "Private" : "Public"}
                  {item.language ? ` · ${item.language}` : ""}
                </span>
              </span>
            </button>
          ))}
        </div>
      )}
      {connected && !listing && repos.length === 0 && !error && (
        <p className="mt-4 text-sm font-bold text-ink-soft">
          {providerName} returned no repositories for this account.
        </p>
      )}
      {!listing && !connected && (
        <>
          <input
            value={repoInput}
            onChange={(e) => setRepoInput(e.target.value)}
            placeholder="owner/repository or public repository URL"
            aria-label="Public repository"
            className="mt-4 w-full rounded-2xl bg-white/90 px-4 py-3 outline-none focus:ring-2 focus:ring-violet"
          />
          <div className="mt-4">
            <Button disabled={!repoInput.trim() || busy} onClick={() => void loadPublicRepo()}>
              {busy ? "Loading…" : "Load public repository issues"}
            </Button>
          </div>
        </>
      )}
      {issues.length > 0 && (
        <div className="mt-5 space-y-2">
          <div className="text-xs font-extrabold tracking-wide text-ink-faint">ISSUE</div>
          {issues.map((item) => (
            <button
              key={item.number}
              onClick={() => setIssue(item)}
              className={`flex w-full items-start gap-3 rounded-2xl p-3 text-left ${issue?.number === item.number ? "bg-violet text-white" : "bg-white/80 text-ink"}`}
            >
              <span className="font-black">#{item.number}</span>
              <span className="min-w-0 flex-1">
                <span className="block font-black">{item.title}</span>
                <span
                  className={`mt-1 line-clamp-2 text-sm ${issue?.number === item.number ? "text-white/80" : "text-ink-soft"}`}
                >
                  {item.body || "No description"}
                </span>
              </span>
            </button>
          ))}
        </div>
      )}
      {repo && issues.length === 0 && !error && (
        <p className="mt-4 text-sm font-bold text-ink-soft">
          This repository returned no open issues.
        </p>
      )}
      {repo && (
        <div className="mt-4 flex flex-wrap gap-2">
          {LANGUAGES.map((lang) => (
            <button
              key={lang}
              onClick={() => setLanguage(lang)}
              aria-pressed={language === lang}
              className={`rounded-full px-3.5 py-2 text-sm font-extrabold ${language === lang ? "bg-[#7b5cf5] text-white" : "bg-white/80 text-[#6d6794]"}`}
            >
              {lang}
            </button>
          ))}
        </div>
      )}
      {error && <p className="mt-4 text-sm font-bold text-pink-deep">{error}</p>}
      <div className="mt-6 flex flex-wrap items-center gap-3">
        <Button size="lg" icon="sparkle" disabled={!repo || !issue || busy} onClick={start}>
          {busy ? "Saving…" : "Generate fixes"}
        </Button>
        <GenerationTag
          grok="Grok bots will write the fixes"
          missing="Add an LLM API key before generating fixes"
        />
      </div>
    </div>
  );
}

function CodeForm() {
  const create = useCreate();
  const [description, setDescription] = useState("");
  const [code, setCode] = useState("");
  const [filename, setFilename] = useState("main.ts");
  const [language, setLanguage] = useState<Language>("typescript");
  const [busy, setBusy] = useState(false);
  const ok = description.trim().length >= 6 && code.trim().length >= 8;

  const submit = async () => {
    if (!ok || busy) return;
    setBusy(true);
    try {
      await create({
        kind: "code",
        title: description.trim().slice(0, 80),
        description: description.trim(),
        language,
        sourceCode: code,
        sourceFilename: filename.trim() || "submitted.txt",
        examples: [],
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="soft-card rounded-[32px] p-6 sm:p-8">
      <div className="flex items-center gap-3">
        <span className="grid h-11 w-11 place-items-center rounded-[14px] bg-[#fff4d2] text-[#e0a325]">
          <PixelIcon name="code" size={20} />
        </span>
        <h1 className="text-[28px] font-black tracking-tight text-[#1d1848]">
          What code should we explore?
        </h1>
      </div>
      <textarea
        autoFocus
        rows={2}
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        placeholder="What is this code trying to do?"
        className="mt-5 w-full resize-none rounded-2xl border-2 border-transparent bg-white/90 px-4 py-3.5 text-lg outline-none placeholder:text-ink-faint focus:border-violet"
      />
      <textarea
        rows={10}
        value={code}
        onChange={(e) => setCode(e.target.value)}
        placeholder="Paste the implementation here"
        className="mt-3 w-full resize-y rounded-2xl border-2 border-transparent bg-white/90 px-4 py-3.5 font-mono text-sm outline-none placeholder:text-ink-faint focus:border-violet"
      />
      <div className="mt-3 flex flex-wrap gap-2">
        <input
          value={filename}
          onChange={(e) => setFilename(e.target.value)}
          aria-label="Filename"
          className="rounded-2xl bg-white/90 px-4 py-2 text-sm outline-none focus:ring-2 focus:ring-violet"
        />
        {LANGUAGES.map((lang) => (
          <button
            key={lang}
            onClick={() => setLanguage(lang)}
            aria-pressed={language === lang}
            className={`rounded-full px-3.5 py-2 text-sm font-extrabold transition ${language === lang ? "bg-[#7b5cf5] text-white" : "bg-white/80 text-[#6d6794] hover:text-[#1d1848]"}`}
          >
            {lang}
          </button>
        ))}
      </div>
      <div className="mt-7 flex flex-wrap items-center gap-3">
        <Button size="lg" icon="sparkle" disabled={!ok || busy} onClick={submit}>
          {busy ? "Saving…" : "Explore this code"}
        </Button>
        <GenerationTag
          grok="Your code is stored. Grok bots will write alternatives."
          missing="Your code will be stored. Alternatives need an LLM API key."
        />
      </div>
    </div>
  );
}
