export const DASHBOARD_SECTION_IDS = ["alerts", "calendar", "journal", "measures", "meds", "sources"] as const;

export type DashboardSectionId = typeof DASHBOARD_SECTION_IDS[number];

export type DashboardSection = {
    id: DashboardSectionId;
    label: string;
    route: string;
    icon: "alert" | "calendar" | "journal" | "measures" | "meds" | "sources";
    summary: string;
};

export const DASHBOARD_SECTIONS: DashboardSection[] = [
    {
        id: "alerts",
        label: "Alerts",
        route: "/dashboard?section=alerts",
        icon: "alert",
        summary: "Attention items, stale data, reconnects, and care gaps.",
    },
    {
        id: "calendar",
        label: "Calendar",
        route: "/dashboard?section=calendar",
        icon: "calendar",
        summary: "Appointments, procedures, follow-ups, and lab or imaging timing.",
    },
    {
        id: "journal",
        label: "Journal",
        route: "/dashboard?section=journal",
        icon: "journal",
        summary: "Symptoms, body notes, severity, and appointment-linked notes.",
    },
    {
        id: "measures",
        label: "Measures",
        route: "/dashboard?section=measures",
        icon: "measures",
        summary: "Labs, vitals, CGM, wearables, rhythm, imaging, and DNA.",
    },
    {
        id: "meds",
        label: "Meds",
        route: "/dashboard?section=meds",
        icon: "meds",
        summary: "Medications, supplements, adherence, and safety workflow outputs.",
    },
    {
        id: "sources",
        label: "Sources",
        route: "/dashboard?section=sources",
        icon: "sources",
        summary: "Cloud, wearable, DNA, MyChart, local, and manual data plumbing.",
    },
];

export function getDashboardSection(sectionId?: string | null): DashboardSection {
    return DASHBOARD_SECTIONS.find(section => section.id === sectionId) || DASHBOARD_SECTIONS[0];
}
