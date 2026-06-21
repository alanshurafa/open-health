"use client";

import React, {Suspense, useEffect, useMemo, useState} from "react";
import Link from "next/link";
import {useSearchParams} from "next/navigation";
import dayjs from "@/lib/dayjs";
import {Button} from "@/components/ui/button";
import {Filter, RefreshCw, Search, X} from "lucide-react";
import JournalEntryForm from "@/components/health-os/journal-entry-form";
import HealthOsShell from "@/components/health-os/health-os-shell";

type JournalEntry = {
    id: number;
    recorded_at: string;
    entry_type: string;
    title?: string | null;
    body: string;
    body_areas: string[];
    symptom_names: string[];
    severity_score?: number | null;
    tags: string[];
    links?: Array<{
        linked_table: string;
        linked_record_id: string;
        link_label?: string | null;
    }>;
};

function JournalInner() {
    const params = useSearchParams();
    const appointmentId = params.get("appointmentId");
    const [entries, setEntries] = useState<JournalEntry[]>([]);
    const [searchTerm, setSearchTerm] = useState("");
    const [tag, setTag] = useState("");
    const [bodyArea, setBodyArea] = useState("all");
    const [entryType, setEntryType] = useState("all");
    const [minSeverity, setMinSeverity] = useState("");
    const [maxSeverity, setMaxSeverity] = useState("");
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const loadEntries = async () => {
        setLoading(true);
        setError(null);
        try {
            const response = await fetch("/api/health-os/journal");
            const payload = await response.json() as {ok?: boolean; entries?: JournalEntry[]; error?: string};
            if (!response.ok || !payload.ok) {
                setError(payload.error || "Journal bridge unavailable");
                setEntries([]);
                return;
            }
            setEntries(payload.entries || []);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        void loadEntries();
    }, []);

    const availableTags = useMemo(() => Array.from(new Set(entries.flatMap(entry => entry.tags))).filter(Boolean).sort(), [entries]);
    const availableBodyAreas = useMemo(() => Array.from(new Set(entries.flatMap(entry => entry.body_areas))).filter(Boolean).sort(), [entries]);

    const visibleEntries = useMemo(() => {
        const search = searchTerm.trim().toLowerCase();
        const tagFilter = tag.trim().toLowerCase();
        const min = minSeverity ? Number(minSeverity) : null;
        const max = maxSeverity ? Number(maxSeverity) : null;
        return entries.filter(entry => {
            const severity = entry.severity_score || 0;
            const typeMatches = entryType === "all" || entry.entry_type === entryType;
            const tagMatches = !tagFilter || entry.tags.some(item => item.toLowerCase().includes(tagFilter));
            const bodyAreaMatches = bodyArea === "all" || entry.body_areas.includes(bodyArea);
            const minMatches = min === null || severity >= min;
            const maxMatches = max === null || severity <= max;
            const searchMatches = !search || [
                entry.title,
                entry.body,
                entry.entry_type,
                ...entry.tags,
                ...entry.body_areas,
                ...entry.symptom_names,
            ].filter(Boolean).join(" ").toLowerCase().includes(search);
            return typeMatches && tagMatches && bodyAreaMatches && minMatches && maxMatches && searchMatches;
        });
    }, [bodyArea, entries, entryType, maxSeverity, minSeverity, searchTerm, tag]);

    const clearFilters = () => {
        setSearchTerm("");
        setTag("");
        setBodyArea("all");
        setEntryType("all");
        setMinSeverity("");
        setMaxSeverity("");
    };

    return (
        <HealthOsShell
            title="Journal"
            maxWidth="max-w-5xl"
            actions={
                    <Button variant="outline" size="sm" onClick={loadEntries} disabled={loading}>
                        <RefreshCw className={`mr-2 h-4 w-4 ${loading ? "animate-spin" : ""}`}/>
                        Refresh
                    </Button>
            }
        >

                <JournalEntryForm appointmentId={appointmentId} onSaved={loadEntries}/>

                <section className="rounded-md border border-zinc-200 bg-white p-3">
                    <div className="grid gap-2 md:grid-cols-[auto_1fr_0.8fr_0.8fr_0.8fr_0.5fr_0.5fr_auto]">
                        <Filter className="hidden h-4 w-4 text-zinc-500 md:block"/>
                        <label className="relative">
                            <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-zinc-400"/>
                            <input
                                className="h-10 w-full rounded-md border border-zinc-300 pl-9 pr-3 text-sm"
                                value={searchTerm}
                                onChange={event => setSearchTerm(event.target.value)}
                                placeholder="Search journal"
                            />
                        </label>
                        <input
                            className="h-10 rounded-md border border-zinc-300 px-3 text-sm"
                            value={tag}
                            onChange={event => setTag(event.target.value)}
                            placeholder="Filter tag"
                        />
                        <select
                            className="h-10 rounded-md border border-zinc-300 px-3 text-sm"
                            value={bodyArea}
                            onChange={event => setBodyArea(event.target.value)}
                        >
                            <option value="all">All body areas</option>
                            {availableBodyAreas.map(area => <option key={area} value={area}>{area}</option>)}
                        </select>
                        <select
                            className="h-10 rounded-md border border-zinc-300 px-3 text-sm"
                            value={entryType}
                            onChange={event => setEntryType(event.target.value)}
                        >
                            <option value="all">All types</option>
                            <option value="general">General</option>
                            <option value="body">Body</option>
                            <option value="symptom">Symptom</option>
                            <option value="appointment">Appointment</option>
                            <option value="experiment">Experiment</option>
                        </select>
                        <input className="h-10 rounded-md border border-zinc-300 px-3 text-sm" type="number" min={1} max={10} value={minSeverity} onChange={event => setMinSeverity(event.target.value)} placeholder="Min"/>
                        <input className="h-10 rounded-md border border-zinc-300 px-3 text-sm" type="number" min={1} max={10} value={maxSeverity} onChange={event => setMaxSeverity(event.target.value)} placeholder="Max"/>
                        <Button variant="outline" size="sm" onClick={clearFilters}>
                            <X className="mr-2 h-4 w-4"/>
                            Clear
                        </Button>
                    </div>
                    {(availableTags.length > 0 || availableBodyAreas.length > 0) && (
                        <div className="mt-3 flex flex-wrap gap-2">
                            {availableTags.slice(0, 10).map(item => (
                                <button
                                    key={`tag-${item}`}
                                    type="button"
                                    className="rounded-md border border-zinc-200 bg-zinc-50 px-2 py-1 text-xs text-zinc-600 hover:bg-zinc-100"
                                    onClick={() => setTag(item)}
                                >
                                    {item}
                                </button>
                            ))}
                            {availableBodyAreas.slice(0, 8).map(item => (
                                <button
                                    key={`area-${item}`}
                                    type="button"
                                    className="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-1 text-xs text-emerald-800 hover:bg-emerald-100"
                                    onClick={() => setBodyArea(item)}
                                >
                                    {item}
                                </button>
                            ))}
                        </div>
                    )}
                    <div className="mt-3 grid gap-2 text-xs text-zinc-500 sm:grid-cols-3">
                        <div>{visibleEntries.length} visible</div>
                        <div>{entries.length} total</div>
                        <div>{visibleEntries.filter(entry => (entry.severity_score || 0) >= 7).length} high severity</div>
                    </div>
                </section>

                {error && <div className="rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">{error}</div>}

                <section className="space-y-3">
                    {visibleEntries.map(entry => (
                        <article key={entry.id} className="rounded-md border border-zinc-200 bg-white p-4">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <div>
                                    <h2 className="text-base font-semibold">{entry.title || entry.entry_type}</h2>
                                    <div className="text-xs text-zinc-500">{dayjs(entry.recorded_at).format("MMM D, YYYY h:mm A")}</div>
                                </div>
                                {entry.severity_score && <div className="rounded-md border border-zinc-200 px-2 py-1 text-xs">Severity {entry.severity_score}</div>}
                            </div>
                            <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-zinc-800">{entry.body}</p>
                            <div className="mt-3 flex flex-wrap gap-2">
                                {[...entry.tags, ...entry.body_areas, ...entry.symptom_names].map(item => (
                                    <span key={item} className="rounded-md border border-zinc-200 bg-zinc-50 px-2 py-1 text-xs text-zinc-600">{item}</span>
                                ))}
                                {(entry.links || []).map(link => (
                                    link.linked_table === "appointments" ? (
                                        <Link
                                            key={`${link.linked_table}-${link.linked_record_id}`}
                                            className="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-1 text-xs text-emerald-800 hover:bg-emerald-100"
                                            href={`/calendar?appointmentId=${encodeURIComponent(link.linked_record_id)}`}
                                        >
                                            {link.link_label || `Appointment #${link.linked_record_id}`}
                                        </Link>
                                    ) : (
                                        <span key={`${link.linked_table}-${link.linked_record_id}`} className="rounded-md border border-zinc-200 bg-zinc-50 px-2 py-1 text-xs text-zinc-600">
                                            {link.link_label || `${link.linked_table} #${link.linked_record_id}`}
                                        </span>
                                    )
                                ))}
                            </div>
                        </article>
                    ))}
                    {!loading && visibleEntries.length === 0 && (
                        <div className="rounded-md border border-zinc-200 bg-white p-6 text-sm text-zinc-500">No journal entries match the current filters.</div>
                    )}
                </section>
        </HealthOsShell>
    );
}

export default function JournalView() {
    return (
        <Suspense fallback={<main className="p-6 text-sm text-zinc-500">Loading journal...</main>}>
            <JournalInner/>
        </Suspense>
    );
}
