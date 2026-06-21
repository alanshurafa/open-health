"use client";

import React, {useEffect, useMemo, useState} from "react";
import {useRouter} from "next/navigation";
import {MessageSquareText} from "lucide-react";
import {Button} from "@/components/ui/button";
import {Checkbox} from "@/components/ui/checkbox";
import {Dialog, DialogContent, DialogHeader, DialogTitle} from "@/components/ui/dialog";
import {Textarea} from "@/components/ui/textarea";
import {DashboardSectionId} from "@/components/health-os/dashboard-sections";
import {ChatContextPayload} from "@/components/health-os/dashboard-types";

export default function DashboardChatDrawer({section}: {section: DashboardSectionId}) {
    const router = useRouter();
    const [open, setOpen] = useState(false);
    const [payload, setPayload] = useState<ChatContextPayload | null>(null);
    const [selected, setSelected] = useState<string[]>([]);
    const [prompt, setPrompt] = useState("");
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        if (!open) return;
        setError(null);
        fetch(`/api/health-os/chat-context?section=${section}`)
            .then(response => response.json())
            .then((data: ChatContextPayload) => {
                setPayload(data);
                setSelected(data.selectable_summaries?.map(item => item.id) || []);
            })
            .catch(() => setError("Chat context unavailable"));
    }, [open, section]);

    const selectedSummaries = useMemo(() => {
        return payload?.selectable_summaries?.filter(item => selected.includes(item.id)) || [];
    }, [payload?.selectable_summaries, selected]);

    const composedPrompt = useMemo(() => {
        return [
            "Open Health OS context",
            `Section: ${section}`,
            "",
            ...selectedSummaries.map(item => [
                `## ${item.label}`,
                item.summary,
                `Source: ${item.source_family}`,
                `As of: ${item.as_of}`,
                JSON.stringify(item.data, null, 2),
            ].join("\n")),
            prompt.trim() ? `\nQuestion:\n${prompt.trim()}` : "",
            "\nBoundary: use this as source-cited context only. Do not diagnose, prescribe, or recommend medication changes.",
        ].filter(Boolean).join("\n\n");
    }, [prompt, section, selectedSummaries]);

    const copyContext = async () => {
        await navigator.clipboard.writeText(composedPrompt);
    };

    const openChat = async () => {
        try {
            const response = await fetch("/api/chat-rooms", {method: "POST"});
            if (!response.ok) throw new Error("Chat room unavailable");
            const room = await response.json() as {id: string};
            await fetch(`/api/chat-rooms/${room.id}/messages`, {
                method: "POST",
                headers: {"Content-Type": "application/json"},
                body: JSON.stringify({
                    content: composedPrompt,
                    role: "USER",
                    generate: false,
                }),
            });
            router.push(`/chat/${room.id}`);
        } catch {
            await copyContext();
            router.push("/");
        }
    };

    return (
        <>
            <Button variant="outline" size="sm" onClick={() => setOpen(true)}>
                <MessageSquareText className="mr-2 h-4 w-4"/>
                Chat
            </Button>
            <Dialog open={open} onOpenChange={setOpen}>
                <DialogContent className="flex max-h-[85vh] max-w-3xl flex-col overflow-hidden">
                    <DialogHeader>
                        <DialogTitle>Health Context Chat</DialogTitle>
                    </DialogHeader>
                    <div className="grid min-h-0 gap-4 overflow-y-auto lg:grid-cols-[0.8fr_1.2fr]">
                        <div className="space-y-3">
                            {(payload?.selectable_summaries || []).map(item => (
                                <label key={item.id} className="flex gap-3 rounded-md border border-zinc-200 p-3 text-sm">
                                    <Checkbox
                                        checked={selected.includes(item.id)}
                                        onCheckedChange={checked => {
                                            setSelected(current => checked ? [...current, item.id] : current.filter(id => id !== item.id));
                                        }}
                                    />
                                    <span>
                                        <span className="block font-medium">{item.label}</span>
                                        <span className="block text-xs text-zinc-500">{item.summary}</span>
                                    </span>
                                </label>
                            ))}
                            {error && <div className="rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">{error}</div>}
                        </div>
                        <div className="space-y-3">
                            <Textarea
                                value={prompt}
                                onChange={event => setPrompt(event.target.value)}
                                placeholder="Question"
                                className="min-h-24"
                            />
                            <Textarea
                                value={composedPrompt}
                                readOnly
                                className="min-h-64 font-mono text-xs"
                            />
                        </div>
                    </div>
                    <div className="flex flex-wrap justify-end gap-2">
                        <Button variant="outline" size="sm" onClick={copyContext}>Copy Context</Button>
                        <Button size="sm" onClick={openChat}>Send to Chat</Button>
                    </div>
                </DialogContent>
            </Dialog>
        </>
    );
}
