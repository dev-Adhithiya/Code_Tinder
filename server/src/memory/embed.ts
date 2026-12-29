import { VECTOR_DIM } from "./types.ts";

const FEATURE_DIM = 32;

function fnv1a(input: string, seed = 2166136261) {
  let hash = seed >>> 0;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9_+\-./]+/g, " ")
    .split(/\s+/)
    .map((token) => token.trim())
    .filter((token) => token.length > 1 && token.length < 48);
}

export function l2Normalize(vector: number[]): number[] {
  let sum = 0;
  for (const value of vector) sum += value * value;
  const norm = Math.sqrt(sum);
  if (!norm) return vector.map(() => 0);
  return vector.map((value) => value / norm);
}

export function cosineSimilarity(a: number[], b: number[]): number {
  const n = Math.min(a.length, b.length);
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < n; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  if (!na || !nb) return 0;
  return dot / (Math.sqrt(na) * Math.sqrt(nb));
}

function bump(vector: number[], token: string, weight: number) {
  const h1 = fnv1a(token);
  const h2 = fnv1a(token, 0x811c9dc5);
  const index = FEATURE_DIM + (h1 % (VECTOR_DIM - FEATURE_DIM));
  const sign = h2 & 1 ? 1 : -1;
  vector[index] += sign * weight;
}

function setFeature(vector: number[], index: number, value: number) {
  if (index >= 0 && index < FEATURE_DIM) vector[index] += value;
}

export interface EmbedInput {
  text: string;
  language?: string | null;
  traits?: string[];
  tags?: string[];
  features?: {
    modularity?: string;
    readability?: string;
    errorHandling?: string;
    complexity?: string;
    paradigm?: string;
  };
}

const FEATURE_INDEX: Record<string, number> = {
  modular: 0,
  monolithic: 1,
  readable: 2,
  terse: 3,
  "error-handling": 4,
  "no-error-handling": 5,
  simple: 6,
  complex: 7,
  functional: 8,
  imperative: 9,
  oop: 10,
  defensive: 11,
  minimal: 12,
  verbose: 13,
  typed: 14,
  accessible: 15,
  concise: 16,
  validation: 17,
};

export function embedTaste(input: EmbedInput): number[] {
  const vector = new Array<number>(VECTOR_DIM).fill(0);
  const tokens = tokenize(input.text);
  const counts = new Map<string, number>();
  for (const token of tokens) counts.set(token, (counts.get(token) || 0) + 1);

  for (const [token, count] of counts) {
    const tf = 1 + Math.log(count);
    bump(vector, token, tf);
    if (token.length > 4) bump(vector, token.slice(0, 4), tf * 0.25);
  }

  for (let i = 0; i < tokens.length - 1; i++) {
    bump(vector, `${tokens[i]}_${tokens[i + 1]}`, 0.6);
  }

  const language = (input.language || "").toLowerCase();
  if (language) bump(vector, `lang:${language}`, 2.4);

  for (const tag of input.tags || []) bump(vector, `tag:${tag.toLowerCase()}`, 1.8);
  for (const trait of input.traits || []) {
    const key = trait.toLowerCase();
    bump(vector, `trait:${key}`, 2.2);
    const feature = FEATURE_INDEX[key];
    if (feature != null) setFeature(vector, feature, 1.6);
  }

  const features = input.features || {};
  if (features.modularity === "modular") setFeature(vector, 0, 1.4);
  if (features.modularity === "monolithic") setFeature(vector, 1, 1.4);
  if (features.readability === "readable") setFeature(vector, 2, 1.4);
  if (features.readability === "terse") setFeature(vector, 3, 1.4);
  if (features.errorHandling === "explicit") setFeature(vector, 4, 1.5);
  if (features.errorHandling === "missing") setFeature(vector, 5, 1.5);
  if (features.complexity === "simple") setFeature(vector, 6, 1.2);
  if (features.complexity === "complex") setFeature(vector, 7, 1.2);
  if (features.paradigm === "functional") setFeature(vector, 8, 1.3);
  if (features.paradigm === "imperative") setFeature(vector, 9, 1.3);
  if (features.paradigm === "oop") setFeature(vector, 10, 1.3);

  return l2Normalize(vector);
}

export function parseVector(raw: unknown): number[] {
  if (Array.isArray(raw) && raw.every((n) => typeof n === "number")) return raw as number[];
  if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed.map(Number);
    } catch {
      return new Array(VECTOR_DIM).fill(0);
    }
  }
  return new Array(VECTOR_DIM).fill(0);
}
