import { useEffect, useState, type ReactNode } from "react";
import {
  api,
  ApiError,
  type LlmProviderId,
  type LlmSettingsView,
  type RepoConnectionView,
  type SpriteSettingsView,
  type BoxSettingsView,
} from "../api/client";
import { Button, ProviderBadge } from "../components/ui";
import { PROVIDERS } from "../lib/providers";
import type { Provider } from "../lib/types";
import { useStore } from "../state/store";
import { ACHIEVEMENTS } from "../lib/achievements";

const inputClass =
  "w-full rounded-xl bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-violet";

type SectionId = "accounts" | "llm" | "sprite" | "box" | "achievements";

const SECTIONS: { id: SectionId; label: string; hint: string }[] = [
  { id: "accounts", label: "Accounts", hint: "GitHub, GitLab, Bitbucket" },
  { id: "llm", label: "LLM", hint: "Generation provider" },
  { id: "sprite", label: "Sprite", hint: "Remote execution" },
  { id: "box", label: "Box", hint: "Store shipped files" },
  { id: "achievements", label: "Achievements", hint: "Unlocks" },
];

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="grid gap-1 sm:grid-cols-[140px_minmax(0,1fr)] sm:items-center sm:gap-3">
      <span className="text-xs font-extrabold text-ink-soft">{label}</span>
      {children}
    </label>
  );
}

function Group({ children }: { children: ReactNode }) {
  return <div className="divide-y divide-lav-200 overflow-hidden rounded-2xl bg-white/80">{children}</div>;
}

function GroupRow({
  label,
  value,
  action,
  onClick,
  expanded,
}: {
  label: ReactNode;
  value?: ReactNode;
  action?: ReactNode;
  onClick?: () => void;
  expanded?: boolean;
}) {
  const content = (
    <>
      <span className="min-w-0 flex-1 text-sm font-black text-[#1d1848]">{label}</span>
      {value ? <span className="shrink-0 text-xs font-extrabold text-ink-soft">{value}</span> : null}
      {action}
    </>
  );
  if (!onClick) {
    return <div className="flex items-center gap-3 px-3 py-2.5">{content}</div>;
  }
  return (
    <button
      type="button"
      onClick={onClick}
      aria-expanded={expanded}
      className="flex w-full items-center gap-3 px-3 py-2.5 text-left hover:bg-lav-50"
    >
      {content}
      <span className={`text-base leading-none text-ink-faint transition ${expanded ? "rotate-180" : ""}`}>▾</span>
    </button>
  );
}

function SectionHeader({ title, status }: { title: string; status?: string }) {
  return (
    <div className="mb-3 flex items-end justify-between gap-3">
      <h2 className="text-xl font-black tracking-tight text-[#1d1848]">{title}</h2>
      {status ? <span className="text-xs font-extrabold text-ink-soft">{status}</span> : null}
    </div>
  );
}

export default function Settings() {
  const [section, setSection] = useState<SectionId>("accounts");
  const [accountStatus, setAccountStatus] = useState("Checking…");
  const [llmStatus, setLlmStatus] = useState("Checking…");
  const [spriteStatus, setSpriteStatus] = useState("Checking…");
  const [boxStatus, setBoxStatus] = useState("Checking…");
  const { state } = useStore();
  const unlocked = ACHIEVEMENTS.filter((a) => state.achievements[a.id]).length;

  useEffect(() => {
    void api
      .repoConnections()
      .then((data) => {
        const connected = data.connections.filter((item) => item?.hasToken).length;
        setAccountStatus(connected ? `${connected} connected` : "None connected");
      })
      .catch(() => setAccountStatus("Unavailable"));
    void api
      .llmSettings()
      .then((next) => setLlmStatus(next.mode === "default" && next.defaultAvailable ? "Default" : next.hasApiKey ? next.providerName : "Key required"))
      .catch(() => setLlmStatus("Unavailable"));
    void api
      .spriteSettings()
      .then((next) => setSpriteStatus(next.configured ? "Configured" : "Not configured"))
      .catch(() => setSpriteStatus("Unavailable"));
    void api
      .boxSettings()
      .then((next) => setBoxStatus(next.configured ? "Configured" : "Not configured"))
      .catch(() => setBoxStatus("Unavailable"));
  }, []);

  const statusFor = (id: SectionId) => {
    if (id === "accounts") return accountStatus;
    if (id === "llm") return llmStatus;
    if (id === "sprite") return spriteStatus;
    if (id === "box") return boxStatus;
    return `${unlocked}/${ACHIEVEMENTS.length}`;
  };

  return (
    <div className="mx-auto max-w-4xl">
      <div className="mb-4">
        <h1 className="text-[32px] font-black tracking-tight text-[#1d1848]">Settings</h1>
        <p className="text-sm text-ink-soft">Connect accounts and open a section to change it.</p>
      </div>
      <div className="grid gap-3 lg:grid-cols-[220px_minmax(0,1fr)]">
        <nav className="soft-card flex gap-1 overflow-x-auto rounded-[22px] p-2 lg:w-[220px] lg:flex-col" aria-label="Settings sections">
          {SECTIONS.map((item) => {
            const on = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSection(item.id)}
                aria-current={on ? "page" : undefined}
                className={`flex min-w-[132px] items-center justify-between gap-2 rounded-2xl px-3 py-2 text-left lg:min-w-0 ${
                  on ? "bg-[#7b5cf5] text-white" : "text-[#6d6794] hover:bg-white/70 hover:text-[#1d1848]"
                }`}
              >
                <span className="min-w-0">
                  <span className="block text-sm font-black">{item.label}</span>
                  <span className={`block truncate text-[11px] font-bold ${on ? "text-white/80" : "text-ink-faint"}`}>
                    {item.hint}
                  </span>
                </span>
                <span className={`hidden text-[11px] font-extrabold lg:inline ${on ? "text-white/85" : "text-ink-faint"}`}>
                  {statusFor(item.id)}
                </span>
              </button>
            );
          })}
        </nav>
        <section className="soft-card rounded-[22px] p-4">
          {section === "accounts" && <AccountsSection onStatus={setAccountStatus} />}
          {section === "llm" && <LlmSection onStatus={setLlmStatus} />}
          {section === "sprite" && <SpriteSection onStatus={setSpriteStatus} />}
          {section === "box" && <BoxSection onStatus={setBoxStatus} />}
          {section === "achievements" && <AchievementsSection unlocked={unlocked} />}
        </section>
      </div>
    </div>
  );
}

function accountLabel(connection: RepoConnectionView | null | undefined) {
  if (connection?.account && connection.hasToken) return connection.account;
  if (connection?.hasToken) return "Token saved";
  return "Not connected";
}

function AccountsSection({ onStatus }: { onStatus: (status: string) => void }) {
  const [connections, setConnections] = useState<Partial<Record<Provider, RepoConnectionView | null>>>({});
  const [open, setOpen] = useState<Provider | null>("github");
  const [error, setError] = useState("");

  const apply = (next: Partial<Record<Provider, RepoConnectionView | null>>) => {
    setConnections(next);
    const connected = PROVIDERS.filter((provider) => next[provider.id]?.hasToken).length;
    onStatus(connected ? `${connected} connected` : "None connected");
  };

  useEffect(() => {
    void api
      .repoConnections()
      .then((data) => {
        const next: Partial<Record<Provider, RepoConnectionView | null>> = {};
        data.connections.forEach((item) => {
          if (item) next[item.provider] = item;
        });
        apply(next);
      })
      .catch((err) => {
        setError(err instanceof ApiError ? err.message : "Could not load provider accounts");
        onStatus("Unavailable");
      });
  }, []);

  return (
    <div>
      <SectionHeader title="Accounts" status={PROVIDERS.filter((p) => connections[p.id]?.hasToken).length + " connected"} />
      <p className="mb-3 text-sm text-ink-soft">
        Connect GitHub, GitLab, or Bitbucket with an access token. After the account is connected, Fix an issue can list your repositories or accept a repository link and load the open issues.
      </p>
      {error && <p className="mb-3 text-sm font-bold text-pink-deep">{error}</p>}
      <Group>
        {PROVIDERS.map((provider) => (
          <AccountRow
            key={provider.id}
            provider={provider.id}
            connection={connections[provider.id] ?? null}
            open={open === provider.id}
            onToggle={() => setOpen((current) => (current === provider.id ? null : provider.id))}
            onSaved={(connection) => {
              setConnections((current) => {
                const next = { ...current, [provider.id]: connection };
                const connected = PROVIDERS.filter((item) => next[item.id]?.hasToken).length;
                onStatus(connected ? `${connected} connected` : "None connected");
                return next;
              });
            }}
          />
        ))}
      </Group>
    </div>
  );
}

function AccountRow({
  provider,
  connection,
  open,
  onToggle,
  onSaved,
}: {
  provider: Provider;
  connection: RepoConnectionView | null;
  open: boolean;
  onToggle: () => void;
  onSaved: (connection: RepoConnectionView | null) => void;
}) {
  const meta = PROVIDERS.find((item) => item.id === provider)!;
  const [token, setToken] = useState("");
  const [clearToken, setClearToken] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setToken("");
    setClearToken(false);
    setError("");
    setNotice("");
  }, [connection, open]);

  const save = async () => {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      if (clearToken) {
        const cleared = await api.connectAccount(provider, { clearToken: true });
        onSaved(cleared.connection);
        setNotice("Account disconnected.");
        return;
      }
      if (!token.trim() && !connection?.hasToken) {
        throw new Error(`Enter a ${meta.name} access token`);
      }
      const saved = await api.connectAccount(provider, {
        token: token.trim() || undefined,
      });
      if (!saved.connection?.hasToken || !saved.account) {
        throw new Error(`${meta.name} did not identify an account`);
      }
      onSaved(saved.connection);
      setToken("");
      setNotice(`Connected ${saved.account}.`);
    } catch (err) {
      setError(err instanceof ApiError || err instanceof Error ? err.message : `Could not save ${meta.name}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <GroupRow
        onClick={onToggle}
        expanded={open}
        label={
          <span className="flex items-center gap-2">
            <ProviderBadge provider={provider} size={22} />
            {meta.name}
          </span>
        }
        value={accountLabel(connection)}
      />
      {open && (
        <div className="space-y-3 bg-lav-50/70 px-3 py-3">
          <Field label="Access token">
            <input
              value={token}
              onChange={(e) => setToken(e.target.value)}
              type="password"
              autoComplete="off"
              aria-label={`${meta.name} access token`}
              placeholder={connection?.hasToken ? `Saved token ${connection.tokenPreview}` : `${meta.name} personal access token`}
              className={inputClass}
            />
          </Field>
          {connection?.hasToken ? (
            <label className="flex items-center gap-2 text-xs font-bold text-ink-soft">
              <input type="checkbox" checked={clearToken} onChange={(e) => setClearToken(e.target.checked)} />
              Disconnect this account
            </label>
          ) : null}
          {error && <p className="text-sm font-bold text-pink-deep">{error}</p>}
          {notice && <p className="text-sm font-bold text-mint-deep">{notice}</p>}
          <Button disabled={busy} onClick={() => void save()}>
            {busy ? "Connecting…" : connection?.hasToken ? "Update account" : "Connect account"}
          </Button>
        </div>
      )}
    </div>
  );
}

function LlmSection({ onStatus }: { onStatus: (status: string) => void }) {
  const [settings, setSettings] = useState<LlmSettingsView | null>(null);
  const [mode, setMode] = useState<"default" | "own">("default");
  const [provider, setProvider] = useState<LlmProviderId>("nvidia-nim");
  const [baseUrl, setBaseUrl] = useState("");
  const [model, setModel] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [sampleCount, setSampleCount] = useState<LlmSettingsView["sampleCount"]>(3);
  const [clearApiKey, setClearApiKey] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  const apply = (next: LlmSettingsView) => {
    setSettings(next);
    setMode(next.mode);
    setProvider(next.provider === "default" ? "nvidia-nim" : next.provider);
    setBaseUrl(next.baseUrl);
    setModel(next.model);
    setApiKey("");
    setSampleCount(next.sampleCount ?? 3);
    setClearApiKey(false);
    onStatus(next.mode === "default" && next.defaultAvailable ? "Default" : next.hasApiKey ? next.providerName : "Key required");
  };

  useEffect(() => {
    void api
      .llmSettings()
      .then(apply)
      .catch((err) => {
        setError(err instanceof ApiError ? err.message : "Could not load LLM settings");
        onStatus("Unavailable");
      });
  }, []);

  const preset = settings?.presets.find((item) => item.id === provider);

  const chooseProvider = (id: LlmProviderId) => {
    const next = settings?.presets.find((item) => item.id === id);
    setProvider(id);
    if (!next) return;
    setBaseUrl(next.defaultBaseUrl);
    setModel(next.defaultModel);
  };

  const save = async () => {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const next = await api.saveLlmSettings(
        mode === "default"
          ? { mode: "default", model, sampleCount }
          : { mode: "own", provider, baseUrl, model, apiKey, clearApiKey, sampleCount },
      );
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
    <div>
      <SectionHeader title="LLM" status={settings?.mode === "default" && settings.defaultAvailable ? "Default" : settings?.hasApiKey ? settings.providerName : "Key required"} />
      <div className="space-y-3">
        <Group>
          <div className="space-y-3 px-3 py-3">
            <Field label="Provider">
              <select
                value={mode === "default" ? "default" : provider}
                onChange={(e) => {
                  if (e.target.value === "default") {
                    setMode("default");
                    setModel(settings?.model || "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning");
                    return;
                  }
                  setMode("own");
                  chooseProvider(e.target.value as LlmProviderId);
                }}
                aria-label="LLM provider"
                className={inputClass}
              >
                <option value="default">Default</option>
                {(settings?.presets ?? []).map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Model">
              {mode === "default" ? (
                <select
                  value={model}
                  onChange={(e) => setModel(e.target.value)}
                  aria-label="Default LLM model"
                  className={inputClass}
                >
                  {(settings?.defaultModels ?? []).map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.label}
                    </option>
                  ))}
                </select>
              ) : (
                <span>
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
                </span>
              )}
            </Field>
            {mode === "own" && (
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
            )}
            <Field label="Samples">
              <select
                value={String(sampleCount)}
                onChange={(e) => setSampleCount(e.target.value === "dynamic" ? "dynamic" : (Number(e.target.value) as LlmSettingsView["sampleCount"]))}
                aria-label="Number of short samples"
                className={inputClass}
              >
                <option value="2">2 short samples</option>
                <option value="3">3 short samples</option>
                <option value="4">4 short samples</option>
                <option value="5">5 short samples</option>
                <option value="6">6 short samples</option>
                <option value="dynamic">Dynamic, LLM decides</option>
              </select>
            </Field>
            {mode === "own" && (
              <Field label="Base URL">
                <input
                  value={baseUrl}
                  onChange={(e) => setBaseUrl(e.target.value)}
                  aria-label="LLM base URL"
                  className={inputClass}
                />
              </Field>
            )}
          </div>
        </Group>
        {mode === "own" && (
          <label className="flex items-center gap-2 text-xs font-bold text-ink-soft">
            <input type="checkbox" checked={clearApiKey} onChange={(e) => setClearApiKey(e.target.checked)} />
            Clear the stored API key
          </label>
        )}
        {error && <p className="text-sm font-bold text-pink-deep">{error}</p>}
        {notice && <p className="text-sm font-bold text-mint-deep">{notice}</p>}
        <div className="flex flex-wrap gap-2">
          <Button disabled={busy || !model || (mode === "own" && !baseUrl)} onClick={() => void save()}>
            {busy ? "Working…" : "Save"}
          </Button>
          <Button variant="soft" disabled={busy} onClick={() => void test()}>
            Test
          </Button>
        </div>
      </div>
    </div>
  );
}

function SpriteSection({ onStatus }: { onStatus: (status: string) => void }) {
  const [settings, setSettings] = useState<SpriteSettingsView | null>(null);
  const [apiKey, setApiKey] = useState("");
  const [clearApiKey, setClearApiKey] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  const apply = (next: SpriteSettingsView) => {
    setSettings(next);
    setApiKey("");
    setClearApiKey(false);
    onStatus(next.configured ? "Configured" : "Not configured");
  };

  useEffect(() => {
    void api
      .spriteSettings()
      .then(apply)
      .catch((err) => {
        setError(err instanceof ApiError ? err.message : "Could not load Sprite settings");
        onStatus("Unavailable");
      });
  }, []);

  const save = async () => {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      apply(await api.saveSpriteSettings({ apiKey, clearApiKey }));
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
    <div>
      <SectionHeader title="Sprite" status={settings?.configured ? "Configured" : "Not configured"} />
      <p className="mb-3 text-sm text-ink-soft">
        Sprite runs each generated solution in an isolated Linux machine and marks it Survived, Broke, or Unclear. Save your own Sprite API key here.
      </p>
      <div className="space-y-3">
        <Group>
          <div className="space-y-3 px-3 py-3">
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
          </div>
        </Group>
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
      </div>
    </div>
  );
}

function BoxSection({ onStatus }: { onStatus: (status: string) => void }) {
  const [settings, setSettings] = useState<BoxSettingsView | null>(null);
  const [accessToken, setAccessToken] = useState("");
  const [folderId, setFolderId] = useState("0");
  const [clearAccessToken, setClearAccessToken] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  const apply = (next: BoxSettingsView) => {
    setSettings(next);
    setFolderId(next.folderId || "0");
    setAccessToken("");
    setClearAccessToken(false);
    onStatus(next.configured ? "Configured" : "Not configured");
  };

  useEffect(() => {
    void api
      .boxSettings()
      .then(apply)
      .catch((err) => {
        setError(err instanceof ApiError ? err.message : "Could not load Box settings");
        onStatus("Unavailable");
      });
  }, []);

  const save = async () => {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      apply(await api.saveBoxSettings({ accessToken, folderId, clearAccessToken }));
      setNotice("Saved.");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not save Box settings");
    } finally {
      setBusy(false);
    }
  };

  const test = async () => {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const result = await api.testBoxSettings();
      setNotice(`Box connected as ${result.account.name || result.account.login}.`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Box connection failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <SectionHeader title="Box" status={settings?.configured ? "Configured" : "Not configured"} />
      <p className="mb-3 text-sm text-ink-soft">
        Box stores the implementation you ship or save. Use a Box developer token or access token, and folder 0 for the root folder.
      </p>
      <div className="space-y-3">
        <Group>
          <div className="space-y-3 px-3 py-3">
            <Field label="Access token">
              <input
                value={accessToken}
                onChange={(e) => setAccessToken(e.target.value)}
                type="password"
                autoComplete="off"
                aria-label="Box access token"
                placeholder={settings?.hasAccessToken ? `Saved token ${settings.accessTokenPreview}` : "Box access token"}
                className={inputClass}
              />
            </Field>
            <Field label="Folder id">
              <input
                value={folderId}
                onChange={(e) => setFolderId(e.target.value)}
                aria-label="Box folder id"
                placeholder="0"
                className={inputClass}
              />
            </Field>
          </div>
        </Group>
        <label className="flex items-center gap-2 text-xs font-bold text-ink-soft">
          <input type="checkbox" checked={clearAccessToken} onChange={(e) => setClearAccessToken(e.target.checked)} />
          Clear the stored access token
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
      </div>
    </div>
  );
}

function AchievementsSection({ unlocked }: { unlocked: number }) {
  const { state } = useStore();
  return (
    <div>
      <SectionHeader title="Achievements" status={`${unlocked}/${ACHIEVEMENTS.length}`} />
      <Group>
        {ACHIEVEMENTS.map((a) => {
          const at = state.achievements[a.id];
          return (
            <GroupRow
              key={a.id}
              label={
                <span>
                  <span className="block">{a.title}</span>
                  <span className="block text-xs font-bold text-ink-soft">{a.description}</span>
                </span>
              }
              value={at ? "Unlocked" : "Locked"}
            />
          );
        })}
      </Group>
    </div>
  );
}
