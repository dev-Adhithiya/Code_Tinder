import { isMarkdownDocument, previewDocument } from "../lib/preview";

export default function UiPreview({
  code,
  filename,
  lang,
  className = "",
}: {
  code: string;
  filename?: string;
  lang?: string;
  className?: string;
}) {
  const markdown = isMarkdownDocument(code, filename, lang);
  const html = previewDocument(code, filename, lang);
  return (
    <section className={`rounded-[24px] bg-white/80 p-4 ${className}`}>
      <div className="mb-3 flex items-center justify-between gap-3">
        <h3 className="font-black">{markdown ? "README Preview" : "Preview"}</h3>
        <span className="font-mono text-xs text-ink-faint">{filename || "implementation"}</span>
      </div>
      {html ? (
        <iframe
          title={`Preview of ${filename || "implementation"}`}
          sandbox={markdown ? "allow-popups allow-popups-to-escape-sandbox" : "allow-scripts"}
          srcDoc={html}
          className="h-[320px] w-full rounded-[18px] bg-white"
        />
      ) : (
        <pre className="scrollbar-soft max-h-[320px] overflow-auto rounded-[18px] bg-[#1b1733] p-4 font-mono text-xs leading-5 text-[#ece9ff]">
          {code}
        </pre>
      )}
      <p className="mt-2 text-xs font-bold text-ink-soft">
        {markdown
          ? "Rendered README preview."
          : html
            ? "Rendered UI preview for this sample."
            : "Project code preview. This sample is source, not a web page."}
      </p>
    </section>
  );
}
