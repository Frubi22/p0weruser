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

const PR0APP_WIDESCREEN_CLASS = "p0w-widescreen";

export default class WidescreenMode implements PoweruserModule {
  readonly id = "WidescreenMode";
  readonly name = "Widescreen Mode";
  readonly description = "Nutze die volle Breite deines Bildschirms.";

  private enabled = Settings.get("WidescreenMode.settings.enabled", false) as boolean;

  private wheelHandler: ((e: WheelEvent) => void) | null = null;
  private lastWheel = 0;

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

  private enable() {
    document.documentElement.classList.add("p0w-widescreen");
  }

  private disable() {
    document.documentElement.classList.remove("p0w-widescreen");
  }

  // ---- pr0.app ----

  // Volllayout: Medienbereich nutzt den verfügbaren Platz, Kommentare stehen links und
  // scrollen unabhängig. Mausrad auf dem Medium navigiert zum vorherigen/nächsten Post.
  private loadPr0App() {
    if (this.enabled) {
      this.enable();
    }
    loadStyle(style);

    startLocationWatcher();
    window.addEventListener(LOCATION_CHANGE_EVENT, () => this.attachWheelHandler());

    // Nach dem ersten Rendern und bei DOM-Änderungen erneut versuchen.
    const observer = new MutationObserver(() => this.attachWheelHandler());
    observer.observe(document.body, { childList: true, subtree: true });

    this.attachWheelHandler();
  }

  // Hängt den Wheel-Handler an den Medienbereich der aktuellen Detailseite.
  // Alte Handler werden entfernt, damit es nicht doppelt feuert.
  private attachWheelHandler() {
    if (this.wheelHandler !== null) {
      document.removeEventListener("wheel", this.wheelHandler, { capture: true });
      this.wheelHandler = null;
    }

    if (!this.enabled) {
      return;
    }

    const id = getItemIdFromLocation();
    if (id === null) {
      return;
    }

    const media = document.querySelector('div[data-item-section="media"]');
    if (media === null) {
      return;
    }

    const handler = (e: WheelEvent) => {
      // Nur reagieren, wenn das Wheel-Event im Medienbereich passiert.
      const target = e.target as Element | null;
      if (target === null || !media.contains(target)) {
        return;
      }

      const now = Date.now();
      if (now - this.lastWheel < 400) {
        e.preventDefault();
        return;
      }
      this.lastWheel = now;

      const next =
        e.deltaY > 0
          ? document.querySelector<HTMLAnchorElement>('a[title="Nächster Hochlad"]')
          : document.querySelector<HTMLAnchorElement>('a[title="Vorheriger Hochlad"]');

      if (next !== null) {
        e.preventDefault();
        next.click();
      }
    };

    document.addEventListener("wheel", handler, {
      capture: true,
      passive: false,
    });
    this.wheelHandler = handler;
  }

  getSettings() {
    // Auf pr0.app gibt es vorerst nur An/Aus. Die alten Optionen (Grid, Spalten, Gap,
    // Feed-Größe, Kommentare unter Medien, Post-Höhe) betreffen das alte Layout.
    if (isPr0App) {
      return [];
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
        description: "Lege fest, wie viel Abstand zwischen den Posts im Grid Mode sein soll.",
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
