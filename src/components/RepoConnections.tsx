import { useEffect, useState } from "react";
import { api, ApiError, type RepoConnectionView, type RepoIssueView } from "../api/client";
import { PROVIDERS } from "../lib/providers";
import type { Provider } from "../lib/types";
import PixelIcon from "./PixelIcon";
import { Button, ProviderBadge } from "./ui";

const PLACEHOLDERS: Record<Provider, string> = {
  github: "https://github.com/owner/repository",
  gitlab: "https://gitlab.com/group/project",
  bitbucket: "https://bitbucket.org/workspace/repository",
};

export default function RepoConnections({
  onIssues,
}: {
  onIssues?: (provider: Provider, connection: RepoConnectionView, issues: RepoIssueView[]) => void;
}) {
  const [connections, setConnections] = useState<(RepoConnectionView | null)[]>([null, null, null]);
  const [provider, setProvider] = useState<Provider>("github");
  const [repo, setRepo] = useState("");
  const [token, setToken] = useState("");
  const [issues, setIssues] = useState<RepoIssueView[]>([]);
  const [issueError, setIssueError] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  const current = connections.find((item) => item?.provider === provider) || null;

  const load = async (nextProvider = provider) => {
    const data = await api.repoConnections();
    setConnections(data.connections);
    const connected = data.connections.find(
      (item) => item?.provider === nextProvider && item.fullName,
    );
    if (!connected) {
      setIssues([]);
      setIssueError("");
      return;
    }
    try {
      const listed = await api.repoIssues(nextProvider);
      setIssues(listed.issues);
      setIssueError("");
      if (listed.connection) onIssues?.(nextProvider, listed.connection, listed.issues);
    } catch (err) {
      setIssues([]);
      setIssueError(err instanceof ApiError ? err.message : "Could not list issues");
      onIssues?.(nextProvider, connected, []);
    }
  };

  useEffect(() => {
    void load(provider).catch((err) =>
      setError(err instanceof ApiError ? err.message : "Could not load repository connections"),
    );
  }, [provider]);

  const connect = async () => {
    if (!repo.trim() || busy) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const result = await api.connectRepo(provider, {
        repo: repo.trim(),
        token: token.trim() || undefined,
      });
      setToken("");
      if (!result.connection?.fullName)
        throw new Error("The provider did not return a saved connection");
      setNotice(`Connected ${result.connection.fullName}`);
      await load(provider);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not connect the repository");
    } finally {
      setBusy(false);
    }
  };

  const disconnect = async () => {
    setBusy(true);
    setError("");
    try {
      await api.disconnectRepo(provider);
      setIssues([]);
      setIssueError("");
      setNotice("");
      await load(provider);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not disconnect the repository");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {PROVIDERS.map((item) => {
          const saved = connections.find(
            (connection) => connection?.provider === item.id && connection.fullName,
          );
          return (
            <button
              key={item.id}
              onClick={() => {
                setProvider(item.id);
                setRepo("");
                setToken("");
                setError("");
                setNotice("");
              }}
              aria-pressed={provider === item.id}
              className={`flex items-center gap-2 rounded-full px-3 py-2 text-sm font-extrabold ${provider === item.id ? "bg-[#7b5cf5] text-white" : "bg-white/80 text-[#6d6794] hover:text-[#1d1848]"}`}
            >
              <ProviderBadge provider={item.id} size={18} />
              {item.name}
              {saved ? <span className="text-[11px] opacity-70">on</span> : null}
            </button>
          );
        })}
      </div>

      <label className="block">
        <span className="text-sm font-extrabold text-ink-soft">Repository URL</span>
        <input
          value={repo}
          onChange={(e) => setRepo(e.target.value)}
          placeholder={PLACEHOLDERS[provider]}
          className="mt-1.5 w-full rounded-2xl bg-white/90 px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-violet"
        />
      </label>
      <label className="block">
        <span className="text-sm font-extrabold text-ink-soft">
          Access token (optional for public repositories)
        </span>
        <input
          type="password"
          value={token}
          onChange={(e) => setToken(e.target.value)}
          autoComplete="off"
          placeholder="Needed for private repositories and pushes"
          className="mt-1.5 w-full rounded-2xl bg-white/90 px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-violet"
        />
      </label>
      <div className="flex flex-wrap gap-2">
        <Button icon="pr" disabled={!repo.trim() || busy} onClick={() => void connect()}>
          {busy ? "Connecting…" : `Connect ${PROVIDERS.find((item) => item.id === provider)?.name}`}
        </Button>
        {current?.fullName ? (
          <Button variant="soft" disabled={busy} onClick={() => void disconnect()}>
            Disconnect
          </Button>
        ) : null}
      </div>
      {error ? <p className="text-sm font-bold text-pink-deep">{error}</p> : null}
      {notice ? <p className="text-sm font-bold text-mint-deep">{notice}</p> : null}

      {current?.fullName ? (
        <div className="rounded-2xl bg-white/80 p-4">
          <div className="flex items-center gap-2 font-black">
            <ProviderBadge provider={current.provider} size={22} />
            {current.fullName}
          </div>
          <p className="mt-1 text-sm text-ink-soft">
            {current.account} · {current.defaultBranch} · {current.language}
            {current.hasToken ? ` · token ${current.tokenPreview}` : " · public read"}
          </p>
          {issueError ? (
            <p className="mt-3 text-sm font-bold text-pink-deep">{issueError}</p>
          ) : null}
          {!issueError && issues.length === 0 ? (
            <p className="mt-3 text-sm text-ink-soft">
              No open issues were returned for this repository.
            </p>
          ) : null}
          <ul className="mt-3 space-y-2">
            {issues.map((issue) => (
              <li key={issue.number} className="rounded-xl bg-white px-3 py-2">
                <div className="flex items-start gap-2">
                  <PixelIcon name="pr" size={14} className="mt-1 text-ink-faint" />
                  <div>
                    <div className="font-extrabold">
                      #{issue.number} {issue.title}
                    </div>
                    {issue.labels.length ? (
                      <div className="text-xs text-ink-faint">{issue.labels.join(", ")}</div>
                    ) : null}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <p className="text-sm text-ink-soft">
          Paste a repository URL to look it up on the provider and store the connection.
        </p>
      )}
    </div>
  );
}
