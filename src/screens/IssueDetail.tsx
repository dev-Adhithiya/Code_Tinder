import { useEffect, useState } from "react";
import { useStore } from "../state/store";
import type { Challenge, Language, Provider } from "../lib/types";
import { PROVIDERS } from "../lib/providers";
import { api, ApiError, type ConnectedRepoView, type RepoIssueView } from "../api/client";
import { Button, GenerationTag, ProviderBadge } from "../components/ui";
import PixelIcon from "../components/PixelIcon";
import MarkdownView from "../components/MarkdownView";

const LANGUAGES: Language[] = ["typescript", "javascript", "python", "go", "java", "rust"];

export default function IssueDetail({
  provider,
  repo,
  number,
}: {
  provider: Provider;
  repo: string;
  number: number;
}) {
  const { go, dispatch } = useStore();
  const [issue, setIssue] = useState<RepoIssueView | null>(null);
  const [connected, setConnected] = useState<ConnectedRepoView | null>(null);
  const [language, setLanguage] = useState<Language>("typescript");
  const [prompt, setPrompt] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const providerName = PROVIDERS.find((item) => item.id === provider)?.name ?? provider;

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");
    setIssue(null);
    void (async () => {
      try {
        const result = await api.repoIssue(provider, repo, number);
        if (cancelled) return;
        setConnected(result.repo);
        setIssue(result.issue);
        const reported = result.repo.language.toLowerCase();
        if ((LANGUAGES as string[]).includes(reported)) setLanguage(reported as Language);
      } catch (err) {
        if (cancelled) return;
        setError(err instanceof ApiError ? err.message : "Could not load that issue");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [provider, repo, number]);

  const start = async () => {
    if (!connected || !issue || busy) return;
    setBusy(true);
    setError("");
    try {
      const extra = prompt.trim();
      const description = [issue.title, issue.body, extra ? `Developer notes: ${extra}` : ""]
        .map((part) => part.trim())
        .filter(Boolean)
        .join("\n\n");
      const challenge: Challenge = {
        kind: "pr",
        title: issue.title.slice(0, 80),
        description: description.length >= 6 ? description : `${issue.title} issue`.slice(0, 80),
        language,
        examples: [],
        repo: {
          provider,
          fullName: connected.fullName,
          defaultBranch: connected.defaultBranch,
          language: connected.language,
        },
        issue: { number: issue.number, title: issue.title, body: issue.body, labels: issue.labels },
      };
      const created = await api.createChallenge(challenge);
      const session = await api.createSession(created.id);
      dispatch({ type: "CREATE_SESSION", session });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not start that issue");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-6xl">
      <button
        onClick={() => go({ name: "explore", workflow: "pr", provider, repo })}
        className="mb-4 flex items-center gap-2 text-sm font-extrabold text-ink-soft hover:text-ink"
      >
        <PixelIcon name="chevron" size={10} flip /> Back to issues
      </button>
      <div className="soft-card rounded-[32px] p-6 sm:p-8">
        <div className="flex items-center gap-3">
          <ProviderBadge provider={provider} size={22} />
          <p className="text-xs font-extrabold tracking-wide text-ink-faint">
            {providerName.toUpperCase()} · {repo}
          </p>
        </div>
        {loading && <p className="mt-5 text-sm font-bold text-ink-soft">Loading issue…</p>}
        {issue && (
          <div className="mt-4 grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
            <div className="min-w-0">
              <h1 className="text-[28px] font-black tracking-tight text-[#1d1848] sm:text-[32px]">
                #{issue.number} {issue.title}
              </h1>
              {issue.labels.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {issue.labels.map((label) => (
                    <span
                      key={label}
                      className="rounded-full bg-lav-100 px-3 py-1 text-xs font-extrabold text-violet-deep"
                    >
                      {label}
                    </span>
                  ))}
                </div>
              )}
              {issue.body ? (
                <MarkdownView markdown={issue.body} />
              ) : (
                <p className="mt-4 text-sm leading-6 text-ink-soft">No description</p>
              )}
              {issue.url && (
                <a
                  href={issue.url}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-3 inline-block text-sm font-extrabold text-violet hover:text-violet-deep"
                >
                  Open on {providerName}
                </a>
              )}
            </div>
            <aside className="rounded-[24px] border border-[#e3dff7] bg-white/80 p-5 lg:sticky lg:top-6">
              <div className="text-xs font-extrabold tracking-wide text-ink-faint">LANGUAGE</div>
              <div className="mt-2 flex flex-wrap gap-2">
                {LANGUAGES.map((lang) => (
                  <button
                    key={lang}
                    onClick={() => setLanguage(lang)}
                    aria-pressed={language === lang}
                    className={`rounded-full px-3.5 py-2 text-sm font-extrabold ${language === lang ? "bg-[#7b5cf5] text-white" : "bg-white text-[#6d6794] hover:text-[#1d1848]"}`}
                  >
                    {lang}
                  </button>
                ))}
              </div>
              <label className="mt-5 block">
                <span className="text-xs font-extrabold tracking-wide text-ink-faint">LLM PROMPT</span>
                <textarea
                  rows={5}
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  placeholder="Optional: tell the model how you want this issue fixed"
                  aria-label="LLM prompt"
                  className="mt-2 w-full resize-none rounded-2xl bg-white px-4 py-3 text-sm outline-none placeholder:text-ink-faint focus:ring-2 focus:ring-violet"
                />
              </label>
              {error && <p className="mt-4 text-sm font-bold text-pink-deep">{error}</p>}
              <div className="mt-5 flex flex-col gap-3">
                <Button size="lg" icon="sparkle" disabled={!issue || busy} onClick={start}>
                  {busy ? "Saving…" : "Review context"}
                </Button>
                <GenerationTag
                  ready="The configured LLM will write short fix samples"
                  missing="Add an LLM API key before generating fixes"
                />
              </div>
            </aside>
          </div>
        )}
        {!issue && error && <p className="mt-4 text-sm font-bold text-pink-deep">{error}</p>}
      </div>
    </div>
  );
}
