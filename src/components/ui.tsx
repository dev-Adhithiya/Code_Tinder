import { useEffect, useState, type ButtonHTMLAttributes, type ReactNode } from "react";
import { api } from "../api/client";
import PixelIcon, { type IconName } from "./PixelIcon";
import type { Decision, Outcome, Provider } from "../lib/types";
import { PROVIDERS } from "../lib/providers";

type Tone = "violet" | "mint" | "pink" | "sky" | "sun" | "peach" | "ink" | "lav";

export const toneSoft: Record<Tone, string> = {
  violet: "bg-lav-100 text-violet-deep",
  mint: "bg-mint-soft text-mint-deep",
  pink: "bg-pink-soft text-pink-deep",
  sky: "bg-sky-soft text-sky-deep",
  sun: "bg-sun-soft text-sun-deep",
  peach: "bg-peach-soft text-[#b4532a]",
  ink: "bg-ink text-white",
  lav: "bg-white/70 text-ink-soft",
};

export const DECISIONS: Record<
  Decision,
  {
    label: string;
    verb: string;
    icon: IconName;
    tone: Tone;
    dir: string;
    key: string;
    color: string;
  }
> = {
  like: {
    label: "Liked",
    verb: "Like",
    icon: "heart",
    tone: "pink",
    dir: "Swipe right",
    key: "→",
    color: "#ff4f80",
  },
  reject: {
    label: "Rejected",
    verb: "Reject",
    icon: "x",
    tone: "ink",
    dir: "Swipe left",
    key: "←",
    color: "#5d5689",
  },
  save: {
    label: "Saved",
    verb: "Save",
    icon: "bookmark",
    tone: "violet",
    dir: "Swipe up",
    key: "↑",
    color: "#7b5cf5",
  },
  skip: {
    label: "Skipped",
    verb: "Skip",
    icon: "skip",
    tone: "sky",
    dir: "Swipe down",
    key: "↓",
    color: "#5fb4f2",
  },
};

export const OUTCOMES: Record<
  Outcome,
  { label: string; icon: IconName; tone: Tone; blurb: string }
> = {
  SURVIVED: { label: "SURVIVED", icon: "check", tone: "mint", blurb: "Passed every tested case" },
  BROKE: { label: "BROKE", icon: "bug", tone: "pink", blurb: "Failed a meaningful test" },
  UNCLEAR: { label: "UNCLEAR", icon: "question", tone: "sun", blurb: "No reliable verdict" },
};

type BtnVariant = "primary" | "mint" | "pink" | "soft" | "ghost" | "dark";
const btnStyles: Record<BtnVariant, string> = {
  primary: "btn-3d bg-[#6d4dff] text-white",
  mint: "btn-3d bg-mint text-white",
  pink: "btn-3d bg-pink text-white",
  dark: "btn-3d bg-[#1d1848] text-white",
  soft: "btn-3d bg-white text-[#1d1848]",
  ghost: "text-ink-soft hover:bg-white/60 hover:text-ink",
};

export function Button({
  variant = "primary",
  icon,
  iconRight,
  size = "md",
  className = "",
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: BtnVariant;
  icon?: IconName;
  iconRight?: IconName;
  size?: "sm" | "md" | "lg";
}) {
  const sz =
    size === "sm"
      ? "h-9 px-3.5 text-sm gap-1.5"
      : size === "lg"
        ? "h-14 px-7 text-base gap-2.5"
        : "h-11 px-5 text-[15px] gap-2";
  return (
    <button
      type="button"
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-extrabold transition disabled:cursor-not-allowed disabled:opacity-45 ${sz} ${btnStyles[variant]} ${className}`}
      {...rest}
    >
      {icon && <PixelIcon name={icon} size={size === "sm" ? 13 : 16} />}
      {children}
      {iconRight && <PixelIcon name={iconRight} size={size === "sm" ? 11 : 13} />}
    </button>
  );
}

export function Chip({
  tone = "lav",
  icon,
  children,
  className = "",
}: {
  tone?: Tone;
  icon?: IconName;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-extrabold whitespace-nowrap ${toneSoft[tone]} ${className}`}
    >
      {icon && <PixelIcon name={icon} size={11} />}
      {children}
    </span>
  );
}

export function DecisionBadge({
  decision,
  size = "md",
}: {
  decision?: Decision;
  size?: "sm" | "md";
}) {
  if (!decision) return <Chip className={size === "sm" ? "!px-2 !py-0.5" : ""}>Undecided</Chip>;
  const d = DECISIONS[decision];
  return (
    <Chip tone={d.tone} icon={d.icon} className={size === "sm" ? "!px-2 !py-0.5" : ""}>
      {d.label}
    </Chip>
  );
}

export function OutcomeBadge({
  outcome,
  size = "md",
}: {
  outcome: Outcome;
  size?: "sm" | "md" | "lg";
}) {
  const o = OUTCOMES[outcome];
  if (size === "lg")
    return (
      <span
        className={`inline-flex items-center gap-2 rounded-full px-3.5 py-2 text-xl font-extrabold tracking-wide ${toneSoft[o.tone]}`}
      >
        <PixelIcon name={o.icon} size={18} />
        {o.label}
      </span>
    );
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 font-extrabold tracking-wide ${size === "sm" ? "text-xs" : "text-sm"} ${toneSoft[o.tone]}`}
    >
      <PixelIcon name={o.icon} size={size === "sm" ? 10 : 12} />
      {o.label}
    </span>
  );
}

export function useGenerationMode() {
  const [mode, setMode] = useState<"configured" | "unconfigured">("unconfigured");
  const [label, setLabel] = useState("LLM REQUIRED");
  const [usingDefault, setUsingDefault] = useState(false);
  useEffect(() => {
    const load = () => {
      void api
        .health()
        .then((h) => {
          setMode(h.generation);
          setUsingDefault(Boolean(h.llm?.usingDefault));
          setLabel(
            h.generation === "configured"
              ? (h.providerName || h.provider || "LLM").toUpperCase()
              : "LLM REQUIRED",
          );
        })
        .catch(() => {
          setMode("unconfigured");
          setUsingDefault(false);
          setLabel("LLM REQUIRED");
        });
    };
    load();
    window.addEventListener("ct-llm-settings", load);
    return () => window.removeEventListener("ct-llm-settings", load);
  }, []);
  return { mode, label, usingDefault };
}

export function GenerationTag({ ready, missing }: { ready: string; missing: string }) {
  const { mode } = useGenerationMode();
  if (mode === "configured") {
    return <span className="text-sm font-bold text-violet">{ready}</span>;
  }
  return <SimulatedTag label={missing} />;
}

export function SimulatedTag({ label = "Unavailable" }: { label?: string }) {
  return (
    <span
      title={label}
      className="inline-flex items-center gap-1 rounded-full bg-[#fff6dc] px-2.5 py-1 text-[11px] font-extrabold tracking-wide text-[#c4922a]"
    >
      <PixelIcon name="flask" size={9} /> {label}
    </span>
  );
}

export function SectionTitle({
  eyebrow,
  title,
  action,
  className = "",
}: {
  eyebrow?: string;
  title: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={`mb-4 flex items-end justify-between gap-4 ${className}`}>
      <div>
        {eyebrow && (
          <div className="mb-1 text-[11px] font-extrabold tracking-[0.08em] text-[#7b5cf5]">
            {eyebrow}
          </div>
        )}
        <h2 className="text-[28px] font-black tracking-tight text-[#1d1848]">{title}</h2>
      </div>
      {action}
    </div>
  );
}

export function Stat({
  icon,
  value,
  label,
  tone,
}: {
  icon: IconName;
  value: ReactNode;
  label: string;
  tone: Tone;
}) {
  return (
    <div className="flex flex-col items-center rounded-2xl bg-white/80 px-2 py-3 text-center shadow-[0_6px_14px_-10px_rgba(91,61,216,0.5)]">
      <span className={`mb-1 grid h-8 w-8 place-items-center rounded-xl ${toneSoft[tone]}`}>
        <PixelIcon name={icon} size={15} />
      </span>
      <span className="text-xl font-black leading-tight">{value}</span>
      <span className="text-[11px] font-bold text-ink-soft">{label}</span>
    </div>
  );
}

export function Ring({
  value,
  size = 130,
  children,
}: {
  value: number | null;
  size?: number;
  children?: ReactNode;
}) {
  const r = 42;
  const c = 2 * Math.PI * r;
  const v = value ?? 0;
  return (
    <div className="relative grid place-items-center" style={{ width: size, height: size }}>
      <svg viewBox="0 0 100 100" className="absolute inset-0 -rotate-90">
        <circle cx="50" cy="50" r={r} fill="none" stroke="#e7e0fd" strokeWidth="10" />
        <circle
          cx="50"
          cy="50"
          r={r}
          fill="none"
          stroke="url(#ringGrad)"
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c - (c * v) / 100}
          style={{ transition: "stroke-dashoffset 1s ease" }}
        />
        <defs>
          <linearGradient id="ringGrad" x1="0" x2="1">
            <stop offset="0" stopColor="#3fcf98" />
            <stop offset="1" stopColor="#5fb4f2" />
          </linearGradient>
        </defs>
      </svg>
      {children}
    </div>
  );
}

/** Decorative pixel scenery (plus signs, blocks, grass) used sparingly around hero areas. */
export function PixelPlus({
  className = "",
  color = "#ffb08a",
}: {
  className?: string;
  color?: string;
}) {
  return (
    <svg
      viewBox="0 0 5 5"
      className={`pointer-events-none absolute ${className}`}
      shapeRendering="crispEdges"
      aria-hidden
    >
      <path d="M2 0h1v2h2v1h-2v2h-1v-2h-2v-1h2z" fill={color} />
      <path d="M2 0h1v1h-1z" fill="white" opacity=".6" />
    </svg>
  );
}

export function PixelHill({ className = "" }: { className?: string }) {
  // a little voxel island of grass + dirt
  const cols = [3, 4, 5, 5, 6, 6, 5, 6, 7, 6, 5, 4, 4, 3];
  return (
    <svg
      viewBox={`0 0 ${cols.length} 8`}
      className={`pointer-events-none absolute ${className}`}
      shapeRendering="crispEdges"
      aria-hidden
    >
      {cols.map((h, x) => (
        <g key={x}>
          <rect x={x} y={8 - h} width="1" height="1" fill={x % 3 ? "#6fd36a" : "#8be57a"} />
          <rect x={x} y={9 - h} width="1" height="1" fill="#55b456" />
          <rect x={x} y={10 - h} width="1" height={h} fill={x % 2 ? "#c98a5a" : "#b97a4c"} />
        </g>
      ))}
    </svg>
  );
}

export function EmptyState({
  icon,
  title,
  body,
  action,
}: {
  icon: IconName;
  title: string;
  body: string;
  action?: ReactNode;
}) {
  return (
    <div className="soft-card flex flex-col items-center rounded-3xl px-6 py-12 text-center">
      <span className="mb-3 grid h-14 w-14 place-items-center rounded-2xl bg-lav-100 text-violet">
        <PixelIcon name={icon} size={26} />
      </span>
      <h3 className="text-lg font-black">{title}</h3>
      <p className="mt-1 max-w-sm text-sm text-ink-soft">{body}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function Checkbox({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: () => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      onClick={onChange}
      className={`grid h-6 w-6 shrink-0 place-items-center rounded-lg border-2 transition ${checked ? "border-violet bg-violet text-white" : "border-lav-300 bg-white text-transparent hover:border-violet"}`}
    >
      <PixelIcon name="check" size={12} />
    </button>
  );
}

export function ProviderBadge({ provider, size = 28 }: { provider: Provider; size?: number }) {
  const p = PROVIDERS.find((x) => x.id === provider)!;
  const letter = { github: "GH", gitlab: "GL", bitbucket: "BB" }[provider];
  return (
    <span
      className="grid shrink-0 place-items-center rounded-[12px] text-[11px] font-black text-white"
      style={{ width: size, height: size, background: p.color, fontSize: size * 0.4 }}
      aria-label={p.name}
    >
      {letter}
    </span>
  );
}
