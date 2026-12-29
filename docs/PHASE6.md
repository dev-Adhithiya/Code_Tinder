# Code Tinder Phase 6: integration, security, CI, and UI polish

Phase 6 hardens the Phase 1–5 product and finishes the living sky / mascot presentation. Runtime LLM settings, 5–6 valid alternatives, Sprite/local-sandbox verdicts, and Pinecone or local-vector taste memory stay in place.

## Security and reliability

- API and production static responses send `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, and `Referrer-Policy: strict-origin-when-cross-origin`.
- JSON bodies are capped by `JSON_BODY_LIMIT` (default 1,000,000 bytes). Oversized bodies return `413 PAYLOAD_TOO_LARGE`. Non-JSON bodies return `415 UNSUPPORTED_MEDIA_TYPE`.
- Unexpected errors return `{ error: { code: "INTERNAL", message: "Something went wrong" } }` with no stack traces.
- Session, implementation, validation, taste-memory, LLM settings, and Pinecone settings routes require a signed-in user. Resource lookups stay scoped to the caller.
- LLM and Pinecone settings responses expose only a masked key preview. `GET /api/health` never includes secrets.

`GET /api/health` now reports readiness metadata:

```json
{
  "ok": true,
  "status": "ready",
  "db": "ok",
  "phase": 6,
  "generation": "fixture",
  "llm": { "mode": "fixture", "provider": null, "model": null },
  "execution": "local-sandbox",
  "memory": "local-vector"
}
```

When keys are configured, `generation` / `llm.mode` become `grok` and `memory` can become `pinecone`. Missing keys are reported as fixture / local-vector / local-sandbox. They are never described as live external calls.

## UI polish

- The static wash is now a living sky: layered pastel clouds, pixel clouds at parallax speeds, a soft sun, and a calm weather cycle (sparkles, rainbow shimmer, shooting star, pixel drizzle).
- Motion uses transform/opacity only, sits behind the core UI, and respects `prefers-reduced-motion`.
- Bit idles with a breathing bob, headphone/antenna glow, and reactions to swipes, validation verdicts, and taste-match highlights.
- Code inspection panes and validation cards use a pixel crosshair cursor. Interactive controls keep the existing 3D hover lift.
- The swipe screen stays uncluttered. On small viewports the Like / Reject / Save / Skip actions stick above the bottom nav.

Mascot artwork is stored in Git LFS. After clone, run `git lfs pull` so `src/assets/mascot/*.webp` are real images.

## CI

`.github/workflows/ci.yml` runs on push and pull request:

1. `pnpm install --frozen-lockfile`
2. `pnpm typecheck`
3. `pnpm test`
4. `pnpm build`

The workflow checks out Git LFS objects so the production build includes mascot art.

## Docker and cloud deploy

```bash
git lfs pull
docker build -t code-tinder .
docker run --rm -p 8787:8787 \
  -e NODE_ENV=production \
  -e PORT=8787 \
  -e DB_PATH=/data/code-tinder.sqlite \
  -v code-tinder-data:/data \
  code-tinder
```

The image is multi-stage: Node 22 builds the Vite app, then the runtime serves `/api` and `dist/` from one process. Python 3 is installed for local-sandbox Python snippets. Optional provider keys can be passed as environment variables; see `.env.example`.

For a generic Node host:

```bash
pnpm install --frozen-lockfile
pnpm build
NODE_ENV=production PORT=8787 DB_PATH=./data/code-tinder.sqlite pnpm exec tsx --no-warnings server/src/index.ts
```

`PORT` is used by the production server. Local Vite still uses `PORT` (default 8443) and talks to the API on `API_PORT` (default 8787). `DB_PATH` is an alias for `DATABASE_PATH`.

## Environment

All variables are optional. Documented in `.env.example`:

| Variable | Purpose |
| --- | --- |
| `PORT` / `API_PORT` / `API_HOST` | Listen address. Production defaults to `0.0.0.0`. |
| `DB_PATH` / `DATABASE_PATH` | SQLite file path. |
| `JSON_BODY_LIMIT` | Max JSON body size in bytes. |
| `XAI_*` / `LLM_*` | Runtime LLM provider settings. |
| `SPRITE_*` | Optional remote execution backend. |
| `PINECONE_*` | Optional Pinecone taste memory. |

## Verification

Recorded on this branch after the Phase 6 changes. External API keys were unset in the live environment, so generation, memory, and execution used the local fallbacks.

### Automated

```
pnpm test
 Test Files  8 passed (8)
      Tests  49 passed (49)
```

The original 42 tests still pass. Phase 6 adds `server/tests/security-health.test.ts` (headers, health metadata, body limits, auth boundaries, user isolation, masked secrets). The Phase 5 health assertion now expects `phase: 6`.

```
pnpm typecheck
# exit 0

pnpm build
✓ built
```

Live `GET /api/health` on the running API returned:

```
HTTP/1.1 200 OK
X-Content-Type-Options: nosniff
X-Frame-Options: DENY
Referrer-Policy: strict-origin-when-cross-origin
{"ok":true,"status":"ready","db":"ok","phase":6,"generation":"fixture","provider":null,"model":null,"llm":{"mode":"fixture","provider":null,"model":null},"execution":"local-sandbox","memory":"local-vector"}
```

### Live browser walkthrough

Desktop 1440×900 and mobile 390×844 against `http://localhost:8443/`:

- Sign up / sign in succeeded.
- LLM Settings opened and showed no raw API key.
- Insights ingested a past PR into Local Vector taste memory.
- A new explore-code session produced a submitted card plus 5–6 fixture alternatives. Taste-match badges appeared after the PR ingest (`Taste 62`–`Taste 90` on the first deck).
- Local-sandbox validation returned `SURVIVED` for the submitted clamp helper and `UNCLEAR` for JSX/HTML fixture cards. No `BROKE` verdict appeared in that run.
- Swipes updated Insights (`swipes`, `tested`, taste memory counts).
- Animated sky, drifting clouds, mascot art, swipe reactions, hover lift, and the code-pane crosshair cursor were observed.
- Mobile swipe actions sat above the bottom nav and remained clickable.
- Console: expected pre-login `GET /api/auth/me` 401s only. No page errors.

### Live vs mocked

| Surface | This verification |
| --- | --- |
| Auth, sessions, SQLite, local-vector memory, local sandbox | Live against the local API |
| LLM generation | Mocked fixtures (`generation: fixture`) because no LLM key was set |
| Pinecone | Not called (`memory: local-vector`) because no Pinecone key/host was set |
| Sprite remote execution | Not called (`execution: local-sandbox`) because `SPRITE_API_URL` was unset |

## Still simulated

Those earlier verification notes describe the Phase 6 branch before fallbacks were removed. Current behavior:

- Generation does not substitute development fixtures. Without an LLM API key, project generation returns `LLM_NOT_CONFIGURED`. A pasted-code session still stores the submitted source.
- Local-vector memory and the local sandbox remain real local engines when Pinecone or Sprite is not configured. If Pinecone or Sprite is configured and the remote call fails, the error is returned. The local engine is not used as a silent substitute.
- Repository connection and pull request publishing are unavailable. Downloading the selected source is a real file download.

## Still unavailable

- Provider repository connection
- Shipping a pull request or repository
