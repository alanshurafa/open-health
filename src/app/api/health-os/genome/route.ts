import {auth} from "@/auth";
import {disabledBridgeResponse, healthOsResponse, runHealthOsBridge} from "@/lib/health-os/bridge";
import {NextRequest, NextResponse} from "next/server";

// Genome & PGx overview (Feature #7). Read-only, annotation-only; the
// approved-only gate is enforced server-side in Python.
export async function GET(req: NextRequest) {
    const disabled = disabledBridgeResponse(req);
    if (disabled) return disabled;

    const session = await auth();
    if (!session?.user) return NextResponse.json({error: "Unauthorized"}, {status: 401});

    return healthOsResponse(await runHealthOsBridge(["genome"]));
}
