# Code Tinder Phase 4: Sprite execution and validation

Phase 4 executes implementations and classifies each run as `SURVIVED`, `BROKE`, or `UNCLEAR`. Generation still uses Grok bots or labelled fixtures. Shipping stays simulated.

## Deck size

Each generation round produces **5 or 6** alternative solutions. The count is chosen per session and stored with the generated implementations. Every alternative is meant to be a complete working solution with different trade-offs. Validation then checks the code; it does not rely on planted broken cards.

## Verdicts

| Verdict | Meaning |
| --- | --- |
| `SURVIVED` | The snippet ran cleanly and passed its checks or assertions. |
| `BROKE` | Syntax error, runtime exception, non-zero exit, failed assertion, or timeout. |
| `UNCLEAR` | Unsupported or non-runnable language, missing runtime, or an inconclusive check. |

JSX/TSX UI, HTML, and diffs are `UNCLEAR` in the local sandbox because they are not standalone runnable snippets.

## Execution modes

1. **`sprite-remote`** — used when `SPRITE_API_URL` is set. The server `POST`s `{SPRITE_API_URL}/execute` with optional `Authorization: Bearer $SPRITE_API_KEY`.
2. **`local-sandbox`** — default fallback. JavaScript and TypeScript run in an isolated Node subprocess with a timeout, output cap, and the Node permission model. Python runs with `python3 -I` when available.

If the remote Sprite call fails, the local sandbox runs and the summary says so.

## Environment

| Variable | Purpose |
| --- | --- |
| `SPRITE_API_URL` | Optional remote Sprite base URL. |
| `SPRITE_API_KEY` | Optional bearer token for the remote Sprite API. |
| `SPRITE_TIMEOUT_MS` | Execution timeout. Default `3000`. |
| `SPRITE_OUTPUT_LIMIT` | Max stdout/stderr characters kept. Default `16384`. |
| `DECK_SIZE` | Optional test override. `5` or `6`. |

## API

Authenticated routes:

- `POST /api/implementations/:id/validations` — execute and persist a validation
- `GET /api/implementations/:id/validations` — list validations, newest first
- `GET /api/implementations/:id` — includes `latestValidation` when one exists

`POST /api/implementations/:id/validate` remains the Phase 2 fixture report path so older clients keep working. The live UI uses the execution routes.

Each stored validation records `verdict`, `mode`, `stdout`, `stderr`, `exitCode`, `durationMs`, `summary`, and `createdAt`.

## Architecture

```
UI card / session test
        │
        ▼
POST /api/implementations/:id/validations
        │
        ├─ SPRITE_API_URL set → sprite-remote
        └─ otherwise → local-sandbox
        │
        ▼
SQLite execution_validations
```

## Still simulated

- Provider connection
- Shipping a pull request, repository or zip
Phase 5 adds taste memory. See `docs/PHASE5.md`.

Do not treat a missing Sprite URL as a remote run. Local sandbox results are real local executions, not fixture reports.
