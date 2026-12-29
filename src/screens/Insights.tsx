import { useMemo } from "react";
import { useStore } from "../state/store";
import { entries, matchRate, preferenceScores, preferenceStatements } from "../lib/insights";
import PixelIcon from "../components/PixelIcon";
import RefMascot from "../components/RefMascot";
import { ProviderBadge, Ring } from "../components/ui";
import TasteMemory from "../components/TasteMemory";

export default function Insights() {
  const { state } = useStore();
  const list = useMemo(
    () => entries(state.sessions, state.candidates),
    [state.sessions, state.candidates],
  );
  const scores = preferenceScores(list).slice(0, 5);
  const prefs = preferenceStatements(preferenceScores(list)).slice(0, 3);
  const rate = matchRate(list);
  const max = Math.max(1, ...scores.map((s) => Math.abs(s.score)));
  const shipped = Object.values(state.sessions)
    .filter((x) => x.shipped)
    .sort((x, y) => y.shipped!.at.localeCompare(x.shipped!.at));

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-col items-center gap-6 sm:flex-row">
        <Ring value={rate} size={150}>
          <div className="text-center">
            <div className="text-4xl font-black">{rate === null ? "—" : `${rate}%`}</div>
            <div className="text-[10px] font-extrabold tracking-wide text-[#6d6794]">
              LIKES THAT WORK
            </div>
          </div>
        </Ring>
        <div className="flex-1 text-center sm:text-left">
          <h1 className="text-[34px] font-black tracking-tight text-[#1d1848]">
            Your coding taste
          </h1>
          <p className="mt-1 text-ink-soft">
            The approaches you reach for, and what you've shipped.
          </p>
          <p className="mt-2 text-xs text-ink-faint">
            {list.filter((e) => e.decision).length} swipes · {list.filter((e) => e.outcome).length}{" "}
            tested · {Object.keys(state.sessions).length} sessions
          </p>
        </div>
        <RefMascot size={90} />
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        <section className="soft-card rounded-[28px] p-5">
          <div className="mb-3 flex items-center gap-2 font-black">
            <PixelIcon name="heart" size={15} className="text-pink" /> What you like
          </div>
          <ul className="mb-4 space-y-1.5 text-sm font-bold">
            {prefs.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
          <div className="space-y-2">
            {scores.map((s) => (
              <div key={s.tag} className="flex items-center gap-3 text-xs">
                <span className="w-24 shrink-0 truncate font-bold text-ink-soft">{s.tag}</span>
                <div className="relative h-2.5 flex-1 bg-lav-100">
                  <div className="absolute top-0 left-1/2 h-full w-px bg-lav-300" />
                  <div
                    className={`absolute top-0 h-full ${s.score >= 0 ? "left-1/2 bg-violet" : "right-1/2 bg-ink-faint"}`}
                    style={{ width: `${(Math.abs(s.score) / max) * 50}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="soft-card rounded-[28px] p-5">
          <div className="mb-3 flex items-center gap-2 font-black">
            <PixelIcon name="pr" size={15} className="text-mint-deep" /> Shipped
          </div>
          <div className="space-y-2">
            {shipped.map((x) => (
              <div
                key={x.id}
                className="flex items-center gap-3 rounded-2xl bg-white/80 px-3 py-2.5 text-sm"
              >
                {x.challenge.repo ? (
                  <ProviderBadge provider={x.challenge.repo.provider} size={24} />
                ) : (
                  <span className="grid h-6 w-6 place-items-center rounded-[8px] bg-lav-100 text-violet">
                    <PixelIcon name="folder" size={11} />
                  </span>
                )}
                <span className="min-w-0 flex-1 truncate font-bold">{x.challenge.title}</span>
                <span className="text-xs font-extrabold text-mint-deep">{x.shipped!.label}</span>
              </div>
            ))}
            {!shipped.length && <p className="text-sm text-ink-faint">Nothing shipped yet.</p>}
          </div>
        </section>
      </div>

      <TasteMemory />
    </div>
  );
}
