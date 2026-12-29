// Decorative pixel-art scenery: sun, clouds, voxel ground, and click sparks.
import { useEffect, useState } from "react";
import RefMascot, { type Topic } from "./RefMascot";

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
