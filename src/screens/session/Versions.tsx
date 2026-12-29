import { useStore } from "../../state/store";
import type { Session } from "../../lib/types";
import PixelIcon from "../../components/PixelIcon";
import { Chip, DecisionBadge, OutcomeBadge, SectionTitle } from "../../components/ui";

export default function Versions({ session }: { session: Session }) {
  const { state, dispatch } = useStore();
  return (
    <div className="space-y-5">
      <SectionTitle eyebrow="VERSION HISTORY" title="Every version, kept" />
      <ol className="relative space-y-5 border-l-4 border-dashed border-lav-300 pl-6 sm:pl-8">
        {session.shipped && (
          <li className="relative">
            <Dot icon="code" />
            <div className="soft-card flex items-center gap-3 rounded-[26px] p-5">
              <Chip tone="mint" icon="check">
                {session.shipped.label}
              </Chip>
              <span className="text-sm text-ink-soft">
                shipped from {state.candidates[session.finalCandidateId ?? ""]?.title}
              </span>
            </div>
          </li>
        )}
        {[...session.rounds].reverse().map((r) => (
          <li key={r.index} className="relative">
            <Dot icon={r.kind === "improvement" ? "loop" : "sparkle"} />
            <div className="soft-card rounded-[26px] p-5">
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <span className="font-black">Round {r.index + 1}</span>
                <Chip tone={r.kind === "improvement" ? "mint" : "sky"}>
                  {r.kind === "improvement" ? "Improved alternatives" : "Generated alternatives"}
                </Chip>
                <span className="text-xs text-ink-faint">
                  {new Date(r.createdAt).toLocaleString()}
                </span>
              </div>
              {r.prompt && (
                <p className="mb-3 rounded-xl bg-mint-soft/60 px-3 py-2 text-sm text-mint-deep">
                  "{r.prompt}"
                </p>
              )}
              {r.candidateIds.length === 0 && (
                <p className="text-sm text-ink-soft">
                  {r.status === "generating"
                    ? "No alternatives yet."
                    : "No alternatives in this round."}
                </p>
              )}
              <div className="grid gap-2 md:grid-cols-2">
                {r.candidateIds.map((id) => {
                  const c = state.candidates[id];
                  if (!c) return null;
                  const parent = c.parentId ? state.candidates[c.parentId] : null;
                  return (
                    <button
                      key={id}
                      onClick={() => dispatch({ type: "DETAIL", id })}
                      className="flex flex-col gap-2 rounded-2xl bg-white/80 p-3 text-left hover:bg-white"
                    >
                      <div className="flex items-center gap-2">
                        <span className="flex-1 font-black">{c.title}</span>
                        {session.finalCandidateId === id && (
                          <Chip tone="sun" icon="trophy">
                            Final
                          </Chip>
                        )}
                      </div>
                      {parent && (
                        <span className="flex items-center gap-1.5 text-xs font-bold text-violet">
                          <PixelIcon name="branch" size={11} /> from {parent.title} (R
                          {parent.roundIndex + 1})
                        </span>
                      )}
                      <div className="flex flex-wrap gap-1.5">
                        <DecisionBadge decision={r.decisions[id]} size="sm" />
                        {r.selectedIds.includes(id) && <Chip className="!py-0.5">Selected</Chip>}
                        {r.reports[id] && (
                          <OutcomeBadge outcome={r.reports[id].outcome} size="sm" />
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}

function Dot({ icon }: { icon: "code" | "loop" | "sparkle" }) {
  return (
    <span className="absolute top-5 -left-[38px] grid h-8 w-8 place-items-center rounded-full bg-[#7b5cf5] text-white sm:-left-[46px]">
      <PixelIcon name={icon} size={14} />
    </span>
  );
}
