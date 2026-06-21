"use client";

import React, {useEffect, useState} from "react";
import {Button} from "@/components/ui/button";
import HealthOsShell from "@/components/health-os/health-os-shell";
import EngineStateBanner from "@/components/health-os/engine-state-banner";
import {EmptyState} from "@/components/health-os/empty-state";
import {HeartPulse, Gauge, RefreshCw} from "lucide-react";

type AscvdInput = {label?: string; value?: number | string | null; as_of?: string | null};
type AscvdPayload = {
    ok?: boolean;
    engine?: string;
    error?: string;
    blocked?: boolean;
    risk_pct?: number | null;
    missing_inputs?: string[];
    inputs?: Record<string, AscvdInput | number | string | null>;
    equation?: string;
};
type OptComponent = {
    component?: string;
    available?: boolean;
    value?: number | string | null;
    as_of?: string | null;
    target?: string;
    points?: number | null;
};
type OptPayload = {
    ok?: boolean;
    engine?: string;
    error?: string;
    score?: number | null;
    breakdown?: OptComponent[];
    components?: OptComponent[];
};

function AscvdPanel({data}: {data: AscvdPayload | null}) {
    return (
        <section className="rounded-md border border-zinc-200 bg-white">
            <div className="flex items-center gap-2 border-b border-zinc-200 p-4">
                <HeartPulse className="h-5 w-5 text-rose-700"/>
                <h2 className="text-base font-semibold">PREVENT 10-year ASCVD risk</h2>
            </div>
            <div className="p-4">
                {!data ? (
                    <p className="text-sm text-zinc-500">Loading…</p>
                ) : data.blocked ? (
                    <div className="space-y-2">
                        <p className="text-sm font-medium text-amber-900">Estimate unavailable — more data needed.</p>
                        <p className="text-sm text-zinc-600">
                            The equation is fail-closed: it will not run on guessed inputs. Missing:
                        </p>
                        <ul className="flex flex-wrap gap-2">
                            {(data.missing_inputs || []).map(m => (
                                <li key={m} className="rounded-md border border-amber-200 bg-amber-50 px-2 py-1 text-xs text-amber-900">{m}</li>
                            ))}
                        </ul>
                    </div>
                ) : (
                    <div className="space-y-2">
                        <div className="text-3xl font-semibold tracking-tight">
                            {typeof data.risk_pct === "number" ? `${data.risk_pct.toFixed(1)}%` : "Not available"}
                        </div>
                        <p className="text-sm text-zinc-600">Estimated 10-year risk ({data.equation || "PREVENT"}).</p>
                    </div>
                )}
                <p className="mt-3 border-t border-zinc-100 pt-3 text-xs text-zinc-500">
                    Population estimate only — no treatment, dosing, or medication guidance is produced.
                </p>
            </div>
        </section>
    );
}

function OptimizationCard({data}: {data: OptPayload | null}) {
    const components = data?.breakdown ?? data?.components ?? [];
    return (
        <section className="rounded-md border border-zinc-200 bg-white">
            <div className="flex items-center gap-2 border-b border-zinc-200 p-4">
                <Gauge className="h-5 w-5 text-emerald-700"/>
                <h2 className="text-base font-semibold">Optimization score</h2>
            </div>
            <div className="p-4">
                <div className="text-3xl font-semibold tracking-tight">
                    {typeof data?.score === "number" ? `${data.score.toFixed(1)} / 100` : "Not available"}
                </div>
                <p className="mt-1 text-sm text-zinc-600">Modifiable basics, scored against published target bands.</p>
                {(components.length === 0 || components.every(c => c.available === false)) && (
                    <div className="mt-3">
                        <EmptyState kind="absent_etl" detail="No optimization components could be scored from available data yet."/>
                    </div>
                )}
                <div className="mt-3 divide-y divide-zinc-100 border-t border-zinc-100">
                    {components.map((c, i) => (
                        <div key={c.component || i} className="flex items-center justify-between gap-3 py-2 text-sm">
                            <span className={c.available === false ? "text-zinc-400" : "text-zinc-800"}>
                                {c.component || "—"}
                                {c.available === false && <span className="ml-2 text-xs">(no data — excluded)</span>}
                            </span>
                            <span className="text-zinc-600">
                                {c.available === false ? "—" : `${c.points ?? "—"} pts`}
                            </span>
                        </div>
                    ))}
                </div>
            </div>
        </section>
    );
}

export default function LongevityView() {
    const [ascvd, setAscvd] = useState<AscvdPayload | null>(null);
    const [opt, setOpt] = useState<OptPayload | null>(null);
    const [loading, setLoading] = useState(false);

    const load = async () => {
        setLoading(true);
        try {
            const [a, o] = await Promise.all([
                fetch("/api/health-os/ascvd-risk").then(r => r.json() as Promise<AscvdPayload>).catch(() => ({ok: false, engine: "unavailable", error: "Could not reach the Health OS bridge."} as AscvdPayload)),
                fetch("/api/health-os/optimization-score").then(r => r.json() as Promise<OptPayload>).catch(() => ({ok: false, engine: "unavailable", error: "Could not reach the Health OS bridge."} as OptPayload)),
            ]);
            setAscvd(a);
            setOpt(o);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        void load();
    }, []);

    return (
        <HealthOsShell
            title="Longevity"
            actions={
                <Button variant="outline" size="sm" onClick={load} disabled={loading}>
                    <RefreshCw className={`mr-2 h-4 w-4 ${loading ? "animate-spin" : ""}`}/>
                    Refresh
                </Button>
            }
        >
            <EngineStateBanner payload={ascvd}/>
            <section className="grid gap-3 lg:grid-cols-2">
                <AscvdPanel data={ascvd}/>
                <OptimizationCard data={opt}/>
            </section>
        </HealthOsShell>
    );
}
