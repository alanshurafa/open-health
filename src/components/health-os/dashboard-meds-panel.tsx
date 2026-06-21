"use client";

import React from "react";
import {SafetyWorkflowOutputs} from "@/components/health-os/dashboard-types";

function statusRows(counts?: Record<string, number>) {
    return Object.entries(counts || {}).filter(([, value]) => typeof value === "number");
}

export default function DashboardMedsPanel({
    adherenceSummary,
    safety,
}: {
    adherenceSummary?: Record<string, number | null>;
    safety?: SafetyWorkflowOutputs;
}) {
    const reviewCounts = safety?.supplements?.counts_by_review_status || {};
    const adherenceCounts = safety?.adherence?.counts || {};
    const flags = [...(safety?.red_flags || []), ...(safety?.yellow_flags || [])];

    return (
        <section className="grid gap-4 lg:grid-cols-[0.8fr_1.2fr]">
            <div className="rounded-md border border-zinc-200 bg-white">
                <div className="border-b border-zinc-200 p-4">
                    <h2 className="text-base font-semibold">Adherence</h2>
                </div>
                <div className="grid gap-2 p-4 sm:grid-cols-2">
                    {statusRows(adherenceCounts).map(([status, count]) => (
                        <div key={status} className="rounded-md border border-zinc-200 p-3">
                            <div className="text-xs text-zinc-500">{status}</div>
                            <div className="text-lg font-semibold">{count}</div>
                        </div>
                    ))}
                    {statusRows(adherenceCounts).length === 0 && (
                        <div className="text-sm text-zinc-500">No recent adherence entries in the safety workflow.</div>
                    )}
                    {adherenceSummary && (
                        <div className="rounded-md border border-zinc-200 p-3 sm:col-span-2">
                            <div className="text-xs text-zinc-500">Dashboard adherence totals</div>
                            <div className="mt-1 text-sm text-zinc-700">{Object.entries(adherenceSummary).map(([key, value]) => `${key}: ${value ?? 0}`).join(" - ")}</div>
                        </div>
                    )}
                </div>
            </div>

            <div className="rounded-md border border-zinc-200 bg-white">
                <div className="border-b border-zinc-200 p-4">
                    <h2 className="text-base font-semibold">Medication Safety Workflow</h2>
                </div>
                <div className="space-y-3 p-4">
                    <div className="grid gap-2 sm:grid-cols-2">
                        <div className="rounded-md border border-zinc-200 p-3">
                            <div className="text-xs text-zinc-500">Active supplements</div>
                            <div className="text-lg font-semibold">{safety?.supplements?.active_count ?? 0}</div>
                        </div>
                        <div className="rounded-md border border-zinc-200 p-3">
                            <div className="text-xs text-zinc-500">Anticoagulant adherence entries</div>
                            <div className="text-lg font-semibold">{safety?.adherence?.anticoagulant_entry_count ?? 0}</div>
                        </div>
                    </div>
                    <div className="rounded-md border border-zinc-200 p-3 text-sm">
                        <div className="font-medium">Supplement review</div>
                        <div className="mt-1 text-xs text-zinc-500">
                            {Object.entries(reviewCounts).map(([key, value]) => `${key}: ${value}`).join(" - ") || "No supplement review counts."}
                        </div>
                    </div>
                    <div className="space-y-2">
                        {flags.map(flag => (
                            <div key={`${flag.code}-${flag.summary}`} className="rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950">
                                <div className="font-medium">{flag.summary || flag.code}</div>
                                {flag.code && <div className="mt-1 text-xs opacity-80">{flag.code}</div>}
                            </div>
                        ))}
                        {flags.length === 0 && <div className="text-sm text-zinc-500">No medication safety workflow flags.</div>}
                    </div>
                </div>
            </div>
        </section>
    );
}
