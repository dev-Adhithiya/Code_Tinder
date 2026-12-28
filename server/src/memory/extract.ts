import type { Candidate } from "../../../src/lib/types.ts";
import type { MemoryOutcome, MemoryPolarity, TasteSignals } from "./types.ts";

const STYLE_PATTERNS: Array<{ trait: string; re: RegExp }> = [
  { trait: "readable", re: /\b(readable|clarity|clear names?|descriptive)\b/i },
  { trait: "minimal", re: /\b(minimal|tiny|small|simple)\b/i },
  { trait: "concise", re: /\b(concise|compact|short)\b/i },
  { trait: "modular", re: /\b(modular|module|component|helper|extract)\b/i },
  { trait: "defensive", re: /\b(defensive|guard|validate|validation|sanitize)\b/i },
  { trait: "accessible", re: /\b(accessible|a11y|aria-|wcag)\b/i },
  { trait: "typed", re: /\b(typed|typescript|interface |type )\b/i },
  { trait: "functional", re: /\b(functional|immutable|pure|map\(|filter\(|reduce\()\b/i },
  { trait: "verbose", re: /\b(verbose|boilerplate|ceremony)\b/i },
  { trait: "animated", re: /\b(animated|animation|motion)\b/i },
];

function count(re: RegExp, text: string) {
  return (text.match(re) || []).length;
}

function lineStats(code: string) {
  const lines = code.split("\n");
  const nonempty = lines.filter((line) => line.trim()).length;
  const comments = lines.filter((line) => /^\s*(\/\/|#|\/\*|\*)/.test(line)).length;
  const functions = count(/\b(function|def |fn |=>)\b/g, code);
  const classes = count(/\b(class |interface )\b/g, code);
  const tries = count(/\b(try|catch|except|rescue)\b/g, code);
  const throws = count(/\b(throw |raise |panic!)\b/g, code);
  const guards = count(/\b(if\s*\(.*(?:null|undefined|NaN|!)|guard |return early)\b/gi, code);
  const nesting = Math.max(
    0,
    ...lines.map((line) => Math.floor((line.match(/^\s*/)?.[0].length || 0) / 2)),
  );
  const avgLen = nonempty ? lines.reduce((sum, line) => sum + line.trim().length, 0) / nonempty : 0;
  return { nonempty, comments, functions, classes, tries, throws, guards, nesting, avgLen };
}

export function extractTasteSignals(input: {
  title?: string;
  summary?: string;
  code?: string;
  language?: string | null;
  tags?: string[];
  family?: string;
}): TasteSignals {
  const code = input.code || "";
  const blob = [input.title, input.summary, input.family, ...(input.tags || []), code]
    .filter(Boolean)
    .join("\n");
  const stats = lineStats(code);
  const tags = [...new Set((input.tags || []).map((tag) => tag.trim()).filter(Boolean))].slice(
    0,
    8,
  );
  const style = STYLE_PATTERNS.filter((item) => item.re.test(blob)).map((item) => item.trait);

  const modularity =
    stats.functions >= 3 || stats.classes >= 1 || (/\bexport\b/.test(code) && stats.functions >= 2)
      ? "modular"
      : stats.nonempty > 80
        ? "monolithic"
        : "compact";
  const readability =
    stats.comments >= 2 || stats.avgLen < 72 || style.includes("readable")
      ? "readable"
      : stats.avgLen > 110
        ? "terse"
        : "plain";
  const errorHandling =
    stats.tries + stats.throws + stats.guards >= 1 || style.includes("defensive")
      ? "explicit"
      : "missing";
  const complexity = stats.nesting >= 5 || stats.nonempty > 120 ? "complex" : "simple";
  const paradigm =
    style.includes("functional") || count(/\b(map|filter|reduce)\(/g, code) >= 2
      ? "functional"
      : stats.classes >= 1
        ? "oop"
        : "imperative";

  const traits = [
    ...style,
    modularity,
    readability,
    errorHandling === "explicit" ? "error-handling" : "no-error-handling",
    complexity,
    paradigm,
    ...tags.map((tag) => tag.toLowerCase()),
  ];

  return {
    style,
    modularity,
    readability,
    errorHandling,
    complexity,
    paradigm,
    language: (input.language || "").toLowerCase(),
    tags,
    traits: [...new Set(traits.map((trait) => trait.toLowerCase()))].slice(0, 16),
  };
}

export function polarityFor(outcome: MemoryOutcome): MemoryPolarity {
  if (outcome === "like" || outcome === "save" || outcome === "SURVIVED" || outcome === "pr")
    return "positive";
  if (outcome === "reject" || outcome === "BROKE") return "negative";
  return "neutral";
}

export function outcomeWeight(outcome: MemoryOutcome): number {
  if (outcome === "like" || outcome === "SURVIVED" || outcome === "pr") return 1;
  if (outcome === "save") return 0.85;
  if (outcome === "reject" || outcome === "BROKE") return 1;
  if (outcome === "UNCLEAR") return 0.25;
  return 0.15;
}

export function recencyWeight(iso: string, now = Date.now()): number {
  const ageMs = Math.max(0, now - new Date(iso).getTime());
  const days = ageMs / 86_400_000;
  return 1 / (1 + days / 21);
}

export function candidateText(
  candidate: Pick<
    Candidate,
    "title" | "summary" | "difference" | "family" | "code" | "tags" | "strengths" | "tradeoffs"
  >,
) {
  return [
    candidate.title,
    candidate.family,
    candidate.summary,
    candidate.difference,
    ...(candidate.tags || []),
    ...(candidate.strengths || []),
    ...(candidate.tradeoffs || []),
    candidate.code.slice(0, 6000),
  ]
    .filter(Boolean)
    .join("\n");
}

export function summarizeSignals(signals: TasteSignals): string {
  return [
    signals.language && `language ${signals.language}`,
    `${signals.modularity} structure`,
    `${signals.readability} readability`,
    signals.errorHandling === "explicit" ? "explicit error handling" : "light error handling",
    `${signals.complexity} complexity`,
    `${signals.paradigm} paradigm`,
    signals.tags.length ? `tags ${signals.tags.join(", ")}` : "",
  ]
    .filter(Boolean)
    .join("; ");
}
