import {auth} from "@/auth";
import {disabledBridgeResponse, runHealthOsBridge} from "@/lib/health-os/bridge";
import {NextRequest, NextResponse} from "next/server";
import {z} from "zod";

const querySchema = z.object({
    days: z.coerce.number().int().min(1).max(365).default(7),
    section: z.enum(["alerts", "calendar", "journal", "measures", "meds", "sources"]).default("alerts"),
});

export async function GET(req: NextRequest) {
    const disabled = disabledBridgeResponse(req);
    if (disabled) return disabled;

    const session = await auth();
    if (!session?.user) return NextResponse.json({error: "Unauthorized"}, {status: 401});

    const parsed = querySchema.safeParse(Object.fromEntries(req.nextUrl.searchParams));
    if (!parsed.success) {
        return NextResponse.json({ok: false, error: "Invalid chat context query"}, {status: 400});
    }

    const payload = await runHealthOsBridge([
        "chat-context",
        "--section",
        parsed.data.section,
        "--days",
        String(parsed.data.days),
    ]);
    return NextResponse.json(payload, {status: payload.ok ? 200 : 500});
}
