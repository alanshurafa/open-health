import {auth} from "@/auth";
import {disabledBridgeResponse, runHealthOsBridge} from "@/lib/health-os/bridge";
import {NextRequest, NextResponse} from "next/server";

// Calendar ICS export (Feature #19). Streams an RFC-5545 .ics file built from
// the canonical calendar data, so the browser downloads it directly.
export async function GET(req: NextRequest) {
    const disabled = disabledBridgeResponse(req);
    if (disabled) return disabled;

    const session = await auth();
    if (!session?.user) return NextResponse.json({error: "Unauthorized"}, {status: 401});

    const payload = await runHealthOsBridge(["calendar-export", "--format", "ics"]);
    if (!payload.ok || typeof payload.ics !== "string") {
        const status = payload.engine === "misconfigured" || payload.engine === "unavailable" ? 503 : 500;
        return NextResponse.json(payload, {status});
    }
    return new NextResponse(payload.ics as string, {
        status: 200,
        headers: {
            "Content-Type": "text/calendar; charset=utf-8",
            "Content-Disposition": 'attachment; filename="health-os-calendar.ics"',
        },
    });
}
