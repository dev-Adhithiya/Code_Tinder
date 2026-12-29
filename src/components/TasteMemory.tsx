import { useEffect, useState } from "react";
import { api, ApiError } from "../api/client";
import type { TasteMemoryEntry, TasteProfile } from "../lib/types";
import { useStore } from "../state/store";
import PixelIcon from "./PixelIcon";
import { Button, Chip } from "./ui";

const LANGUAGES = ["typescript", "javascript", "python", "go", "java", "rust"];

export default function TasteMemory({ compact = false }: { compact?: boolean }) {
  const { go } = useStore();
  const [profile, setProfile] = useState<TasteProfile | null>(null);
  const [entries, setEntries] = useState<TasteMemoryEntry[]>([]);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [code, setCode] = useState("");
  const [language, setLanguage] = useState("typescript");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  const load = async () => {
    const data = await api.memoryEntries();
    setEntries(data.entries);
    setProfile(data.profile);
  };

  useEffect(() => {
    void load().catch((err) =>
      setError(err instanceof ApiError ? err.message : "Could not load TraceMemory"),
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
      setNotice("Past PR saved to TraceMemory.");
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
          <PixelIcon name="sparkle" size={15} className="text-violet" /> TraceMemory
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Chip tone={profile?.backendMode === "pinecone" ? "violet" : "mint"}>{backendLabel}</Chip>
          <Chip tone="lav">
            {profile?.memoryCount ?? 0} {(profile?.memoryCount ?? 0) === 1 ? "memory" : "memories"}
          </Chip>
          <Button variant="soft" size="sm" icon="gear" onClick={() => go({ name: "settings" })}>
            Pinecone
          </Button>
        </div>
      </div>
      <p className="text-sm text-ink-soft">
        Swipes, validation verdicts, and past PRs teach TraceMemory your coding style. Generation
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
        {profile?.swipeCount ?? 0} swipe {(profile?.swipeCount ?? 0) === 1 ? "memory" : "memories"}{" "}
        · {profile?.prCount ?? 0} past {(profile?.prCount ?? 0) === 1 ? "PR" : "PRs"}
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
          <div className="font-black">Add past PR to TraceMemory</div>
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
                className={`rounded-full px-3 py-1.5 text-xs font-extrabold ${language === lang ? "bg-[#7b5cf5] text-white" : "bg-white/80 text-[#6d6794]"}`}
              >
                {lang}
              </button>
            ))}
          </div>
          <Button
            type="submit"
            disabled={busy || title.trim().length < 3 || `${description}${code}`.trim().length < 8}
          >
            {busy ? "Saving…" : "Save to TraceMemory"}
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
                  if (!confirm("Clear all TraceMemory entries for this account?")) return;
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
    </section>
  );
}
