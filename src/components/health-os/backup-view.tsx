"use client";

import React, {useEffect, useState} from "react";
import {Button} from "@/components/ui/button";
import HealthOsShell from "@/components/health-os/health-os-shell";
import EngineStateBanner from "@/components/health-os/engine-state-banner";
import {EmptyState} from "@/components/health-os/empty-state";
import {RefreshCw, ShieldCheck, ShieldAlert, ExternalLink} from "lucide-react";

type BackupPayload = {
    ok?: boolean; engine?: string; error?: string;
    present?: boolean; reason?: string; path?: string;
    latest_file?: string; latest_mtime?: string; age_days?: number; count?: number;
    backup_command?: string; restore_command?: string;
};

// Grafana is ops tooling that queries the live DB directly (port 3009, Decision:
// "keep separate"). Surfaced as a link, overridable at build time.
const GRAFANA_URL = process.env.NEXT_PUBLIC_GRAFANA_URL || "http://localhost:3009";
const STALE_AFTER_DAYS = 7;

function Row({label, value, mono}: {label: string; value: React.ReactNode; mono?: boolean}) {
    return (
        <div className="flex flex-wrap justify-between gap-2 border-b border-zinc-100 py-2 last:border-0">
            <span className="text-sm text-zinc-500">{label}</span>
            <span className={`text-sm ${mono ? "font-mono text-xs" : ""}`}>{value}</span>
        </div>
    );
}

export default function BackupView() {
    const [data, setData] = useState<BackupPayload | null>(null);
    const [loading, setLoading] = useState(false);

    const load = async () => {
        setLoading(true);
        try {
            const d = await fetch("/api/health-os/backup-status")
                .then(r => r.json() as Promise<BackupPayload>)
                .catch(() => ({ok: false, engine: "unavailable", error: "Could not reach the Health OS bridge."} as BackupPayload));
            setData(d);
        } finally {
            setLoading(false);
        }
    };
    useEffect(() => {void load();}, []);

    const present = data?.present === true;
    const stale = present && typeof data?.age_days === "number" && data.age_days > STALE_AFTER_DAYS;

    return (
        <HealthOsShell
            title="Backup & system"
            actions={<Button variant="outline" size="sm" onClick={load} disabled={loading}><RefreshCw className={`mr-2 h-4 w-4 ${loading ? "animate-spin" : ""}`}/>Refresh</Button>}
        >
            <EngineStateBanner payload={data}/>

            <section className="rounded-md border border-zinc-200 bg-white p-4">
                <h2 className="flex items-center gap-2 text-base font-semibold">
                    {present && !stale ? <ShieldCheck className="h-5 w-5 text-emerald-600"/> : <ShieldAlert className="h-5 w-5 text-amber-600"/>}
                    Backup status
                </h2>
                {data && data.ok && !present ? (
                    <div className="mt-3">
                        <EmptyState kind="absent_data" detail={`No backups found${data.path ? ` in ${data.path}` : ""}. Run the backup command below to create one.`}/>
                    </div>
                ) : data && present ? (
                    <div className="mt-2">
                        {stale && (
                            <p className="mb-2 rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-800">Newest backup is {data.age_days} days old (older than {STALE_AFTER_DAYS} days). Consider running a fresh backup.</p>
                        )}
                        <Row label="Latest backup" value={data.latest_file || "—"} mono/>
                        <Row label="Created" value={data.latest_mtime || "—"}/>
                        <Row label="Age" value={typeof data.age_days === "number" ? `${data.age_days} days` : "—"}/>
                        <Row label="Backups on disk" value={data.count ?? "—"}/>
                        <Row label="Location" value={data.path || "—"} mono/>
                    </div>
                ) : null}
                <div className="mt-3 space-y-2">
                    <div>
                        <div className="text-xs uppercase text-zinc-500">Backup command</div>
                        <code className="block rounded bg-zinc-100 px-2 py-1 text-xs">{data?.backup_command || "py -3.13 scripts/backup_health_os.py"}</code>
                    </div>
                    <div>
                        <div className="text-xs uppercase text-zinc-500">Restore command</div>
                        <code className="block rounded bg-zinc-100 px-2 py-1 text-xs">{data?.restore_command || "py -3.13 scripts/restore_health_os.py <backup-dir> --force"}</code>
                    </div>
                    <p className="text-xs text-zinc-500">This page is read-only — it never runs the backup or restore scripts. Run the commands above in a terminal.</p>
                </div>
            </section>

            <section className="mt-3 rounded-md border border-zinc-200 bg-white p-4">
                <h2 className="text-base font-semibold">System &amp; ops</h2>
                <p className="mt-1 text-sm text-zinc-600">Grafana is the operational health dashboard. It queries the live database directly (independent of this app).</p>
                <a href={GRAFANA_URL} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-2 rounded-md border border-zinc-200 bg-white px-3 py-2 text-sm font-medium text-zinc-700 transition-colors hover:bg-zinc-100">
                    <ExternalLink className="h-4 w-4"/>Open Grafana ({GRAFANA_URL})
                </a>
            </section>
        </HealthOsShell>
    );
}
