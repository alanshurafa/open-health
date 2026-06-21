"use client";

import React, {useEffect, useState} from "react";
import {Button} from "@/components/ui/button";
import HealthOsShell from "@/components/health-os/health-os-shell";
import EngineStateBanner from "@/components/health-os/engine-state-banner";
import {EmptyState} from "@/components/health-os/empty-state";
import {RefreshCw, Dna, ShieldCheck} from "lucide-react";

type Flag = {gene?: string; rsid?: string; summary?: string; category?: string};
type Variant = {
    rsid?: string; category?: string; genotype?: string; summary?: string;
    evidence_level?: string; annotation_approval_status?: string;
};
type ReviewBacklog = {
    annotations_total?: number; annotations_draft?: number; annotations_approved?: number;
    review_queue_total?: number; review_queue_draft?: number; review_queue_reviewed?: number;
};
type GenomePayload = {
    ok?: boolean; engine?: string; error?: string;
    approved_flag_count?: number;
    approved_pgx_flags?: Flag[];
    review_backlog?: ReviewBacklog;
    variant_explorer?: Variant[];
    empty_state?: {status?: string; message?: string; awaiting_review?: number};
    safety?: {annotation_only?: boolean; emits_treatment_advice?: boolean; note?: string};
};

function Stat({label, value}: {label: string; value: React.ReactNode}) {
    return (
        <div className="rounded-md border border-zinc-200 p-3">
            <div className="text-xs text-zinc-500">{label}</div>
            <div className="mt-1 text-xl font-semibold">{value}</div>
        </div>
    );
}

export default function GeneticsView() {
    const [data, setData] = useState<GenomePayload | null>(null);
    const [loading, setLoading] = useState(false);

    const load = async () => {
        setLoading(true);
        try {
            const d = await fetch("/api/health-os/genome").then(r => r.json() as Promise<GenomePayload>).catch(() => ({ok: false, engine: "unavailable", error: "Could not reach the Health OS bridge."} as GenomePayload));
            setData(d);
        } finally {
            setLoading(false);
        }
    };
    useEffect(() => {void load();}, []);

    const backlog = data?.review_backlog;
    const flags = data?.approved_pgx_flags || [];
    const variants = data?.variant_explorer || [];

    return (
        <HealthOsShell
            title="Genome & PGx"
            actions={<Button variant="outline" size="sm" onClick={load} disabled={loading}><RefreshCw className={`mr-2 h-4 w-4 ${loading ? "animate-spin" : ""}`}/>Refresh</Button>}
        >
            <EngineStateBanner payload={data}/>
            <p className="flex items-center gap-2 rounded-md border border-zinc-200 bg-white p-3 text-xs text-zinc-500">
                <ShieldCheck className="h-4 w-4 text-emerald-700"/>
                Annotation-only. No treatment advice or medication changes are produced; only clinician-approved PGx flags are surfaced.
            </p>

            <section className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <Stat label="Approved PGx flags" value={data?.approved_flag_count ?? 0}/>
                <Stat label="Review queue" value={backlog?.review_queue_total ?? 0}/>
                <Stat label="Draft annotations" value={backlog?.annotations_draft ?? 0}/>
                <Stat label="Approved annotations" value={backlog?.annotations_approved ?? 0}/>
            </section>

            <section className="mt-3 rounded-md border border-zinc-200 bg-white">
                <div className="flex items-center gap-2 border-b border-zinc-200 p-4"><Dna className="h-5 w-5 text-indigo-700"/><h2 className="text-base font-semibold">Approved pharmacogenomic flags</h2></div>
                <div className="p-4">
                    {flags.length === 0
                        ? <EmptyState kind="intentionally_hidden" detail={data?.empty_state?.message || "No clinician-approved PGx flags yet. Annotations stay hidden until reviewed and approved."}/>
                        : <ul className="space-y-2">{flags.map((f, i) => (
                            <li key={f.rsid || i} className="rounded-md border border-zinc-200 p-3 text-sm">
                                <div className="font-medium">{f.gene || f.rsid}</div>
                                <div className="text-xs text-zinc-500">{f.summary}</div>
                            </li>))}</ul>}
                </div>
            </section>

            <section className="mt-3 rounded-md border border-zinc-200 bg-white">
                <div className="border-b border-zinc-200 p-4"><h2 className="text-base font-semibold">Variant explorer ({variants.length})</h2></div>
                <div className="max-h-[28rem] overflow-auto">
                    {variants.length === 0 ? <div className="p-4"><EmptyState kind="absent_etl" detail="No variants ingested yet."/></div> : (
                        <table className="w-full text-sm">
                            <thead className="sticky top-0 bg-zinc-50"><tr className="text-left text-xs uppercase text-zinc-500"><th className="p-2">rsID</th><th className="p-2">Category</th><th className="p-2">Genotype</th><th className="p-2">Evidence</th><th className="p-2">Status</th></tr></thead>
                            <tbody>
                                {variants.map((v, i) => (
                                    <tr key={v.rsid || i} className="border-t border-zinc-100">
                                        <td className="p-2 font-mono text-xs">{v.rsid}</td>
                                        <td className="p-2">{v.category}</td>
                                        <td className="p-2">{v.genotype}</td>
                                        <td className="p-2 text-zinc-500">{v.evidence_level}</td>
                                        <td className="p-2 text-xs text-zinc-500">{v.annotation_approval_status}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    )}
                </div>
            </section>
        </HealthOsShell>
    );
}
