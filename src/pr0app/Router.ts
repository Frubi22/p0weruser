export const LOCATION_CHANGE_EVENT = "p0weruser:locationchange";

let watcherStarted = false;

// pr0.app ist eine SPA (React Router). Da das Userscript in einer isolierten Umgebung laufen kann,
// werden history.pushState-Aufrufe nicht gepatcht, sondern die URL regelmäßig verglichen.
export const startLocationWatcher = () => {
  if (watcherStarted) {
    return;
  }
  watcherStarted = true;

  let lastHref = window.location.href;
  const check = () => {
    if (window.location.href !== lastHref) {
      lastHref = window.location.href;
      window.dispatchEvent(new Event(LOCATION_CHANGE_EVENT));
    }
  };

  window.addEventListener("popstate", check);
  window.setInterval(check, 300);
};

// Erkennt Detailseiten wie /top/123456 oder /new/123456 (letztes Pfadsegment ist die Post-ID).
export const getItemIdFromLocation = (): number | null => {
  const match = window.location.pathname.match(/^\/(?:[^/]+\/)*(\d{3,})\/?$/);
  return match !== null ? Number(match[1]) : null;
};
