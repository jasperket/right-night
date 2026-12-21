---
name: verify
description: Right Night's recipe for verifying a change in the running app - start the stack and dev server, drive the Night flow through the real n8n, and probe the signed internal API.
---

# Verify Right Night

How to get a handle on the running app. Evidence comes from the app's surfaces: the browser pane, HTTP responses, n8n's webhook. Commands run from the repo root (worktree root in a worktree) unless they say `web/`.

## Bring it up

1. Stack: `docker ps` shows `right-night-postgres-1` healthy and `right-night-n8n-1` and `right-night-mailpit-1` up; otherwise `docker compose -f infra/docker-compose.yml up -d`.
2. Deps: `web/node_modules` must be a real install. In a fresh worktree run `pnpm install --frozen-lockfile --prefer-offline` in `web/` (reuses the pnpm store). A junction to the main checkout's `node_modules` breaks Turbopack ("Could not find the Next.js package") and pnpm's deps check.
3. Migrate the dev database: `pnpm db:migrate` in `web/`.
4. Env: `web/.env.local` per `web/.env.example`. Its `N8N_SIGNING_SECRET` must equal `docker exec right-night-n8n-1 printenv N8N_SIGNING_SECRET`; `APP_BASE_URL` is `http://host.docker.internal:3000` so n8n in Docker can call back; `BETTER_AUTH_URL` is `http://localhost:3000` (magic links point there). If the container lacks the secret, recreate n8n with it exported in the shell (from a worktree, `--env-file` pointing at the main checkout's `infra/.env`).
5. Workflows changed under `n8n/workflows/`? Import and publish per `n8n/workflows/README.md`, then restart n8n. In Git Bash set `MSYS_NO_PATHCONV=1` so `/tmp/...` container paths survive.
6. `pnpm dev --port 3000` in `web/`, in the background. Ready when http://localhost:3000 answers 200; then open it in the browser pane.

## Flows worth driving

- **Sign in** (every page past home needs it): `/sign-in` → name + email → open the newest email at http://localhost:8025 (or `GET /api/v1/search?query=to:"<email>"`, then `/api/v1/message/<ID>` → `Text`) and visit its `/api/auth/magic-link/verify` link in the same browser. Use a fresh address per run.
- **Group and invite**: home → **Create a Group** → **Copy invite link** shows the link → open it in a second browser context (no session) → name + email → magic link from Mailpit → back on the invite page → **Join <Group>** → lands on the Group as a member. A signed-in non-member gets 404 on `/groups/<id>` and `/nights/<id>`.

- **Night round trip** (UI, real n8n): signed in, on your Group → **Plan a Night** → `/nights/<id>` shows `Status: collecting` → **Generate** → within a few seconds `Status: voting` with the Proposals the n8n workflow returned.
- **n8n webhook**: `POST http://localhost:5678/webhook/night-generate` without signature headers → 401 `{"error":"bad signature"}`.
- **Proposals callback** `POST /api/internal/nights/<id>/proposals`: sign by hand as `X-RN-Timestamp: <unix seconds>` and `X-RN-Signature: hex(HMAC-SHA256(secret, "<timestamp>.<raw body>"))` (`openssl dgst -sha256 -hmac "$SECRET"`). A Night that is `generating` and its run's `idempotencyKey` come from `workflow_runs` (`docker exec right-night-postgres-1 psql -U rightnight -d rightnight`).
- **Layout**: screenshot changed pages at 1440px and 375px (`resize_window`), then reset to desktop.

## Gotchas

- Port 3100 belongs to Playwright's e2e server; a stale one there has no n8n env. Use 3000 for verification.
- Only one `next dev` can run per directory: stop the :3000 server before `pnpm test:e2e`, or Playwright's :3100 server refuses to start.
- While the browser pane is hidden, React never reveals streamed Suspense content (the Night page stays on "Loading…"). Ask the user to show the pane, or check through `pnpm test:e2e`.
- Proposal times are formatted in the viewer's time zone (client side); e2e pins the browser to Asia/Manila and the server to UTC.
- Stopping the background `pnpm dev` task can leave Next's server orphaned on :3000 with dead workers; it then answers server actions with 500 "Jest worker encountered 2 child process exceptions". Before starting and when done, kill whatever listens on :3000 (`Get-NetTCPConnection -LocalPort 3000 -State Listen` → `Stop-Process`).
