"use client";

import React, {useCallback, useEffect, useRef, useState} from "react";
import Script from "next/script";
import {Button} from "@/components/ui/button";
import HealthOsShell from "@/components/health-os/health-os-shell";
import EngineStateBanner from "@/components/health-os/engine-state-banner";
import {EmptyState} from "@/components/health-os/empty-state";
import {RefreshCw, LineChart} from "lucide-react";

/* eslint-disable @typescript-eslint/no-explicit-any */
type Biomarker = {canonical_label?: string};
type BiomarkerPayload = {ok?: boolean; engine?: string; error?: string; biomarkers?: Biomarker[]};
type MetricPayload = {
    ok?: boolean; engine?: string; error?: string;
    metric?: string; unit?: string | null; point_count?: number;
    series?: Array<[string, number]>;
    ref?: {low?: number; high?: number} | null;
};

export default function MetricsView() {
    const [metrics, setMetrics] = useState<string[]>([]);
    const [selected, setSelected] = useState<string>("");
    const [data, setData] = useState<MetricPayload | null>(null);
    const [scriptReady, setScriptReady] = useState(false);
    const [loading, setLoading] = useState(false);
    const divRef = useRef<HTMLDivElement | null>(null);
    const chartRef = useRef<any>(null);
    const reqIdRef = useRef(0);

    // Callback ref: the chart container is conditionally rendered (an EmptyState
    // replaces it when a metric has no history). When the div unmounts we MUST
    // dispose the cached ECharts instance and clear chartRef — otherwise it stays
    // bound to the detached node and a later re-mount renders into the stale node,
    // leaving the visible div blank and leaking the instance.
    const setChartDiv = useCallback((node: HTMLDivElement | null) => {
        if (!node) {
            chartRef.current?.dispose?.();
            chartRef.current = null;
        }
        divRef.current = node;
    }, []);

    // Load the metric list once (from biomarker-status).
    useEffect(() => {
        fetch("/api/health-os/biomarker-status")
            .then(r => r.json() as Promise<BiomarkerPayload>)
            .then(d => {
                const labels = Array.from(new Set((d.biomarkers || []).map(b => b.canonical_label).filter(Boolean) as string[])).sort();
                setMetrics(labels);
                if (labels.length && !selected) setSelected(labels[0]);
            })
            .catch(() => setMetrics([]));
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Guard against stale responses: a slow request for metric A must not
    // overwrite the result of a newer request for metric B. Only the latest
    // request (by reqId) is allowed to apply its result.
    const loadMetric = useCallback(async (metric: string) => {
        if (!metric) return;
        const reqId = ++reqIdRef.current;
        setLoading(true);
        try {
            const d = await fetch(`/api/health-os/metric-history?metric=${encodeURIComponent(metric)}`)
                .then(r => r.json() as Promise<MetricPayload>)
                .catch(() => ({ok: false, engine: "unavailable", error: "Could not reach the Health OS bridge."} as MetricPayload));
            if (reqIdRef.current === reqId) setData(d);
        } finally {
            if (reqIdRef.current === reqId) setLoading(false);
        }
    }, []);

    useEffect(() => {if (selected) void loadMetric(selected);}, [selected, loadMetric]);

    // (Re)render the chart whenever data or the vendored ECharts script changes.
    useEffect(() => {
        const echarts = (typeof window !== "undefined" ? (window as any).echarts : undefined);
        if (!scriptReady || !echarts || !divRef.current) return;
        const series = data?.series || [];
        if (!chartRef.current) chartRef.current = echarts.init(divRef.current);
        const ref = data?.ref;
        const lo = ref?.low;
        const hi = ref?.high;
        const hasLow = typeof lo === "number";
        const hasHigh = typeof hi === "number";
        chartRef.current.setOption({
            grid: {left: 48, right: 16, top: 16, bottom: 32},
            tooltip: {trigger: "axis"},
            xAxis: {type: "time"},
            yAxis: {type: "value", scale: true, name: data?.unit || ""},
            series: [{
                type: "line",
                showSymbol: series.length <= 120,
                data: series.map(p => [p[0], p[1]]),
                lineStyle: {color: "#0f766e"},
                itemStyle: {color: "#0f766e"},
                // Two-sided reference -> shaded band. One-sided reference -> a single
                // dashed threshold line, never a band anchored at an arbitrary 0.
                markArea: hasLow && hasHigh ? {
                    silent: true,
                    itemStyle: {color: "rgba(16,185,129,0.08)"},
                    data: [[{yAxis: lo}, {yAxis: hi}]],
                } : undefined,
                markLine: (hasLow !== hasHigh) ? {
                    silent: true,
                    symbol: "none",
                    lineStyle: {color: "rgba(16,185,129,0.6)", type: "dashed"},
                    data: [{yAxis: hasLow ? lo : hi}],
                } : undefined,
            }],
        }, true);
    }, [data, scriptReady]);

    // Dispose on full unmount; keep the canvas sized to its responsive container.
    useEffect(() => () => {chartRef.current?.dispose?.(); chartRef.current = null;}, []);
    useEffect(() => {
        const onResize = () => chartRef.current?.resize?.();
        window.addEventListener("resize", onResize);
        return () => window.removeEventListener("resize", onResize);
    }, []);

    const ref = data?.ref;
    const twoSided = ref != null && ref.low != null && ref.high != null;
    const oneSided = ref != null && !twoSided && (ref.low != null || ref.high != null);

    return (
        <HealthOsShell
            title="Metric charts"
            actions={<Button variant="outline" size="sm" onClick={() => loadMetric(selected)} disabled={loading || !selected}><RefreshCw className={`mr-2 h-4 w-4 ${loading ? "animate-spin" : ""}`}/>Refresh</Button>}
        >
            <Script src="/vendor/echarts.min.js" strategy="afterInteractive" onLoad={() => setScriptReady(true)}/>
            <EngineStateBanner payload={data}/>

            <div className="flex items-center gap-2">
                <label className="text-sm font-medium" htmlFor="metricSel"><LineChart className="mr-1 inline h-4 w-4"/>Metric</label>
                <select id="metricSel" value={selected} onChange={e => setSelected(e.target.value)} className="rounded-md border border-zinc-300 p-2 text-sm">
                    {metrics.length === 0 && <option value="">No metrics</option>}
                    {metrics.map(m => <option key={m} value={m}>{m}</option>)}
                </select>
                {data?.unit && <span className="text-xs text-zinc-500">{data.unit}</span>}
            </div>

            <section className="mt-3 rounded-md border border-zinc-200 bg-white p-4">
                {(data?.series?.length ?? 0) === 0 && !loading ? (
                    <EmptyState kind="absent_data" detail={`No history for ${selected || "this metric"} in the database.`}/>
                ) : (
                    <div ref={setChartDiv} style={{width: "100%", height: 360}} aria-label={`${selected} chart`}/>
                )}
                {twoSided && (
                    <p className="mt-2 text-xs text-zinc-500">Shaded band = reference range {ref!.low}–{ref!.high} {data?.unit || ""}. Charts render with the locally-bundled ECharts (no external origin).</p>
                )}
                {oneSided && (
                    <p className="mt-2 text-xs text-zinc-500">Dashed line = reference threshold {ref!.low != null ? `≥ ${ref!.low}` : `≤ ${ref!.high}`} {data?.unit || ""}. Charts render with the locally-bundled ECharts (no external origin).</p>
                )}
            </section>
        </HealthOsShell>
    );
}
