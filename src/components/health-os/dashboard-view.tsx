"use client";

import React, {Suspense, useEffect, useState} from "react";
import Link from "next/link";
import {useSearchParams} from "next/navigation";
import dayjs from "@/lib/dayjs";
import {Button} from "@/components/ui/button";
import HealthOsShell from "@/components/health-os/health-os-shell";
import DashboardAlertsPanel from "@/components/health-os/dashboard-alerts-panel";
import DashboardChatDrawer from "@/components/health-os/dashboard-chat-drawer";
import DashboardMeasuresPanel from "@/components/health-os/dashboard-measures-panel";
import DashboardMedsPanel from "@/components/health-os/dashboard-meds-panel";
import EngineStateBanner from "@/components/health-os/engine-state-banner";
import ShareButton from "@/components/health-os/share-button";
import {DashboardSectionId, getDashboardSection} from "@/components/health-os/dashboard-sections";
import {
    CalendarEvent,
    DashboardPayload,
    LabRow,
    SourceAction,
    SourceFreshnessRow,
    SourceSyncRun,
    SourceState,
    VitalRow,
} from "@/components/health-os/dashboard-types";
import {CalendarDays, ChevronDown, ClipboardCopy, ExternalLink, HeartPulse, KeyRound, MessageCircleQuestion, NotebookPen, RefreshCw, UploadCloud} from "lucide-react";

function formatNumber(value?: number | null, digits = 0) {
    if (typeof value !== "number" || Number.isNaN(value)) return "Not available";
    return value.toFixed(digits);
}

function formatDate(value?: string | null) {
    return value ? dayjs(value).format("MMM D, YYYY") : "Not available";
}

function StatCard({label, value, detail}: { label: string; value: string; detail?: string }) {
    return (
        <div className="rounded-md border border-zinc-200 bg-white p-4">
            <div className="text-xs font-medium uppercase text-zinc-500">{label}</div>
            <div className="mt-2 text-2xl font-semibold tracking-normal">{value}</div>
            {detail && <div className="mt-1 text-sm text-zinc-500">{detail}</div>}
        </div>
    );
}

function latestVital(vitals: VitalRow[] | undefined, vitalType: string) {
    return vitals?.find(vital => vital.vital_type === vitalType);
}

function selectedLabs(labs: LabRow[]) {
    const wanted = new Set(["Hemoglobin A1c", "ApoB", "LDL-C", "Creatinine", "eGFR", "hs-CRP"]);
    const picked = labs.filter(lab => wanted.has(lab.metric));
    return picked.length > 0 ? picked : labs.slice(0, 6);
}

function statusClass(status: string) {
    if (["configured", "fresh"].includes(status)) return "bg-emerald-50 text-emerald-800";
    if (["token_missing", "reconnect_required", "stale", "no_data", "not_configured"].includes(status)) return "bg-amber-50 text-amber-900";
    return "bg-rose-50 text-rose-900";
}

function UpcomingAppointments({events}: {events: CalendarEvent[]}) {
    return (
        <div className="rounded-md border border-zinc-200 bg-white">
            <div className="flex items-center justify-between border-b border-zinc-200 p-4">
                <h2 className="text-base font-semibold">Upcoming Appointments</h2>
                <Link className="inline-flex items-center gap-2 rounded-md border border-zinc-200 px-3 py-2 text-sm font-medium hover:bg-zinc-50" href="/calendar">
                    <CalendarDays className="h-4 w-4"/>
                    Full Calendar
                </Link>
            </div>
            <div className="divide-y divide-zinc-100">
                {events.slice(0, 8).map(event => (
                    <div key={event.id} className="flex flex-col gap-1 p-4 sm:flex-row sm:items-center sm:justify-between">
                        <div className="min-w-0">
                            <div className="truncate text-sm font-medium">{event.purpose || event.specialty || "Appointment"}</div>
                            <div className="truncate text-xs text-zinc-500">
                                {[event.provider_slug, event.clinician, event.location].filter(Boolean).join(" - ")}
                            </div>
                        </div>
                        <div className="text-sm text-zinc-700">{dayjs(event.starts_at).format("MMM D, h:mm A")}</div>
                    </div>
                ))}
                {events.length === 0 && (
                    <div className="p-4 text-sm text-zinc-500">No upcoming appointments in Health OS.</div>
                )}
            </div>
        </div>
    );
}

function JournalPanel({payload}: {payload?: {journal_summary?: {entry_count?: number; top_tags?: Array<{tag: string; count: number}>; top_body_areas?: Array<{body_area: string; count: number}>; severity_min?: number | null; severity_max?: number | null}}}) {
    const summary = payload?.journal_summary;
    return (
        <div className="rounded-md border border-zinc-200 bg-white">
            <div className="flex items-center justify-between border-b border-zinc-200 p-4">
                <h2 className="text-base font-semibold">Journal Summary</h2>
                <Link className="inline-flex items-center gap-2 rounded-md border border-zinc-200 px-3 py-2 text-sm font-medium hover:bg-zinc-50" href="/journal">
                    <NotebookPen className="h-4 w-4"/>
                    Full Journal
                </Link>
            </div>
            <div className="grid gap-3 p-4 md:grid-cols-3">
                <StatCard label="Entries" value={String(summary?.entry_count || 0)}/>
                <StatCard label="Severity Range" value={summary?.severity_min ? `${summary.severity_min}-${summary.severity_max}` : "Not available"}/>
                <StatCard label="Body Areas" value={String(summary?.top_body_areas?.length || 0)}/>
            </div>
            <div className="flex flex-wrap gap-2 px-4 pb-4">
                {(summary?.top_tags || []).map(tag => (
                    <span key={tag.tag} className="rounded-md border border-zinc-200 bg-zinc-50 px-2 py-1 text-xs text-zinc-600">{tag.tag} ({tag.count})</span>
                ))}
            </div>
        </div>
    );
}

function SourcesPanel({
    states,
    freshness,
    onSync,
    syncing,
}: {
    states: SourceState[];
    freshness: SourceFreshnessRow[];
    onSync: (sources?: string[]) => void;
    syncing: boolean;
}) {
    const [expandedSource, setExpandedSource] = useState<string | null>(null);
    const [copiedCommand, setCopiedCommand] = useState<string | null>(null);
    const configuredSyncCount = states.filter(state => state.configured && state.sync_id).length;
    const configuredCount = states.filter(state => state.configured).length;
    const attentionCount = states.filter(state => ["token_missing", "reconnect_required", "stale", "error"].includes(state.status)).length;
    const noDataCount = states.filter(state => ["no_data", "not_configured", "unsupported"].includes(state.status)).length;

    const actionFor = (state: SourceState, id: string): SourceAction | undefined => state.actions?.find(action => action.id === id);
    const runStatusClass = (status?: string | null) => status === "ok" ? "text-emerald-700" : status === "error" ? "text-rose-700" : "text-zinc-600";
    const copyCommand = async (command?: string | null) => {
        if (!command) return;
        try {
            await navigator.clipboard.writeText(command);
            setCopiedCommand(command);
            window.setTimeout(() => setCopiedCommand(current => current === command ? null : current), 1800);
        } catch {
            setCopiedCommand(null);
        }
    };

    const SourceLastRun = ({run}: {run?: SourceSyncRun | null}) => {
        if (!run) return <div className="text-xs text-zinc-500">No ingestion run found.</div>;
        return (
            <div className="rounded-md bg-zinc-50 p-2 text-xs text-zinc-600">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className={`font-medium ${runStatusClass(run.status)}`}>{run.status}</span>
                    <span>{formatDate(run.completed_at || run.started_at)}</span>
                </div>
                <div className="mt-1">{run.message}</div>
                <div className="mt-1 text-zinc-500">
                    {run.artifact_type} - rows {run.row_count} - quarantined {run.quarantined_count} - errors {run.error_count}
                </div>
            </div>
        );
    };

    const ActionButtons = ({state}: {state: SourceState}) => {
        const syncAction = actionFor(state, "sync");
        const reconnectAction = actionFor(state, "reconnect");
        const importAction = actionFor(state, "import_file");
        const historyAction = actionFor(state, "view_history");
        return (
            <div className="mt-3 flex flex-wrap gap-2">
                {syncAction && state.sync_id && (
                    <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => onSync([state.sync_id as string])}
                        disabled={syncing || !syncAction.enabled}
                        title={syncAction.reason || undefined}
                    >
                        <RefreshCw className={`mr-2 h-4 w-4 ${syncing ? "animate-spin" : ""}`}/>
                        Sync
                    </Button>
                )}
                {importAction?.href && (
                    <Link
                        href={importAction.href}
                        className="inline-flex h-9 items-center gap-2 rounded-md border border-zinc-200 px-3 text-sm font-medium hover:bg-zinc-50"
                    >
                        <UploadCloud className="h-4 w-4"/>
                        Import
                    </Link>
                )}
                {reconnectAction && (
                    <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => {
                            setExpandedSource(state.source_id);
                            void copyCommand(reconnectAction.command_hint);
                        }}
                        disabled={!reconnectAction.command_hint}
                        title={reconnectAction.command_hint || reconnectAction.reason || undefined}
                    >
                        <KeyRound className="mr-2 h-4 w-4"/>
                        {copiedCommand === reconnectAction.command_hint ? "Copied" : "Reconnect"}
                    </Button>
                )}
                <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setExpandedSource(expandedSource === state.source_id ? null : state.source_id)}
                    disabled={!historyAction?.enabled}
                    title={historyAction?.reason || undefined}
                >
                    <ChevronDown className={`mr-2 h-4 w-4 transition-transform ${expandedSource === state.source_id ? "rotate-180" : ""}`}/>
                    Last Run
                </Button>
            </div>
        );
    };

    return (
        <section className="grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
            <div className="rounded-md border border-zinc-200 bg-white">
                <div className="flex items-center justify-between border-b border-zinc-200 p-4">
                    <h2 className="text-base font-semibold">Source Connections</h2>
                    <Button size="sm" onClick={() => onSync()} disabled={syncing || configuredSyncCount === 0}>
                        <RefreshCw className={`mr-2 h-4 w-4 ${syncing ? "animate-spin" : ""}`}/>
                        Sync Configured
                    </Button>
                </div>
                <div className="grid gap-3 border-b border-zinc-100 p-4 text-sm sm:grid-cols-3">
                    <div>
                        <div className="text-xs font-medium uppercase text-zinc-500">Configured</div>
                        <div className="mt-1 font-semibold text-zinc-900">{configuredCount} of {states.length}</div>
                    </div>
                    <div>
                        <div className="text-xs font-medium uppercase text-zinc-500">Needs Attention</div>
                        <div className="mt-1 font-semibold text-amber-900">{attentionCount}</div>
                    </div>
                    <div>
                        <div className="text-xs font-medium uppercase text-zinc-500">No Data</div>
                        <div className="mt-1 font-semibold text-zinc-900">{noDataCount}</div>
                    </div>
                </div>
                <div className="grid gap-2 p-4 md:grid-cols-2">
                    {states.map(state => (
                        <div key={state.source_id} className="rounded-md border border-zinc-200 p-3">
                            <div className="flex items-center justify-between gap-3">
                                <div className="min-w-0">
                                    <div className="truncate text-sm font-medium">{state.label}</div>
                                    <div className="truncate text-xs text-zinc-500">{state.source_families.join(", ")}</div>
                                </div>
                                <span className={`shrink-0 rounded-md px-2 py-1 text-xs font-medium ${statusClass(state.status)}`}>{state.status}</span>
                            </div>
                            <div className="mt-2 text-xs text-zinc-500">{state.reason}</div>
                            {(state.providers?.length || 0) > 0 && (
                                <div className="mt-3 border-t border-zinc-100 pt-3">
                                    <div className="mb-2 text-xs font-medium text-zinc-600">
                                        Providers {state.configured_provider_count || 0} of {state.provider_count || state.providers?.length || 0} configured
                                    </div>
                                    <div className="space-y-2">
                                        {state.providers?.map(provider => (
                                            <div key={provider.connection} className="rounded-md border border-zinc-100 p-2 text-xs">
                                                <div className="flex items-center justify-between gap-2">
                                                    <span className="min-w-0 truncate text-zinc-700">{provider.provider_label || provider.provider}</span>
                                                    <span className={`shrink-0 rounded-md px-2 py-1 font-medium ${statusClass(provider.status)}`}>{provider.status}</span>
                                                </div>
                                                {provider.reconnect_command && (
                                                    <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-center">
                                                        <code className="min-w-0 flex-1 break-words rounded-md bg-zinc-50 p-2 font-mono text-[11px] text-zinc-700">{provider.reconnect_command}</code>
                                                        <Button type="button" size="sm" variant="outline" onClick={() => copyCommand(provider.reconnect_command)}>
                                                            <ClipboardCopy className="mr-2 h-4 w-4"/>
                                                            {copiedCommand === provider.reconnect_command ? "Copied" : "Copy"}
                                                        </Button>
                                                    </div>
                                                )}
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}
                            <div className="mt-3">
                                <SourceLastRun run={state.last_run}/>
                            </div>
                            <ActionButtons state={state}/>
                            {expandedSource === state.source_id && (
                                <div className="mt-3 space-y-2 border-t border-zinc-100 pt-3">
                                    {(state.recent_runs || []).slice(0, 3).map(run => (
                                        <SourceLastRun key={run.batch_id} run={run}/>
                                    ))}
                                    {state.actions?.find(action => action.id === "reconnect")?.command_hint && (
                                        <div className="flex flex-col gap-2 rounded-md border border-amber-200 bg-amber-50 p-2 text-xs text-amber-900 sm:flex-row sm:items-center">
                                            <code className="min-w-0 flex-1 break-words font-mono">{state.actions.find(action => action.id === "reconnect")?.command_hint}</code>
                                            <Button
                                                type="button"
                                                size="sm"
                                                variant="outline"
                                                onClick={() => copyCommand(state.actions?.find(action => action.id === "reconnect")?.command_hint)}
                                            >
                                                <ClipboardCopy className="mr-2 h-4 w-4"/>
                                                {copiedCommand === state.actions.find(action => action.id === "reconnect")?.command_hint ? "Copied" : "Copy"}
                                            </Button>
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                    ))}
                </div>
            </div>
            <div className="rounded-md border border-zinc-200 bg-white">
                <div className="flex items-center justify-between border-b border-zinc-200 p-4">
                    <h2 className="text-base font-semibold">Freshness</h2>
                    <Link className="inline-flex items-center gap-2 rounded-md border border-zinc-200 px-3 py-2 text-sm font-medium hover:bg-zinc-50" href="/source">
                        Sources
                        <ExternalLink className="h-4 w-4"/>
                    </Link>
                </div>
                <div className="divide-y divide-zinc-100">
                    {freshness.slice(0, 12).map((row, index) => (
                        <div key={`${row.source_family}-${row.artifact_type}-${index}`} className="p-3 text-sm">
                            <div className="flex items-center justify-between gap-2">
                                <span className="font-medium">{row.source_family}</span>
                                <span className={`rounded-md px-2 py-1 text-xs ${statusClass(row.freshness_status || "")}`}>{row.freshness_status || "unknown"}</span>
                            </div>
                            <div className="mt-1 text-xs text-zinc-500">{formatDate(row.last_successful_refresh)}</div>
                        </div>
                    ))}
                </div>
            </div>
        </section>
    );
}

function DashboardInner() {
    const params = useSearchParams();
    const section = getDashboardSection(params.get("section")).id;
    const [payload, setPayload] = useState<DashboardPayload | null>(null);
    const [loading, setLoading] = useState(false);
    const [syncing, setSyncing] = useState(false);
    const [syncResults, setSyncResults] = useState<Array<{source?: string; status?: string; reason?: string}>>([]);
    const [ascvd, setAscvd] = useState<{ok?: boolean; blocked?: boolean; risk_pct?: number | null} | null>(null);

    const loadDashboard = async () => {
        setLoading(true);
        try {
            const response = await fetch(`/api/health-os/dashboard?section=${section}&days=7`);
            const data = await response.json() as DashboardPayload;
            setPayload(data);
        } catch {
            // Network/parse failure (route 500 with non-JSON body, fetch reject):
            // surface the unavailable banner instead of a stuck spinner.
            setPayload({ok: false, engine: "unavailable", error: "Could not reach the Health OS bridge."} as DashboardPayload);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        void loadDashboard();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [section]);

    useEffect(() => {
        // ASCVD is section-independent; fetch once for the Now-row tile (full panel on /longevity).
        fetch("/api/health-os/ascvd-risk")
            .then(r => r.json())
            .then(setAscvd)
            .catch(() => setAscvd({ok: false}));
    }, []);

    const snapshot = payload?.snapshot;
    const vitals = snapshot?.vitals_latest || [];
    const labs = snapshot?.latest_key_labs || [];
    const systolic = latestVital(vitals, "blood_pressure_systolic");
    const diastolic = latestVital(vitals, "blood_pressure_diastolic");
    const heartRate = latestVital(vitals, "heart_rate");
    const cgm = snapshot?.cgm_summary;
    const activeSection = getDashboardSection(section);
    const sections = payload?.sections || {};
    const connectionStates = payload?.connection_states || [];

    const syncConfigured = async (selectedSources?: string[]) => {
        const sources = selectedSources || connectionStates.filter(state => state.configured && state.sync_id).map(state => state.sync_id as string);
        if (sources.length === 0) return;
        setSyncing(true);
        setSyncResults([]);
        try {
            const response = await fetch("/api/health-os/sync", {
                method: "POST",
                headers: {"Content-Type": "application/json"},
                body: JSON.stringify({sources, days: 30}),
            });
            const data = await response.json() as {results?: Array<{source?: string; status?: string; reason?: string}>};
            setSyncResults(data.results || []);
            await loadDashboard();
        } finally {
            setSyncing(false);
        }
    };

    return (
        <HealthOsShell
            title={activeSection.label}
            actions={
                <>
                    <Button variant="outline" size="sm" onClick={loadDashboard} disabled={loading}>
                        <RefreshCw className={`mr-2 h-4 w-4 ${loading ? "animate-spin" : ""}`}/>
                        Refresh
                    </Button>
                    <Link href="/longevity" className="inline-flex h-9 items-center gap-2 rounded-md border border-zinc-200 bg-white px-3 text-sm font-medium text-zinc-700 hover:bg-zinc-100">
                        <HeartPulse className="h-4 w-4"/> Longevity
                    </Link>
                    <Link href="/ask" className="inline-flex h-9 items-center gap-2 rounded-md border border-zinc-200 bg-white px-3 text-sm font-medium text-zinc-700 hover:bg-zinc-100">
                        <MessageCircleQuestion className="h-4 w-4"/> Ask
                    </Link>
                    <ShareButton/>
                    <DashboardChatDrawer section={section as DashboardSectionId}/>
                </>
            }
        >
            <EngineStateBanner payload={payload}/>

            <section className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
                <StatCard
                    label="Glucose"
                    value={`${formatNumber(cgm?.mean_mg_dl, 1)} mg/dL`}
                    detail={`${formatNumber(cgm?.tir_70_180_pct, 0)}% in range - ${cgm?.reading_count || 0} readings`}
                />
                <StatCard
                    label="Blood Pressure"
                    value={systolic?.value_numeric && diastolic?.value_numeric ? `${systolic.value_numeric}/${diastolic.value_numeric}` : "Not available"}
                    detail={formatDate(systolic?.measured_at)}
                />
                <StatCard
                    label="Heart Rate"
                    value={heartRate?.value_numeric ? `${heartRate.value_numeric} ${heartRate.unit || ""}`.trim() : "Not available"}
                    detail={formatDate(heartRate?.measured_at)}
                />
                <StatCard
                    label="Weight"
                    value={snapshot?.anthropometrics?.weight_lb ? `${formatNumber(snapshot.anthropometrics.weight_lb, 1)} lb` : "Not available"}
                    detail={snapshot?.anthropometrics?.bmi ? `BMI ${formatNumber(snapshot.anthropometrics.bmi, 1)} - ${formatDate(snapshot.anthropometrics.measured_at)}` : undefined}
                />
                <StatCard
                    label="10-yr ASCVD"
                    value={ascvd?.blocked ? "Needs data" : (typeof ascvd?.risk_pct === "number" ? `${ascvd.risk_pct.toFixed(1)}%` : "Not available")}
                    detail={ascvd?.blocked ? "Add profile on /longevity" : "PREVENT estimate"}
                />
            </section>

            {syncResults.length > 0 && (
                <section className="grid gap-2 md:grid-cols-3">
                    {syncResults.map(result => (
                        <div key={`${result.source}-${result.status}`} className="rounded-md border border-zinc-200 bg-white p-3 text-sm">
                            <div className="font-medium">{result.source}</div>
                            <div className="mt-1 text-xs text-zinc-500">{result.status}{result.reason ? ` - ${result.reason}` : ""}</div>
                        </div>
                    ))}
                </section>
            )}

            {section === "alerts" && <DashboardAlertsPanel alerts={sections.alerts?.alerts || []}/>}
            {section === "calendar" && <UpcomingAppointments events={sections.calendar?.upcoming_appointments || payload?.upcoming_events || []}/>}
            {section === "journal" && <JournalPanel payload={sections.journal}/>}
            {section === "measures" && (
                <DashboardMeasuresPanel
                    labs={selectedLabs(sections.measures?.latest_key_labs || labs)}
                    vitals={sections.measures?.latest_vitals || vitals}
                    cgm={sections.measures?.cgm_summary || cgm}
                    genetics={sections.measures?.genetics_flags}
                    sourceStates={sections.measures?.source_states || []}
                />
            )}
            {section === "meds" && (
                <DashboardMedsPanel
                    adherenceSummary={sections.meds?.adherence_summary || snapshot?.adherence_summary}
                    safety={sections.meds?.safety_workflow_outputs}
                />
            )}
            {section === "sources" && (
                <SourcesPanel
                    states={sections.sources?.connection_states || connectionStates}
                    freshness={sections.sources?.source_freshness || snapshot?.source_freshness || []}
                    onSync={syncConfigured}
                    syncing={syncing}
                />
            )}
        </HealthOsShell>
    );
}

export default function DashboardView() {
    return (
        <Suspense fallback={<main className="p-6 text-sm text-zinc-500">Loading dashboard...</main>}>
            <DashboardInner/>
        </Suspense>
    );
}
