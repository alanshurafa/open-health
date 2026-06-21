"use client";

import React, {Suspense, useEffect, useMemo, useState} from "react";
import Link from "next/link";
import {useSearchParams} from "next/navigation";
import dayjs from "@/lib/dayjs";
import {Button} from "@/components/ui/button";
import {CalendarDays, ChevronLeft, ChevronRight, Download, List, RefreshCw, Rows3, Search, SquarePlus, X} from "lucide-react";
import HealthOsShell from "@/components/health-os/health-os-shell";

type CalendarEvent = {
    id: number;
    starts_at: string;
    ends_at?: string | null;
    provider_slug?: string | null;
    specialty?: string | null;
    clinician?: string | null;
    purpose?: string | null;
    appointment_status?: string | null;
    location?: string | null;
    visit_type?: string | null;
};

type FreshnessRow = {
    source_location: string;
    last_attempted_refresh?: string | null;
    last_successful_refresh?: string | null;
    freshness_status?: string | null;
};

type CalendarPayload = {
    ok: boolean;
    events: CalendarEvent[];
    freshness: FreshnessRow[];
    error?: string;
};

type SyncProvider = {
    connection?: string;
    provider: string;
    ok: boolean;
    status: string;
    appointments: number;
    appointment_capability?: string;
    reason?: string;
    reconnect_command?: string;
};

const syncStatusClass = (provider: SyncProvider) => {
    if (provider.ok) return "border-emerald-200 bg-emerald-50 text-emerald-900";
    if (provider.status === "reconnect_required") return "border-amber-200 bg-amber-50 text-amber-900";
    return "border-rose-200 bg-rose-50 text-rose-900";
};

const statusClass = (status?: string | null) => {
    const normalized = (status || "").toLowerCase();
    if (["booked", "scheduled", "arrived", "fulfilled"].includes(normalized)) return "border-emerald-200 bg-emerald-50 text-emerald-900";
    if (["cancelled", "canceled", "noshow", "entered-in-error"].includes(normalized)) return "border-rose-200 bg-rose-50 text-rose-900";
    if (["proposed", "pending", "waitlist"].includes(normalized)) return "border-amber-200 bg-amber-50 text-amber-900";
    return "border-zinc-200 bg-zinc-50 text-zinc-800";
};

function EventRow({event, focused}: { event: CalendarEvent; focused?: boolean }) {
    return (
        <div className={`rounded-md border p-3 ${focused ? "ring-2 ring-zinc-900" : ""} ${statusClass(event.appointment_status)}`}>
            <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                    <div className="truncate text-sm font-semibold">{event.purpose || event.specialty || "Appointment"}</div>
                    <div className="mt-1 text-xs">
                        {dayjs(event.starts_at).format("MMM D, YYYY h:mm A")}
                        {event.ends_at ? ` - ${dayjs(event.ends_at).format("h:mm A")}` : ""}
                    </div>
                    <div className="mt-1 truncate text-xs opacity-80">
                        {[event.provider_slug, event.clinician, event.location].filter(Boolean).join(" - ")}
                    </div>
                </div>
                <Link
                    className="shrink-0 rounded-md p-1.5 hover:bg-white/70"
                    href={`/journal?appointmentId=${event.id}`}
                    aria-label="Journal from appointment"
                >
                    <SquarePlus className="h-4 w-4"/>
                </Link>
            </div>
        </div>
    );
}

function CalendarInner() {
    const params = useSearchParams();
    const focusedAppointmentId = params.get("appointmentId");
    const [cursor, setCursor] = useState(dayjs().startOf("month"));
    const [mode, setMode] = useState<"month" | "week" | "list">("month");
    const [payload, setPayload] = useState<CalendarPayload | null>(null);
    const [syncProviders, setSyncProviders] = useState<SyncProvider[]>([]);
    const [providerFilter, setProviderFilter] = useState("all");
    const [statusFilter, setStatusFilter] = useState("all");
    const [typeFilter, setTypeFilter] = useState("all");
    const [searchTerm, setSearchTerm] = useState("");
    const [loading, setLoading] = useState(false);
    const [syncing, setSyncing] = useState(false);

    const range = useMemo(() => {
        if (mode === "week") {
            return {
                start: cursor.startOf("week").toISOString(),
                end: cursor.endOf("week").toISOString(),
            };
        }
        return {
            start: cursor.startOf("month").subtract(7, "day").toISOString(),
            end: cursor.endOf("month").add(7, "day").toISOString(),
        };
    }, [cursor, mode]);

    const loadCalendar = async () => {
        setLoading(true);
        try {
            const response = await fetch(`/api/health-os/calendar?start=${encodeURIComponent(range.start)}&end=${encodeURIComponent(range.end)}`);
            const data = await response.json() as CalendarPayload;
            setPayload(data);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        void loadCalendar();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [range.start, range.end]);

    useEffect(() => {
        if (focusedAppointmentId) setMode("list");
    }, [focusedAppointmentId]);

    const events = useMemo(() => payload?.events || [], [payload?.events]);
    const providers = useMemo(() => Array.from(new Set(events.map(event => event.provider_slug).filter(Boolean) as string[])).sort(), [events]);
    const statuses = useMemo(() => Array.from(new Set(events.map(event => event.appointment_status).filter(Boolean) as string[])).sort(), [events]);
    const visitTypes = useMemo(() => Array.from(new Set(events.map(event => event.visit_type).filter(Boolean) as string[])).sort(), [events]);
    const filteredEvents = useMemo(() => {
        const search = searchTerm.trim().toLowerCase();
        return events.filter(event => {
            const providerMatches = providerFilter === "all" || event.provider_slug === providerFilter;
            const statusMatches = statusFilter === "all" || event.appointment_status === statusFilter;
            const typeMatches = typeFilter === "all" || event.visit_type === typeFilter;
            const searchMatches = !search || [
                event.purpose,
                event.specialty,
                event.clinician,
                event.location,
                event.provider_slug,
                event.visit_type,
            ].filter(Boolean).join(" ").toLowerCase().includes(search);
            return providerMatches && statusMatches && typeMatches && searchMatches;
        });
    }, [events, providerFilter, searchTerm, statusFilter, typeFilter]);
    const eventsByDate = useMemo(() => {
        const grouped = new Map<string, CalendarEvent[]>();
        for (const event of filteredEvents) {
            const key = dayjs(event.starts_at).format("YYYY-MM-DD");
            grouped.set(key, [...(grouped.get(key) || []), event]);
        }
        return grouped;
    }, [filteredEvents]);

    const monthDays = useMemo(() => {
        const start = cursor.startOf("month");
        const leading = start.day();
        const days: Array<dayjs.Dayjs | null> = Array.from({length: leading}, () => null);
        for (let day = 0; day < cursor.daysInMonth(); day += 1) {
            days.push(start.add(day, "day"));
        }
        while (days.length % 7 !== 0) days.push(null);
        return days;
    }, [cursor]);

    const sync = async () => {
        setSyncing(true);
        setSyncProviders([]);
        try {
            const response = await fetch("/api/health-os/mychart-sync", {
                method: "POST",
                headers: {"Content-Type": "application/json"},
                body: JSON.stringify({
                    start: dayjs().subtract(180, "day").toISOString(),
                    end: dayjs().add(365, "day").toISOString(),
                }),
            });
            const data = await response.json() as { providers?: SyncProvider[] };
            setSyncProviders(data.providers || []);
            await loadCalendar();
        } finally {
            setSyncing(false);
        }
    };

    const visibleEvents = mode === "week"
        ? filteredEvents.filter(event => dayjs(event.starts_at).isAfter(cursor.startOf("week").subtract(1, "minute")) && dayjs(event.starts_at).isBefore(cursor.endOf("week").add(1, "minute")))
        : mode === "month"
            ? filteredEvents.filter(event => dayjs(event.starts_at).isSame(cursor, "month"))
            : filteredEvents;

    const clearFilters = () => {
        setProviderFilter("all");
        setStatusFilter("all");
        setTypeFilter("all");
        setSearchTerm("");
    };

    return (
        <HealthOsShell
            title="Calendar"
            actions={
                <>
                    <Button variant="outline" size="sm" onClick={() => setCursor(dayjs())}>Today</Button>
                    <Button variant="outline" size="sm" onClick={() => setCursor(cursor.subtract(1, mode === "week" ? "week" : "month"))} aria-label="Previous">
                        <ChevronLeft className="h-4 w-4"/>
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => setCursor(cursor.add(1, mode === "week" ? "week" : "month"))} aria-label="Next">
                        <ChevronRight className="h-4 w-4"/>
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => setMode("month")}><CalendarDays className="mr-2 h-4 w-4"/>Month</Button>
                    <Button variant="outline" size="sm" onClick={() => setMode("week")}><Rows3 className="mr-2 h-4 w-4"/>Week</Button>
                    <Button variant="outline" size="sm" onClick={() => setMode("list")}><List className="mr-2 h-4 w-4"/>List</Button>
                    <a
                        href="/api/health-os/calendar-export"
                        download="health-os-calendar.ics"
                        className="inline-flex h-9 items-center gap-2 rounded-md border border-zinc-200 bg-white px-3 text-sm font-medium text-zinc-700 transition-colors hover:bg-zinc-100"
                    >
                        <Download className="h-4 w-4"/>Export .ics
                    </a>
                    <Button size="sm" onClick={sync} disabled={syncing}>
                        <RefreshCw className={`mr-2 h-4 w-4 ${syncing ? "animate-spin" : ""}`}/>
                        Sync
                    </Button>
                </>
            }
        >

                <section className="grid gap-3 md:grid-cols-3">
                    <div className="rounded-md border border-zinc-200 bg-white p-3">
                        <div className="text-xs text-zinc-500">Visible range</div>
                        <div className="text-sm font-medium">{dayjs(range.start).format("MMM D")} - {dayjs(range.end).format("MMM D, YYYY")}</div>
                    </div>
                    <div className="rounded-md border border-zinc-200 bg-white p-3">
                        <div className="text-xs text-zinc-500">Appointments</div>
                        <div className="text-sm font-medium">{visibleEvents.length}</div>
                    </div>
                    <div className="rounded-md border border-zinc-200 bg-white p-3">
                        <div className="text-xs text-zinc-500">Last successful sync</div>
                        <div className="truncate text-sm font-medium">
                            {payload?.freshness?.[0]?.last_successful_refresh ? dayjs(payload.freshness[0].last_successful_refresh).format("MMM D, h:mm A") : "Not available"}
                        </div>
                    </div>
                </section>

                <section className="rounded-md border border-zinc-200 bg-white p-3">
                    <div className="grid gap-2 md:grid-cols-[1fr_0.8fr_0.8fr_0.8fr_auto]">
                        <label className="relative">
                            <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-zinc-400"/>
                            <input
                                className="h-10 w-full rounded-md border border-zinc-300 pl-9 pr-3 text-sm"
                                value={searchTerm}
                                onChange={event => setSearchTerm(event.target.value)}
                                placeholder="Search appointments"
                            />
                        </label>
                        <select className="h-10 rounded-md border border-zinc-300 px-3 text-sm" value={providerFilter} onChange={event => setProviderFilter(event.target.value)}>
                            <option value="all">All providers</option>
                            {providers.map(provider => <option key={provider} value={provider}>{provider}</option>)}
                        </select>
                        <select className="h-10 rounded-md border border-zinc-300 px-3 text-sm" value={statusFilter} onChange={event => setStatusFilter(event.target.value)}>
                            <option value="all">All statuses</option>
                            {statuses.map(status => <option key={status} value={status}>{status}</option>)}
                        </select>
                        <select className="h-10 rounded-md border border-zinc-300 px-3 text-sm" value={typeFilter} onChange={event => setTypeFilter(event.target.value)}>
                            <option value="all">All visit types</option>
                            {visitTypes.map(type => <option key={type} value={type}>{type}</option>)}
                        </select>
                        <Button variant="outline" size="sm" onClick={clearFilters}>
                            <X className="mr-2 h-4 w-4"/>
                            Clear
                        </Button>
                    </div>
                </section>

                {syncProviders.length > 0 && (
                    <section className="grid gap-2 md:grid-cols-3">
                        {syncProviders.map(provider => (
                            <div key={`${provider.connection || provider.provider}-${provider.status}`} className={`rounded-md border p-3 text-sm ${syncStatusClass(provider)}`}>
                                <div className="font-medium">{provider.connection || provider.provider}</div>
                                <div className="text-xs text-zinc-500">{provider.status} - {provider.appointments} appointments</div>
                                {provider.reason && <div className="mt-2 text-xs">{provider.reason}</div>}
                                {provider.reconnect_command && <div className="mt-2 break-words rounded-md bg-white/70 p-2 font-mono text-xs">{provider.reconnect_command}</div>}
                            </div>
                        ))}
                    </section>
                )}

                {payload && !payload.ok && (
                    <div className="rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">{payload.error || "Calendar bridge unavailable"}</div>
                )}

                {mode === "month" && (
                    <section className="overflow-hidden rounded-md border border-zinc-200 bg-white">
                        <div className="grid grid-cols-7 border-b border-zinc-200 text-xs font-medium text-zinc-500">
                            {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map(day => <div key={day} className="p-2">{day}</div>)}
                        </div>
                        <div className="grid grid-cols-7">
                            {monthDays.map((day, index) => {
                                const key = day ? day.format("YYYY-MM-DD") : `blank-${index}`;
                                const dayEvents = day ? eventsByDate.get(key) || [] : [];
                                return (
                                    <div key={key} className="min-h-32 border-b border-r border-zinc-100 p-2">
                                        {day && <div className="mb-2 text-xs font-medium text-zinc-600">{day.date()}</div>}
                                        <div className="space-y-1">
                                            {dayEvents.slice(0, 3).map(event => (
                                                <div key={event.id} className="truncate rounded border border-zinc-200 bg-zinc-50 px-2 py-1 text-xs">
                                                    {dayjs(event.starts_at).format("h:mm A")} {event.purpose || event.specialty || "Appointment"}
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </section>
                )}

                {(mode === "week" || mode === "list") && (
                    <section className="space-y-3">
                        {visibleEvents.map(event => (
                            <EventRow key={event.id} event={event} focused={String(event.id) === focusedAppointmentId}/>
                        ))}
                        {!loading && visibleEvents.length === 0 && (
                            <div className="rounded-md border border-zinc-200 bg-white p-6 text-sm text-zinc-500">No appointments in this range.</div>
                        )}
                    </section>
                )}
        </HealthOsShell>
    );
}

export default function CalendarView() {
    return (
        <Suspense fallback={<main className="p-6 text-sm text-zinc-500">Loading calendar...</main>}>
            <CalendarInner/>
        </Suspense>
    );
}
