import {auth} from "@/auth";
import {disabledBridgeResponse, healthOsResponse, runHealthOsBridge} from "@/lib/health-os/bridge";
import {NextRequest, NextResponse} from "next/server";
import {z} from "zod";

const querySchema = z.object({limit: z.coerce.number().int().min(1).max(2000).optional()});

export async function GET(req: NextRequest) {
    const disabled = disabledBridgeResponse(req);
    if (disabled) return disabled;

    const session = await auth();
    if (!session?.user) return NextResponse.json({error: "Unauthorized"}, {status: 401});

    const parsed = querySchema.safeParse(Object.fromEntries(req.nextUrl.searchParams));
    if (!parsed.success) return NextResponse.json({ok: false, error: "Invalid query"}, {status: 400});

    const args = ["records-timeline"];
    if (parsed.data.limit) args.push("--limit", String(parsed.data.limit));
    return healthOsResponse(await runHealthOsBridge(args));
}
