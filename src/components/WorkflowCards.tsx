import type { ReactNode } from "react";
import type { Workflow } from "../lib/types";

export default function WorkflowCards({ onPick }: { onPick: (w: Workflow) => void }) {
  return (
    <div className="home-cards grid gap-3 md:grid-cols-3 md:gap-[13px]">
      <Card
        onClick={() => onPick("project")}
        className="home-card-project"
        icon={<FolderIcon />}
        iconClass="text-[#7c4dff]"
        title="New project"
        body="Describe an idea. Generation needs an LLM API key."
        action="Start building"
        actionClass="text-[#6d4dff]"
        art={<ProjectArt />}
      />
      <Card
        onClick={() => onPick("pr")}
        className="home-card-issue"
        icon={<IssueIcon />}
        iconClass="text-[#0f9aa8]"
        title="Fix an issue"
        body="Connect GitHub, GitLab, or Bitbucket and pick a real issue."
        action="Pick an issue"
        actionClass="text-[#0f8f9c]"
        art={<IssueArt />}
      />
      <Card
        onClick={() => onPick("code")}
        className="home-card-code"
        icon={<CodeIcon />}
        iconClass="text-[#f08a2a]"
        title="Explore code"
        body="Paste existing code. Run it on Sprite. Alternatives need an LLM API key."
        action="Paste code"
        actionClass="text-[#ef8a32]"
        art={<CodeArt />}
      />
    </div>
  );
}

function Card({
  onClick,
  className,
  icon,
  iconClass,
  title,
  body,
  action,
  actionClass,
  art,
}: {
  onClick: () => void;
  className: string;
  icon: ReactNode;
  iconClass: string;
  title: string;
  body: string;
  action: string;
  actionClass: string;
  art: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`home-card group relative min-h-[246px] overflow-hidden rounded-[26px] px-[18px] pt-[18px] pb-[16px] text-left text-white transition duration-200 hover:-translate-y-1 hover:brightness-105 ${className}`}
    >
      {art}
      <span
        className={`relative z-10 grid h-[42px] w-[42px] place-items-center rounded-[13px] bg-white shadow-[0_8px_14px_-10px_rgba(40,30,80,0.5)] ${iconClass}`}
      >
        {icon}
      </span>
      <h3 className="relative z-10 mt-[14px] text-[22px] leading-none font-black tracking-tight">{title}</h3>
      <p className="relative z-10 mt-[8px] max-w-[196px] text-[12.5px] leading-[1.35] font-semibold text-white/95">
        {body}
      </p>
      <span
        className={`relative z-10 mt-[18px] inline-flex items-center gap-1.5 rounded-full bg-white px-[14px] py-[7px] text-[13px] font-extrabold shadow-[0_8px_14px_-12px_rgba(40,20,70,0.45)] ${actionClass}`}
      >
        {action}
        <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" aria-hidden>
          <path
            d="M3 8h9M8.5 4.5 12 8l-3.5 3.5"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
    </button>
  );
}

function FolderIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" aria-hidden>
      <path
        d="M4 8.5V18a1.5 1.5 0 0 0 1.5 1.5h13A1.5 1.5 0 0 0 20 18V10a1.5 1.5 0 0 0-1.5-1.5H12L10 6.5H5.5A1.5 1.5 0 0 0 4 8.5Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function IssueIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" aria-hidden>
      <path
        d="M8 19V5M8 5 5.2 7.8M8 5l2.8 2.8M16 5v14M16 19l-2.8-2.8M16 19l2.8-2.8"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function CodeIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" aria-hidden>
      <path
        d="m9 8-4 4 4 4M15 8l4 4-4 4M13 7l-2 10"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function ProjectArt() {
  return (
    <svg
      viewBox="0 0 240 150"
      className="pointer-events-none absolute right-[-6px] bottom-[-4px] h-[148px] w-[230px]"
      aria-hidden
    >
      <ellipse cx="168" cy="128" rx="78" ry="28" fill="#ffd4f2" />
      <ellipse cx="128" cy="132" rx="52" ry="22" fill="#ffc6ee" />
      <ellipse cx="198" cy="118" rx="46" ry="26" fill="#ffe4f7" />
      <ellipse cx="150" cy="108" rx="40" ry="24" fill="#fff0fb" />
      <ellipse cx="196" cy="100" rx="34" ry="20" fill="#ffffff" />
      <ellipse cx="118" cy="118" rx="28" ry="16" fill="#ffe9f8" />
      <circle cx="176" cy="62" r="2.1" fill="#fff" opacity="0.95" />
      <circle cx="198" cy="78" r="1.5" fill="#fff" opacity="0.85" />
      <circle cx="154" cy="74" r="1.3" fill="#fff" opacity="0.8" />
      <path d="M186 48h3.2v3.2H192.4v3.2h-3.2v3.2H186v-3.2h-3.2V51.2H186z" fill="#fff" />
      <path d="M208 70h2.2v2.2H212.4v2.2h-2.2v2.2H208v-2.2h-2.2V72.2H208z" fill="#fff" opacity="0.9" />
    </svg>
  );
}

function IssueArt() {
  return (
    <svg
      viewBox="0 0 240 150"
      className="pointer-events-none absolute right-[-4px] bottom-[-2px] h-[150px] w-[220px]"
      aria-hidden
    >
      <path d="M18 148 78 78l24 26 20-18 42 62H18Z" fill="#1b6fbe" />
      <path d="M78 78 96 104 78 98 62 110Z" fill="#f4fbff" />
      <path d="M86 148 154 42l62 106H86Z" fill="#185aa8" />
      <path d="M154 42 178 82l-18-8-16 12Z" fill="#ffffff" />
      <path d="M168 78 186 104l-14-5-12 9Z" fill="#e8f6ff" />
      <ellipse cx="92" cy="140" rx="46" ry="14" fill="#7fd4f2" />
      <ellipse cx="168" cy="142" rx="52" ry="13" fill="#9ae0f6" />
      <ellipse cx="128" cy="146" rx="70" ry="10" fill="#b7ebfa" />
      <circle cx="196" cy="36" r="1.8" fill="#fff" />
      <circle cx="214" cy="54" r="1.4" fill="#fff" opacity="0.85" />
      <path d="M204 28h2.4v2.4H208.8v2.4h-2.4v2.4H204v-2.4h-2.4V30.4H204z" fill="#fff" />
    </svg>
  );
}

function CodeArt() {
  return (
    <svg
      viewBox="0 0 220 160"
      className="pointer-events-none absolute right-[-2px] bottom-[-4px] h-[156px] w-[196px]"
      aria-hidden
    >
      <ellipse cx="78" cy="146" rx="62" ry="18" fill="#ffe7b0" />
      <ellipse cx="128" cy="142" rx="54" ry="20" fill="#fff3d0" />
      <ellipse cx="168" cy="148" rx="40" ry="16" fill="#fff8e4" />
      <ellipse cx="108" cy="132" rx="36" ry="16" fill="#fffdf6" />
      <path d="M132 92c0 18-2 32-7 44h30c-5-12-7-26-7-44Z" fill="#ffe08a" opacity="0.95" />
      <path d="M138 100c0 14-1 24-4 34h16c-3-10-4-20-4-34Z" fill="#fff4c2" />
      <path d="M146 22c9 12 14 28 14 46h-28c0-18 5-34 14-46Z" fill="#f7f8ff" />
      <path d="M146 22c-2-9 3-14 7-9 2 5 0 9-7 9Z" fill="#ff5d6c" />
      <rect x="139" y="42" width="14" height="14" rx="3.5" fill="#7ec8ff" />
      <rect x="142.5" y="45.5" width="7" height="7" rx="1.4" fill="#f4fbff" />
      <path d="M132 60 118 86h18Z" fill="#ff6b6b" />
      <path d="M160 60 174 86h-18Z" fill="#ff6b6b" />
      <path d="M136 68h20v9h-20Z" fill="#ff8a3d" />
      <circle cx="188" cy="48" r="1.6" fill="#fff" />
      <path d="M176 36h2.4v2.4H180.8v2.4h-2.4v2.4H176v-2.4h-2.4V38.4H176z" fill="#fff" />
    </svg>
  );
}
