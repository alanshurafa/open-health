"use client";

import React from "react";
import Link from "next/link";
import dayjs from "@/lib/dayjs";
import {DashboardAlert} from "@/components/health-os/dashboard-types";

const destinationHref = (destination: string) => `/dashboard?section=${destination}`;

const severityClass = (severity: string) => {
    if (severity === "critical") return "border-rose-200 bg-rose-50 text-rose-950";
    if (severity === "warning") return "border-amber-200 bg-amber-50 text-amber-950";
    return "border-zinc-200 bg-white text-zinc-900";
};

export default function DashboardAlertsPanel({alerts}: {alerts: DashboardAlert[]}) {
    const grouped = alerts.reduce<Record<string, DashboardAlert[]>>((acc, alert) => {
        acc[alert.group] = [...(acc[alert.group] || []), alert];
        return acc;
    }, {});
    const groupOrder = ["connections", "sources", "calendar", "safety", "meds"];

    return (
        <section className="grid gap-4 lg:grid-cols-[1fr_1fr]">
            {groupOrder.filter(group => grouped[group]?.length).map(group => (
                <div key={group} className="rounded-md border border-zinc-200 bg-white">
                    <div className="border-b border-zinc-200 p-4">
                        <h2 className="text-base font-semibold capitalize">{group}</h2>
                    </div>
                    <div className="space-y-3 p-4">
                        {grouped[group].map(alert => (
                            <div key={alert.id} className={`rounded-md border p-3 ${severityClass(alert.severity)}`}>
                                <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                                    <div className="min-w-0">
                                        <div className="text-sm font-semibold">{alert.title}</div>
                                        <div className="mt-1 text-xs opacity-80">
                                            {[alert.source_family, alert.as_of ? dayjs(alert.as_of).format("MMM D, YYYY") : null].filter(Boolean).join(" - ")}
                                        </div>
                                        {alert.reason && <div className="mt-2 text-xs">{alert.reason}</div>}
                                    </div>
                                    <div className="flex shrink-0 flex-wrap gap-2">
                                        {(alert.actions?.length ? alert.actions : [{id: "open", label: `Open ${alert.destination}`, href: destinationHref(alert.destination)}]).map(action => (
                                            <Link
                                                key={action.id}
                                                href={action.href}
                                                className="rounded-md border border-current px-2 py-1 text-xs font-medium hover:bg-white/60"
                                            >
                                                {action.label}
                                            </Link>
                                        ))}
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            ))}
            {alerts.length === 0 && (
                <div className="rounded-md border border-zinc-200 bg-white p-6 text-sm text-zinc-500">
                    No deterministic dashboard alerts right now.
                </div>
            )}
        </section>
    );
}
