import React from "react";
import {AlertTriangle, ServerCrash, Settings} from "lucide-react";

// Phase 2 (Feature #1): a graceful, actionable banner for the two-process
// architecture's failure modes, replacing opaque 404/500s. Driven by the
// `engine` field the bridge attaches to every result:
//   "misconfigured" -> HEALTH_OS_ROOT unset / app-API missing (config fix)
//   "unavailable"   -> Python engine down / timed out (retry / start engine)
// Any other ok:false is a generic app-level error.
export interface EnginePayloadLike {
    ok?: boolean;
    engine?: string;
    error?: string;
}

export function EngineStateBanner({payload}: {payload?: EnginePayloadLike | null}) {
    if (!payload || payload.ok) return null;

    if (payload.engine === "misconfigured") {
        return (
            <div role="alert" className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
                <div className="flex items-center gap-2 font-medium">
                    <Settings className="h-4 w-4"/> Data engine misconfigured
                </div>
                <p className="mt-1">{payload.error || "HEALTH_OS_ROOT is not set correctly."}</p>
                <p className="mt-1 text-xs text-amber-800">
                    Set <code>HEALTH_OS_ROOT</code> in <code>open-health/.env.local</code> to the Health Data
                    engine root, then restart the app.
                </p>
            </div>
        );
    }

    if (payload.engine === "unavailable") {
        return (
            <div role="alert" className="rounded-md border border-rose-300 bg-rose-50 p-3 text-sm text-rose-900">
                <div className="flex items-center gap-2 font-medium">
                    <ServerCrash className="h-4 w-4"/> Data engine unavailable
                </div>
                <p className="mt-1">{payload.error || "The Health OS Python engine did not respond."}</p>
                <p className="mt-1 text-xs text-rose-800">
                    Ensure Python 3.13 and the health_os dependencies are installed and the engine is
                    reachable, then retry.
                </p>
            </div>
        );
    }

    return (
        <div role="alert" className="rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
            <div className="flex items-center gap-2 font-medium">
                <AlertTriangle className="h-4 w-4"/> Something went wrong
            </div>
            <p className="mt-1">{payload.error || "Health OS bridge unavailable"}</p>
        </div>
    );
}

export default EngineStateBanner;
