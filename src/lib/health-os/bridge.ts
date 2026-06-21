import {execFile} from "node:child_process";
import path from "node:path";
import {promisify} from "node:util";
import {NextRequest, NextResponse} from "next/server";

const execFileAsync = promisify(execFile);

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "::1"]);

export function disabledBridgeResponse(req: NextRequest): NextResponse | null {
    const hostname = new URL(req.url).hostname;
    if (process.env.HEALTH_OS_LOCAL_BRIDGE !== "1" || !LOCAL_HOSTS.has(hostname)) {
        return NextResponse.json({ok: false, error: "Health OS local bridge disabled"}, {status: 404});
    }
    return null;
}

export async function runHealthOsBridge(args: string[]) {
    const healthOsRoot = process.env.HEALTH_OS_ROOT || path.resolve(process.cwd(), "..");
    const scriptPath = path.join(healthOsRoot, "scripts", "health_os_app_api.py");
    const bridgeArgs = ["-3.13", scriptPath];
    if (process.env.HEALTH_OS_DB) {
        bridgeArgs.push("--db", process.env.HEALTH_OS_DB);
    }
    bridgeArgs.push(...args);

    try {
        const {stdout} = await execFileAsync("py", bridgeArgs, {
            cwd: healthOsRoot,
            windowsHide: true,
            maxBuffer: 1024 * 1024 * 4,
        });
        return JSON.parse(stdout);
    } catch (error) {
        const maybeError = error as {stdout?: string; stderr?: string; message?: string};
        if (maybeError.stdout) {
            try {
                return JSON.parse(maybeError.stdout);
            } catch {
                // Fall through to the structured wrapper below.
            }
        }
        return {
            ok: false,
            error: maybeError.message || "Health OS bridge failed",
            details: maybeError.stderr || null,
        };
    }
}
