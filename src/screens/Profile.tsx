import { useState } from "react";
import { useStore } from "../state/store";
import { ACHIEVEMENTS } from "../lib/achievements";
import RefMascot from "../components/RefMascot";
import { Button, SectionTitle } from "../components/ui";
import { api, ApiError } from "../api/client";
import TasteMemory from "../components/TasteMemory";

export default function Profile() {
  const { state, dispatch, reload, go } = useStore();
  const unlocked = ACHIEVEMENTS.filter((a) => state.achievements[a.id]).length;
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [deletePassword, setDeletePassword] = useState("");
  const [accountError, setAccountError] = useState("");
  const [accountNotice, setAccountNotice] = useState("");
  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <div className="soft-card flex flex-col items-center gap-5 rounded-[32px] p-6 sm:flex-row">
        <span className="grid h-24 w-24 place-items-center rounded-[22px] bg-white text-5xl font-black text-[#7b5cf5] shadow-[0_12px_24px_-16px_rgba(91,61,216,0.45)]">
          {state.settings.name.slice(0, 1)}
        </span>
        <div className="flex-1 text-center sm:text-left">
          <label
            htmlFor="name"
            className="text-[13px] font-extrabold tracking-[0.08em] text-[#7b5cf5]"
          >
            DEVELOPER
          </label>
          <input
            id="name"
            value={state.settings.name}
            onChange={(e) =>
              dispatch({ type: "SETTINGS", settings: { name: e.target.value || "Developer" } })
            }
            className="block w-full bg-transparent text-3xl font-black tracking-tight outline-none focus:underline"
          />
          <p className="text-ink-soft">
            {unlocked}/{ACHIEVEMENTS.length} achievements unlocked
          </p>
          <button
            type="button"
            onClick={() => go({ name: "settings" })}
            className="mt-2 text-sm font-extrabold text-violet hover:underline"
          >
            Open settings
          </button>
        </div>
        <RefMascot size={86} />
      </div>

      <TasteMemory compact />

      <section className="soft-card rounded-[28px] p-5">
        <SectionTitle title="Settings" />
        <div className="flex items-center justify-between gap-4 rounded-2xl bg-white/80 p-4">
          <div>
            <div className="font-black">Mascot reactions</div>
            <div className="text-sm text-ink-soft">
              Bit reacts to meaningful moments in a session.
            </div>
          </div>
          <button
            role="switch"
            aria-checked={state.settings.mascot}
            onClick={() =>
              dispatch({ type: "SETTINGS", settings: { mascot: !state.settings.mascot } })
            }
            className={`relative h-8 w-14 rounded-full transition ${state.settings.mascot ? "bg-mint" : "bg-lav-300"}`}
          >
            <span
              className={`absolute top-1 h-6 w-6 rounded-full bg-white shadow transition-all ${state.settings.mascot ? "left-7" : "left-1"}`}
            />
            <span className="sr-only">Mascot reactions</span>
          </button>
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-white/80 p-4">
          <div>
            <div className="font-black">Data mode: Live persistence</div>
            <div className="text-sm text-ink-soft">
              Account, challenges, sessions, decisions, saved implementations and versions are
              stored on the server. Generation uses the configured LLM provider when an API key is
              saved. Validation runs on Sprite. GitHub, GitLab, and Bitbucket accounts connect in
              Settings.
            </div>
          </div>
          <div className="flex gap-2">
            <Button variant="soft" icon="gear" onClick={() => go({ name: "settings" })}>
              Provider settings
            </Button>
            <Button
              variant="soft"
              icon="trash"
              onClick={async () => {
                if (!confirm("Delete all sessions, saved items and achievements for this account?"))
                  return;
                await api.reset();
                await reload();
              }}
            >
              Reset my data
            </Button>
            <Button
              variant="soft"
              icon="logout"
              onClick={async () => {
                await api.logout();
                window.location.reload();
              }}
            >
              Sign out
            </Button>
          </div>
        </div>
        <div className="mt-3 grid gap-3 rounded-2xl bg-white/80 p-4">
          <div className="font-black">Change password</div>
          <input
            type="password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            placeholder="Current password"
            aria-label="Current password"
            className="w-full rounded-xl bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-violet"
          />
          <input
            type="password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="New password"
            aria-label="New password"
            className="w-full rounded-xl bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-violet"
          />
          <Button
            variant="soft"
            disabled={currentPassword.length < 1 || newPassword.length < 8}
            onClick={async () => {
              setAccountError("");
              setAccountNotice("");
              try {
                await api.changePassword({ currentPassword, newPassword });
                setCurrentPassword("");
                setNewPassword("");
                setAccountNotice("Password updated. Other sessions were signed out.");
              } catch (err) {
                setAccountError(err instanceof ApiError ? err.message : "Could not change the password");
              }
            }}
          >
            Update password
          </Button>
        </div>
        <div className="mt-3 grid gap-3 rounded-2xl bg-white/80 p-4">
          <div className="font-black">Delete account</div>
          <p className="text-sm text-ink-soft">
            This removes the account, sessions, saved work, repository tokens, and TraceMemory for this user.
          </p>
          <input
            type="password"
            value={deletePassword}
            onChange={(e) => setDeletePassword(e.target.value)}
            placeholder="Password"
            aria-label="Password to delete account"
            className="w-full rounded-xl bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-violet"
          />
          <Button
            variant="soft"
            disabled={deletePassword.length < 1}
            onClick={async () => {
              if (!confirm("Delete this account and all of its stored work?")) return;
              setAccountError("");
              try {
                await api.deleteAccount(deletePassword);
                window.location.reload();
              } catch (err) {
                setAccountError(err instanceof ApiError ? err.message : "Could not delete the account");
              }
            }}
          >
            Delete account
          </Button>
        </div>
        {accountError && <p className="mt-3 text-sm font-bold text-pink-deep">{accountError}</p>}
        {accountNotice && <p className="mt-3 text-sm font-bold text-mint-deep">{accountNotice}</p>}
      </section>
    </div>
  );
}
