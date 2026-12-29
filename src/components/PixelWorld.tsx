// Mascot scene and click sparks used on the working pages.
import { useEffect, useState } from "react";
import RefMascot, { type Topic } from "./RefMascot";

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
