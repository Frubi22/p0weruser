export type Platform = "legacy" | "pr0app";

const hostname = window.location.hostname;

export const platform: Platform =
  hostname === "pr0.app" || hostname.endsWith(".pr0.app") ? "pr0app" : "legacy";

export const isLegacy = platform === "legacy";
export const isPr0App = platform === "pr0app";

// IDs der Module, die bereits auf dem neuen Frontend (pr0.app) funktionieren.
// Wird erweitert, sobald ein Modul portiert wurde.
// ImageOCR fehlt absichtlich: Die CSP von pr0.app blockiert die Tesseract-Worker.
export const PR0APP_SUPPORTED_MODULES: string[] = [
  "AnonymousTitle",
  "DownloadButton",
  "Rep0st",
  "BenisInNavbar",
  "ViewedPostsMarker",
  "WidescreenMode",
  "AdvancedComments",
  "DefaultFilters",
  "SelfmadeMod",
];
