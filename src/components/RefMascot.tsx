import { useState } from "react";
import mascotRef from "../assets/home/mascot-ref.png";
import type { Topic } from "./Mascot";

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
  const [open, setOpen] = useState<string | null>(null);
  const topic = topics?.find((item) => item.label === open);
  return (
    <div className={`flex flex-col items-center ${className}`}>
      <img
        src={mascotRef}
        alt=""
        className="object-contain"
        style={{ width: size * 1.35, height: size * 1.5 }}
      />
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
