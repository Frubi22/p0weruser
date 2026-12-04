import { PoweruserModule } from "@/types";
import Settings from "@/core/Settings/Settings";
import style from "./widescreen.less?inline";
import { loadStyle } from "@/Utils";
import { isPr0App } from "@/Platform";
import {
  getItemIdFromLocation,
  LOCATION_CHANGE_EVENT,
  startLocationWatcher,
} from "@/pr0app/Router";

export default class WidescreenMode implements PoweruserModule {
  readonly id = "WidescreenMode";
  readonly name = "Widescreen Mode";
  readonly description = "Nutze die volle Breite deines Bildschirms.";

  private enabled = Settings.get("WidescreenMode.settings.enabled", false) as boolean;
  private lastWheel = 0;
  private lastKey = 0;
  private frame: number | undefined;
  private observer: MutationObserver | null = null;
  private locationHandler: (() => void) | null = null;
  private resizeHandler: (() => void) | null = null;

  async load() {
    if (isPr0App) {
      this.loadPr0App();
      return;
    }

    const enabled = Settings.get("WidescreenMode.settings.enabled", false) as boolean;
    if (enabled) {
      this.enable();
    }
  }

  async unload() {
    if (!isPr0App) {
      return;
    }

    this.enabled = false;

    if (this.locationHandler !== null) {
      window.removeEventListener(LOCATION_CHANGE_EVENT, this.locationHandler);
      this.locationHandler = null;
    }
    if (this.resizeHandler !== null) {
      window.removeEventListener("resize", this.resizeHandler);
      this.resizeHandler = null;
    }
    window.removeEventListener("wheel", this.onWheel, { capture: true } as EventListenerOptions);
    window.removeEventListener("keydown", this.onKeyDown, { capture: true } as EventListenerOptions);

    this.observer?.disconnect();
    this.observer = null;
    if (this.frame !== undefined) {
      window.cancelAnimationFrame(this.frame);
      this.frame = undefined;
    }

    this.disable();
    document.documentElement.style.removeProperty('--p0w-top');
    document.documentElement.style.removeProperty('--p0w-left');
    document.documentElement.style.removeProperty('--p0w-bg');

    Array.from(document.head.querySelectorAll('style')).forEach((styleElement) => {
      if ((styleElement.textContent ?? '').includes('p0w-widescreen')) {
        styleElement.remove();
      }
    });
  }

  private enable() {
    document.documentElement.classList.add("p0w-widescreen");
  }

  private disable() {
    document.documentElement.classList.remove("p0w-widescreen");
  }

  private loadPr0App() {
    this.enabled = Settings.get("WidescreenMode.settings.enabled", false) as boolean;
    if (!this.enabled) {
      return;
    }

    this.enable();
    loadStyle(style);
    startLocationWatcher();

    this.locationHandler = () => this.scheduleUpdate();
    window.addEventListener(LOCATION_CHANGE_EVENT, this.locationHandler);

    this.resizeHandler = () => this.scheduleUpdate();
    window.addEventListener("resize", this.resizeHandler);

    this.observer?.disconnect();
    this.observer = new MutationObserver(() => this.scheduleUpdate());
    this.observer.observe(document.body, { childList: true, subtree: true });

    window.addEventListener("wheel", this.onWheel, { capture: true, passive: false });
    window.addEventListener("keydown", this.onKeyDown, { capture: true });

    this.scheduleUpdate();
  }

  private scheduleUpdate() {
    window.cancelAnimationFrame(this.frame as number);
    this.frame = window.requestAnimationFrame(() => this.updateLayoutVars());
  }

  private updateLayoutVars() {
    const display = document.querySelector<HTMLElement>('[id^="item-display-"]');
    if (display === null) {
      return;
    }

    const root = document.documentElement;
    const nav = document.querySelector<HTMLElement>("nav[data-desktop-navbar]");
    const feed = display.parentElement;

    const top = nav !== null ? Math.max(0, Math.round(nav.getBoundingClientRect().bottom)) : 0;
    const left = feed !== null ? Math.max(0, Math.round(feed.getBoundingClientRect().left)) : 0;

    let bg = window.getComputedStyle(document.body).backgroundColor;
    if (bg === "rgba(0, 0, 0, 0)" || bg === "transparent") {
      bg = window.getComputedStyle(root).backgroundColor;
    }
    if (bg === "rgba(0, 0, 0, 0)" || bg === "transparent") {
      bg = "#16161a";
    }

    const set = (name: string, value: string) => {
      if (root.style.getPropertyValue(name) !== value) {
        root.style.setProperty(name, value);
      }
    };
    set("--p0w-top", `${top}px`);
    set("--p0w-left", `${left}px`);
    set("--p0w-bg", bg);
  }

  private navigate(direction: "next" | "previous") {
    const title = direction === "next" ? "Nächster Hochlad" : "Vorheriger Hochlad";
    const link =
      document.querySelector<HTMLAnchorElement>(`[data-item-section="media"] a[title="${title}"]`) ??
      document.querySelector<HTMLAnchorElement>(`a[title="${title}"]`);

    if (link !== null) {
      link.click();
    }
  }

  private onWheel = (e: WheelEvent) => {
    if (!this.enabled || e.ctrlKey || getItemIdFromLocation() === null) {
      return;
    }

    const target = e.target as Element | null;
    if (target === null || target.closest('[data-item-section="media"]') === null) {
      return;
    }

    e.preventDefault();

    const now = Date.now();
    if (now - this.lastWheel < 400) {
      return;
    }
    this.lastWheel = now;
    this.navigate(e.deltaY < 0 ? "next" : "previous");
  };

  private onKeyDown = (e: KeyboardEvent) => {
    if (!this.enabled || getItemIdFromLocation() === null) {
      return;
    }
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") {
      return;
    }
    if (e.ctrlKey || e.altKey || e.metaKey || e.shiftKey) {
      return;
    }

    const target = e.target as HTMLElement | null;
    if (
      target !== null &&
      (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName))
    ) {
      return;
    }

    const video = document.querySelector(
      '[data-item-section="media"] video:not([style*="display: none"])'
    );
    if (video === null) {
      return;
    }

    e.preventDefault();
    e.stopPropagation();

    const now = Date.now();
    if (now - this.lastKey < 150) {
      return;
    }
    this.lastKey = now;
    this.navigate(e.key === "ArrowRight" ? "next" : "previous");
  };

  getSettings() {
    if (isPr0App) {
      return [
        {
          id: "enabled",
          title: "Widescreen Mode aktivieren",
          description: "Kommentare links, Medium füllt den Platz, Mausrad über dem Medium wechselt den Post.",
          type: "checkbox",
        },
      ];
    }

    return [
      {
        id: "enabled",
        title: "Widescreen Mode aktivieren",
        description: "Nutze die volle Breite deines Bildschirms.",
        type: "checkbox",
      },
      {
        id: "grid_mode",
        title: "Grid Mode aktivieren",
        description: "Zeige den Feed als Grid an.",
        type: "checkbox",
      },
      {
        id: "grid_columns",
        title: "Anzahl an Spalten im Grid Mode",
        description: "Lege fest, wie viele Spalten im Grid Mode angezeigt werden sollen.",
        type: "slider",
        min: 2,
        max: 10,
        step: 1,
      },
      {
        id: "grid_gap",
        title: "Abstand zwischen den Posts im Grid Mode",
        description: "Lege fest, wie viel Abstand zwischen den Posts im Grid Mode angezeigt werden soll.",
        type: "slider",
        min: 0,
        max: 50,
        step: 1,
      },
      {
        id: "feed_size",
        title: "Feed Größe",
        description: "Lege fest, wie breit der Feed sein soll.",
        type: "slider",
        min: 100,
        max: 300,
        step: 1,
      },
      {
        id: "comments_below_media",
        title: "Kommentare unter dem Medium anzeigen",
        description: "Zeige die Kommentare unter dem Medium anstatt rechts daneben an.",
        type: "checkbox",
      },
      {
        id: "post_height",
        title: "Höhe der Posts im Grid Mode",
        description: "Lege fest, wie hoch die Posts im Grid Mode sein sollen.",
        type: "slider",
        min: 100,
        max: 500,
        step: 1,
      },
    ];
  }
}
