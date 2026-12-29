# Improvement tasks

Suggestions found during the Code Tinder audit. These are recorded only. Do not implement them unless a later request requires it, or unless the zero-fallback rule cannot be met without the change.

## Tasks

1. **Pinecone environment label** — The settings UI currently stores a Pinecone host. Add a clearly labeled environment field, or map environment names to the host, so the form matches how users describe Pinecone.
2. **Remove leftover fixture metadata** — `scenario`, `matchesScenario`, and `mock_key` remain from the old fixture generator. Remove them from types, schema, and saved challenges once generation no longer depends on those fields.
3. **Update phase docs** — `docs/PHASE3.md` through `docs/PHASE6.md` still describe fixture generation, local sandbox, and local-vector memory. Rewrite them to match the live provider behavior.
4. **Mascot frame consistency** — Generated animation frames can drift from the existing Bit renders. Review each frame against the current mascot art and replace any frame whose proportions, colors, or background do not match.
5. **Mobile settings entry** — The desktop sidebar is hidden below the large breakpoint. Add a settings entry that remains reachable on small screens after the header icon buttons are removed.
6. **Provider token prompt** — When a GitHub, GitLab, or Bitbucket write is attempted without a saved token, show a direct path to the settings token field instead of only the raw provider error.
7. **Bitbucket issue tracker disabled** — Some Bitbucket repositories have issues turned off. The fix-an-issue flow should show that provider response and keep the connected repository visible.
8. **Visible LLM response format** — Chat-completions providers may reject `json_schema` and succeed with `json_object` or an untyped response. Show which real response format the provider accepted.
9. **Profile and settings split** — Profile still contains account controls and, until the settings page lands, LLM settings. After settings owns providers and achievements, keep Profile limited to the account.
10. **Test and health wording** — Several tests and health checks still expect `local-sandbox` or `local-vector`. Update them as part of the fallback removal so the suite describes the real provider modes.
11. **Generate fixture flag** — `/api/sessions/:id/generate` still returns `fixture: false` even though fixture generation is gone. Remove that field once clients stop reading it.
12. **GitHub push timeouts** — Some GitHub content and branch lookups in `pushFile` still use raw `fetch` without the shared 15s provider timeout helper.
13. **Bitbucket issues API retired** — Bitbucket now returns HTTP 410 `CHANGE-3071` for repository issue listing. The issue-import flow should keep the connected repository visible and show that provider response instead of treating the repository read as a failed connection.
14. **Repository token storage** — Provider tokens are stored in SQLite as plaintext, matching the current LLM and Pinecone settings. Encrypt them at rest before relying on private-repository writes.
15. **Unauthenticated GitHub rate limit** — Public GitHub issue listing uses the anonymous API quota. After repeated reloads, GitHub returns a real rate-limit error. Prompt for a token when that happens, and keep the already connected repository visible.
16. **Open a pull request after the file push** — Shipping now pushes the selected file to a new branch. A later change can open a GitHub pull request, GitLab merge request, or Bitbucket pull request against the default branch and record that review URL.
17. **Pixel cursor on touch devices** — The custom pixel cursor is drawn only for fine pointers. Touch screens keep the platform cursor.
18. **Mascot walk-cycle opposite stride** — The current walk frames change arm and leg angles, but they keep the same leading foot. Add a transparent opposite-stride frame so the walk cycle swaps which foot is forward.
19. **Generated mascot frame style drift** — The extra wave, walk, explain, and cheer frames show the same white-and-orange Bit palette, but some hands are drawn with separated fingers instead of the original mitten shape. Replace any frame whose proportions or hand shape drift from the existing mascot art.
