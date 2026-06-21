import {auth} from "@/auth";
import {disabledBridgeResponse, runHealthOsBridge} from "@/lib/health-os/bridge";
import {NextRequest, NextResponse} from "next/server";
import {z} from "zod";

const syncSchema = z.object({
    providers: z.array(z.string()).optional(),
    start: z.string().min(1),
    end: z.string().min(1),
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

    const bridgeArgs = [
        "mychart-sync",
        "--start",
        parsed.data.start,
        "--end",
        parsed.data.end,
    ];
    if (parsed.data.providers && parsed.data.providers.length > 0) {
        bridgeArgs.splice(1, 0, "--providers", parsed.data.providers.join(","));
    }

    const payload = await runHealthOsBridge(bridgeArgs);
    return NextResponse.json(payload, {status: payload.ok ? 200 : 500});
}
