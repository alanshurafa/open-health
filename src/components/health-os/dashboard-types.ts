import {DashboardSectionId} from "@/components/health-os/dashboard-sections";

export type VitalRow = {
    vital_type: string;
    value_numeric?: number | null;
    unit?: string | null;
    measured_at?: string | null;
};

export type LabRow = {
    metric: string;
    value_numeric?: number | null;
    unit?: string | null;
    collected_at?: string | null;
};

export type SourceFreshnessRow = {
    source_family: string;
    artifact_type?: string | null;
    freshness_status?: string | null;
    last_attempted_refresh?: string | null;
    last_successful_refresh?: string | null;
    notes?: string | null;
};

export type SourceSyncRun = {
    batch_id: string;
    source_family: string;
    artifact_type: string;
    lifecycle_state: string;
    validation_status: string;
    is_current?: number | null;
    row_count: number;
    quarantined_count: number;
    error_count: number;
    started_at: string;
    completed_at?: string | null;
    promoted_at?: string | null;
    status: string;
    message: string;
};

export type SourceAction = {
    id: "sync" | "reconnect" | "import_file" | "view_history" | string;
    label: string;
    enabled: boolean;
    reason?: string | null;
    href?: string | null;
    command_hint?: string | null;
};

export type SourceProviderState = {
    connection: string;
    provider: string;
    provider_label?: string | null;
    status: string;
    configured: boolean;
    appointments?: number;
    reason?: string | null;
    reconnect_command?: string | null;
};

export type SourceState = {
    source_id: string;
    label: string;
    section: DashboardSectionId | string;
    source_families: string[];
    sync_id?: string | null;
    status: string;
    configured: boolean;
    freshness_statuses: string[];
    last_successful_refresh?: string | null;
    reason?: string | null;
    last_run?: SourceSyncRun | null;
    recent_runs?: SourceSyncRun[];
    actions?: SourceAction[];
    providers?: SourceProviderState[];
    provider_count?: number;
    configured_provider_count?: number;
};

export type CalendarEvent = {
    id: number;
    starts_at: string;
    ends_at?: string | null;
    provider_slug?: string | null;
    specialty?: string | null;
    clinician?: string | null;
    purpose?: string | null;
    appointment_status?: string | null;
    location?: string | null;
    source_family?: string | null;
};

export type DashboardAlert = {
    id: string;
    group: string;
    title: string;
    source_family?: string | null;
    as_of?: string | null;
    reason?: string | null;
    destination: DashboardSectionId | string;
    severity: "critical" | "warning" | "info" | string;
    actions?: Array<{
        id: string;
        label: string;
        href: string;
    }>;
};

export type JournalSummary = {
    entry_count: number;
    entry_types: Record<string, number>;
    top_tags: Array<{tag: string; count: number}>;
    top_body_areas: Array<{body_area: string; count: number}>;
    severity_min?: number | null;
    severity_max?: number | null;
};

export type SafetyWorkflowOutputs = {
    status?: string;
    generated_at?: string;
    red_flags?: Array<{code?: string; summary?: string; evidence?: string[]}>;
    yellow_flags?: Array<{code?: string; summary?: string; evidence?: string[]}>;
    supplements?: {
        active_count?: number;
        counts_by_review_status?: Record<string, number>;
        items?: Array<{supplement_name?: string; review_status?: string; dose_text?: string | null}>;
    };
    adherence?: {
        counts?: Record<string, number>;
        lookback_days?: number;
        anticoagulants?: Array<{medication_name?: string; schedule_text?: string | null}>;
        anticoagulant_entry_count?: number;
    };
    glucose?: Record<string, unknown>;
    arrhythmia?: Record<string, unknown>;
    follow_up?: Record<string, unknown>;
};

export type DashboardSnapshot = {
    generated_at: string;
    window_days: number;
    anthropometrics?: {
        measured_at?: string | null;
        weight_lb?: number | null;
        bmi?: number | null;
    } | null;
    vitals_latest: VitalRow[];
    cgm_summary?: {
        reading_count?: number | null;
        mean_mg_dl?: number | null;
        tir_70_180_pct?: number | null;
        below_70_pct?: number | null;
        above_180_pct?: number | null;
    };
    latest_key_labs: LabRow[];
    source_freshness: SourceFreshnessRow[];
    adherence_summary?: Record<string, number | null>;
};

export type SectionPayloads = {
    alerts?: {alerts: DashboardAlert[]};
    calendar?: {upcoming_appointments: CalendarEvent[]};
    journal?: {journal_summary: JournalSummary};
    measures?: {
        latest_vitals: VitalRow[];
        latest_key_labs: LabRow[];
        cgm_summary?: DashboardSnapshot["cgm_summary"];
        genetics_flags?: Array<{rsid?: string; category?: string; summary?: string; source_path?: string}>;
        source_states?: SourceState[];
        safety_workflow_outputs?: SafetyWorkflowOutputs;
    };
    meds?: {
        adherence_summary?: Record<string, number | null>;
        safety_workflow_outputs?: SafetyWorkflowOutputs;
        source_states?: SourceState[];
    };
    sources?: {
        source_freshness: SourceFreshnessRow[];
        connection_states: SourceState[];
    };
};

export type DashboardPayload = {
    ok: boolean;
    version?: string;
    generated_at?: string;
    section?: DashboardSectionId;
    allowed_sections?: DashboardSectionId[];
    snapshot?: DashboardSnapshot;
    connection_states?: SourceState[];
    sections?: SectionPayloads;
    section_payload?: unknown;
    upcoming_events?: CalendarEvent[];
    error?: string;
    engine?: "ok" | "unavailable" | "misconfigured";
};

export type ChatContextPayload = {
    ok: boolean;
    section: DashboardSectionId;
    selectable_summaries: Array<{
        id: string;
        label: string;
        summary: string;
        source_family: string;
        as_of: string;
        freshness: string;
        data: unknown;
    }>;
};
