import type { TestCase } from "../lib/types";
import PixelIcon from "./PixelIcon";

const statusStyle: Record<TestCase["status"], { label: string; cls: string }> = {
  pass: { label: "PASS", cls: "bg-mint-soft text-mint-deep" },
  fail: { label: "FAIL", cls: "bg-pink-soft text-pink-deep" },
  error: { label: "ERROR", cls: "bg-pink-soft text-pink-deep" },
  timeout: { label: "TIMEOUT", cls: "bg-sun-soft text-sun-deep" },
};

export default function TestTable({
  tests,
  onlyProblems = false,
}: {
  tests: TestCase[];
  onlyProblems?: boolean;
}) {
  const list = onlyProblems ? tests.filter((t) => t.status !== "pass") : tests;
  return (
    <div className="space-y-1.5">
      {list.map((t) => {
        const s = statusStyle[t.status];
        const bad = t.status !== "pass";
        return (
          <div
            key={t.name}
            className={`rounded-2xl px-3 py-2 ${bad ? "bg-white ring-2 ring-pink/25" : "bg-white/60"}`}
          >
            <div className="flex items-center gap-2 text-sm">
              <span
                className={`w-[62px] shrink-0 rounded-full py-0.5 text-center text-[11px] font-extrabold ${s.cls}`}
              >
                {s.label}
              </span>
              <span className="min-w-0 flex-1 truncate font-bold">{t.name}</span>
              <span className="hidden font-mono text-[11px] text-ink-faint sm:inline">
                {t.kind}
              </span>
            </div>
            {bad && (
              <div className="mt-2 grid gap-1.5 font-mono text-xs sm:grid-cols-3">
                <Field label="Input" value={t.input} />
                <Field label="Expected" value={t.expected} tone="mint" />
                <Field label="Actual" value={t.actual ?? "—"} tone="pink" />
                {t.error && (
                  <div className="flex min-w-0 items-start gap-2 overflow-x-auto rounded-xl bg-code px-3 py-2 text-[#ff9fbd] sm:col-span-3">
                    <PixelIcon name="warn" size={12} className="mt-0.5 shrink-0 text-sun" />
                    <span className="min-w-0 break-all whitespace-pre-wrap">{t.error}</span>
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

function Field({ label, value, tone }: { label: string; value: string; tone?: "mint" | "pink" }) {
  return (
    <div className="rounded-xl bg-lav-100 px-2.5 py-1.5">
      <div className="font-sans text-[10px] font-extrabold uppercase tracking-wider text-ink-faint">
        {label}
      </div>
      <div
        className={`break-all ${tone === "mint" ? "text-mint-deep" : tone === "pink" ? "text-pink-deep" : "text-ink"}`}
      >
        {value}
      </div>
    </div>
  );
}
