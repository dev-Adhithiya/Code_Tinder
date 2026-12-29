export const VECTOR_DIM = 256;

export type MemoryBackendMode = "pinecone" | "unconfigured";
export type MemorySource = "swipe" | "validation" | "pr";
export type MemoryPolarity = "positive" | "negative" | "neutral";
export type SwipeOutcome = "like" | "reject" | "save" | "skip";
export type ValidationOutcome = "SURVIVED" | "BROKE" | "UNCLEAR";
export type MemoryOutcome = SwipeOutcome | ValidationOutcome | "pr";

export interface TasteSignals {
  style: string[];
  modularity: string;
  readability: string;
  errorHandling: string;
  complexity: string;
  paradigm: string;
  language: string;
  tags: string[];
  traits: string[];
}

export interface TasteMemory {
  id: string;
  userId: string;
  source: MemorySource;
  sourceId: string | null;
  outcome: MemoryOutcome;
  polarity: MemoryPolarity;
  language: string | null;
  title: string;
  summary: string;
  body: string;
  traits: string[];
  tags: string[];
  metadata: Record<string, unknown>;
  vector: number[];
  createdAt: string;
  updatedAt: string;
}

export interface MemoryQueryHit {
  memory: TasteMemory;
  score: number;
  cosine: number;
}

export interface TasteMatch {
  score: number;
  reason: string;
  matchedMemoryCount: number;
}

export interface TasteProfile {
  preferredTraits: string[];
  avoidedTraits: string[];
  languages: string[];
  prCount: number;
  swipeCount: number;
  memoryCount: number;
  backendMode: MemoryBackendMode;
}

export interface TasteContext {
  backendMode: MemoryBackendMode;
  preferredTraits: string[];
  avoidedTraits: string[];
  positive: Array<{ title: string; summary: string; traits: string[]; outcome: string }>;
  negative: Array<{ title: string; summary: string; traits: string[]; outcome: string }>;
  matchedMemoryCount: number;
  promptBlock: string;
}

export interface MemoryQuery {
  userId: string;
  text: string;
  language?: string | null;
  topK?: number;
  polarity?: MemoryPolarity | MemoryPolarity[];
}

export interface UpsertMemoryInput {
  id?: string;
  userId: string;
  source: MemorySource;
  sourceId?: string | null;
  outcome: MemoryOutcome;
  polarity: MemoryPolarity;
  language?: string | null;
  title: string;
  summary?: string;
  body?: string;
  traits: string[];
  tags?: string[];
  metadata?: Record<string, unknown>;
  vector: number[];
}
