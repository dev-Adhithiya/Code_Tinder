import { useEffect, useState } from "react";
import { api, ApiError, type SpriteSettingsView } from "../api/client";
import PixelIcon from "./PixelIcon";
import { Button } from "./ui";

export default function SpriteSettings({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [settings, setSettings] = useState<SpriteSettingsView | null>(null);
  const [apiUrl, setApiUrl] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [clearApiKey, setClearApiKey] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError("");
    setNotice("");
    void api
      .spriteSettings()
      .then((next) => {
        setSettings(next);
        setApiUrl(next.apiUrl);
        setApiKey("");
        setClearApiKey(false);
      })
      .catch((err) =>
        setError(err instanceof ApiError ? err.message : "Could not load Sprite settings"),
      );
  }, [open]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-ink/35 backdrop-blur-sm sm:items-center sm:p-6"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Sprite settings"
        onClick={(e) => e.stopPropagation()}
        className="animate-rise w-full max-w-lg rounded-t-[32px] bg-lav-50 p-5 sm:rounded-[32px] sm:p-7"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="text-sm font-extrabold tracking-wide text-violet">EXECUTION</div>
            <h2 className="text-2xl font-black">Sprite</h2>
            <p className="mt-1 text-sm text-ink-soft">
              {settings?.configured
                ? "Live Sprite execution is active."
                : "Save a Sprite URL before running validation."}
            </p>
          </div>
          <button
            onClick={onClose}
            className="grid h-10 w-10 place-items-center rounded-full bg-white"
            aria-label="Close Sprite settings"
          >
            <PixelIcon name="x" size={12} />
          </button>
        </div>
        <div className="mt-4 space-y-3">
          <input
            value={apiUrl}
            onChange={(e) => setApiUrl(e.target.value)}
            aria-label="Sprite API URL"
            placeholder="https://sprite.example/v1"
            className="w-full rounded-2xl bg-white px-3 py-2.5 outline-none focus:ring-2 focus:ring-violet"
          />
          <input
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
            type="password"
            autoComplete="off"
            aria-label="Sprite API key"
            placeholder={
              settings?.hasApiKey
                ? `Saved key ${settings.apiKeyPreview}`
                : "Optional Sprite API key"
            }
            className="w-full rounded-2xl bg-white px-3 py-2.5 outline-none focus:ring-2 focus:ring-violet"
          />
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
          <Button
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              setError("");
              setNotice("");
              try {
                const next = await api.saveSpriteSettings({ apiUrl, apiKey, clearApiKey });
                setSettings(next);
                setApiKey("");
                setClearApiKey(false);
                setNotice(
                  next.configured
                    ? "Sprite settings saved."
                    : "Sprite URL cleared. Validation stays unavailable until a URL is saved.",
                );
              } catch (err) {
                setError(err instanceof ApiError ? err.message : "Could not save Sprite settings");
              } finally {
                setBusy(false);
              }
            }}
          >
            {busy ? "Saving…" : "Save settings"}
          </Button>
          <Button
            variant="soft"
            disabled={busy}
            onClick={async () => {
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
            }}
          >
            Test connection
          </Button>
        </div>
      </div>
    </div>
  );
}
