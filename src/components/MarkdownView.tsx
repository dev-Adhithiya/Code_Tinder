import { useMemo } from "react";
import { renderMarkdownHtml } from "../lib/preview";

/** Renders GitHub-style markdown safely using the escaped markdown renderer in lib/preview.ts. */
export default function MarkdownView({
  markdown,
  className = "",
}: {
  markdown: string;
  className?: string;
}) {
  const html = useMemo(() => renderMarkdownHtml(markdown), [markdown]);
  return (
    <div
      className={`readme-view mt-4 rounded-[20px] border border-[#e3dff7] bg-white/90 px-5 py-4 text-sm leading-6 text-[#1f2328] ${className}`}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
