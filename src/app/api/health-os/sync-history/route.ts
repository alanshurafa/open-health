import {auth} from "@/auth";
import {disabledBridgeResponse, runHealthOsBridge} from "@/lib/health-os/bridge";
import {NextRequest, NextResponse} from "next/server";
import {z} from "zod";

const querySchema = z.object({
    source: z.string().min(1).optional(),
    limit: z.coerce.number().int().min(1).max(50).default(10),
});

export async function GET(req: NextRequest) {
    const disabled = disabledBridgeResponse(req);
    if (disabled) return disabled;

    const session = await auth();
    if (!session?.user) return NextResponse.json({error: "Unauthorized"}, {status: 401});

    const parsed = querySchema.safeParse(Object.fromEntries(req.nextUrl.searchParams));
    if (!parsed.success) {
        return NextResponse.json({ok: false, error: "Invalid sync history query"}, {status: 400});
    }

    const args = ["sync-history", "--limit", String(parsed.data.limit)];
    if (parsed.data.source) args.push("--source", parsed.data.source);

    const payload = await runHealthOsBridge(args);
    return NextResponse.json(payload, {status: payload.ok ? 200 : 400});
}
