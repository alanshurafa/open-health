"use client";

import React, {useEffect, useState} from "react";
import {Button} from "@/components/ui/button";
import {Save} from "lucide-react";

type Props = {
    appointmentId?: string | null;
    onSaved: () => void;
};

type AppointmentContext = {
    ok?: boolean;
    event?: {
        id: number;
        starts_at: string;
        provider_slug?: string | null;
        specialty?: string | null;
        clinician?: string | null;
        purpose?: string | null;
        location?: string | null;
    } | null;
    journal_context?: {
        title?: string;
        entry_type?: string;
        tags?: string[];
        links?: string[];
        summary?: string;
    };
};

const splitTerms = (value: string) => value.split(",").map(item => item.trim()).filter(Boolean);

export default function JournalEntryForm({appointmentId, onSaved}: Props) {
    const [title, setTitle] = useState("");
    const [body, setBody] = useState("");
    const [entryType, setEntryType] = useState(appointmentId ? "appointment" : "general");
    const [severityScore, setSeverityScore] = useState(3);
    const [bodyAreas, setBodyAreas] = useState("");
    const [symptoms, setSymptoms] = useState("");
    const [tags, setTags] = useState("");
    const [appointmentContext, setAppointmentContext] = useState<AppointmentContext | null>(null);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        if (!appointmentId) return;
        let cancelled = false;
        fetch(`/api/health-os/calendar-event?id=${encodeURIComponent(appointmentId)}`)
            .then(response => response.json())
            .then((payload: AppointmentContext) => {
                if (cancelled || !payload.ok) return;
                setAppointmentContext(payload);
                setEntryType(payload.journal_context?.entry_type || "appointment");
                setTitle(current => current || payload.journal_context?.title || "");
                setTags(current => current || (payload.journal_context?.tags || []).join(", "));
            })
            .catch(() => undefined);
        return () => {
            cancelled = true;
        };
    }, [appointmentId]);

    const save = async () => {
        setSaving(true);
        setError(null);
        try {
            const response = await fetch("/api/health-os/journal", {
                method: "POST",
                headers: {"Content-Type": "application/json"},
                body: JSON.stringify({
                    title: title || undefined,
                    body,
                    entryType,
                    severityScore,
                    bodyAreas: splitTerms(bodyAreas),
                    symptomNames: splitTerms(symptoms),
                    tags: splitTerms(tags),
                    links: appointmentContext?.journal_context?.links || (appointmentId ? [`appointment:${appointmentId}`] : []),
                }),
            });
            const payload = await response.json() as {ok?: boolean; error?: string};
            if (!response.ok || !payload.ok) {
                setError(payload.error || "Journal entry was not saved.");
                return;
            }
            setTitle("");
            setBody("");
            setBodyAreas("");
            setSymptoms("");
            setTags("");
            onSaved();
        } finally {
            setSaving(false);
        }
    };

    return (
        <section className="rounded-md border border-zinc-200 bg-white p-4">
            <div className="grid gap-3">
                <div className="grid gap-2 md:grid-cols-2">
                    <input
                        className="h-10 rounded-md border border-zinc-300 px-3 text-sm"
                        value={title}
                        onChange={event => setTitle(event.target.value)}
                        placeholder="Title"
                    />
                    <select
                        className="h-10 rounded-md border border-zinc-300 px-3 text-sm"
                        value={entryType}
                        onChange={event => setEntryType(event.target.value)}
                    >
                        <option value="general">General</option>
                        <option value="body">Body</option>
                        <option value="symptom">Symptom</option>
                        <option value="appointment">Appointment</option>
                        <option value="experiment">Experiment</option>
                    </select>
                </div>
                <textarea
                    className="min-h-32 rounded-md border border-zinc-300 p-3 text-sm"
                    value={body}
                    onChange={event => setBody(event.target.value)}
                    placeholder="What is going on?"
                />
                <div className="grid gap-3 md:grid-cols-4">
                    <label className="text-sm">
                        <span className="mb-1 block text-xs text-zinc-500">Severity {severityScore}</span>
                        <input
                            className="w-full"
                            type="range"
                            min={1}
                            max={10}
                            value={severityScore}
                            onChange={event => setSeverityScore(Number(event.target.value))}
                        />
                    </label>
                    <input className="h-10 rounded-md border border-zinc-300 px-3 text-sm" value={bodyAreas} onChange={event => setBodyAreas(event.target.value)} placeholder="Body areas"/>
                    <input className="h-10 rounded-md border border-zinc-300 px-3 text-sm" value={symptoms} onChange={event => setSymptoms(event.target.value)} placeholder="Symptoms"/>
                    <input className="h-10 rounded-md border border-zinc-300 px-3 text-sm" value={tags} onChange={event => setTags(event.target.value)} placeholder="Tags"/>
                </div>
                {appointmentId && (
                    <div className="rounded-md border border-emerald-200 bg-emerald-50 p-2 text-xs text-emerald-900">
                        {appointmentContext?.journal_context?.summary || `Linked appointment #${appointmentId}`}
                    </div>
                )}
                {error && <div className="rounded-md border border-rose-200 bg-rose-50 p-2 text-sm text-rose-900">{error}</div>}
                <div>
                    <Button onClick={save} disabled={saving || body.trim().length === 0}>
                        <Save className="mr-2 h-4 w-4"/>
                        Save
                    </Button>
                </div>
            </div>
        </section>
    );
}
