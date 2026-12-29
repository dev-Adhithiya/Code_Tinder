import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { api, ApiError, type PineconeSettingsView } from "../api/client";
import type { TasteMemoryEntry, TasteProfile } from "../lib/types";
import PixelIcon from "./PixelIcon";
import { Button, Chip } from "./ui";

const LANGUAGES = ["typescript", "javascript", "python", "go", "java", "rust"];

export default function TasteMemory({ compact = false }: { compact?: boolean }) {
  const [profile, setProfile] = useState<TasteProfile | null>(null);
  const [entries, setEntries] = useState<TasteMemoryEntry[]>([]);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [code, setCode] = useState("");
  const [language, setLanguage] = useState("typescript");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const load = async () => {
    const data = await api.memoryEntries();
    setEntries(data.entries);
    setProfile(data.profile);
  };

  useEffect(() => {
    void load().catch((err) =>
      setError(err instanceof ApiError ? err.message : "Could not load taste memory"),
    );
  }, []);

  const ingest = async () => {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await api.ingestPr({ title, description, code, language });
      setTitle("");
      setDescription("");
      setCode("");
      await load();
      setNotice("Past PR saved to taste memory.");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not save that PR");
    } finally {
      setBusy(false);
    }
  };

  const backendLabel = profile?.backendMode === "pinecone" ? "Pinecone" : "Unconfigured";

  return (
    <section className="soft-card scroll-mt-24 rounded-[28px] p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 font-black">
          <PixelIcon name="sparkle" size={15} className="text-violet" /> Taste memory
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Chip tone={profile?.backendMode === "pinecone" ? "violet" : "mint"}>{backendLabel}</Chip>
          <Chip tone="lav">
            {profile?.memoryCount ?? 0} {(profile?.memoryCount ?? 0) === 1 ? "memory" : "memories"}
          </Chip>
          <Button variant="soft" size="sm" icon="gear" onClick={() => setSettingsOpen(true)}>
            Pinecone
          </Button>
        </div>
      </div>
      <p className="text-sm text-ink-soft">
        Swipes, validation verdicts, and past PRs teach Code Tinder your coding taste. Generation
        uses this memory on the next session.
      </p>

      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <div>
          <div className="mb-2 text-xs font-extrabold tracking-wide text-ink-faint">PREFERRED</div>
          <div className="flex flex-wrap gap-1.5">
            {(profile?.preferredTraits ?? []).map((trait) => (
              <Chip key={trait} tone="mint">
                {trait}
              </Chip>
            ))}
            {!profile?.preferredTraits.length && (
              <span className="text-sm text-ink-faint">
                Like or save a few cards to learn preferences.
              </span>
            )}
          </div>
        </div>
        <div>
          <div className="mb-2 text-xs font-extrabold tracking-wide text-ink-faint">AVOIDED</div>
          <div className="flex flex-wrap gap-1.5">
            {(profile?.avoidedTraits ?? []).map((trait) => (
              <Chip key={trait} tone="pink">
                {trait}
              </Chip>
            ))}
            {!profile?.avoidedTraits.length && (
              <span className="text-sm text-ink-faint">
                Rejected or broken patterns will show up here.
              </span>
            )}
          </div>
        </div>
      </div>

      <p className="mt-3 text-xs text-ink-faint">
        {profile?.swipeCount ?? 0} swipe {(profile?.swipeCount ?? 0) === 1 ? "memory" : "memories"} · {profile?.prCount ?? 0} past{" "}
        {(profile?.prCount ?? 0) === 1 ? "PR" : "PRs"}
        {profile?.languages.length ? ` · ${profile.languages.join(", ")}` : ""}
      </p>

      {!compact && (
      <form
        className="mt-5 space-y-3 rounded-[22px] bg-white/80 p-4"
        onSubmit={(e) => {
          e.preventDefault();
          void ingest();
        }}
      >
        <div className="font-black">Add Past PR / Code Taste</div>
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          aria-label="Past PR title"
          placeholder="PR title"
          className="w-full rounded-2xl bg-white px-3 py-2.5 outline-none focus:ring-2 focus:ring-violet"
        />
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          aria-label="Past PR description"
          placeholder="What the change did, and the style you want remembered"
          rows={2}
          className="w-full resize-none rounded-2xl bg-white px-3 py-2.5 outline-none focus:ring-2 focus:ring-violet"
        />
        <textarea
          value={code}
          onChange={(e) => setCode(e.target.value)}
          aria-label="Past PR diff or code"
          placeholder="Paste a diff or code sample"
          rows={compact ? 3 : 5}
          className="cursor-inspect w-full resize-none rounded-2xl bg-white px-3 py-2.5 font-mono text-sm outline-none focus:ring-2 focus:ring-violet"
        />
        <div className="flex flex-wrap gap-2">
          {LANGUAGES.map((lang) => (
            <button
              key={lang}
              type="button"
              onClick={() => setLanguage(lang)}
              className={`pixel-corners px-3 py-1.5 text-xs font-extrabold ${language === lang ? "bg-violet text-white" : "bg-lav-100 text-ink-soft"}`}
            >
              {lang}
            </button>
          ))}
        </div>
        <Button
          type="submit"
          disabled={busy || title.trim().length < 3 || `${description}${code}`.trim().length < 8}
        >
          {busy ? "Saving…" : "Save to taste memory"}
        </Button>
      </form>
      )}

      {error && <p className="mt-3 text-sm font-bold text-pink-deep">{error}</p>}
      {notice && <p className="mt-3 text-sm font-bold text-mint-deep">{notice}</p>}

      {!compact && (
        <div className="mt-5 space-y-2">
          <div className="flex items-center justify-between gap-3">
            <div className="font-black">Stored memories</div>
            {entries.length > 0 && (
              <Button
                variant="soft"
                size="sm"
                icon="trash"
                onClick={async () => {
                  if (!confirm("Clear all taste memories for this account?")) return;
                  await api.resetMemory();
                  await load();
                }}
              >
                Clear memory
              </Button>
            )}
          </div>
          {entries.map((entry) => (
            <div
              key={entry.id}
              className="flex items-start gap-3 rounded-2xl bg-white/80 px-3 py-2.5"
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="truncate font-bold">{entry.title}</span>
                  <Chip
                    tone={
                      entry.polarity === "negative"
                        ? "pink"
                        : entry.polarity === "positive"
                          ? "mint"
                          : "lav"
                    }
                  >
                    {entry.outcome}
                  </Chip>
                </div>
                <p className="truncate text-xs text-ink-faint">{entry.summary}</p>
              </div>
              <button
                className="text-xs font-extrabold text-ink-soft hover:text-pink-deep"
                onClick={async () => {
                  await api.deleteMemory(entry.id);
                  await load();
                }}
              >
                Remove
              </button>
            </div>
          ))}
          {!entries.length && (
            <p className="text-sm text-ink-faint">
              No memories yet. Swipe a session or add a past PR.
            </p>
          )}
        </div>
      )}

      <PineconeSettings
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        onSaved={() => void load()}
      />
    </section>
  );
}

function PineconeSettings({
  open,
  onClose,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [settings, setSettings] = useState<PineconeSettingsView | null>(null);
  const [host, setHost] = useState("");
  const [indexName, setIndexName] = useState("");
  const [namespace, setNamespace] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [clearApiKey, setClearApiKey] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError("");
    void api
      .pineconeSettings()
      .then((next) => {
        setSettings(next);
        setHost(next.host);
        setIndexName(next.indexName);
        setNamespace(next.namespace);
        setApiKey("");
        setClearApiKey(false);
      })
      .catch((err) =>
        setError(err instanceof ApiError ? err.message : "Could not load Pinecone settings"),
      );
  }, [open]);

  if (!open) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-ink/35 backdrop-blur-sm sm:items-center sm:p-6"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Pinecone settings"
        onClick={(e) => e.stopPropagation()}
        className="animate-rise max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-[32px] bg-lav-50 p-5 sm:rounded-[32px] sm:p-7"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="font-pixel text-sm text-violet">MEMORY</div>
            <h2 className="text-2xl font-black">Pinecone</h2>
            <p className="mt-1 text-sm text-ink-soft">
              {settings?.configured
                ? "Live Pinecone is active."
                : "Save a Pinecone key and host before using taste memory."}
            </p>
          </div>
          <button
            onClick={onClose}
            className="pixel-corners grid h-10 w-10 place-items-center bg-white"
            aria-label="Close Pinecone settings"
          >
            <PixelIcon name="x" size={12} />
          </button>
        </div>
        <div className="mt-4 space-y-3">
          <input
            value={host}
            onChange={(e) => setHost(e.target.value)}
            aria-label="Pinecone host"
            placeholder="index-host.svc.pinecone.io"
            className="w-full rounded-2xl bg-white px-3 py-2.5 outline-none focus:ring-2 focus:ring-violet"
          />
          <input
            value={indexName}
            onChange={(e) => setIndexName(e.target.value)}
            aria-label="Pinecone index"
            placeholder="Index name"
            className="w-full rounded-2xl bg-white px-3 py-2.5 outline-none focus:ring-2 focus:ring-violet"
          />
          <input
            value={namespace}
            onChange={(e) => setNamespace(e.target.value)}
            aria-label="Pinecone namespace"
            placeholder="Optional namespace"
            className="w-full rounded-2xl bg-white px-3 py-2.5 outline-none focus:ring-2 focus:ring-violet"
          />
          <input
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
            type="password"
            autoComplete="off"
            aria-label="Pinecone API key"
            placeholder={
              settings?.hasApiKey ? `Saved key ${settings.apiKeyPreview}` : "Pinecone API key"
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
        <div className="mt-5">
          <Button
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              setError("");
              try {
                await api.savePineconeSettings({ host, indexName, namespace, apiKey, clearApiKey });
                onSaved();
                onClose();
              } catch (err) {
                setError(
                  err instanceof ApiError ? err.message : "Could not save Pinecone settings",
                );
              } finally {
                setBusy(false);
              }
            }}
          >
            {busy ? "Saving…" : "Save settings"}
          </Button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
