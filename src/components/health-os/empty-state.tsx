import React from "react";
import {Inbox, PlugZap, Clock, EyeOff} from "lucide-react";

// Feature #20: React port of the Python `dashboard_cards.EmptyStateKind`
// taxonomy + copy map, so "no data" is always explained precisely rather than
// shown as a blank panel.
export type EmptyStateKind =
    | "absent_data"        // source connected, but no data in range
    | "absent_etl"         // source not yet ingested / ETL hasn't run
    | "stale_source"       // last sync is older than the cadence
    | "intentionally_hidden"; // self-only / excluded by policy

const COPY: Record<EmptyStateKind, {title: string; detail: string}> = {
    absent_data: {title: "No data in this range", detail: "The source is connected but has no readings for the selected window."},
    absent_etl: {title: "Not ingested yet", detail: "This source hasn't been synced into Health OS yet. Connect or run a sync."},
    stale_source: {title: "Source is stale", detail: "The last sync is older than this source's expected cadence."},
    intentionally_hidden: {title: "Hidden by policy", detail: "This content is self-only and intentionally not shown here."},
};

const ICON: Record<EmptyStateKind, React.ComponentType<{className?: string}>> = {
    absent_data: Inbox,
    absent_etl: PlugZap,
    stale_source: Clock,
    intentionally_hidden: EyeOff,
};

export function emptyStateCopy(kind: EmptyStateKind) {
    return COPY[kind];
}

export function EmptyState({kind, detail}: {kind: EmptyStateKind; detail?: string}) {
    const copy = COPY[kind];
    const Icon = ICON[kind];
    return (
        <div className="flex items-start gap-3 rounded-md border border-dashed border-zinc-300 bg-zinc-50 p-4 text-sm">
            <Icon className="mt-0.5 h-5 w-5 text-zinc-400"/>
            <div>
                <div className="font-medium text-zinc-700">{copy.title}</div>
                <div className="mt-0.5 text-zinc-500">{detail || copy.detail}</div>
            </div>
        </div>
    );
}

export default EmptyState;
