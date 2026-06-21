"use client";

import React from "react";
import Link from "next/link";
import {usePathname, useSearchParams} from "next/navigation";
import {Activity, AlertTriangle, CalendarDays, Database, NotebookPen, Pill, Stethoscope} from "lucide-react";
import {cn} from "@/lib/utils";
import {DASHBOARD_SECTIONS} from "@/components/health-os/dashboard-sections";

type HealthOsShellProps = {
    title: string;
    actions?: React.ReactNode;
    children: React.ReactNode;
    maxWidth?: string;
};

const iconMap = {
    alert: AlertTriangle,
    calendar: CalendarDays,
    journal: NotebookPen,
    measures: Stethoscope,
    meds: Pill,
    sources: Database,
};

// Ported HealthOS features that live outside the primary dashboard sections.
const FEATURE_LINKS = [
    {href: "/longevity", label: "Longevity"},
    {href: "/ask", label: "Ask"},
    {href: "/records", label: "Records"},
    {href: "/connections", label: "Connections"},
    {href: "/genetics", label: "Genetics"},
    {href: "/metrics", label: "Metrics"},
    {href: "/snapshots", label: "Snapshots"},
    {href: "/settings/backup", label: "Backup"},
];

export default function HealthOsShell({title, actions, children, maxWidth = "max-w-7xl"}: HealthOsShellProps) {
    const pathname = usePathname();
    const params = useSearchParams();
    const activeSection = params.get("section") || "alerts";

    return (
        <main className="min-h-screen bg-zinc-50 text-zinc-950">
            <div className={cn("mx-auto flex flex-col gap-5 px-4 py-5", maxWidth)}>
                <header className="border-b border-zinc-200 pb-4">
                    <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                        <div className="min-w-0">
                            <Link href="/dashboard" className="inline-flex items-center gap-2 text-xs font-semibold uppercase text-zinc-600">
                                <Activity className="h-4 w-4 text-emerald-700"/>
                                Open Health OS
                            </Link>
                            <h1 className="mt-1 text-2xl font-semibold tracking-normal">{title}</h1>
                        </div>
                        <nav className="flex flex-wrap items-center gap-2" aria-label="Open Health OS">
                            {DASHBOARD_SECTIONS.map(item => {
                                const active = (pathname === "/dashboard" && activeSection === item.id)
                                    || (pathname === "/calendar" && item.id === "calendar")
                                    || (pathname === "/journal" && item.id === "journal")
                                    || (pathname.startsWith("/source") && item.id === "sources");
                                const Icon = iconMap[item.icon];
                                return (
                                    <Link
                                        key={item.id}
                                        href={item.route}
                                        className={cn(
                                            "inline-flex h-9 items-center gap-2 rounded-md border px-3 text-sm font-medium transition-colors",
                                            active
                                                ? "border-zinc-900 bg-zinc-900 text-white"
                                                : "border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-100"
                                        )}
                                    >
                                        <Icon className="h-4 w-4"/>
                                        {item.label}
                                    </Link>
                                );
                            })}
                        </nav>
                    </div>
                    <nav className="mt-3 flex flex-wrap items-center gap-x-1 gap-y-1 text-sm" aria-label="Health OS features">
                        {FEATURE_LINKS.map(l => {
                            const active = pathname === l.href || pathname.startsWith(l.href + "/");
                            return (
                                <Link
                                    key={l.href}
                                    href={l.href}
                                    className={cn(
                                        "rounded px-2 py-1 transition-colors",
                                        active ? "bg-emerald-100 font-medium text-emerald-900" : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900"
                                    )}
                                >
                                    {l.label}
                                </Link>
                            );
                        })}
                    </nav>
                    {actions && (
                        <div className="mt-4 flex flex-wrap items-center gap-2">
                            {actions}
                        </div>
                    )}
                </header>
                {children}
            </div>
        </main>
    );
}
