import {auth} from "@/auth";
import {disabledBridgeResponse, healthOsResponse, runHealthOsBridge} from "@/lib/health-os/bridge";
import {NextRequest, NextResponse} from "next/server";

// Calendar ICS export (Feature #19). Streams an RFC-5545 .ics file built from
// the canonical calendar data, so the browser downloads it directly.
export async function GET(req: NextRequest) {
    const disabled = disabledBridgeResponse(req);
    if (disabled) return disabled;

    const session = await auth();
    if (!session?.user) return NextResponse.json({error: "Unauthorized"}, {status: 401});

    const payload = await runHealthOsBridge(["calendar-export", "--format", "ics"]);
    if (!payload.ok) return healthOsResponse(payload);
    if (typeof payload.ics !== "string") {
        return NextResponse.json({ok: false, error: "Calendar export returned no ICS data."}, {status: 500});
    }
    return new NextResponse(payload.ics as string, {
        status: 200,
        headers: {
            "Content-Type": "text/calendar; charset=utf-8",
            "Content-Disposition": 'attachment; filename="health-os-calendar.ics"',
        },
    });
}
