import {auth} from "@/auth";
import {disabledBridgeResponse, healthOsResponse, runHealthOsBridge} from "@/lib/health-os/bridge";
import {NextRequest, NextResponse} from "next/server";
import {z} from "zod";

const querySchema = z.object({
    id: z.coerce.number().int().positive(),
});

export async function GET(req: NextRequest) {
    const disabled = disabledBridgeResponse(req);
    if (disabled) return disabled;

    const session = await auth();
    if (!session?.user) return NextResponse.json({error: "Unauthorized"}, {status: 401});

    const parsed = querySchema.safeParse(Object.fromEntries(req.nextUrl.searchParams));
    if (!parsed.success) {
        return NextResponse.json({ok: false, error: "Invalid calendar event query"}, {status: 400});
    }

    const payload = await runHealthOsBridge(["calendar-event", "--id", String(parsed.data.id)]);
    return healthOsResponse(payload, 404);
}
