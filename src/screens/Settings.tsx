import { useEffect, useState, type ReactNode } from "react";
import {
  api,
  ApiError,
  type LlmProtocol,
  type LlmProviderId,
  type LlmSettingsView,
  type PineconeSettingsView,
  type RepoConnectionView,
  type SpriteSettingsView,
} from "../api/client";
import { Button, Chip, ProviderBadge } from "../components/ui";
import { PROVIDERS } from "../lib/providers";
import type { Provider } from "../lib/types";
import { useStore } from "../state/store";
import { ACHIEVEMENTS } from "../lib/achievements";

const inputClass =
  "w-full rounded-xl bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-violet";

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-extrabold text-ink-soft">{label}</span>
      {children}
    </label>
  );
}

function Fold({
  title,
  status,
  children,
}: {
  title: string;
  status?: string;
  children: ReactNode;
}) {
  return (
    <details className="soft-card group rounded-[22px] px-4 py-3">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3">
        <span className="font-black text-[#1d1848]">{title}</span>
        <span className="flex items-center gap-2 text-xs font-extrabold text-ink-soft">
          {status}
          <span className="text-base leading-none transition group-open:rotate-180">▾</span>
        </span>
      </summary>
      <div className="mt-3 space-y-3">{children}</div>
    </details>
  );
}

export default function Settings() {
  const { state } = useStore();
  const unlocked = ACHIEVEMENTS.filter((a) => state.achievements[a.id]).length;
  return (
    <div className="mx-auto max-w-xl space-y-3">
      <div>
        <h1 className="text-[32px] font-black tracking-tight text-[#1d1848]">Settings</h1>
        <p className="text-sm text-ink-soft">Open a section to change it.</p>
      </div>
      <LlmCard />
      <PineconeCard />
      <SpriteCard />
      <RepoCards />
      <Fold title="Achievements" status={`${unlocked}/${ACHIEVEMENTS.length}`}>
        <ul className="space-y-2">
          {ACHIEVEMENTS.map((a) => {
            const at = state.achievements[a.id];
            return (
              <li key={a.id} className="flex items-start justify-between gap-3 rounded-xl bg-white/80 px-3 py-2">
                <span>
                  <span className="block text-sm font-black">{a.title}</span>
                  <span className="block text-xs text-ink-soft">{a.description}</span>
                </span>
                <span className="shrink-0 text-[11px] font-extrabold text-ink-faint">
                  {at ? "Unlocked" : "Locked"}
                </span>
              </li>
            );
          })}
        </ul>
      </Fold>
    </div>
  );
}

function PineconeCard() {
  const [settings, setSettings] = useState<PineconeSettingsView | null>(null);
  const [apiKey, setApiKey] = useState("");
  const [indexName, setIndexName] = useState("");
  const [host, setHost] = useState("");
  const [clearApiKey, setClearApiKey] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  const apply = (next: PineconeSettingsView) => {
    setSettings(next);
    setIndexName(next.indexName);
    setHost(next.host);
    setApiKey("");
    setClearApiKey(false);
  };

  useEffect(() => {
    void api
      .pineconeSettings()
      .then(apply)
      .catch((err) =>
        setError(err instanceof ApiError ? err.message : "Could not load Pinecone settings"),
      );
  }, []);

  const save = async () => {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      apply(await api.savePineconeSettings({ apiKey, indexName, host, clearApiKey }));
      setNotice("Saved.");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not save Pinecone settings");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Fold title="Pinecone" status={settings?.configured ? "Configured" : "Not configured"}>
      <Field label="API key">
        <input
          value={apiKey}
          onChange={(e) => setApiKey(e.target.value)}
          type="password"
          autoComplete="off"
          aria-label="Pinecone API key"
          placeholder={settings?.hasApiKey ? `Saved key ${settings.apiKeyPreview}` : "Pinecone API key"}
          className={inputClass}
        />
      </Field>
      <Field label="Index">
        <input
          value={indexName}
          onChange={(e) => setIndexName(e.target.value)}
          aria-label="Pinecone index"
          placeholder="Index name"
          className={inputClass}
        />
      </Field>
      <Field label="Host">
        <input
          value={host}
          onChange={(e) => setHost(e.target.value)}
          aria-label="Pinecone environment or host"
          placeholder="index-host.svc.pinecone.io"
          className={inputClass}
        />
      </Field>
      <label className="flex items-center gap-2 text-xs font-bold text-ink-soft">
        <input type="checkbox" checked={clearApiKey} onChange={(e) => setClearApiKey(e.target.checked)} />
        Clear the stored API key
      </label>
      {error && <p className="text-sm font-bold text-pink-deep">{error}</p>}
      {notice && <p className="text-sm font-bold text-mint-deep">{notice}</p>}
      <Button disabled={busy} onClick={() => void save()}>
        {busy ? "Saving…" : "Save"}
      </Button>
    </Fold>
  );
}

function LlmCard() {
  const [settings, setSettings] = useState<LlmSettingsView | null>(null);
  const [provider, setProvider] = useState<LlmProviderId>("xai");
  const [baseUrl, setBaseUrl] = useState("");
  const [model, setModel] = useState("");
  const [protocol, setProtocol] = useState<LlmProtocol>("responses");
  const [apiKey, setApiKey] = useState("");
  const [clearApiKey, setClearApiKey] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  const apply = (next: LlmSettingsView) => {
    setSettings(next);
    setProvider(next.provider);
    setBaseUrl(next.baseUrl);
    setModel(next.model);
    setProtocol(next.protocol);
    setApiKey("");
    setClearApiKey(false);
  };

  useEffect(() => {
    void api
      .llmSettings()
      .then(apply)
      .catch((err) => setError(err instanceof ApiError ? err.message : "Could not load LLM settings"));
  }, []);

  const preset = settings?.presets.find((item) => item.id === provider);

  const chooseProvider = (id: LlmProviderId) => {
    const next = settings?.presets.find((item) => item.id === id);
    setProvider(id);
    if (!next) return;
    setBaseUrl(next.defaultBaseUrl);
    setModel(next.defaultModel);
    setProtocol(next.protocol);
  };

  const save = async () => {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const next = await api.saveLlmSettings({
        provider,
        baseUrl,
        model,
        protocol,
        apiKey,
        clearApiKey,
      });
      apply(next);
      window.dispatchEvent(new Event("ct-llm-settings"));
      setNotice("Saved.");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not save LLM settings");
    } finally {
      setBusy(false);
    }
  };

  const test = async () => {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const result = await api.testLlmSettings();
      if (result.ok) setNotice(result.message);
      else setError(result.message);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not test the provider");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Fold title="LLM" status={settings?.hasApiKey ? settings.providerName : "Key required"}>
      <Field label="Provider">
        <select
          value={provider}
          onChange={(e) => chooseProvider(e.target.value as LlmProviderId)}
          aria-label="LLM provider"
          className={inputClass}
        >
          {(settings?.presets ?? []).map((item) => (
            <option key={item.id} value={item.id}>
              {item.name}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Model">
        <input
          value={model}
          onChange={(e) => setModel(e.target.value)}
          aria-label="LLM model"
          list="settings-llm-models"
          className={inputClass}
        />
        <datalist id="settings-llm-models">
          {(preset?.suggestedModels ?? []).map((item) => (
            <option key={item} value={item} />
          ))}
        </datalist>
      </Field>
      <Field label="API key">
        <input
          value={apiKey}
          onChange={(e) => setApiKey(e.target.value)}
          type="password"
          autoComplete="off"
          aria-label="LLM API key"
          placeholder={settings?.hasApiKey ? `Saved key ${settings.apiKeyPreview}` : preset?.keyHint || "API key"}
          className={inputClass}
        />
      </Field>
      <Field label="Base URL">
        <input
          value={baseUrl}
          onChange={(e) => setBaseUrl(e.target.value)}
          aria-label="LLM base URL"
          className={inputClass}
        />
      </Field>
      <Field label="Protocol">
        <select
          value={protocol}
          onChange={(e) => setProtocol(e.target.value as LlmProtocol)}
          aria-label="LLM protocol"
          className={inputClass}
        >
          <option value="responses">responses</option>
          <option value="chat_completions">chat/completions</option>
        </select>
      </Field>
      <label className="flex items-center gap-2 text-xs font-bold text-ink-soft">
        <input type="checkbox" checked={clearApiKey} onChange={(e) => setClearApiKey(e.target.checked)} />
        Clear the stored API key
      </label>
      {error && <p className="text-sm font-bold text-pink-deep">{error}</p>}
      {notice && <p className="text-sm font-bold text-mint-deep">{notice}</p>}
      <div className="flex flex-wrap gap-2">
        <Button disabled={busy || !baseUrl || !model} onClick={() => void save()}>
          {busy ? "Working…" : "Save"}
        </Button>
        <Button variant="soft" disabled={busy} onClick={() => void test()}>
          Test
        </Button>
      </div>
    </Fold>
  );
}

function SpriteCard() {
  const [settings, setSettings] = useState<SpriteSettingsView | null>(null);
  const [apiUrl, setApiUrl] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [clearApiKey, setClearApiKey] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  const apply = (next: SpriteSettingsView) => {
    setSettings(next);
    setApiUrl(next.apiUrl);
    setApiKey("");
    setClearApiKey(false);
  };

  useEffect(() => {
    void api
      .spriteSettings()
      .then(apply)
      .catch((err) => setError(err instanceof ApiError ? err.message : "Could not load Sprite settings"));
  }, []);

  const save = async () => {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      apply(await api.saveSpriteSettings({ apiUrl, apiKey, clearApiKey }));
      setNotice("Saved.");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not save Sprite settings");
    } finally {
      setBusy(false);
    }
  };

  const test = async () => {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const result = await api.testSpriteSettings();
      setNotice(`Sprite responded with ${result.verdict}.`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Sprite connection failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Fold title="Sprite" status={settings?.configured ? "Configured" : "Not configured"}>
      <Field label="API URL">
        <input
          value={apiUrl}
          onChange={(e) => setApiUrl(e.target.value)}
          aria-label="Sprite API URL"
          placeholder="https://sprite.example/v1"
          className={inputClass}
        />
      </Field>
      <Field label="API key">
        <input
          value={apiKey}
          onChange={(e) => setApiKey(e.target.value)}
          type="password"
          autoComplete="off"
          aria-label="Sprite API key"
          placeholder={settings?.hasApiKey ? `Saved key ${settings.apiKeyPreview}` : "Sprite API key"}
          className={inputClass}
        />
      </Field>
      <label className="flex items-center gap-2 text-xs font-bold text-ink-soft">
        <input type="checkbox" checked={clearApiKey} onChange={(e) => setClearApiKey(e.target.checked)} />
        Clear the stored API key
      </label>
      {error && <p className="text-sm font-bold text-pink-deep">{error}</p>}
      {notice && <p className="text-sm font-bold text-mint-deep">{notice}</p>}
      <div className="flex flex-wrap gap-2">
        <Button disabled={busy} onClick={() => void save()}>
          {busy ? "Saving…" : "Save"}
        </Button>
        <Button variant="soft" disabled={busy} onClick={() => void test()}>
          Test
        </Button>
      </div>
    </Fold>
  );
}

function RepoCards() {
  const [connections, setConnections] = useState<Partial<Record<Provider, RepoConnectionView | null>>>({});
  const [error, setError] = useState("");

  useEffect(() => {
    void api
      .repoConnections()
      .then((data) => {
        const next: Partial<Record<Provider, RepoConnectionView | null>> = {};
        data.connections.forEach((item) => {
          if (item) next[item.provider] = item;
        });
        setConnections(next);
      })
      .catch((err) => {
        setError(err instanceof ApiError ? err.message : "Could not load repository connections");
      });
  }, []);

  return (
    <>
      {error && <p className="text-sm font-bold text-pink-deep">{error}</p>}
      {PROVIDERS.map((provider) => (
        <RepoCard key={provider.id} provider={provider.id} connection={connections[provider.id] ?? null} />
      ))}
    </>
  );
}

function RepoCard({
  provider,
  connection,
}: {
  provider: Provider;
  connection: RepoConnectionView | null;
}) {
  const meta = PROVIDERS.find((item) => item.id === provider)!;
  const [url, setUrl] = useState(connection?.url ?? "");
  const [token, setToken] = useState("");
  const [clearToken, setClearToken] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(connection);

  useEffect(() => {
    setSaved(connection);
    setUrl(connection?.url ?? "");
    setToken("");
    setClearToken(false);
  }, [connection]);

  const save = async () => {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      let next: RepoConnectionView | null = saved;
      if (url.trim()) {
        const connected = await api.connectRepo(provider, {
          repo: url.trim(),
          token: token.trim() || undefined,
        });
        next = connected.connection;
      }
      if (clearToken || (!url.trim() && token.trim())) {
        const tokenSaved = await api.saveRepoToken(provider, {
          token: token.trim() || undefined,
          clearToken,
        });
        next = tokenSaved.connection;
      }
      if (!url.trim() && !token.trim() && !clearToken) {
        throw new Error("Enter a repository URL or access token");
      }
      setSaved(next);
      setUrl(next?.url ?? url);
      setToken("");
      setClearToken(false);
      setNotice("Saved.");
    } catch (err) {
      setError(err instanceof ApiError || err instanceof Error ? err.message : `Could not save ${meta.name}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Fold title={meta.name} status={saved?.hasToken ? "Token saved" : saved?.fullName || "Not connected"}>
      <div className="flex items-center gap-2">
        <ProviderBadge provider={provider} size={28} />
        <span className="text-sm font-bold text-ink-soft">{saved?.fullName || "Repository and token"}</span>
        {saved?.hasToken && <Chip tone="mint">Token saved</Chip>}
      </div>
      <Field label="Repository URL">
        <input
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          aria-label={`${meta.name} repository URL`}
          placeholder={`https://${provider === "bitbucket" ? "bitbucket.org" : `${provider}.com`}/owner/repo`}
          className={inputClass}
        />
      </Field>
      <Field label="Access token">
        <input
          value={token}
          onChange={(e) => setToken(e.target.value)}
          type="password"
          autoComplete="off"
          aria-label={`${meta.name} access token`}
          placeholder={saved?.hasToken ? `Saved token ${saved.tokenPreview}` : `${meta.name} access token`}
          className={inputClass}
        />
      </Field>
      <label className="flex items-center gap-2 text-xs font-bold text-ink-soft">
        <input type="checkbox" checked={clearToken} onChange={(e) => setClearToken(e.target.checked)} />
        Clear the stored access token
      </label>
      {error && <p className="text-sm font-bold text-pink-deep">{error}</p>}
      {notice && <p className="text-sm font-bold text-mint-deep">{notice}</p>}
      <Button disabled={busy} onClick={() => void save()}>
        {busy ? "Saving…" : "Save"}
      </Button>
    </Fold>
  );
}
