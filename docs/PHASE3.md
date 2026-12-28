# Code Tinder Phase 3: Grok bot generation

Phase 3 replaces fixture implementation generation with Grok bots when the server has an API key. Validation, repository access and shipping stay simulated.

## Generation

`POST /api/sessions/:id/generate` is the entrypoint.

1. A director bot reads the challenge, and any previous round plus swipe decisions, and plans 3 or 4 distinct approaches.
2. Implementer bots each write one complete implementation for their approach.
3. The API stores those implementations with `origin: generated`.
4. The submitted source for an explore-code challenge is stored first with `origin: user`.

Requests to Grok use the Responses API (`POST /v1/responses`), model `grok-4.7` by default, structured JSON output, and `store: false`.

## Configuration

| Variable | Purpose |
| --- | --- |
| `XAI_API_KEY` | Enables live Grok generation. Never sent to the browser. |
| `XAI_BASE_URL` | Optional. Defaults to `https://api.grok.com/v1`. |
| `XAI_MODEL` | Optional. Defaults to `grok-4.7`. |

`GET /api/health` reports `generation: "grok"` or `generation: "fixture"`.

When the key is unset, generation still uses the Phase 2 development fixtures. Those candidates keep `origin: fixture` and the UI labels them as fixtures. A failed Grok call returns an error and does not silently substitute fixtures.

## Still simulated

- Validation reports (`simulated: true`)
- Provider connection
- Shipping a pull request, repository or zip
- Sprite execution and Pinecone

Do not treat fixture candidates, simulated reports, or a missing API key as live model output.
