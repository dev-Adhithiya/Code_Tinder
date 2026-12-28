export { MemoryEngine } from "./engine.ts";
export { cosineSimilarity, embedTaste } from "./embed.ts";
export { extractTasteSignals, polarityFor } from "./extract.ts";
export { LocalVectorStore } from "./local.ts";
export {
  bindPineconeSettings,
  getActivePineconeSettings,
  memoryBackendMode,
  pineconeConfigured,
  publicPineconeSettings,
  resetPineconeSettingsForTests,
  updatePineconeSettings,
} from "./settings.ts";
export type { TasteContext, TasteMatch, TasteProfile } from "./types.ts";
export { VECTOR_DIM as MEMORY_VECTOR_DIM } from "./types.ts";
