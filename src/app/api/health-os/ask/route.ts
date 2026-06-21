import {auth} from "@/auth";
import {disabledBridgeResponse, healthOsResponse, runHealthOsBridge} from "@/lib/health-os/bridge";
import {NextRequest, NextResponse} from "next/server";
import {z} from "zod";

const bodySchema = z.object({question: z.string().min(1).max(2000)});

// Local-only, guard-railed Q&A (Features #4/#6). All guardrails run server-side
// in Python (treatment-routing, cite-or-refuse, etc.); the surfaced answer is
// always the guardrailed one.
export async function POST(req: NextRequest) {
    const disabled = disabledBridgeResponse(req);
    if (disabled) return disabled;

    const session = await auth();
    if (!session?.user) return NextResponse.json({error: "Unauthorized"}, {status: 401});

    let body: unknown;
    try {
        body = await req.json();
    } catch {
        return NextResponse.json({ok: false, error: "Invalid JSON body"}, {status: 400});
    }
    const parsed = bodySchema.safeParse(body);
    if (!parsed.success) {
        return NextResponse.json({ok: false, error: "A non-empty question is required"}, {status: 400});
    }

    const payload = await runHealthOsBridge(["ask", "--question", parsed.data.question]);
    return healthOsResponse(payload);
}
