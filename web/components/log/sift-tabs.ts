// The kinds the incident log's sidebar shows, by the API's feed tab ids (#19). Each is the API's
// own list, loaded with the page; "all" is the log's own list. Shared by the server page, which
// loads them, and the sidebar.
export const SIFT_TABS = [
  "breaches",
  "ransomware",
  "under-attack",
  "update-now",
  "research",
  "trending",
] as const;
