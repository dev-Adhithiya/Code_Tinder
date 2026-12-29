import { useEffect, useState, type ReactNode } from "react";
import PixelIcon, { type IconName } from "./PixelIcon";
import { defaultStage, latestRound, useStore } from "../state/store";
import type { Route } from "../lib/types";
import { useGenerationMode } from "./ui";
import { ClickSparks, PixelBackdrop } from "./PixelWorld";

const NAV: { name: Route["name"]; label: string; icon: IconName }[] = [
  { name: "home", label: "Home", icon: "home" },
  { name: "explore", label: "New", icon: "plus" },
  { name: "saved", label: "Saved", icon: "bookmark" },
  { name: "history", label: "History", icon: "clock" },
  { name: "insights", label: "Insights", icon: "chart" },
];

function NavGlyph({ name, className = "" }: { name: IconName | "gear"; className?: string }) {
  const common = {
    viewBox: "0 0 24 24",
    className: `h-[18px] w-[18px] ${className}`,
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.8,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
  };
  if (name === "home")
    return (
      <svg {...common}>
        <path d="M4 11.5 12 4l8 7.5V20a1 1 0 0 1-1 1h-5v-6H10v6H5a1 1 0 0 1-1-1v-8.5Z" />
      </svg>
    );
  if (name === "plus")
    return (
      <svg {...common}>
        <path d="M12 5v14M5 12h14" />
      </svg>
    );
  if (name === "bookmark")
    return (
      <svg {...common}>
        <path d="M7 4h10a1 1 0 0 1 1 1v15l-6-3.5L6 20V5a1 1 0 0 1 1-1Z" />
      </svg>
    );
  if (name === "clock")
    return (
      <svg {...common}>
        <circle cx="12" cy="12" r="8" />
        <path d="M12 8v4.5l3 1.5" />
      </svg>
    );
  if (name === "chart")
    return (
      <svg {...common}>
        <path d="M5 19V10M12 19V5M19 19v-7" />
      </svg>
    );
  return (
    <svg {...common}>
      <circle cx="12" cy="12" r="3" />
      <path d="M12 3.5v2.2M12 18.3v2.2M4.8 6.8l1.6 1.6M17.6 15.6l1.6 1.6M3.5 12h2.2M18.3 12h2.2M4.8 17.2l1.6-1.6M17.6 8.4l1.6-1.6" />
    </svg>
  );
}

const SIDEBAR_KEY = "code-tinder:sidebar-collapsed";

function readSidebarCollapsed() {
  try {
    return localStorage.getItem(SIDEBAR_KEY) === "1";
  } catch {
    return false;
  }
}

function activeNav(route: Route): Route["name"] | null {
  if (route.name === "session" || route.name === "profile" || route.name === "settings")
    return null;
  if (route.name === "compare") return "saved";
  return route.name;
}

// Pixel heart sampled from the brand logo: o = outline, h = highlight, p = pink, s = shade.
const HEART = [
  "..ooo...ooo..",
  ".ohhpo.opppo.",
  "ohhpppopppppo",
  "ohpppppppppso",
  "opppppppppsso",
  ".oppppppppso.",
  "..opppppsso..",
  "...oppppso...",
  "....oppso....",
  ".....oso.....",
  "......o......",
];
const HEART_FILL: Record<string, string> = {
  o: "#8e1f45",
  h: "#ffa8c0",
  p: "#ff4f80",
  s: "#d92d62",
};

export function PixelHeart({ px = 3.4, className = "" }: { px?: number; className?: string }) {
  return (
    <svg
      width={13 * px}
      height={11 * px}
      viewBox="0 0 13 11"
      shapeRendering="crispEdges"
      aria-hidden
      className={className}
    >
      {HEART.flatMap((row, y) =>
        [...row].map((c, x) =>
          c === "." ? null : (
            <rect key={`${x}-${y}`} x={x} y={y} width="1.02" height="1.02" fill={HEART_FILL[c]} />
          ),
        ),
      )}
    </svg>
  );
}

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <div className="group flex items-center gap-3">
      <PixelHeart
        px={compact ? 2.6 : 2.8}
        className="transition-transform group-hover:scale-110 group-hover:animate-heartbeat"
      />
      <div
        className={`font-logo font-bold leading-[0.92] tracking-tight text-[#1d1848] ${compact ? "text-[19px]" : "text-[22px]"}`}
      >
        Code
        <br />
        Tinder
      </div>
    </div>
  );
}

function Sidebar({ collapsed, onToggle }: { collapsed: boolean; onToggle: () => void }) {
  const { state, go } = useStore();
  const current = activeNav(state.route);
  const settingsOn = state.route.name === "settings";
  const active = state.sessionOrder
    .map((id) => state.sessions[id])
    .find((s) => s?.status === "active" || s?.status === "paused");
  const toggle = onToggle;

  return (
    <aside
      className={`sticky top-0 z-20 hidden h-screen shrink-0 flex-col lg:flex ${collapsed ? "w-[92px] px-2.5 py-3" : "w-[188px] px-3 py-3"}`}
    >
      <div
        className={`flex min-h-[calc(100vh-1.5rem)] w-full flex-col rounded-[26px] border border-white/60 bg-white/45 py-4 shadow-[0_16px_36px_-24px_rgba(91,61,216,0.28)] backdrop-blur-xl ${
          collapsed ? "px-2" : "px-2.5"
        }`}
      >
        <div
          className={`mb-5 flex items-center ${collapsed ? "flex-col gap-3" : "justify-between gap-1"}`}
        >
          <button
            onClick={() => go({ name: "home" })}
            className={collapsed ? "" : "px-1.5 text-left"}
            aria-label="Code Tinder home"
          >
            {collapsed ? <PixelHeart px={2.4} /> : <Logo />}
          </button>
          <button
            type="button"
            onClick={toggle}
            className="grid h-7 w-7 place-items-center rounded-full bg-white/70 text-[#7b74a8] hover:text-violet"
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-expanded={!collapsed}
          >
            <svg
              viewBox="0 0 16 16"
              className={`h-3.5 w-3.5 ${collapsed ? "" : "rotate-180"}`}
              aria-hidden
            >
              <path
                d="M6 3.5 10.5 8 6 12.5"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
        </div>
        <nav className="flex w-full flex-col gap-0.5" aria-label="Main">
          {NAV.map((n) => {
            const on = current === n.name;
            return (
              <button
                key={n.name}
                onClick={() => go({ name: n.name } as Route)}
                aria-current={on ? "page" : undefined}
                title={n.label}
                aria-label={n.label}
                className={`flex h-10 items-center rounded-full text-[14px] font-bold transition ${
                  collapsed ? "w-full justify-center px-0" : "gap-2.5 px-3"
                } ${on ? "bg-[#7b5cf5] text-white shadow-[0_8px_16px_-10px_rgba(90,61,216,0.95)]" : "text-[#6d6794] hover:bg-white/50 hover:text-[#1d1848]"}`}
              >
                <NavGlyph name={n.icon} />
                {!collapsed && n.label}
              </button>
            );
          })}
        </nav>
        <div className="mt-auto flex w-full flex-col gap-2">
          {active && (
            <button
              onClick={() =>
                go({ name: "session", sessionId: active.id, stage: defaultStage(active) })
              }
              className={`flex w-full items-center rounded-2xl bg-white/55 text-left transition hover:-translate-y-0.5 ${collapsed ? "justify-center p-2" : "gap-2.5 px-2.5 py-2"}`}
              title={`${active.status === "paused" ? "Paused" : "Resume"} #${active.number}`}
            >
              <span className="grid h-8 w-8 place-items-center rounded-xl bg-[#fff4d2] text-[#e0a325]">
                <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden>
                  <path
                    d="M4 8.5V18a1.5 1.5 0 0 0 1.5 1.5h13A1.5 1.5 0 0 0 20 18V10a1.5 1.5 0 0 0-1.5-1.5H12L10 6.5H5.5A1.5 1.5 0 0 0 4 8.5Z"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinejoin="round"
                  />
                </svg>
              </span>
              {!collapsed && (
                <span className="min-w-0 flex-1">
                  <span className="block whitespace-nowrap text-[13px] font-black text-[#1d1848]">
                    {active.status === "paused" ? "Paused" : "Resume"} #{active.number}
                  </span>
                  <span className="block truncate text-[11px] text-[#9a93c0]">
                    Round {latestRound(active).index + 1}
                  </span>
                </span>
              )}
              {!collapsed && (
                <svg viewBox="0 0 16 16" className="h-3.5 w-3.5 text-[#9a93c0]" aria-hidden>
                  <path
                    d="M6 3.5 10.5 8 6 12.5"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              )}
            </button>
          )}
          <button
            onClick={() => go({ name: "settings" })}
            aria-current={settingsOn ? "page" : undefined}
            title="Settings"
            aria-label="Settings"
            className={`flex h-10 items-center rounded-full text-[14px] font-bold transition ${
              collapsed ? "w-full justify-center px-0" : "gap-2.5 px-3"
            } ${settingsOn ? "bg-[#7b5cf5] text-white shadow-[0_8px_16px_-10px_rgba(90,61,216,0.95)]" : "text-[#6d6794] hover:bg-white/50 hover:text-[#1d1848]"}`}
          >
            <NavGlyph name="gear" />
            {!collapsed && "Settings"}
          </button>
        </div>
      </div>
    </aside>
  );
}

function TopBar() {
  const { state, go } = useStore();
  const generation = useGenerationMode();
  return (
    <header className="sticky top-0 z-30 flex items-center gap-3 bg-white/55 px-4 py-3 backdrop-blur-md sm:px-6 lg:bg-transparent lg:px-5 lg:py-3 lg:backdrop-blur-none">
      <button onClick={() => go({ name: "home" })} className="lg:hidden" aria-label="Home">
        <Logo compact />
      </button>
      <div className="ml-auto flex items-center gap-2">
        <span
          className={`hidden items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-extrabold shadow-sm sm:flex ${generation.mode === "grok" ? "bg-white/80 text-violet-deep" : "bg-[#fff6dc] text-[#c4922a]"}`}
          title={
            generation.mode === "grok"
              ? "Implementations are generated by the configured LLM."
              : "No LLM API key is configured. Project generation needs a key. Pasted code can still be stored."
          }
        >
          <PixelIcon name={generation.mode === "grok" ? "sparkle" : "flask"} size={10} />{" "}
          {generation.mode === "grok" ? generation.label : "LLM REQUIRED"}
        </span>
        <button
          onClick={() => go({ name: "profile" })}
          className="grid h-9 w-9 place-items-center rounded-[12px] bg-white font-black text-[#7b5cf5] shadow-[0_8px_16px_-10px_rgba(90,61,216,0.35)]"
          aria-label="Profile"
        >
          {state.settings.name.slice(0, 1)}
        </button>
      </div>
    </header>
  );
}

function BottomNav() {
  const { state, go } = useStore();
  const current = activeNav(state.route);
  return (
    <nav
      className="fixed inset-x-3 bottom-3 z-40 grid grid-cols-6 rounded-3xl border border-white/60 bg-white/40 p-1.5 shadow-[0_12px_30px_-10px_rgba(91,61,216,0.4)] backdrop-blur-xl lg:hidden"
      aria-label="Main"
    >
      {[...NAV, { name: "settings" as const, label: "Settings", icon: "gear" as const }].map(
        (n) => {
          const on = n.name === "settings" ? state.route.name === "settings" : current === n.name;
          return (
            <button
              key={n.name}
              onClick={() => go({ name: n.name } as Route)}
              className={`flex flex-col items-center gap-1 rounded-2xl py-2 text-[10px] font-extrabold ${on ? "bg-violet text-white" : "text-ink-soft"}`}
            >
              <NavGlyph name={n.icon} />
              {n.label}
            </button>
          );
        },
      )}
    </nav>
  );
}

function Toasts() {
  const { state, dispatch } = useStore();
  useEffect(() => {
    if (!state.toasts.length) return;
    const t = setTimeout(() => dispatch({ type: "DISMISS", id: state.toasts[0].id }), 4500);
    return () => clearTimeout(t);
  }, [state.toasts, dispatch]);
  return (
    <div
      className="pointer-events-none fixed right-4 bottom-24 z-[60] flex w-[min(320px,calc(100vw-2rem))] flex-col gap-2 lg:bottom-6"
      aria-live="polite"
    >
      {state.toasts.slice(0, 2).map((t) => (
        <div
          key={t.id}
          className="pointer-events-auto animate-pop flex items-center gap-3 rounded-2xl border-2 border-sun/60 bg-white p-2.5 pr-3 shadow-[0_18px_40px_-14px_rgba(43,36,82,0.5)]"
        >
          <span
            className={`grid h-10 w-10 shrink-0 place-items-center rounded-[12px] ${t.kind === "achievement" ? "bg-sun text-white" : "bg-lav-100 text-violet"}`}
          >
            <PixelIcon name={t.kind === "achievement" ? "trophy" : "sparkle"} size={18} />
          </span>
          <div className="min-w-0 flex-1">
            {t.kind === "achievement" && (
              <div className="text-[11px] font-extrabold tracking-wide text-sun-deep">UNLOCKED</div>
            )}
            <div className="truncate text-sm font-black">{t.title}</div>
          </div>
          <button
            onClick={() => dispatch({ type: "DISMISS", id: t.id })}
            className="text-ink-faint hover:text-ink"
            aria-label="Dismiss"
          >
            <PixelIcon name="x" size={9} />
          </button>
        </div>
      ))}
    </div>
  );
}

export default function Layout({ children }: { children: ReactNode }) {
  const { state } = useStore();
  const [collapsed, setCollapsed] = useState(readSidebarCollapsed);
  const [desktop, setDesktop] = useState(
    () => typeof window !== "undefined" && window.matchMedia("(min-width: 1024px)").matches,
  );
  useEffect(() => {
    const media = window.matchMedia("(min-width: 1024px)");
    const sync = () => setDesktop(media.matches);
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, []);
  const toggle = () => {
    setCollapsed((value) => {
      const next = !value;
      try {
        localStorage.setItem(SIDEBAR_KEY, next ? "1" : "0");
      } catch {
        /* ignore quota / private mode */
      }
      window.dispatchEvent(new Event("ct-sidebar"));
      return next;
    });
  };
  useEffect(() => {
    const onCollapse = () => setCollapsed(true);
    window.addEventListener("ct-collapse-sidebar", onCollapse);
    return () => window.removeEventListener("ct-collapse-sidebar", onCollapse);
  }, []);
  const exactHome = state.route.name === "home" && desktop && !collapsed;

  if (exactHome) {
    return (
      <div className="relative min-h-screen">
        {children}
        <Toasts />
        <ClickSparks />
      </div>
    );
  }

  return (
    <div className="relative flex min-h-screen">
      <PixelBackdrop />
      <Sidebar collapsed={collapsed} onToggle={toggle} />
      <div className="relative z-10 flex min-w-0 flex-1 flex-col">
        <TopBar />
        <main className="flex-1 px-4 pb-36 sm:px-6 lg:px-5 lg:pb-6">{children}</main>
      </div>
      <BottomNav />
      <Toasts />
      <ClickSparks />
    </div>
  );
}
