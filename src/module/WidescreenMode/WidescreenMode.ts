import { PoweruserModule } from "@/types";
import Settings from "@/core/Settings/Settings";
import style from "./widescreen.less?inline";
import { loadStyle } from "@/Utils";
import { isPr0App } from "@/Platform";

const PR0APP_WIDESCREEN_CLASS = "p0w-widescreen";

export default class WidescreenMode implements PoweruserModule {
  readonly id = "WidescreenMode";
  readonly name = "Widescreen Mode";
  readonly description = "Nutze die volle Breite deines Bildschirms.";

  private enabled = Settings.get("WidescreenMode.settings.enabled", false) as boolean;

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

  // Einfacher Breitbild-Modus: Der Feed und der Medienbereich werden breiter,
  // die Kommentare bleiben in einer lesbaren Spalte. Es werden keine DOM-Strukturen umgebaut.
  private loadPr0App() {
    if (this.enabled) {
      this.enable();
    }
    loadStyle(style);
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
