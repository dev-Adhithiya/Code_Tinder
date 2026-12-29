// Decorative pixel-art scenery: sun, clouds, voxel ground, and click sparks.
import { useEffect, useState } from "react";
import type { Topic } from "./Mascot";
import RefMascot from "./RefMascot";

const CLOUD_A = [
  "...........hhhhhh................",
  "........hhhwwwwwwwhh.............",
  "......hhwwwwwwwwwwwwwhh..........",
  "....hhwwwwwwwwwwwwwwwwwwhh.......",
  "...hwwwwwwwwwwwwwwwwwwwwwwh......",
  "..hwwwwwwwwwwwwwwwwwwwwwwwwh.....",
  ".hwwwwwwwwwwwwwwwwwwwwwwwwwwh....",
  "hwwwwwwwwwwwwwwwwwwwwwwwwwwwwh...",
  ".lwwwwwwwwwwwwwwwwwwwwwwwwwwll...",
  "..lllllllllllllllllllllllllll....",
  "...sssssssssssssssssssssssss.....",
  "....sssssssssssssssssssssss......",
];
const CLOUD_B = [
  "......hhhhhh............",
  "....hhwwwwwwhh..........",
  "...hwwwwwwwwwwhh........",
  "..hwwwwwwwwwwwwwhh......",
  ".hwwwwwwwwwwwwwwwwh.....",
  "hwwwwwwwwwwwwwwwwwwh....",
  ".lwwwwwwwwwwwwwwwwll....",
  "..llllllllllllllllll....",
  "...ssssssssssssssss.....",
];
const CLOUD_C = [
  ".........hhhhh................",
  "......hhhwwwwwhh....hhhh......",
  "....hhwwwwwwwwwwhhhhwwwwhh....",
  "...hwwwwwwwwwwwwwwwwwwwwwwh...",
  "..hwwwwwwwwwwwwwwwwwwwwwwwwh..",
  ".hwwwwwwwwwwwwwwwwwwwwwwwwwwh.",
  "hwwwwwwwwwwwwwwwwwwwwwwwwwwwwh",
  ".lwwwwwwwwwwwwwwwwwwwwwwwwwwl.",
  "..llllllllllllllllllllllllll..",
  "...ssssssssssssssssssssssss...",
];
const TONES = {
  lav: { w: "#ffffff", l: "#f1ecff", s: "#dcd2fb", h: "#ffffff" },
  pink: { w: "#fff6fa", l: "#ffe3ee", s: "#ffc6da", h: "#ffffff" },
  sky: { w: "#f7fcff", l: "#e3f3ff", s: "#c7e4fb", h: "#ffffff" },
};

const SUN = [
  "..........yy..........",
  ".....y....yy....y.....",
  "......y..yyyy..y......",
  ".......yyyyyyyy.......",
  "...y..yyyyyyyyyy..y...",
  "......yyhhhhhhyy......",
  ".yyyyyyyyhhhhhhyyyyyy.",
  "yyyyyyyyyhhhhhhyyyyyyy",
  ".yyyyyyyyyyyyyyyyyyyy.",
  "......yyyyyyyyyy......",
  "...y..yyyyyyyyyy..y...",
  ".......yyyyyyyy.......",
  "......y..yyyy..y......",
  ".....y....yy....y.....",
  "..........yy..........",
];
const SUN_FILL: Record<string, string> = { y: "#ffc93d", h: "#fff3cf" };

function PixelMap({
  rows,
  fills,
  px,
  className = "",
  style,
}: {
  rows: string[];
  fills: Record<string, string>;
  px: number;
  className?: string;
  style?: React.CSSProperties;
}) {
  const w = rows[0].length;
  const h = rows.length;
  return (
    <svg
      width={w * px}
      height={h * px}
      viewBox={`0 0 ${w} ${h}`}
      shapeRendering="crispEdges"
      className={`pointer-events-none ${className}`}
      style={style}
      aria-hidden
    >
      {rows.flatMap((row, y) =>
        [...row].map((cell, x) =>
          cell === "." ? null : (
            <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" fill={fills[cell]} />
          ),
        ),
      )}
    </svg>
  );
}

export function PixelCloud({
  shape = "a",
  tone = "lav",
  px = 6,
  className = "",
  style,
}: {
  shape?: "a" | "b" | "c";
  tone?: keyof typeof TONES;
  px?: number;
  className?: string;
  style?: React.CSSProperties;
}) {
  const rows = shape === "a" ? CLOUD_A : shape === "c" ? CLOUD_C : CLOUD_B;
  return <PixelMap rows={rows} fills={TONES[tone]} px={px} className={className} style={style} />;
}

export function PixelSun({ px = 6, className = "" }: { px?: number; className?: string }) {
  return <PixelMap rows={SUN} fills={SUN_FILL} px={px} className={className} />;
}

type Weather = "calm" | "sparkle" | "rainbow" | "star" | "drizzle";

const SPARKLES = [
  { x: "12%", y: "18%", c: "#ffc93d" },
  { x: "84%", y: "14%", c: "#b9a6ff" },
  { x: "70%", y: "72%", c: "#7fd6ff" },
  { x: "36%", y: "9%", c: "#ff9fbd" },
  { x: "91%", y: "48%", c: "#ffc93d" },
  { x: "24%", y: "56%", c: "#b9a6ff" },
  { x: "54%", y: "28%", c: "#7fd6ff" },
  { x: "8%", y: "74%", c: "#ff9fbd" },
];

function SoftCloud({ className = "", width = 180 }: { className?: string; width?: number }) {
  return (
    <svg viewBox="0 0 180 78" width={width} height={width * 0.43} className={className} aria-hidden>
      <ellipse cx="48" cy="48" rx="34" ry="22" fill="#ffffff" />
      <ellipse cx="86" cy="36" rx="40" ry="28" fill="#ffffff" />
      <ellipse cx="128" cy="48" rx="36" ry="22" fill="#f7f2ff" />
      <ellipse cx="78" cy="56" rx="58" ry="16" fill="#ffffff" />
      <ellipse cx="92" cy="30" rx="22" ry="14" fill="#ffffff" opacity="0.9" />
    </svg>
  );
}

function SoftSun({ compact = false }: { compact?: boolean }) {
  const size = compact ? 52 : 168;
  return (
    <svg viewBox="0 0 168 168" width={size} height={size} aria-hidden>
      <defs>
        <radialGradient id="sun-glow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#fff8d8" />
          <stop offset="62%" stopColor="#ffe7a8" stopOpacity="0.55" />
          <stop offset="100%" stopColor="#ffd98a" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="sun-body" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fffbe8" />
          <stop offset="55%" stopColor="#fff3c4" />
          <stop offset="100%" stopColor="#ffe7a0" />
        </linearGradient>
        <clipPath id="sun-clip">
          <circle cx="84" cy="84" r="52" />
        </clipPath>
      </defs>
      <circle cx="84" cy="84" r="80" fill="url(#sun-glow)" />
      <circle cx="84" cy="84" r="52" fill="url(#sun-body)" />
      <g clipPath="url(#sun-clip)">
        <rect x="24" y="78" width="120" height="3" fill="#fff" opacity="0.7" />
        <rect x="24" y="88" width="120" height="3" fill="#fff6d2" opacity="0.85" />
        <rect x="24" y="98" width="120" height="2.5" fill="#f3d48a" opacity="0.45" />
      </g>
    </svg>
  );
}

const SOFT_CLOUDS = [
  { top: "4%", width: 150, dur: 96, delay: -20, layer: "far" as const },
  { top: "38%", width: 132, dur: 120, delay: -64, layer: "mid" as const },
  { top: "52%", width: 150, dur: 140, delay: -30, layer: "near" as const },
  { top: "8%", width: 110, dur: 160, delay: -100, layer: "far" as const },
  { top: "68%", width: 190, dur: 128, delay: -70, layer: "mid" as const },
];

/** Fixed sky matched to the home reference: pale sun, soft clouds, and a cloud bank. */
export function PixelBackdrop() {
  const [compact, setCompact] = useState(false);

  useEffect(() => {
    const media = window.matchMedia("(max-width: 1023px)");
    const sync = () => setCompact(media.matches);
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, []);

  return (
    <div className="sky-stage pointer-events-none fixed inset-0 z-0 overflow-hidden" aria-hidden>
      <div className="sky-wash" />
      <div className="sky-sun">
        <SoftSun compact={compact} />
      </div>
      <div className="sky-cloud sky-cloud-a absolute top-[7%] left-[46%] opacity-95">
        <SoftCloud width={compact ? 90 : 150} />
      </div>
      <div className="sky-cloud sky-cloud-b absolute top-[18%] left-[16%] opacity-90">
        <SoftCloud width={compact ? 100 : 170} />
      </div>
      <div className="sky-cloud sky-cloud-c absolute top-[22%] right-[1%] z-[1]">
        <SoftCloud width={compact ? 130 : 230} />
      </div>
      <div className="sky-cloud sky-cloud-d absolute top-[34%] right-[8%] opacity-90">
        <SoftCloud width={compact ? 80 : 140} />
      </div>
      {[
        ["18%", "12%", "0s"],
        ["72%", "8%", "0.6s"],
        ["88%", "16%", "1.2s"],
        ["62%", "28%", "1.8s"],
        ["40%", "6%", "0.3s"],
      ].map(([left, top, delay]) => (
        <span
          key={`${left}-${top}`}
          className="sky-spark absolute h-1.5 w-1.5 rounded-full bg-white/80"
          style={{ left, top, animationDelay: delay }}
        />
      ))}
      <div className="absolute inset-x-0 bottom-0 h-40">
        <div className="sky-cloud sky-cloud-bank absolute -bottom-3 -left-10">
          <SoftCloud width={compact ? 200 : 320} />
        </div>
        <div className="sky-cloud sky-cloud-bank-slow absolute -bottom-8 left-[18%]">
          <SoftCloud width={compact ? 190 : 300} />
        </div>
        <div className="sky-cloud sky-cloud-bank absolute -bottom-2 left-[40%]">
          <SoftCloud width={compact ? 200 : 330} />
        </div>
        <div className="sky-cloud sky-cloud-bank-slow absolute -bottom-7 right-[12%]">
          <SoftCloud width={compact ? 190 : 310} />
        </div>
        <div className="sky-cloud sky-cloud-bank absolute -right-12 -bottom-3">
          <SoftCloud width={compact ? 180 : 280} />
        </div>
      </div>
    </div>
  );
}

/** A strip of voxel grass + dirt that tiles horizontally. */
export function PixelGround({ className = "" }: { className?: string }) {
  const base = [2, 3, 3, 2, 2, 3, 4, 3, 2, 2, 3, 3, 2, 3, 4, 4, 3, 2, 2, 3, 2, 2, 3, 3];
  const heights = [...base, ...base.slice().reverse(), ...base];
  return (
    <svg
      viewBox={`0 0 ${heights.length} 6`}
      preserveAspectRatio="none"
      className={`pointer-events-none ${className}`}
      shapeRendering="crispEdges"
      aria-hidden
    >
      {heights.map((h, x) => (
        <g key={x}>
          <rect x={x} y={6 - h} width="1.02" height="1" fill={x % 3 ? "#7fdc78" : "#98ea86"} />
          <rect x={x} y={7 - h} width="1.02" height="0.5" fill="#5bbd5d" />
          <rect x={x} y={7.5 - h} width="1.02" height={h} fill={x % 2 ? "#d4a07a" : "#c69068"} />
        </g>
      ))}
    </svg>
  );
}

/** Reference pixel robot on its cloud, used on the working pages. */
export function MascotScene({
  height = 190,
  size = 120,
  topics,
  className = "",
}: {
  height?: number;
  size?: number;
  walkRange?: number;
  topics?: Topic[];
  className?: string;
}) {
  return (
    <div
      className={`relative flex items-end justify-center ${className}`}
      style={{ minHeight: height }}
    >
      <RefMascot size={size} topics={topics} />
    </div>
  );
}

/** Tiny pixel burst wherever a button is pressed. */
export function ClickSparks() {
  const [sparks, setSparks] = useState<{ id: number; x: number; y: number }[]>([]);
  useEffect(() => {
    let id = 0;
    const onDown = (e: PointerEvent) => {
      if (!(e.target as HTMLElement).closest("button")) return;
      const s = { id: id++, x: e.clientX, y: e.clientY };
      setSparks((xs) => [...xs.slice(-6), s]);
      setTimeout(() => setSparks((xs) => xs.filter((x) => x !== s)), 600);
    };
    window.addEventListener("pointerdown", onDown);
    return () => window.removeEventListener("pointerdown", onDown);
  }, []);
  const colors = ["#ff4f80", "#ffc93d", "#7b5cf5", "#3fcf98", "#5fb4f2", "#ff4f80"];
  return (
    <div className="pointer-events-none fixed inset-0 z-[70]" aria-hidden>
      {sparks.map((s) =>
        colors.map((c, i) => {
          const a = (i / colors.length) * Math.PI * 2;
          return (
            <span
              key={`${s.id}-${i}`}
              className="absolute h-1.5 w-1.5 animate-spark"
              style={{
                left: s.x,
                top: s.y,
                background: c,
                ["--dx" as string]: `${Math.cos(a) * 26}px`,
                ["--dy" as string]: `${Math.sin(a) * 26}px`,
              }}
            />
          );
        }),
      )}
    </div>
  );
}
