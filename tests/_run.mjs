// Shared helper for the Health OS bridge tests. These run the SAME Python
// app-API the Next.js bridge (src/lib/health-os/bridge.ts) shells into, so they
// test the real contract the front-end depends on — JSON shape, engine-state
// behavior — without booting the full Next.js server.
//
// The engine lives one directory up from open-health/. If it (or `py`) is not
// present, tests skip gracefully so the suite stays green in a front-end-only CI.
import {execFileSync} from "node:child_process";
import {existsSync} from "node:fs";
import path from "node:path";

export const ENGINE_ROOT = path.resolve(import.meta.dirname, "..", "..");
export const APP_API = path.join(ENGINE_ROOT, "scripts", "health_os_app_api.py");

export function engineSkip() {
    return existsSync(APP_API) ? false : "Health OS engine not present (front-end-only checkout)";
}

// Run a bridge subcommand and return {code, payload}. Mirrors bridge.ts: the CLI
// exits non-zero on ok:false but still emits a JSON payload on stdout, so we
// parse stdout regardless of exit code.
export function runBridge(args, {db} = {}) {
    const full = ["-3.13", APP_API, ...(db ? ["--db", db] : []), ...args];
    let stdout = "";
    let code = 0;
    try {
        stdout = execFileSync("py", full, {cwd: ENGINE_ROOT, encoding: "utf8", maxBuffer: 8 * 1024 * 1024});
    } catch (e) {
        stdout = (e.stdout || "").toString();
        code = typeof e.status === "number" ? e.status : 1;
    }
    return {code, payload: JSON.parse(stdout)};
}

// A path whose parent directory does not exist, so SQLite cannot open OR create
// it — used to exercise the "engine unavailable / DB missing" contract without
// ever writing a file.
export const MISSING_DB = path.join(ENGINE_ROOT, "tests", "__no_such_dir__", "health_os.db");
