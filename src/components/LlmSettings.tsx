import { useEffect, useState } from "react";
import {
  api,
  ApiError,
  type LlmProtocol,
  type LlmProviderId,
  type LlmSettingsView,
} from "../api/client";
import PixelIcon from "./PixelIcon";
import { Button } from "./ui";

export default function LlmSettings({ open, onClose }: { open: boolean; onClose: () => void }) {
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
    if (!open) return;
    setError("");
    setNotice("");
    void api
      .llmSettings()
      .then(apply)
      .catch((err) =>
        setError(err instanceof ApiError ? err.message : "Could not load LLM settings"),
      );
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const preset = settings?.presets.find((item) => item.id === provider);

  const chooseProvider = (id: LlmProviderId) => {
    const next = settings?.presets.find((item) => item.id === id);
    setProvider(id);
    if (!next) return;
    setBaseUrl(next.defaultBaseUrl);
    setModel(next.defaultModel);
    setProtocol(next.protocol);
    setNotice("");
    setError("");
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
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-ink/35 backdrop-blur-sm sm:items-center sm:p-6"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="LLM provider settings"
        onClick={(e) => e.stopPropagation()}
        className="animate-rise scrollbar-soft max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-t-[32px] bg-lav-50 p-5 pb-28 shadow-2xl sm:rounded-[32px] sm:p-7"
      >
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <div className="text-sm font-extrabold tracking-wide text-violet">SETTINGS</div>
            <h2 className="text-2xl font-black tracking-tight">LLM provider and model</h2>
            <p className="mt-1 text-sm text-ink-soft">
              {settings
                ? `Active: ${settings.providerName} · ${settings.model} · ${settings.protocol === "responses" ? "responses" : "chat/completions"}`
                : "Loading current provider…"}
            </p>
          </div>
          <button
            onClick={onClose}
            className="grid h-10 w-10 place-items-center rounded-full bg-white"
            aria-label="Close settings"
          >
            <PixelIcon name="x" size={12} />
          </button>
        </div>

        <div className="mt-5 grid gap-2 sm:grid-cols-2">
          {(settings?.presets ?? []).map((item) => {
            const on = item.id === provider;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => chooseProvider(item.id)}
                className={`rounded-2xl p-3 text-left transition ${on ? "bg-[#6d4dff] text-white" : "bg-white/80 text-ink hover:bg-white"}`}
              >
                <div className="font-black">{item.name}</div>
                <div className={`mt-1 text-xs ${on ? "text-white/80" : "text-ink-soft"}`}>
                  {item.description}
                </div>
              </button>
            );
          })}
        </div>

        <div className="mt-5 space-y-3">
          <label className="block">
            <span className="mb-1 block text-sm font-extrabold">Base URL</span>
            <input
              value={baseUrl}
              onChange={(e) => setBaseUrl(e.target.value)}
              aria-label="Base URL"
              className="w-full rounded-2xl bg-white/90 px-4 py-3 outline-none focus:ring-2 focus:ring-violet"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-sm font-extrabold">Model</span>
            <input
              value={model}
              onChange={(e) => setModel(e.target.value)}
              aria-label="Model"
              list="llm-model-suggestions"
              className="w-full rounded-2xl bg-white/90 px-4 py-3 outline-none focus:ring-2 focus:ring-violet"
            />
            <datalist id="llm-model-suggestions">
              {(preset?.suggestedModels ?? []).map((item) => (
                <option key={item} value={item} />
              ))}
            </datalist>
          </label>
          {preset?.suggestedModels.length ? (
            <div className="flex flex-wrap gap-2">
              {preset.suggestedModels.map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setModel(item)}
                  className={`rounded-full px-2.5 py-1 text-xs font-extrabold ${model === item ? "bg-violet text-white" : "bg-white text-ink-soft"}`}
                >
                  {item}
                </button>
              ))}
            </div>
          ) : null}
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
          <label className="block">
            <span className="mb-1 block text-sm font-extrabold">API key</span>
            <input
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              type="password"
              autoComplete="off"
              aria-label="API key"
              placeholder={
                settings?.hasApiKey
                  ? `Saved key ${settings.apiKeyPreview}`
                  : preset?.keyHint || "API key"
              }
              className="w-full rounded-2xl bg-white/90 px-4 py-3 outline-none focus:ring-2 focus:ring-violet"
            />
            <span className="mt-1 block text-xs text-ink-soft">
              Leave blank to keep the current key. Keys stay on the server and are never shown in
              full.
            </span>
          </label>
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

        <div className="mt-5 flex flex-wrap gap-2">
          <Button disabled={busy || !baseUrl || !model} onClick={() => void save()}>
            {busy ? "Working…" : "Save settings"}
          </Button>
          <Button variant="soft" disabled={busy} onClick={() => void test()}>
            Test connection
          </Button>
        </div>
      </div>
    </div>
  );
}
