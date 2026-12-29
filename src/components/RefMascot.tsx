import { useState } from "react";
import { useOptionalStore } from "../state/store";
import HomeMascot from "./HomeMascot";

export type Pose = "idle" | "wave" | "think" | "explain" | "cheer" | "laptop" | "coffee" | "walk";
export interface Topic {
  label: string;
  answer: string;
  pose?: Pose;
}

export default function RefMascot({
  size = 120,
  message,
  topics,
  className = "",
}: {
  size?: number;
  message?: string;
  topics?: Topic[];
  className?: string;
  mood?: string;
  pose?: string;
  bubble?: string;
  reaction?: string | null;
  lean?: number;
  greet?: boolean;
}) {
  const store = useOptionalStore();
  const [open, setOpen] = useState<string | null>(null);
  const topic = topics?.find((item) => item.label === open);
  if (store && !store.state.settings.mascot) return null;
  return (
    <div className={`flex flex-col items-center ${className}`}>
      <HomeMascot size={size} />
      {message && (
        <p className="mt-1 max-w-xs text-center text-sm font-semibold text-[#5d5689]">{message}</p>
      )}
      {topics && topics.length > 0 && (
        <div className="mt-2 flex max-w-md flex-wrap justify-center gap-2">
          {topics.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={() => setOpen((current) => (current === item.label ? null : item.label))}
              className="rounded-full bg-white/80 px-3 py-1.5 text-[13px] font-extrabold text-[#6d6794] hover:bg-white hover:text-[#1d1848]"
            >
              {item.label}
            </button>
          ))}
        </div>
      )}
      {topic && (
        <p className="mt-2 max-w-md text-center text-sm font-semibold text-[#5d5689]">
          {topic.answer}
        </p>
      )}
    </div>
  );
}
