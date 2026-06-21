import {auth} from "@/auth";
import {disabledBridgeResponse, healthOsResponse, runHealthOsBridge} from "@/lib/health-os/bridge";
import {NextRequest, NextResponse} from "next/server";
import {z} from "zod";

const querySchema = z.object({days: z.coerce.number().int().min(1).max(365).default(7)});

export async function GET(req: NextRequest) {
    const disabled = disabledBridgeResponse(req);
    if (disabled) return disabled;

    const session = await auth();
    if (!session?.user) return NextResponse.json({error: "Unauthorized"}, {status: 401});

    const parsed = querySchema.safeParse(Object.fromEntries(req.nextUrl.searchParams));
    if (!parsed.success) return NextResponse.json({ok: false, error: "Invalid query"}, {status: 400});

    return healthOsResponse(await runHealthOsBridge(["weekly-snapshot", "--days", String(parsed.data.days)]));
}
