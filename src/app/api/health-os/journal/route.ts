import {auth} from "@/auth";
import {disabledBridgeResponse, runHealthOsBridge} from "@/lib/health-os/bridge";
import {NextRequest, NextResponse} from "next/server";
import {z} from "zod";

const createSchema = z.object({
    title: z.string().optional(),
    body: z.string().min(1),
    entryType: z.enum(["body", "symptom", "appointment", "experiment", "general"]).optional(),
    entry_type: z.enum(["body", "symptom", "appointment", "experiment", "general"]).optional(),
    severityScore: z.number().int().min(1).max(10).optional(),
    severity_score: z.number().int().min(1).max(10).optional(),
    bodyAreas: z.array(z.string()).optional(),
    body_areas: z.array(z.string()).optional(),
    symptomNames: z.array(z.string()).optional(),
    symptom_names: z.array(z.string()).optional(),
    tags: z.array(z.string()).optional(),
    links: z.array(z.union([
        z.string(),
        z.object({
            linked_table: z.string().optional(),
            table: z.string().optional(),
            linked_record_id: z.string().optional(),
            id: z.string().optional(),
            link_label: z.string().optional(),
            label: z.string().optional(),
        }),
    ])).optional(),
    recordedAt: z.string().optional(),
    recorded_at: z.string().optional(),
});

export async function GET(req: NextRequest) {
    const disabled = disabledBridgeResponse(req);
    if (disabled) return disabled;

    const session = await auth();
    if (!session?.user) return NextResponse.json({error: "Unauthorized"}, {status: 401});

    const args = ["journal", "list"];
    const start = req.nextUrl.searchParams.get("start");
    const end = req.nextUrl.searchParams.get("end");
    const tag = req.nextUrl.searchParams.get("tag");
    if (start) args.push("--start", start);
    if (end) args.push("--end", end);
    if (tag) args.push("--tag", tag);

    const payload = await runHealthOsBridge(args);
    return NextResponse.json(payload, {status: payload.ok ? 200 : 500});
}

export async function POST(req: NextRequest) {
    const disabled = disabledBridgeResponse(req);
    if (disabled) return disabled;

    const session = await auth();
    if (!session?.user) return NextResponse.json({error: "Unauthorized"}, {status: 401});

    const parsed = createSchema.safeParse(await req.json());
    if (!parsed.success) {
        return NextResponse.json({ok: false, error: "Invalid journal payload"}, {status: 400});
    }

    const payload = await runHealthOsBridge([
        "journal",
        "create",
        "--json",
        JSON.stringify(parsed.data),
    ]);
    return NextResponse.json(payload, {status: payload.ok ? 200 : 400});
}
