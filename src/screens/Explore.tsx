import { useEffect, useRef, useState } from "react";
import { useStore } from "../state/store";
import type { Challenge, Language, Provider, Workflow } from "../lib/types";
import { PROVIDERS } from "../lib/providers";
import {
  api,
  ApiError,
  type ConnectedRepoView,
  type RepoConnectionView,
  type RepoFileView,
  type RepoIssueView,
} from "../api/client";
import { Button, GenerationTag, ProviderBadge } from "../components/ui";
import PixelIcon from "../components/PixelIcon";
import { MascotScene } from "../components/PixelWorld";

export default function Explore({
  workflow,
  provider,
  repo,
}: {
  workflow?: Workflow;
  provider?: Provider;
  repo?: string;
}) {
  const { go } = useStore();
  useEffect(() => {
    if (!workflow) go({ name: "home" });
  }, [workflow, go]);
  if (!workflow) return null;
  return (
    <div className="mx-auto w-full max-w-5xl">
      <button
        onClick={() => go({ name: "home" })}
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
                    label: "How do I add a feature?",
                    answer:
                      "Connect a repository, pick the file to change, and describe the feature. I will store that file and line up short samples.",
                  },
                ]
              : [
                  {
                    label: "Can I import a repo?",
                    answer:
                      "Connect GitHub, GitLab, or Bitbucket in Settings, then select a repository or paste a repo link. Open issues load next, and the selected issue is sent to the LLM.",
                  },
                ]
        }
      />
      {workflow === "project" ? <ProjectForm /> : workflow === "code" ? <FeatureForm /> : <PrWizard initialProvider={provider} initialRepo={repo} />}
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
  const [error, setError] = useState("");
  const ok = text.trim().length >= 6;

  const submit = async () => {
    if (!ok || busy) return;
    setBusy(true);
    setError("");
    try {
      await create({
        kind: "project",
        title: text.trim().slice(0, 80),
        description: text.trim(),
        language,
        stack,
        examples: [],
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not start this project");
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
          ready="The configured LLM will write short starter samples"
          missing="Add an LLM API key before generating starters"
        />
        {error && <p className="w-full text-sm font-bold text-pink-deep">{error}</p>}
      </div>
    </div>
  );
}

function issueNumberFromInput(provider: Provider, raw: string) {
  const match =
    provider === "gitlab"
      ? raw.match(/\/-\/issues\/(\d+)/i) || raw.match(/\/issues\/(\d+)/i)
      : raw.match(/\/issues\/(\d+)/i);
  if (!match) return null;
  const number = Number(match[1]);
  return Number.isInteger(number) && number > 0 ? number : null;
}

function PrWizard({
  initialProvider,
  initialRepo,
}: {
  initialProvider?: Provider;
  initialRepo?: string;
}) {
  const { go } = useStore();
  const [provider, setProvider] = useState<Provider>(initialProvider ?? "github");
  const [repoInput, setRepoInput] = useState("");
  const [repoQuery, setRepoQuery] = useState("");
  const [issueQuery, setIssueQuery] = useState("");
  const [connection, setConnection] = useState<RepoConnectionView | null>(null);
  const [repos, setRepos] = useState<ConnectedRepoView[]>([]);
  const [repo, setRepo] = useState<ConnectedRepoView | null>(null);
  const [issues, setIssues] = useState<RepoIssueView[]>([]);
  const [busy, setBusy] = useState(false);
  const [listing, setListing] = useState(true);
  const [loadingIssues, setLoadingIssues] = useState(false);
  const [error, setError] = useState("");
  const connected = Boolean(connection?.hasToken);
  const providerName = PROVIDERS.find((item) => item.id === provider)?.name ?? provider;
  const visibleRepos = repos.filter((item) => item.fullName.toLowerCase().includes(repoQuery.trim().toLowerCase()));
  const visibleIssues = issues.filter((item) => {
    const query = issueQuery.trim().toLowerCase();
    if (!query) return true;
    return (
      String(item.number).includes(query) ||
      item.title.toLowerCase().includes(query) ||
      item.body.toLowerCase().includes(query) ||
      item.labels.some((label) => label.toLowerCase().includes(query))
    );
  });

  const applyRepo = async (repoRef: string, preferredIssue?: number | null, force = false) => {
    setBusy(true);
    setLoadingIssues(true);
    setError("");
    setIssues([]);
    try {
      const connectedRepo = await api.connectRepo(provider, { repo: repoRef });
      setConnection(connectedRepo.connection);
      setRepo(connectedRepo.repo);
      setRepoInput(connectedRepo.repo.url || connectedRepo.repo.fullName);
      const listed = await api.repoIssues(provider, connectedRepo.repo.fullName, force);
      setIssues(listed.issues);
      if (preferredIssue) {
        go({
          name: "issue",
          provider,
          repo: connectedRepo.repo.fullName,
          number: preferredIssue,
        });
      }
    } catch (err) {
      setRepo(null);
      setIssues([]);
      setError(err instanceof ApiError ? err.message : "Could not load that repository");
    } finally {
      setBusy(false);
      setLoadingIssues(false);
    }
  };

  useEffect(() => {
    let cancelled = false;
    setError("");
    setRepo(null);
    setRepos([]);
    setIssues([]);
    setRepoInput("");
    setRepoQuery("");
    setIssueQuery("");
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

  useEffect(() => {
    if (!initialRepo || listing) return;
    if (repo?.fullName === initialRepo || repoInput === initialRepo) return;
    void applyRepo(initialRepo);
  }, [initialRepo, listing]);

  const loadRepoLink = async () => {
    if (!repoInput.trim() || busy) return;
    await applyRepo(repoInput.trim(), issueNumberFromInput(provider, repoInput));
  };

  const showingIssues = Boolean(repo) || loadingIssues;

  const backToRepos = () => {
    setRepo(null);
    setIssues([]);
    setIssueQuery("");
    setError("");
    setLoadingIssues(false);
    if (initialRepo) go({ name: "explore", workflow: "pr", provider });
  };

  return (
    <div className="soft-card rounded-[32px] p-6 sm:p-8">
      <h1 className="text-[28px] font-black tracking-tight text-[#1d1848]">
        Fix an issue from a real repository
      </h1>
      {!showingIssues && (
        <>
          <p className="mt-2 text-ink-soft">
            Connect {providerName} in Settings, then select a repository or paste a repo link. Open
            issues load from that repository. Pick one to read the details and generate fixes.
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
              {connection?.account ? ` as ${connection.account}` : ""}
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
                Connect {providerName} in Settings to list your repositories. You can still paste a
                public repository URL without a token.
              </p>
              <Button className="mt-3" variant="soft" icon="gear" onClick={() => go({ name: "settings" })}>
                Open Settings
              </Button>
            </div>
          )}
          {!listing && (
            <div className="mt-4">
              <div className="text-xs font-extrabold tracking-wide text-ink-faint">REPOSITORY LINK</div>
              <div className="mt-2 flex flex-col gap-2 sm:flex-row">
                <input
                  value={repoInput}
                  onChange={(e) => setRepoInput(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && void loadRepoLink()}
                  placeholder={`${providerName} repository URL or owner/repository`}
                  aria-label={`${providerName} repository link`}
                  className="w-full rounded-2xl bg-white/90 px-4 py-3 outline-none focus:ring-2 focus:ring-violet"
                />
                <Button disabled={!repoInput.trim() || busy} onClick={() => void loadRepoLink()}>
                  {busy ? "Loading…" : "Load issues"}
                </Button>
              </div>
            </div>
          )}
          {connected && !listing && repos.length > 0 && (
            <div className="mt-4 space-y-2">
              <div className="text-xs font-extrabold tracking-wide text-ink-faint">YOUR REPOSITORIES</div>
              <input
                value={repoQuery}
                onChange={(e) => setRepoQuery(e.target.value)}
                placeholder="Filter repositories"
                aria-label="Filter repositories"
                className="w-full rounded-2xl bg-white/90 px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-violet"
              />
              <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
                {visibleRepos.map((item) => (
                  <button
                    key={item.fullName}
                    onClick={() => void applyRepo(item.fullName)}
                    disabled={busy}
                    className="flex w-full items-start gap-3 rounded-2xl bg-white/80 p-3 text-left text-ink hover:bg-white"
                  >
                    <ProviderBadge provider={item.provider} size={18} />
                    <span className="min-w-0 flex-1">
                      <span className="block font-black">{item.fullName}</span>
                      <span className="mt-1 text-sm text-ink-soft">
                        {item.private ? "Private" : "Public"}
                        {item.language ? ` · ${item.language}` : ""}
                      </span>
                    </span>
                  </button>
                ))}
              </div>
              {visibleRepos.length === 0 && (
                <p className="text-sm font-bold text-ink-soft">No repositories match that filter.</p>
              )}
            </div>
          )}
          {connected && !listing && repos.length === 0 && !error && (
            <p className="mt-4 text-sm font-bold text-ink-soft">
              {providerName} returned no repositories for this account. Paste a repository link above.
            </p>
          )}
        </>
      )}
      {showingIssues && (
        <div className="mt-4">
          <button
            type="button"
            onClick={backToRepos}
            className="mb-3 flex items-center gap-2 text-sm font-extrabold text-ink-soft hover:text-ink"
          >
            <PixelIcon name="chevron" size={10} flip /> Back to repositories
          </button>
          {loadingIssues && (
            <p className="text-sm font-bold text-ink-soft">Loading open issues…</p>
          )}
          {repo && !loadingIssues && (
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm font-bold text-ink-soft">
              <div className="flex items-center gap-2">
                <ProviderBadge provider={repo.provider} size={18} />
                <span>
                  {repo.fullName} · {issues.length} open issue{issues.length === 1 ? "" : "s"}
                </span>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() => void applyRepo(repo.fullName, null, true)}
                className="rounded-full bg-white/80 px-3 py-1 text-xs font-extrabold text-violet hover:bg-white disabled:opacity-50"
              >
                Refresh
              </button>
            </div>
          )}
          {issues.length > 0 && (
            <div className="mt-3 space-y-2">
              <div className="text-xs font-extrabold tracking-wide text-ink-faint">OPEN ISSUES</div>
              <input
                value={issueQuery}
                onChange={(e) => setIssueQuery(e.target.value)}
                placeholder="Filter issues"
                aria-label="Filter issues"
                className="w-full rounded-2xl bg-white/90 px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-violet"
              />
              <div className="max-h-96 space-y-2 overflow-y-auto pr-1">
                {visibleIssues.map((item) => (
                  <button
                    key={item.number}
                    onClick={() =>
                      repo &&
                      go({ name: "issue", provider, repo: repo.fullName, number: item.number })
                    }
                    className="flex w-full items-start gap-3 rounded-2xl bg-white/80 p-3 text-left text-ink hover:bg-white"
                  >
                    <span className="font-black">#{item.number}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-black">{item.title}</span>
                      <span className="mt-1 line-clamp-2 text-sm text-ink-soft">
                        {item.body || "No description"}
                      </span>
                    </span>
                  </button>
                ))}
              </div>
              {visibleIssues.length === 0 && (
                <p className="text-sm font-bold text-ink-soft">No issues match that filter.</p>
              )}
            </div>
          )}
          {repo && !loadingIssues && issues.length === 0 && !error && (
            <p className="mt-4 text-sm font-bold text-ink-soft">
              This repository returned no open issues.
            </p>
          )}
        </div>
      )}
      {error && <p className="mt-4 text-sm font-bold text-pink-deep">{error}</p>}
    </div>
  );
}

function languageFromPath(path: string, repoLanguage?: string): Language {
  const ext = path.split(".").pop()?.toLowerCase();
  if (ext === "py") return "python";
  if (ext === "js" || ext === "mjs" || ext === "cjs" || ext === "jsx" || ext === "html" || ext === "css") return "javascript";
  if (ext === "ts" || ext === "tsx") return "typescript";
  if (ext === "go") return "go";
  if (ext === "java") return "java";
  if (ext === "rs") return "rust";
  const lower = (repoLanguage || "").toLowerCase();
  if (LANGUAGES.includes(lower as Language)) return lower as Language;
  return "typescript";
}

function FeatureForm() {
  const create = useCreate();
  const [provider, setProvider] = useState<Provider>("github");
  const [repoInput, setRepoInput] = useState("");
  const [fileQuery, setFileQuery] = useState("");
  const [connection, setConnection] = useState<RepoConnectionView | null>(null);
  const [repos, setRepos] = useState<ConnectedRepoView[]>([]);
  const [repo, setRepo] = useState<ConnectedRepoView | null>(null);
  const [files, setFiles] = useState<RepoFileView[]>([]);
  const [selected, setSelected] = useState("");
  const [description, setDescription] = useState("");
  const [paste, setPaste] = useState(false);
  const [code, setCode] = useState("");
  const [filename, setFilename] = useState("main.ts");
  const [language, setLanguage] = useState<Language>("typescript");
  const [busy, setBusy] = useState(false);
  const [listing, setListing] = useState(true);
  const [loadingFiles, setLoadingFiles] = useState(false);
  const [error, setError] = useState("");
  const loadToken = useRef(0);
  const connected = Boolean(connection?.hasToken);
  const providerName = PROVIDERS.find((item) => item.id === provider)?.name ?? provider;
  const visibleRepos = repos.filter((item) => item.fullName.toLowerCase().includes(repoInput.trim().toLowerCase()) || !repo);
  const visibleFiles = files.filter((item) => item.path.toLowerCase().includes(fileQuery.trim().toLowerCase()));
  const ok = description.trim().length >= 6 && (paste ? code.trim().length >= 8 : Boolean(repo && selected));

  const applyRepo = async (repoRef: string, token = 0) => {
    setBusy(true);
    setLoadingFiles(true);
    setError("");
    setFiles([]);
    setSelected("");
    try {
      const connectedRepo = await api.connectRepo(provider, { repo: repoRef });
      if (token && token !== loadToken.current) return;
      setConnection(connectedRepo.connection);
      setRepo(connectedRepo.repo);
      setRepoInput(connectedRepo.repo.fullName);
      const listed = await api.repoFiles(provider, connectedRepo.repo.fullName);
      if (token && token !== loadToken.current) return;
      setFiles(listed.files);
    } catch (err) {
      if (token && token !== loadToken.current) return;
      setRepo(null);
      setError(err instanceof ApiError ? err.message : "Could not load files from that repository");
    } finally {
      if (!token || token === loadToken.current) {
        setBusy(false);
        setLoadingFiles(false);
      }
    }
  };

  useEffect(() => {
    let cancelled = false;
    const token = ++loadToken.current;
    setError("");
    setRepo(null);
    setRepos([]);
    setFiles([]);
    setSelected("");
    setRepoInput("");
    setFileQuery("");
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
        if (res.connection.fullName) await applyRepo(res.connection.fullName, token);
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
      loadToken.current += 1;
    };
  }, [provider]);

  const submit = async () => {
    if (!ok || busy) return;
    setBusy(true);
    setError("");
    try {
      if (paste) {
        await create({
          kind: "code",
          title: description.trim().slice(0, 80),
          description: description.trim(),
          language,
          sourceCode: code,
          sourceFilename: filename.trim() || "submitted.txt",
          examples: [],
        });
        return;
      }
      if (!repo || !selected) return;
      await create({
        kind: "code",
        title: description.trim().slice(0, 80),
        description: description.trim(),
        language: languageFromPath(selected, repo.language),
        sourceFilename: selected,
        repo: {
          provider: repo.provider,
          fullName: repo.fullName,
          defaultBranch: repo.defaultBranch,
          language: repo.language,
        },
        examples: [],
      });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not start the feature session");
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
          Add a feature to existing code
        </h1>
      </div>
      <p className="mt-2 text-ink-soft">
        Connect {providerName} in Settings, pick a repository and the file to change, then describe the feature.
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
          {connection?.account ? ` as ${connection.account}` : ""}
        </p>
      )}
      {!connected && !listing && (
        <p className="mt-3 text-sm font-bold text-ink-soft">
          Save a {providerName} token in Settings to list repositories. You can still paste a file below.
        </p>
      )}
      <div className="mt-4 flex flex-wrap gap-2">
        <input
          value={repoInput}
          onChange={(e) => setRepoInput(e.target.value)}
          placeholder="owner/repository or repo link"
          aria-label="Repository"
          className="min-w-[220px] flex-1 rounded-2xl bg-white/90 px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-violet"
        />
        <Button variant="soft" disabled={busy || !repoInput.trim()} onClick={() => void applyRepo(repoInput.trim())}>
          {busy ? "Loading…" : "Load files"}
        </Button>
      </div>
      {listing && <p className="mt-4 text-sm font-bold text-ink-soft">Loading repositories…</p>}
      {connected && !listing && repos.length > 0 && !repo && (
        <div className="mt-3 max-h-56 space-y-2 overflow-y-auto pr-1">
          {visibleRepos.map((item) => (
            <button
              key={item.fullName}
              onClick={() => void applyRepo(item.fullName)}
              disabled={busy}
              className="flex w-full items-start gap-3 rounded-2xl bg-white/80 p-3 text-left text-ink hover:bg-white"
            >
              <ProviderBadge provider={item.provider} size={18} />
              <span className="min-w-0 flex-1">
                <span className="block font-black">{item.fullName}</span>
                <span className="mt-1 text-sm text-ink-soft">
                  {item.private ? "Private" : "Public"}
                  {item.language ? ` · ${item.language}` : ""}
                </span>
              </span>
            </button>
          ))}
        </div>
      )}
      {loadingFiles && <p className="mt-4 text-sm font-bold text-ink-soft">Loading files…</p>}
      {repo && !loadingFiles && (
        <p className="mt-4 text-sm font-bold text-ink-soft">
          {repo.fullName} · {files.length} file{files.length === 1 ? "" : "s"}
        </p>
      )}
      {files.length > 0 && (
        <div className="mt-3 space-y-2">
          <input
            value={fileQuery}
            onChange={(e) => setFileQuery(e.target.value)}
            placeholder="Filter files"
            aria-label="Filter files"
            className="w-full rounded-2xl bg-white/90 px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-violet"
          />
          <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
            {visibleFiles.map((item) => (
              <button
                key={item.path}
                onClick={() => {
                  setSelected(item.path);
                  setLanguage(languageFromPath(item.path, repo?.language));
                  setPaste(false);
                }}
                className={`flex w-full rounded-2xl p-3 text-left font-mono text-sm ${selected === item.path ? "bg-violet text-white" : "bg-white/80 text-ink hover:bg-white"}`}
              >
                {item.path}
              </button>
            ))}
          </div>
          {visibleFiles.length === 0 && (
            <p className="text-sm font-bold text-ink-soft">No files match that filter.</p>
          )}
        </div>
      )}
      <textarea
        rows={3}
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        placeholder="What feature should be added?"
        className="mt-5 w-full resize-none rounded-2xl border-2 border-transparent bg-white/90 px-4 py-3.5 text-lg outline-none placeholder:text-ink-faint focus:border-violet"
      />
      <button
        type="button"
        onClick={() => setPaste((value) => !value)}
        className="mt-3 text-sm font-extrabold text-ink-soft hover:text-ink"
      >
        {paste ? "Use a repository file instead" : "Paste code instead"}
      </button>
      {paste && (
        <>
          <textarea
            rows={8}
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
        </>
      )}
      {error && <p className="mt-4 text-sm font-bold text-pink-deep">{error}</p>}
      <div className="mt-7 flex flex-wrap items-center gap-3">
        <Button size="lg" icon="sparkle" disabled={!ok || busy} onClick={() => void submit()}>
          {busy ? "Saving…" : "Review context"}
        </Button>
        <GenerationTag
          ready="The current file is stored. The configured LLM will write short feature samples."
          missing="The current file will be stored. Feature samples need an LLM API key."
        />
      </div>
    </div>
  );
}
