# Code Tinder Phase 2

Phase 2 turns the Phase 1 frontend into a persistent full-stack application. Accounts, challenges, sessions, implementations, decisions, saved items, versions and activity now live on a backend. Generation, repository access, validation and shipping still use **development fixtures**. Those fixtures are labelled in the UI and are not presented as model output or real execution.

## Architecture

```
Browser (React + Vite)
        │  cookie session, /api/*
        ▼
Vite dev server  ──proxy──►  Node HTTP API
                                │
                                ▼
                           SQLite database
```

- The React app keeps the Phase 1 screens and store shape.
- The store hydrates from `GET /api/bootstrap` and writes durable actions back to the API.
- Vite proxies `/api` to the API process. In development, `vite` also starts the API if it is not already running.
- The API is a small Node HTTP server with no extra web framework. Persistence uses Node's built-in SQLite driver.

## Technology choices

| Concern | Choice | Why |
| --- | --- | --- |
| API runtime | Node 22 + TypeScript | Same language as the frontend, already in the toolchain. |
| HTTP | Node `http` + a tiny router | Enough for this phase. Avoids a framework the product does not need yet. |
| Database | SQLite (`node:sqlite`) | Persistent, transactional, zero extra services, easy to test in memory. The schema is relational and can move to Postgres later without changing the domain model. |
| Auth | Email/password + httpOnly cookie | Matches the product requirement for registration, login and per-user isolation. Passwords are scrypt hashes. Session tokens are stored hashed. |
| Generation / validation | Server-side development fixtures | Phase 2 must not implement LLMs, agents or Sprite. Fixtures keep the product loop usable and are marked `origin: fixture` and `simulated: true`. |

## Data model

- `users`, `user_preferences`, `auth_sessions`
- `challenges` — natural-language briefs, PR issues, or submitted source
- `coding_sessions` — one challenge run; status `active`, `paused` or `completed`
- `rounds` — initial and improvement rounds
- `implementations` — candidate code plus metadata
- `implementation_versions` — immutable source snapshots; restore creates a new version
- `decisions` and `decision_events` — current swipe plus history of changes
- `saved_implementations`
- `validation_reports` — fixture reports, always `simulated`
- `achievements`, `activity_events`

Every user-owned row is queried with the authenticated user id. Cross-user reads return 404.

## API conventions

- JSON over `/api/*`
- Success returns the resource or `{ ... }`
- Errors return `{ error: { code, message } }`
- Cookie: `ct_session`, `HttpOnly`, `SameSite=Lax`
- Auth routes: `/api/auth/register`, `/login`, `/logout`, `/me`
- Hydration: `GET /api/bootstrap`
- Challenges: `GET/POST /api/challenges`, `GET/PATCH /api/challenges/:id`
- Sessions: `GET/POST /api/sessions`, `GET/PATCH /api/sessions/:id`
- Workflow: generate, decide, validate, improve, ship
- Implementations: get, edit snapshot, list versions, restore
- Saved, activity, achievements, profile reset

## Frontend integration

Existing screens still talk to the store. Creating a challenge now persists the challenge and session first. Generating and validating call the API. Decisions, saves, pause/resume, shipping, profile settings and achievements are written through.

New surfaces required by Phase 2:

- Account registration and sign-in
- Explore existing code
- Pause / resume
- Challenge edit
- Version snapshots, edit and restore

Phase 1 navigation, swipe, review, history, saved and insights remain.

## Security

- Passwords hashed with scrypt and a random salt
- Session tokens hashed at rest
- httpOnly cookies
- Auth required on every data route
- Ownership checks on every read and write
- Input length limits and JSON body size limit
- Login/register rate limits
- No secrets in the client bundle

## Future phases

Phase 3 replaces fixture generation with Grok bots. See `docs/PHASE3.md`. Validation and the rest of the list below stay future work:

- `POST /api/sessions/:id/generate` becomes the LLM / agent entrypoint
- `POST /api/implementations/:id/validate` becomes the Sprite runner
- `implementations.origin` can become `generated`
- Activity and decision history are the foundation for insights and preference learning
- SQLite can be swapped for Postgres by keeping the same tables and ownership rules

Do not treat current fixture candidates or reports as real model or test results.

## Run

```bash
pnpm install
pnpm test
pnpm dev
```

The Vite app serves the UI. The API listens on `127.0.0.1:8787` by default. Data is stored in `data/code-tinder.sqlite`.
