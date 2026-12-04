import {
  getItemIdFromLocation,
  LOCATION_CHANGE_EVENT,
  startLocationWatcher,
} from "./Router";

// Medien auf pr0.app liegen auf img.pr0.app / full.pr0.app / vid*.pr0.app (Thumbnails auf thumb.pr0.app).
export const PR0APP_MEDIA_URL = /^https?:\/\/(?:img|full|vid[\w-]*)\.pr0\.app\//i;

export type Pr0AppMedia = {
  url: string;
  isVideo: boolean;
  isGif: boolean;
};

const parseSrcset = (srcset: string | null): string[] =>
  (srcset ?? "")
    .split(",")
    .map((entry) => entry.trim().split(/\s+/)[0])
    .filter(Boolean);

// Alle denkbaren URLs eines Medien-Elements: currentSrc, src, srcset sowie <source>-Kinder.
const candidateUrls = (el: HTMLImageElement | HTMLVideoElement): string[] => {
  const urls: string[] = [el.currentSrc, el.src, ...parseSrcset(el.getAttribute("srcset"))];
  el.querySelectorAll("source").forEach((source) => {
    urls.push(source.src, ...parseSrcset(source.getAttribute("srcset")));
  });

  const picture = el.closest("picture");
  if (picture !== null) {
    picture.querySelectorAll("source").forEach((source) => {
      urls.push(source.src, ...parseSrcset(source.getAttribute("srcset")));
    });
  }

  return urls.filter((url): url is string => typeof url === "string" && url.length > 0);
};

// Sucht das größte sichtbare Bild/Video, dessen URL auf einem pr0.app-Medienhost liegt.
export const findMedia = (): Pr0AppMedia | null => {
  let best: Pr0AppMedia | null = null;
  let bestArea = 0;

  const elements = Array.from(
    document.querySelectorAll<HTMLImageElement | HTMLVideoElement>("img, video")
  );
  for (const el of elements) {
    const url = candidateUrls(el)
      .map((candidate) => {
        try {
          return new URL(candidate, window.location.href).href;
        } catch {
          return "";
        }
      })
      .find((candidate) => PR0APP_MEDIA_URL.test(candidate));
    if (!url) continue;

    const rect = el.getBoundingClientRect();
    const area = rect.width * rect.height;
    if (area > bestArea) {
      bestArea = area;
      best = {
        url,
        isVideo: el.tagName === "VIDEO",
        isGif: /\.gif($|\?)/i.test(url),
      };
    }
  }
  return best;
};

// Ruft den Callback bei jedem Seitenwechsel bzw. DOM-Update (entprellt) mit Post-ID und Medium auf.
export const watchItem = (
  callback: (id: number | null, media: Pr0AppMedia | null) => void
) => {
  startLocationWatcher();
  let timer: number | undefined;

  const run = () => {
    const id = getItemIdFromLocation();
    callback(id, id === null ? null : findMedia());
  };
  const schedule = () => {
    window.clearTimeout(timer);
    timer = window.setTimeout(run, 250);
  };

  window.addEventListener(LOCATION_CHANGE_EVENT, schedule);
  new MutationObserver(schedule).observe(document.body, {
    childList: true,
    subtree: true,
  });
  schedule();
};

// Zeigt bzw. entfernt einen schwebenden Button (rechts unten). `bottom` in px.
export const syncFloatingButton = (
  id: string,
  label: string,
  bottom: number,
  visible: boolean,
  onClick: () => void
) => {
  const existing = document.getElementById(id);
  if (!visible) {
    if (existing !== null) existing.remove();
    return;
  }
  if (existing !== null) return;

  const button = document.createElement("button");
  button.id = id;
  button.type = "button";
  button.textContent = label;
  button.style.cssText = `position:fixed;right:16px;bottom:${bottom}px;z-index:2147483000;padding:6px 12px;border:0;border-radius:4px;cursor:pointer;background:#333335;color:#f2f5f4;font:600 12px sans-serif;`;
  button.addEventListener("click", onClick);
  document.body.appendChild(button);
};

// Öffnet ein schwebendes Panel und gibt dessen Inhaltsbereich zurück.
export const openPanel = (id: string, title: string): HTMLDivElement => {
  const old = document.getElementById(id);
  if (old !== null) old.remove();

  const panel = document.createElement("div");
  panel.id = id;
  panel.style.cssText =
    "position:fixed;right:16px;bottom:140px;z-index:2147483000;width:340px;max-height:60vh;overflow:auto;background:#1e1e20;color:#f2f5f4;font:13px sans-serif;border-radius:8px;padding:12px;box-shadow:0 8px 30px #000;";

  const head = document.createElement("div");
  head.style.cssText =
    "display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;font-weight:600;";
  const heading = document.createElement("span");
  heading.textContent = title;
  const close = document.createElement("button");
  close.type = "button";
  close.textContent = "×";
  close.style.cssText =
    "background:none;border:0;color:inherit;font-size:18px;cursor:pointer;";
  close.addEventListener("click", () => panel.remove());
  head.append(heading, close);

  const body = document.createElement("div");
  panel.append(head, body);
  document.body.appendChild(panel);
  return body;
};
