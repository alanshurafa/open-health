import {auth} from "@/auth";
import {disabledBridgeResponse, healthOsHealthcheck, healthOsResponse} from "@/lib/health-os/bridge";
import {NextRequest, NextResponse} from "next/server";

// Explicit boot/preflight probe (Phase 2, Feature #1). Returns the engine
// healthcheck so a caller can render the dashboard or a "data engine
// unavailable / misconfigured" banner before fanning out data requests.
export async function GET(req: NextRequest) {
    const disabled = disabledBridgeResponse(req);
    if (disabled) return disabled;

    const session = await auth();
    if (!session?.user) return NextResponse.json({error: "Unauthorized"}, {status: 401});

    const payload = await healthOsHealthcheck();
    return healthOsResponse(payload);
}
