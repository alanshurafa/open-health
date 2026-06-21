"use client";

import React, {useEffect, useState} from "react";
import dayjs from "@/lib/dayjs";
import {Button} from "@/components/ui/button";
import HealthOsShell from "@/components/health-os/health-os-shell";
import EngineStateBanner from "@/components/health-os/engine-state-banner";
import {EmptyState} from "@/components/health-os/empty-state";
import {RefreshCw, ShieldAlert} from "lucide-react";

type Connection = {
    source_family?: string; label?: string; group?: string; status?: string;
    last_sync?: string | null; last_attempted_sync?: string | null;
    expected_cadence_hours?: number | null; safety_critical?: boolean;
    counts?: Record<string, number>;
};
type ConnectionsPayload = {ok?: boolean; engine?: string; error?: string; connections?: Connection[]};

function statusClass(status?: string) {
    if (status === "fresh" || status === "configured") return "bg-emerald-50 text-emerald-800 border-emerald-200";
    if (["stale", "reconnect_required", "token_missing", "no_data", "not_configured"].includes(status || "")) return "bg-amber-50 text-amber-900 border-amber-200";
    return "bg-rose-50 text-rose-900 border-rose-200";
}

export default function ConnectionsView() {
    const [data, setData] = useState<ConnectionsPayload | null>(null);
    const [loading, setLoading] = useState(false);

    const load = async () => {
        setLoading(true);
        try {
            const d = await fetch("/api/health-os/connections").then(r => r.json() as Promise<ConnectionsPayload>).catch(() => ({ok: false, engine: "unavailable", error: "Could not reach the Health OS bridge."} as ConnectionsPayload));
            setData(d);
        } finally {
            setLoading(false);
        }
    };
    useEffect(() => {void load();}, []);

    const connections = data?.connections || [];

    return (
        <HealthOsShell
            title="Connections"
            actions={<Button variant="outline" size="sm" onClick={load} disabled={loading}><RefreshCw className={`mr-2 h-4 w-4 ${loading ? "animate-spin" : ""}`}/>Refresh</Button>}
        >
            <EngineStateBanner payload={data}/>
            <p className="rounded-md border border-zinc-200 bg-white p-3 text-xs text-zinc-500">Read-only integration status. Syncs run on schedule via the data engine; this page does not trigger writes.</p>

            {connections.length === 0 ? (
                <div className="mt-3"><EmptyState kind="absent_etl" detail="No source connections reported."/></div>
            ) : (
                <section className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                    {connections.map(c => (
                        <div key={c.source_family} className="rounded-md border border-zinc-200 bg-white p-4">
                            <div className="flex items-center justify-between gap-2">
                                <div className="min-w-0">
                                    <div className="flex items-center gap-1.5 truncate font-medium">
                                        {c.safety_critical && <ShieldAlert className="h-4 w-4 text-amber-700"/>}
                                        {c.label || c.source_family}
                                    </div>
                                    <div className="text-xs text-zinc-400">{c.group}</div>
                                </div>
                                <span className={`rounded-md border px-2 py-1 text-xs font-medium ${statusClass(c.status)}`}>{c.status || "unknown"}</span>
                            </div>
                            <div className="mt-2 text-xs text-zinc-500">
                                Last sync: {c.last_sync ? dayjs(c.last_sync).format("MMM D, h:mm A") : "never"}
                                {typeof c.expected_cadence_hours === "number" ? ` · every ${c.expected_cadence_hours}h` : ""}
                            </div>
                        </div>
                    ))}
                </section>
            )}
        </HealthOsShell>
    );
}
