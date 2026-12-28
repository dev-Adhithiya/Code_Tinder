# Code Tinder Phase 3: Grok bot generation

Phase 3 replaces fixture implementation generation with Grok bots when the server has an API key. Validation, repository access and shipping stay simulated.

## Generation

`POST /api/sessions/:id/generate` is the entrypoint.

1. A director bot reads the challenge, and any previous round plus swipe decisions, and plans 5 or 6 distinct, working approaches. The count is chosen per session.
2. Implementer bots each write one complete implementation for their approach.
3. The API stores those implementations with `origin: generated`.
4. The submitted source for an explore-code challenge is stored first with `origin: user`.

Requests use the active runtime provider. xAI Grok defaults to the Responses API (`POST /v1/responses`), model `grok-4.7`, structured JSON output, and `store: false`. Other presets use OpenAI-compatible `POST /chat/completions`, with JSON schema / `json_object` fallbacks when a provider rejects structured output.

## Configuration

Startup still reads environment variables. After that, Settings can change the provider, base URL, model, protocol, and API key without a server restart. Saved values live in SQLite (`llm_settings`) and override env vars. API keys are never returned in full.

| Variable | Purpose |
| --- | --- |
| `LLM_PROVIDER` | Optional. One of `xai`, `nvidia-nim`, `gemini`, `groq`, `openrouter`, `cloudflare`, `zai`, `custom`. Defaults to `xai`. |
| `LLM_API_KEY` | Optional runtime key. Never sent to the browser. |
| `LLM_BASE_URL` | Optional. Overrides the preset base URL. |
| `LLM_MODEL` | Optional. Overrides the preset model. |
| `LLM_PROTOCOL` | Optional. `responses` or `chat_completions`. |
| `XAI_API_KEY` | Legacy Grok key. Used when `LLM_API_KEY` is unset. |
| `XAI_BASE_URL` | Optional. Defaults to `https://api.grok.com/v1`. `https://api.x.ai/v1` is also valid. |
| `XAI_MODEL` | Optional. Defaults to `grok-4.7`. |

Authenticated settings routes:

- `GET /api/settings/llm` — active provider, base URL, model, protocol, presets, `hasApiKey`, and `apiKeyPreview`
- `PUT /api/settings/llm` — update runtime settings. An empty `apiKey` keeps the stored key unless `clearApiKey` is true
- `POST /api/settings/llm/test` — lightweight `GET /models` connectivity check

`GET /api/health` reports `generation: "grok"` or `generation: "fixture"`. Live generation also includes the active `provider` and `model`.

When the key is unset, generation still uses the Phase 2 development fixtures. Those candidates keep `origin: fixture` and the UI labels them as fixtures. A failed Grok call returns an error and does not silently substitute fixtures.

## Still simulated

- Provider connection
- Shipping a pull request, repository or zip
Phase 4 replaces simulated Sprite execution. See `docs/PHASE4.md`.
Phase 5 adds taste memory. See `docs/PHASE5.md`.

Do not treat fixture candidates, simulated reports, or a missing API key as live model output.
