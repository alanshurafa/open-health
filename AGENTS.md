# Agent instructions for Open Health OS (front-end)

This is the canonical UI for Health OS: a Next.js 15 app that renders the
dashboard, calendar, journal, and the ported HealthOS features. It is a
**separate process** from the Python engine and never touches the health
database directly. Read this before changing anything under `src/`.

Companion docs: the two-part architecture lives in [`CONSOLIDATION.md`](CONSOLIDATION.md);
the engine side and its safety rules live in the engine repo's `AGENTS.md`
(one directory up, at `$HEALTH_OS_ROOT/AGENTS.md`).

## 1. Architecture — two processes, one seam

- **Front-end (this repo):** Next.js, the only UI. Auth, routing, rendering.
- **Engine (`$HEALTH_OS_ROOT`):** Python. Owns the SQLite DB, all data
  pipelines, the Q&A guardrails, and every clinical computation.
- **The seam:** [`src/lib/health-os/bridge.ts`](src/lib/health-os/bridge.ts)
  shells `py -3.13 $HEALTH_OS_ROOT/scripts/health_os_app_api.py <subcommand>`
  (JSON in, JSON out). This is the *only* way the UI reaches health data.
  No direct DB access, no second HTTP port.

There is no port-8021 FastAPI app anymore (locked Decision #4). Every feature
is a bridge subcommand.

## 2. Adding a feature (the standard pattern)

1. **Engine first.** Add a bridge function in
   `$HEALTH_OS_ROOT/health_os/reporting/app_bridge.py` (wrap the existing
   reporting code; return `{"ok": True, ...}`), a subcommand in
   `scripts/health_os_app_api.py`, and a line in
   `scripts/smoke_health_os_bridge.py`. Verify: `py -3.13 scripts/smoke_health_os_bridge.py`.
2. **Route.** Add `src/app/api/health-os/<name>/route.ts`. The pattern is
   fixed:
   ```ts
   const disabled = disabledBridgeResponse(req); if (disabled) return disabled;
   const session = await auth(); if (!session?.user) return 401;
   return healthOsResponse(await runHealthOsBridge(["<subcommand>", ...]));
   ```
   `healthOsResponse` maps the engine's `engine` field to HTTP status:
   `misconfigured`/`unavailable` → 503, otherwise the supplied app-error code.
3. **Page + view.** A thin `src/app/<name>/page.tsx`
   (`export const dynamic = "force-dynamic"`) renders a `"use client"` view in
   `src/components/health-os/`. Use `HealthOsShell`, `EngineStateBanner`
   (engine-state taxonomy), and `EmptyState` (the empty/absent/hidden taxonomy)
   — do not invent ad-hoc error UI.
4. **Nav.** Add the page to `FEATURE_LINKS` in
   [`health-os-shell.tsx`](src/components/health-os/health-os-shell.tsx) so it
   is reachable.

## 3. Safety boundaries (non-negotiable)

- **Read-only by default.** Bridge subcommands that read must never write. The
  only write paths are explicit (e.g. journal create, source sync). The engine
  enforces this; do not add a route that mutates without a clearly-named write
  subcommand.
- **No PHI leaves the machine.** This app is local-first. Do not add calls that
  POST health data to an external origin. The vendored ECharts in
  `public/vendor/echarts.min.js` exists so charts render with **zero external
  origin** (locked Decision #5) — load charting/JS libraries locally, never
  from a CDN.
- **Loopback gate.** The bridge only runs when `HEALTH_OS_LOCAL_BRIDGE=1` and
  the request is local; otherwise `disabledBridgeResponse` short-circuits.
  Keep that gate on every health-os route.
- **Annotation, not advice.** Genome/PGx and Q&A surfaces show only
  clinician-reviewed annotations and never generate treatment advice — the
  engine's guardrails decide what is shown; the UI must not bypass them or
  surface raw pre-guardrail drafts.

## 4. Verification before committing

- `./node_modules/.bin/tsc --noEmit` (type-clean).
- Engine smoke from `$HEALTH_OS_ROOT`: `py -3.13 scripts/smoke_health_os_bridge.py`.
- Never stage `.env*`, `node_modules/`, `public/uploads/`, or anything under the
  engine's `runtime/`.
