"use client";

import React, {useEffect, useState} from "react";
import dayjs from "@/lib/dayjs";
import {Button} from "@/components/ui/button";
import HealthOsShell from "@/components/health-os/health-os-shell";
import EngineStateBanner from "@/components/health-os/engine-state-banner";
import {EmptyState} from "@/components/health-os/empty-state";
import {RefreshCw, ArrowUp, ArrowDown, Minus} from "lucide-react";

type TimelineEvent = {ts?: string; kind?: string; label?: string; detail?: string; source?: string};
type TimelinePayload = {ok?: boolean; engine?: string; error?: string; events?: TimelineEvent[]; event_count?: number};
type Change = {
    canonical_label?: string; unit?: string;
    latest_value?: number | string | null; latest_date?: string | null; latest_in_range?: boolean | null;
    prior_value?: number | string | null; prior_date?: string | null;
    direction?: string; range_crossing?: string | null;
};
type WhatChangedPayload = {ok?: boolean; engine?: string; error?: string; changes?: Change[]; lab_count?: number};

function DirIcon({d}: {d?: string}) {
    if (d === "up") return <ArrowUp className="h-4 w-4 text-rose-600"/>;
    if (d === "down") return <ArrowDown className="h-4 w-4 text-emerald-600"/>;
    return <Minus className="h-4 w-4 text-zinc-400"/>;
}

export default function RecordsView() {
    const [timeline, setTimeline] = useState<TimelinePayload | null>(null);
    const [changed, setChanged] = useState<WhatChangedPayload | null>(null);
    const [loading, setLoading] = useState(false);

    const load = async () => {
        setLoading(true);
        try {
            const [t, c] = await Promise.all([
                fetch("/api/health-os/records-timeline?limit=100").then(r => r.json() as Promise<TimelinePayload>).catch(() => ({ok: false, engine: "unavailable", error: "Could not reach the Health OS bridge."} as TimelinePayload)),
                fetch("/api/health-os/what-changed").then(r => r.json() as Promise<WhatChangedPayload>).catch(() => ({ok: false} as WhatChangedPayload)),
            ]);
            setTimeline(t);
            setChanged(c);
        } finally {
            setLoading(false);
        }
    };
    useEffect(() => {void load();}, []);

    const events = timeline?.events || [];
    const changes = changed?.changes || [];

    return (
        <HealthOsShell
            title="Records & Timeline"
            actions={<Button variant="outline" size="sm" onClick={load} disabled={loading}><RefreshCw className={`mr-2 h-4 w-4 ${loading ? "animate-spin" : ""}`}/>Refresh</Button>}
        >
            <EngineStateBanner payload={timeline}/>

            <section className="grid gap-3 lg:grid-cols-[1.1fr_0.9fr]">
                <div className="rounded-md border border-zinc-200 bg-white">
                    <div className="border-b border-zinc-200 p-4"><h2 className="text-base font-semibold">What changed since last labs</h2></div>
                    <div className="p-2">
                        {changes.length === 0 ? <div className="p-2"><EmptyState kind="absent_data" detail="No lab changes to compare yet."/></div> : (
                            <table className="w-full text-sm">
                                <thead><tr className="text-left text-xs uppercase text-zinc-500"><th className="p-2">Marker</th><th className="p-2">Latest</th><th className="p-2">Prior</th><th className="p-2"></th></tr></thead>
                                <tbody>
                                    {changes.slice(0, 40).map((c, i) => (
                                        <tr key={c.canonical_label || i} className="border-t border-zinc-100">
                                            <td className="p-2 font-medium">{c.canonical_label}</td>
                                            <td className={`p-2 ${c.latest_in_range === false ? "text-rose-700" : ""}`}>{c.latest_value ?? "—"} {c.unit || ""}<div className="text-xs text-zinc-400">{c.latest_date ? dayjs(c.latest_date).format("MMM D, YYYY") : ""}</div></td>
                                            <td className="p-2 text-zinc-500">{c.prior_value ?? "—"}</td>
                                            <td className="p-2"><DirIcon d={c.direction}/>{c.range_crossing ? <span className="ml-1 text-xs text-amber-700">{c.range_crossing}</span> : null}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        )}
                    </div>
                </div>

                <div className="rounded-md border border-zinc-200 bg-white">
                    <div className="border-b border-zinc-200 p-4"><h2 className="text-base font-semibold">Records timeline ({timeline?.event_count ?? events.length})</h2></div>
                    <div className="divide-y divide-zinc-100">
                        {events.length === 0 ? <div className="p-4"><EmptyState kind="absent_etl" detail="No records on the timeline yet."/></div> :
                            events.slice(0, 100).map((e, i) => (
                                <div key={i} className="p-3 text-sm">
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="font-medium">{e.label || e.kind}</span>
                                        <span className="text-xs text-zinc-400">{e.ts ? dayjs(e.ts).format("MMM D, YYYY") : ""}</span>
                                    </div>
                                    {e.detail && <div className="mt-0.5 text-xs text-zinc-500">{e.detail}</div>}
                                    <div className="mt-0.5 text-xs text-zinc-400">{[e.kind, e.source].filter(Boolean).join(" · ")}</div>
                                </div>
                            ))}
                    </div>
                </div>
            </section>
        </HealthOsShell>
    );
}
