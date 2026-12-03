// Search's preset date ranges (baseline audit, 2026-12-02, #31: the browser's mm/dd/yyyy fields
// where the site writes "28 Nov"). Shared by the form (a client component) and the page.
export const WITHIN = [
  { id: "7", label: "Last 7 days" },
  { id: "30", label: "Last 30 days" },
  { id: "90", label: "Last 90 days" },
] as const;
