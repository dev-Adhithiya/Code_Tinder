# Code Tinder Phase 5: Pinecone context memory and taste matching

Phase 5 is the learning loop. Swipes, Sprite/local-sandbox verdicts, and past PRs become per-user taste memory. New sessions retrieve that memory and condition generation while every candidate stays a complete working solution.

Phase 1–4 behaviour is unchanged: runtime LLM settings, 5–6 valid alternatives, and `SURVIVED` / `BROKE` / `UNCLEAR` execution.

## Dual backend

| Mode           | When                                                                      | What runs                                                                                     |
| -------------- | ------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| `pinecone`     | `PINECONE_API_KEY` plus `PINECONE_HOST` (or a host-like `PINECONE_INDEX`) | Real Pinecone REST upsert, query, and delete. SQLite still stores inspectable entries.        |
| `local-vector` | Key or host missing                                                       | Hashed-token / taste-feature vectors in SQLite `taste_memories`, with cosine top-K retrieval. |

If a live Pinecone call fails, the local vector store remains authoritative and generation continues.

Do not treat a missing Pinecone key as a live Pinecone run. Local-vector retrieval is real cosine similarity over persisted embeddings, not a fixture.

## Embeddings

Vectors are 256-dimensional, L2-normalized, and built from:

- hashed tokens and bigrams from titles, diffs, and code
- taste features: modularity, readability, error handling, complexity, paradigm, language, tags

A Pinecone index used with this app must be created with **dimension 256** and cosine metric.

## Learning signals

Automatic ingestion:

- swipe `like` / `save` → positive
- swipe `reject` → negative
- swipe `skip` → weak / neutral
- validation `SURVIVED` → positive
- validation `BROKE` → negative
- validation `UNCLEAR` → weak / neutral

Each memory stores extracted traits (style, modularity, readability, error handling, complexity, paradigm, language, tags).

## Taste-matched generation

On `POST /api/sessions/:id/generate` the server:

1. Queries positive memories (liked, saved, survived, past PRs) and negative memories (rejected, broke) for the current prompt and language.
2. Injects a **Developer Taste Context** block into the director and implementer prompts.
3. Ranks fixture fallbacks with the same taste scores when no LLM key is configured.
4. Returns `tasteMatch: { score, reason, matchedMemoryCount }` on every candidate.

Taste changes style and ranking. It does not plant broken decoys.

## Environment

| Variable             | Purpose                                                                       |
| -------------------- | ----------------------------------------------------------------------------- |
| `PINECONE_API_KEY`   | Pinecone API key. Never returned in full.                                     |
| `PINECONE_HOST`      | Index host, for example `taste-xxxx.svc.pinecone.io`.                         |
| `PINECONE_INDEX`     | Optional index name. Used as host only when it already looks like a hostname. |
| `PINECONE_NAMESPACE` | Optional namespace.                                                           |

Runtime settings can also be saved through the authenticated Pinecone settings routes. Saved values live in SQLite and override env vars. The UI shows a masked key preview only.

## API

Authenticated memory routes:

- `POST /api/memory/ingest-pr` — `{ title, description?, diff?, code?, language?, tags? }`
- `GET /api/memory/profile` — `preferredTraits`, `avoidedTraits`, `languages`, `prCount`, `swipeCount`, `memoryCount`, `backendMode`
- `GET /api/memory/entries` — newest memories for the signed-in user
- `DELETE /api/memory/entries/:id` — delete one memory owned by the caller
- `DELETE /api/memory/reset` — clear the caller's taste memory

Authenticated settings routes:

- `GET /api/settings/pinecone`
- `PUT /api/settings/pinecone` — `{ apiKey?, clearApiKey?, host?, indexName?, namespace? }`

`GET /api/health` reports `phase: 5` and `memory: "pinecone" | "local-vector"`.

Pinecone REST calls use `Api-Key`, `POST /vectors/upsert`, `POST /query`, and `POST /vectors/delete`. Queries always filter `userId` and, when known, `language`.

## Architecture

```
swipe / validation / past PR
        │
        ▼
taste signal extraction + 256-d embedding
        │
        ├─ always persist SQLite taste_memories
        └─ PINECONE_API_KEY + host → Pinecone upsert
        │
        ▼
generate → query positive/negative memories
        │
        ▼
Developer Taste Context → LLM or fixture ranking
        │
        ▼
candidates + tasteMatch
```

## Isolation

Every local query is scoped by `user_id`. Pinecone queries include a `userId` metadata filter. User A cannot list, delete, or retrieve User B's memories.

## Still simulated

- Provider connection
- Shipping a pull request, repository or zip
