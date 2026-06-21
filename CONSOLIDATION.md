# Open Health OS — Two-Part Architecture & Bridge Contract

> Started in Phase 2 of the HealthOS consolidation. The full version (complete PROTECT
> list, backend-only module list, from-scratch boot guide) is finalized in Phase 7.
> Consolidation plan + progress live in the parent repo: `../CONSOLIDATION-PLAN.md`, `../CONSOLIDATION-PROGRESS.md`.

## What "the app" actually is

Open Health OS is **two coordinated processes**, not one:

1. **Front-end** — this Next.js app (`open-health/`, branch `main`, remote `OpenHealthForAll/open-health`). The only UI.
2. **Data engine** — the Python package in the parent repo (`../health_os/` + `../scripts/`) plus the single live database `../runtime/health_os.db` (~1.1 GB). It runs the ETL, the fail-closed safety logic, the PREVENT/ASCVD math, and the guard-railed Q&A, and owns the daily sync.

The front-end is a front desk: opening the dashboard shells out to the Python engine, which reads your real health database. Deleting the Python engine or the database does **not** leave "just the Next.js app" — it leaves empty screens and stops the daily sync.

## Python is a hard runtime dependency

**Python 3.13 and the `health_os` dependencies must stay installed.** The front-end cannot render health data without them. Consolidation cleanup removes duplicate *front-ends* and stale worktrees — it never uninstalls Python, never touches `../runtime/`, and never removes the data engine. If `py -3.13` or the deps go missing, the app degrades to a "data engine unavailable" banner (see below), not a crash.

## The bridge contract (the one seam)

`src/lib/health-os/bridge.ts` is the only connection between the two halves. It shells to the engine's JSON-only app-API:

```
py -3.13 <HEALTH_OS_ROOT>/scripts/health_os_app_api.py <subcommand> [--db <path>] ...
```

- **`HEALTH_OS_ROOT`** (set in `.env.local`) points at the data-engine root. It is **required** — there is no silent fallback. If it is unset or the app-API script is missing, the bridge returns `engine: "misconfigured"` and the UI shows a configuration banner (it never guesses a path and reads the wrong/empty database).
- **`HEALTH_OS_LOCAL_BRIDGE=1`** must be set and the request must come from loopback (`localhost`/`127.0.0.1`/`::1`), or the bridge is disabled (404). The engine is local-first by design.
- Every bridge result carries an **`engine`** field: `"ok"` (engine ran), `"unavailable"` (timed out / failed to spawn), or `"misconfigured"`. `healthOsResponse()` maps these to HTTP status: `ok → 200`, `unavailable | misconfigured → 503` (graceful banner), other `ok:false → 500/400/404`.
- **`healthcheck`** is a cheap engine probe: `py -3.13 .../health_os_app_api.py healthcheck` returns `{ok, py_version, db_present, tables_ok, root, db_path}` (read-only `mode=ro`; `error` populated when not ok). It is exposed to the front-end at **`/api/health-os/healthcheck`** (`healthOsHealthcheck()`) as an explicit boot/preflight probe. Each data route ALSO carries the same `engine` field, so the dashboard surfaces engine state on every load — that is what currently drives the banner. A timeout (5 s) reads as "unavailable", never a hang.

### UI states (Feature #1)

`src/components/health-os/engine-state-banner.tsx` renders the failure modes instead of opaque errors:
- **misconfigured** → "Data engine misconfigured" + how to set `HEALTH_OS_ROOT`.
- **unavailable** → "Data engine unavailable" + ensure Python 3.13 + deps are installed and retry.

### Smoke test

`../scripts/smoke_health_os_bridge.py` exercises the subcommands the bridge depends on (`healthcheck`, `dashboard --days 1`) and asserts valid JSON with `ok:true`. Run: `py -3.13 ../scripts/smoke_health_os_bridge.py`.

## Never delete (PROTECT) — pointer

The irreplaceable state lives in `../runtime/` (the 1.1 GB DB, all OAuth tokens for Dexcom/Withings/MyChart×4/MyMojo/Health Connect, logs) and `.env.local`. Full PROTECT list + backup/restore details are in `../CONSOLIDATION-PLAN.md` §5. A verified encrypted backup is produced in Phase 1.
