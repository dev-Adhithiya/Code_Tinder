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
import PixelIcon from "../components/PixelIcon";
import { Button, Chip, ProviderBadge, SectionTitle, toneSoft } from "../components/ui";
import { PROVIDERS } from "../lib/providers";
import type { Provider } from "../lib/types";
import { useStore } from "../state/store";
import { ACHIEVEMENTS } from "../lib/achievements";

const inputClass =
  "w-full rounded-2xl bg-white px-4 py-3 outline-none focus:ring-2 focus:ring-violet";

function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-extrabold">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-ink-soft">{hint}</span>}
    </label>
  );
}

export default function Settings() {
  const { state } = useStore();
  const unlocked = ACHIEVEMENTS.filter((a) => state.achievements[a.id]).length;
  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <div>
        <div className="text-[13px] font-extrabold tracking-[0.08em] text-[#7b5cf5]">PROVIDERS</div>
        <h1 className="text-[34px] font-black tracking-tight text-[#1d1848]">Settings</h1>
        <p className="mt-1 text-ink-soft">
          Configure the live providers used for generation, execution, taste memory, and
          repositories.
        </p>
      </div>
      <PineconeCard />
      <LlmCard />
      <SpriteCard />
      <RepoCards />
      <section>
        <SectionTitle eyebrow="YOUR PROGRESS" title="Achievements" />
        <p className="mb-4 text-sm text-ink-soft">
          {unlocked}/{ACHIEVEMENTS.length} achievements unlocked
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          {ACHIEVEMENTS.map((a) => {
            const at = state.achievements[a.id];
            return (
              <div
                key={a.id}
                className={`soft-card relative overflow-hidden rounded-[26px] p-5 ${at ? "" : "opacity-60 grayscale"}`}
              >
                <div className="flex items-center gap-4">
                  <span
                    className={`grid h-16 w-16 place-items-center rounded-2xl ${at ? toneSoft[a.tone] : "bg-lav-100 text-ink-faint"}`}
                  >
                    <PixelIcon name={at ? a.icon : "lock"} size={30} />
                  </span>
                  <div>
                    <div className="font-black">{a.title}</div>
                    <div className="text-sm text-ink-soft">{a.description}</div>
                  </div>
                </div>
                <div className="mt-3 text-xs font-extrabold tracking-wide text-ink-faint">
                  {at ? `UNLOCKED ${new Date(at).toLocaleDateString()}` : "LOCKED"}
                </div>
              </div>
            );
          })}
        </div>
      </section>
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
      setNotice("Pinecone settings saved.");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not save Pinecone settings");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="soft-card rounded-[28px] p-5">
      <SectionTitle
        eyebrow="MEMORY"
        title="Pinecone"
        action={
          <Chip tone={settings?.configured ? "violet" : "lav"}>
            {settings?.configured ? "Configured" : "Not configured"}
          </Chip>
        }
      />
      <div className="space-y-3">
        <Field label="API key" hint="Leave blank to keep the current key. Keys stay on the server.">
          <input
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
            type="password"
            autoComplete="off"
            aria-label="Pinecone API key"
            placeholder={
              settings?.hasApiKey ? `Saved key ${settings.apiKeyPreview}` : "Pinecone API key"
            }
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
        <Field
          label="Environment / host"
          hint="Paste the index host from the Pinecone console. A region name alone is not a host."
        >
          <input
            value={host}
            onChange={(e) => setHost(e.target.value)}
            aria-label="Pinecone environment or host"
            placeholder="index-host.svc.pinecone.io"
            className={inputClass}
          />
        </Field>
        <label className="flex items-center gap-2 text-sm font-bold text-ink-soft">
          <input
            type="checkbox"
            checked={clearApiKey}
            onChange={(e) => setClearApiKey(e.target.checked)}
          />
          Clear the stored API key
        </label>
      </div>
      {error && <p className="mt-3 text-sm font-bold text-pink-deep">{error}</p>}
      {notice && <p className="mt-3 text-sm font-bold text-mint-deep">{notice}</p>}
      <div className="mt-4">
        <Button disabled={busy} onClick={() => void save()}>
          {busy ? "Saving…" : "Save Pinecone"}
        </Button>
      </div>
    </section>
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
      .catch((err) =>
        setError(err instanceof ApiError ? err.message : "Could not load LLM settings"),
      );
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
      setNotice(`Saved. Active provider: ${next.providerName} · ${next.model}`);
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
    <section className="soft-card rounded-[28px] p-5">
      <SectionTitle
        eyebrow="GENERATION"
        title="LLM provider"
        action={
          <Chip tone={settings?.hasApiKey ? "violet" : "sun"}>
            {settings?.hasApiKey ? settings.providerName : "Key required"}
          </Chip>
        }
      />
      <div className="mb-4 grid gap-2 sm:grid-cols-2">
        {(settings?.presets ?? []).map((item) => {
          const on = item.id === provider;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => chooseProvider(item.id)}
              className={`rounded-[18px] p-3 text-left transition ${on ? "bg-[#7b5cf5] text-white" : "bg-white/80 text-ink hover:bg-white"}`}
            >
              <div className="font-black">{item.name}</div>
              <div className={`mt-1 text-xs ${on ? "text-white/80" : "text-ink-soft"}`}>
                {item.description}
              </div>
            </button>
          );
        })}
      </div>
      <div className="space-y-3">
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
        <Field label="Base URL">
          <input
            value={baseUrl}
            onChange={(e) => setBaseUrl(e.target.value)}
            aria-label="LLM base URL"
            className={inputClass}
          />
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
        <fieldset>
          <legend className="mb-1 text-sm font-extrabold">Protocol</legend>
          <div className="flex flex-wrap gap-2">
            {(["chat_completions", "responses"] as LlmProtocol[]).map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setProtocol(item)}
                className={`rounded-2xl px-3 py-2 text-sm font-extrabold ${protocol === item ? "bg-violet text-white" : "bg-white text-ink-soft"}`}
              >
                {item === "responses" ? "responses" : "chat/completions"}
              </button>
            ))}
          </div>
        </fieldset>
        <Field label="API key" hint="Leave blank to keep the current key.">
          <input
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
            type="password"
            autoComplete="off"
            aria-label="LLM API key"
            placeholder={
              settings?.hasApiKey
                ? `Saved key ${settings.apiKeyPreview}`
                : preset?.keyHint || "API key"
            }
            className={inputClass}
          />
        </Field>
        <label className="flex items-center gap-2 text-sm font-bold text-ink-soft">
          <input
            type="checkbox"
            checked={clearApiKey}
            onChange={(e) => setClearApiKey(e.target.checked)}
          />
          Clear the stored API key
        </label>
      </div>
      {error && <p className="mt-3 text-sm font-bold text-pink-deep">{error}</p>}
      {notice && <p className="mt-3 text-sm font-bold text-mint-deep">{notice}</p>}
      <div className="mt-4 flex flex-wrap gap-2">
        <Button disabled={busy || !baseUrl || !model} onClick={() => void save()}>
          {busy ? "Working…" : "Save LLM"}
        </Button>
        <Button variant="soft" disabled={busy} onClick={() => void test()}>
          Test connection
        </Button>
      </div>
    </section>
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
      .catch((err) =>
        setError(err instanceof ApiError ? err.message : "Could not load Sprite settings"),
      );
  }, []);

  const save = async () => {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      apply(await api.saveSpriteSettings({ apiUrl, apiKey, clearApiKey }));
      setNotice("Sprite settings saved.");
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
      setNotice(
        result.ok
          ? `Sprite responded with ${result.verdict}.`
          : `Sprite responded with ${result.verdict}.`,
      );
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Sprite connection failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="soft-card rounded-[28px] p-5">
      <SectionTitle
        eyebrow="EXECUTION"
        title="Sprite"
        action={
          <Chip tone={settings?.configured ? "mint" : "lav"}>
            {settings?.configured ? "Configured" : "Not configured"}
          </Chip>
        }
      />
      <div className="space-y-3">
        <Field label="API URL">
          <input
            value={apiUrl}
            onChange={(e) => setApiUrl(e.target.value)}
            aria-label="Sprite API URL"
            placeholder="https://sprite.example/v1"
            className={inputClass}
          />
        </Field>
        <Field label="API key" hint="Leave blank to keep the current key.">
          <input
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
            type="password"
            autoComplete="off"
            aria-label="Sprite API key"
            placeholder={
              settings?.hasApiKey ? `Saved key ${settings.apiKeyPreview}` : "Sprite API key"
            }
            className={inputClass}
          />
        </Field>
        <label className="flex items-center gap-2 text-sm font-bold text-ink-soft">
          <input
            type="checkbox"
            checked={clearApiKey}
            onChange={(e) => setClearApiKey(e.target.checked)}
          />
          Clear the stored API key
        </label>
      </div>
      {error && <p className="mt-3 text-sm font-bold text-pink-deep">{error}</p>}
      {notice && <p className="mt-3 text-sm font-bold text-mint-deep">{notice}</p>}
      <div className="mt-4 flex flex-wrap gap-2">
        <Button disabled={busy} onClick={() => void save()}>
          {busy ? "Saving…" : "Save Sprite"}
        </Button>
        <Button variant="soft" disabled={busy} onClick={() => void test()}>
          Test connection
        </Button>
      </div>
    </section>
  );
}

function RepoCards() {
  const [connections, setConnections] = useState<
    Partial<Record<Provider, RepoConnectionView | null>>
  >({});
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
    <section className="space-y-4">
      <SectionTitle eyebrow="REPOSITORIES" title="GitHub, GitLab, and Bitbucket" />
      {error && <p className="text-sm font-bold text-pink-deep">{error}</p>}
      {PROVIDERS.map((provider) => (
        <RepoCard
          key={provider.id}
          provider={provider.id}
          connection={connections[provider.id] ?? null}
        />
      ))}
    </section>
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
      setNotice(`${meta.name} connection saved.`);
    } catch (err) {
      setError(
        err instanceof ApiError || err instanceof Error
          ? err.message
          : `Could not save ${meta.name}`,
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="soft-card rounded-[28px] p-5">
      <div className="mb-4 flex items-center gap-3">
        <ProviderBadge provider={provider} size={36} />
        <div className="min-w-0 flex-1">
          <div className="font-black">{meta.name}</div>
          <div className="text-sm text-ink-soft">
            {saved?.fullName || "Repository URL and access token"}
          </div>
        </div>
        <Chip tone={saved?.hasToken ? "mint" : "lav"}>
          {saved?.hasToken ? "Token saved" : "No token"}
        </Chip>
      </div>
      <div className="space-y-3">
        <Field label="Repository URL">
          <input
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            aria-label={`${meta.name} repository URL`}
            placeholder={`https://${provider === "bitbucket" ? "bitbucket.org" : `${provider}.com`}/owner/repo`}
            className={inputClass}
          />
        </Field>
        <Field label="Access token" hint="Leave blank to keep the current token.">
          <input
            value={token}
            onChange={(e) => setToken(e.target.value)}
            type="password"
            autoComplete="off"
            aria-label={`${meta.name} access token`}
            placeholder={
              saved?.hasToken ? `Saved token ${saved.tokenPreview}` : `${meta.name} access token`
            }
            className={inputClass}
          />
        </Field>
        <label className="flex items-center gap-2 text-sm font-bold text-ink-soft">
          <input
            type="checkbox"
            checked={clearToken}
            onChange={(e) => setClearToken(e.target.checked)}
          />
          Clear the stored access token
        </label>
      </div>
      {error && <p className="mt-3 text-sm font-bold text-pink-deep">{error}</p>}
      {notice && <p className="mt-3 text-sm font-bold text-mint-deep">{notice}</p>}
      <div className="mt-4">
        <Button disabled={busy} onClick={() => void save()}>
          {busy ? "Saving…" : `Save ${meta.name}`}
        </Button>
      </div>
      <p className="mt-3 flex items-center gap-2 text-xs text-ink-faint">
        <PixelIcon name="lock" size={11} /> Tokens stay on the server and are never shown in full.
      </p>
    </section>
  );
}
