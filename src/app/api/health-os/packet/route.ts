import {auth} from "@/auth";
import {disabledBridgeResponse, healthOsResponse, runHealthOsBridge} from "@/lib/health-os/bridge";
import {NextRequest, NextResponse} from "next/server";

// Clinician packet (Feature #3). SharePolicy is structural: the packet never
// includes self_only content (journal/mood/experiments/AI-chat).
export async function GET(req: NextRequest) {
    const disabled = disabledBridgeResponse(req);
    if (disabled) return disabled;

    const session = await auth();
    if (!session?.user) return NextResponse.json({error: "Unauthorized"}, {status: 401});

    const payload = await runHealthOsBridge(["packet-generate"]);
    return healthOsResponse(payload);
}
