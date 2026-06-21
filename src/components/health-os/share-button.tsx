"use client";

import React, {useState} from "react";
import {Button} from "@/components/ui/button";
import {Share2, Check, AlertTriangle} from "lucide-react";

type PacketPayload = {ok?: boolean; engine?: string; error?: string; markdown?: string};

// Feature #3: clinician-packet export. The SharePolicy boundary is enforced
// server-side (structural — never includes self_only journal/mood/AI-chat).
export default function ShareButton() {
    const [state, setState] = useState<"idle" | "loading" | "done" | "error">("idle");
    const [error, setError] = useState<string | null>(null);

    const onClick = async () => {
        setState("loading");
        setError(null);
        try {
            const res = await fetch("/api/health-os/packet");
            const data = await res.json() as PacketPayload;
            if (!data.ok || !data.markdown) {
                setError(data.error || "Could not generate the clinician packet.");
                setState("error");
                return;
            }
            const blob = new Blob([data.markdown], {type: "text/markdown;charset=utf-8"});
            const url = URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.href = url;
            a.download = "clinician-packet.md";
            document.body.appendChild(a);
            a.click();
            a.remove();
            URL.revokeObjectURL(url);
            setState("done");
        } catch {
            setError("Could not reach the Health OS bridge.");
            setState("error");
        }
    };

    return (
        <div className="inline-flex flex-col items-start gap-1">
            <Button variant="outline" size="sm" onClick={onClick} disabled={state === "loading"} title="Excludes private (self-only) journal/mood/AI-chat content">
                {state === "done" ? <Check className="mr-2 h-4 w-4 text-emerald-700"/>
                    : state === "error" ? <AlertTriangle className="mr-2 h-4 w-4 text-rose-700"/>
                    : <Share2 className="mr-2 h-4 w-4"/>}
                {state === "loading" ? "Generating…" : state === "done" ? "Downloaded" : "Share with clinician"}
            </Button>
            {error && <span className="text-xs text-rose-700">{error}</span>}
        </div>
    );
}
