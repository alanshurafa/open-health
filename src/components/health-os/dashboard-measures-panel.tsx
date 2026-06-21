"use client";

import React from "react";
import dayjs from "@/lib/dayjs";
import {LabRow, SourceState, VitalRow} from "@/components/health-os/dashboard-types";

function formatDate(value?: string | null) {
    return value ? dayjs(value).format("MMM D, YYYY") : "Not available";
}

function valueWithUnit(value?: number | null, unit?: string | null) {
    if (typeof value !== "number") return "Not available";
    return `${value % 1 === 0 ? value.toFixed(0) : value.toFixed(1)}${unit ? ` ${unit}` : ""}`;
}

function SectionCard({title, children}: {title: string; children: React.ReactNode}) {
    return (
        <div className="rounded-md border border-zinc-200 bg-white">
            <div className="border-b border-zinc-200 p-4">
                <h2 className="text-base font-semibold">{title}</h2>
            </div>
            <div className="p-4">{children}</div>
        </div>
    );
}

export default function DashboardMeasuresPanel({
    labs,
    vitals,
    cgm,
    genetics,
    sourceStates,
}: {
    labs: LabRow[];
    vitals: VitalRow[];
    cgm?: {reading_count?: number | null; mean_mg_dl?: number | null; tir_70_180_pct?: number | null};
    genetics?: Array<{rsid?: string; category?: string; summary?: string}>;
    sourceStates: SourceState[];
}) {
    const statusText = sourceStates.map(state => `${state.label}: ${state.status}`).join(" - ") || "No source state";
    return (
        <section className="grid gap-4 lg:grid-cols-2">
            <SectionCard title="Labs">
                <div className="grid gap-2 sm:grid-cols-2">
                    {labs.slice(0, 8).map(lab => (
                        <div key={`${lab.metric}-${lab.collected_at}`} className="rounded-md border border-zinc-200 p-3">
                            <div className="truncate text-sm font-medium">{lab.metric}</div>
                            <div className="mt-1 text-lg font-semibold">{valueWithUnit(lab.value_numeric, lab.unit)}</div>
                            <div className="mt-1 text-xs text-zinc-500">{formatDate(lab.collected_at)}</div>
                        </div>
                    ))}
                </div>
            </SectionCard>
            <SectionCard title="Vitals">
                <div className="grid gap-2 sm:grid-cols-2">
                    {vitals.slice(0, 8).map(vital => (
                        <div key={`${vital.vital_type}-${vital.measured_at}`} className="rounded-md border border-zinc-200 p-3">
                            <div className="truncate text-sm font-medium">{vital.vital_type.replaceAll("_", " ")}</div>
                            <div className="mt-1 text-lg font-semibold">{valueWithUnit(vital.value_numeric, vital.unit)}</div>
                            <div className="mt-1 text-xs text-zinc-500">{formatDate(vital.measured_at)}</div>
                        </div>
                    ))}
                </div>
            </SectionCard>
            <SectionCard title="Glucose">
                <div className="grid gap-2 sm:grid-cols-3">
                    <div className="rounded-md border border-zinc-200 p-3">
                        <div className="text-xs text-zinc-500">Mean</div>
                        <div className="text-lg font-semibold">{cgm?.mean_mg_dl ? `${cgm.mean_mg_dl} mg/dL` : "Not available"}</div>
                    </div>
                    <div className="rounded-md border border-zinc-200 p-3">
                        <div className="text-xs text-zinc-500">Time in range</div>
                        <div className="text-lg font-semibold">{cgm?.tir_70_180_pct ? `${Math.round(cgm.tir_70_180_pct)}%` : "Not available"}</div>
                    </div>
                    <div className="rounded-md border border-zinc-200 p-3">
                        <div className="text-xs text-zinc-500">Readings</div>
                        <div className="text-lg font-semibold">{cgm?.reading_count || 0}</div>
                    </div>
                </div>
            </SectionCard>
            <SectionCard title="Wearables, Rhythm, Imaging, DNA">
                <div className="space-y-3 text-sm">
                    <div className="rounded-md border border-zinc-200 p-3 text-zinc-600">{statusText}</div>
                    <div className="grid gap-2">
                        {(genetics || []).slice(0, 5).map(flag => (
                            <div key={`${flag.rsid}-${flag.summary}`} className="rounded-md border border-zinc-200 p-3">
                                <div className="text-sm font-medium">{flag.rsid || flag.category}</div>
                                <div className="mt-1 text-xs text-zinc-500">{flag.summary}</div>
                            </div>
                        ))}
                        {(!genetics || genetics.length === 0) && <div className="text-sm text-zinc-500">No approved genetics flags in the dashboard payload.</div>}
                    </div>
                </div>
            </SectionCard>
        </section>
    );
}
