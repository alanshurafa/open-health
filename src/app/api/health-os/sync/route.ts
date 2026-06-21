import {auth} from "@/auth";
import {disabledBridgeResponse, healthOsResponse, runHealthOsBridge} from "@/lib/health-os/bridge";
import {NextRequest, NextResponse} from "next/server";
import {z} from "zod";

const syncSchema = z.object({
    sources: z.array(z.string()).min(1),
    days: z.number().int().min(1).max(365).default(30),
});

export async function POST(req: NextRequest) {
    const disabled = disabledBridgeResponse(req);
    if (disabled) return disabled;

    const session = await auth();
    if (!session?.user) return NextResponse.json({error: "Unauthorized"}, {status: 401});

    const parsed = syncSchema.safeParse(await req.json());
    if (!parsed.success) {
        return NextResponse.json({ok: false, error: "Invalid sync payload"}, {status: 400});
    }

    const payload = await runHealthOsBridge([
        "sync",
        "--sources",
        parsed.data.sources.join(","),
        "--days",
        String(parsed.data.days),
    ]);
    return healthOsResponse(payload);
}
