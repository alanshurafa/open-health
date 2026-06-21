"use client";

import React, {useEffect, useState} from "react";
import {Button} from "@/components/ui/button";
import HealthOsShell from "@/components/health-os/health-os-shell";
import EngineStateBanner from "@/components/health-os/engine-state-banner";
import {RefreshCw} from "lucide-react";

type SnapshotPayload = {
    ok?: boolean; engine?: string; error?: string; window_days?: number; generated_at?: string;
    cgm_summary?: {mean_mg_dl?: number | null; tir_70_180_pct?: number | null; reading_count?: number | null};
    adherence_summary?: Record<string, number | null>;
    anthropometrics?: {weight_lb?: number | null; bmi?: number | null};
    latest_key_labs?: unknown[];
    vitals_latest?: unknown[];
};

function num(v?: number | null, digits = 0) {
    return typeof v === "number" && !Number.isNaN(v) ? v.toFixed(digits) : "—";
}
function Card({label, value, detail}: {label: string; value: string; detail?: string}) {
    return (
        <div className="rounded-md border border-zinc-200 bg-white p-4">
            <div className="text-xs uppercase text-zinc-500">{label}</div>
            <div className="mt-1 text-2xl font-semibold">{value}</div>
            {detail && <div className="mt-1 text-sm text-zinc-500">{detail}</div>}
        </div>
    );
}

export default function SnapshotsView() {
    const [days, setDays] = useState(7);
    const [data, setData] = useState<SnapshotPayload | null>(null);
    const [loading, setLoading] = useState(false);

    const load = async (window: number) => {
        setLoading(true);
        try {
            const d = await fetch(`/api/health-os/weekly-snapshot?days=${window}`).then(r => r.json() as Promise<SnapshotPayload>).catch(() => ({ok: false, engine: "unavailable", error: "Could not reach the Health OS bridge."} as SnapshotPayload));
            setData(d);
        } finally {
            setLoading(false);
        }
    };
    useEffect(() => {void load(days);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [days]);

    const cgm = data?.cgm_summary;
    const adh = data?.adherence_summary || {};
    const anthro = data?.anthropometrics;

    return (
        <HealthOsShell
            title="Snapshots"
            actions={
                <>
                    {[7, 30, 90].map(w => (
                        <Button key={w} variant={days === w ? "default" : "outline"} size="sm" onClick={() => setDays(w)}>{w}d</Button>
                    ))}
                    <Button variant="outline" size="sm" onClick={() => load(days)} disabled={loading}><RefreshCw className={`mr-2 h-4 w-4 ${loading ? "animate-spin" : ""}`}/>Refresh</Button>
                </>
            }
        >
            <EngineStateBanner payload={data}/>
            <p className="text-xs text-zinc-500">Rollup over the last {data?.window_days ?? days} days.</p>

            <section className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                <Card label="Glucose (mean)" value={`${num(cgm?.mean_mg_dl, 1)} mg/dL`} detail={`${num(cgm?.tir_70_180_pct, 0)}% in range · ${cgm?.reading_count || 0} readings`}/>
                <Card label="Weight" value={anthro?.weight_lb ? `${num(anthro.weight_lb, 1)} lb` : "—"} detail={anthro?.bmi ? `BMI ${num(anthro.bmi, 1)}` : undefined}/>
                <Card label="Meds taken" value={String(adh.med_taken ?? 0)} detail={`${adh.med_missed ?? 0} missed · ${adh.med_late ?? 0} late`}/>
                <Card label="Key labs" value={String(data?.latest_key_labs?.length ?? 0)} detail={`${data?.vitals_latest?.length ?? 0} vitals`}/>
            </section>

            <section className="mt-3 rounded-md border border-zinc-200 bg-white p-4">
                <h2 className="text-base font-semibold">Adherence detail</h2>
                <div className="mt-2 grid gap-2 sm:grid-cols-3">
                    {Object.entries(adh).map(([k, v]) => (
                        <div key={k} className="rounded-md border border-zinc-200 p-2 text-sm">
                            <div className="text-xs text-zinc-500">{k}</div>
                            <div className="font-semibold">{v ?? 0}</div>
                        </div>
                    ))}
                </div>
            </section>
        </HealthOsShell>
    );
}
