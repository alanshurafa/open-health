import {execFile} from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import {promisify} from "node:util";
import {NextRequest, NextResponse} from "next/server";

const execFileAsync = promisify(execFile);

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "::1"]);

// Each bridge call spawns a Python process. healthcheck is cheap; data calls
// read the ~1 GB SQLite DB, so they get a longer budget. A timeout maps to the
// "data engine unavailable" UI state — never a hang, an opaque 404, or a 500.
const HEALTHCHECK_TIMEOUT_MS = 5000;
const DEFAULT_TIMEOUT_MS = 20000;

export type BridgeEngineState = "ok" | "unavailable" | "misconfigured";

export interface BridgeResult {
    ok: boolean;
    engine?: BridgeEngineState;
    error?: string;
    details?: string | null;
    [key: string]: unknown;
}

export function disabledBridgeResponse(req: NextRequest): NextResponse | null {
    const hostname = new URL(req.url).hostname;
    if (process.env.HEALTH_OS_LOCAL_BRIDGE !== "1" || !LOCAL_HOSTS.has(hostname)) {
        return NextResponse.json({ok: false, error: "Health OS local bridge disabled"}, {status: 404});
    }
    return null;
}

// Resolve the engine root. Phase 2: NO silent cwd/.. fallback. An unset
// HEALTH_OS_ROOT, a missing root, or a missing app-API script is a
// "misconfigured" state surfaced to the user — never a guess at the wrong
// engine that could read a different/empty database.
function resolveAppApi(): {root: string; scriptPath: string} | {misconfigured: string} {
    const root = process.env.HEALTH_OS_ROOT;
    if (!root || !root.trim()) {
        return {
            misconfigured:
                "HEALTH_OS_ROOT is not set. Point it at the Health Data engine root in .env.local.",
        };
    }
    const scriptPath = path.join(root, "scripts", "health_os_app_api.py");
    if (!fs.existsSync(scriptPath)) {
        return {
            misconfigured: `Health OS app-API not found at ${scriptPath} (check HEALTH_OS_ROOT).`,
        };
    }
    return {root, scriptPath};
}

async function invoke(args: string[], timeoutMs: number): Promise<BridgeResult> {
    const resolved = resolveAppApi();
    if ("misconfigured" in resolved) {
        return {ok: false, engine: "misconfigured", error: resolved.misconfigured};
    }

    const bridgeArgs = ["-3.13", resolved.scriptPath];
    if (process.env.HEALTH_OS_DB) {
        bridgeArgs.push("--db", process.env.HEALTH_OS_DB);
    }
    bridgeArgs.push(...args);

    try {
        const {stdout} = await execFileAsync("py", bridgeArgs, {
            cwd: resolved.root,
            windowsHide: true,
            maxBuffer: 1024 * 1024 * 8,
            timeout: timeoutMs,
        });
        const parsed = JSON.parse(stdout) as BridgeResult;
        // The engine ran and replied; payload.ok reflects an app-level result
        // (e.g. not-found / validation), NOT engine reachability.
        parsed.engine = "ok";
        return parsed;
    } catch (error) {
        const e = error as {
            stdout?: string;
            stderr?: string;
            message?: string;
            killed?: boolean;
            code?: string | number;
            signal?: string;
        };
        // The CLI exits non-zero on ok:false but still emits a JSON payload on
        // stdout — that means the engine RAN (reachable); pass the app-level
        // result through with engine "ok", not a transport failure.
        if (e.stdout) {
            try {
                const parsed = JSON.parse(e.stdout) as BridgeResult;
                parsed.engine = "ok";
                return parsed;
            } catch {
                // fall through to the unavailable wrapper
            }
        }
        // Timeout, spawn failure (py missing, process killed), or an exit-0 process
        // that emitted unparseable stdout (JSON.parse threw above) → engine unavailable.
        const timedOut = e.killed || e.signal === "SIGTERM" || e.code === "ETIMEDOUT";
        return {
            ok: false,
            engine: "unavailable",
            error: timedOut
                ? "Health OS data engine did not respond in time."
                : e.message || "Health OS data engine is unavailable.",
            details: e.stderr || null,
        };
    }
}

export async function runHealthOsBridge(args: string[]): Promise<BridgeResult> {
    return invoke(args, DEFAULT_TIMEOUT_MS);
}

// Boot/preflight probe the front-end can call to decide whether to render the
// dashboard or a "data engine unavailable / misconfigured" banner.
export async function healthOsHealthcheck(): Promise<BridgeResult> {
    return invoke(["healthcheck"], HEALTHCHECK_TIMEOUT_MS);
}

// Engine stderr (`details`) can carry absolute paths and Python tracebacks.
// Log it server-side, but never serialize engine internals to the browser.
function sanitizeForClient(payload: BridgeResult): BridgeResult {
    if (!payload.details) return payload;
    console.error("[health-os bridge]", payload.error, payload.details);
    const copy = {...payload};
    delete copy.details;
    return copy;
}

// Map a bridge result to an HTTP response the UI can branch on:
//   ok                          -> 200
//   misconfigured | unavailable -> 503  (graceful banner, not an opaque 404/500)
//   any other ok:false          -> appErrorStatus (per-route: 500 default, or 400/404)
export function healthOsResponse(payload: BridgeResult, appErrorStatus = 500): NextResponse {
    const status = payload.ok
        ? 200
        : payload.engine === "misconfigured" || payload.engine === "unavailable"
            ? 503
            : appErrorStatus;
    return NextResponse.json(sanitizeForClient(payload), {status});
}
