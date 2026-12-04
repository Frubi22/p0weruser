import Settings from "@/core/Settings/Settings";
import { PoweruserModule } from "@/types";

const stripTags = (html: string): string =>
  new DOMParser().parseFromString(html, "text/html").body.textContent ?? "";

const STYLE = `
#p0w-settings-panel{display:block;color:inherit;font:inherit}
#p0w-settings-panel h2{margin:0 0 8px;font-size:22px;font-weight:700}
#p0w-settings-panel .p0w-note{margin:0 0 28px;color:rgba(255,255,255,.6);font-size:13px}
#p0w-settings-panel .p0w-module{margin:0 0 28px}
#p0w-settings-panel .p0w-module-header{display:flex;align-items:flex-start;gap:16px;padding:16px 0;border-top:1px solid rgba(255,255,255,.08)}
#p0w-settings-panel .p0w-module-text{flex:1}
#p0w-settings-panel .p0w-module-title{display:block;font-size:16px;font-weight:600}
#p0w-settings-panel .p0w-module-description{display:block;margin-top:3px;color:rgba(255,255,255,.6);font-size:13px;line-height:1.45}
#p0w-settings-panel .p0w-setting{display:flex;align-items:flex-start;gap:16px;padding:16px 0;border-top:1px solid rgba(255,255,255,.08)}
#p0w-settings-panel .p0w-setting:last-child{border-bottom:1px solid rgba(255,255,255,.08)}
#p0w-settings-panel .p0w-setting-text{flex:1}
#p0w-settings-panel .p0w-setting-title{display:block;font-weight:600}
#p0w-settings-panel .p0w-setting-description{display:block;margin-top:3px;color:rgba(255,255,255,.6);font-size:13px;line-height:1.45}
#p0w-settings-panel .p0w-toggle{position:relative;display:inline-flex;flex:0 0 auto;width:44px;height:24px;cursor:pointer}
#p0w-settings-panel .p0w-toggle input{position:absolute;opacity:0;width:100%;height:100%;margin:0;cursor:pointer}
#p0w-settings-panel .p0w-toggle-track{position:absolute;inset:0;border-radius:999px;background:#3a3a3c;transition:background .18s ease}
#p0w-settings-panel .p0w-toggle-thumb{position:absolute;top:3px;left:3px;width:18px;height:18px;border-radius:50%;background:#fff;transition:transform .18s ease}
#p0w-settings-panel .p0w-toggle input:checked ~ .p0w-toggle-track{background:#ee4d2e}
#p0w-settings-panel .p0w-toggle input:checked ~ .p0w-toggle-thumb{transform:translateX(20px)}
#p0w-settings-panel input[type=text]{width:100%;max-width:420px;padding:8px 10px;border:1px solid rgba(255,255,255,.18);border-radius:6px;background:rgba(255,255,255,.06);color:inherit;font:inherit}
`;

export default class Pr0AppSettings {
  private readonly modules: PoweruserModule[];
  private readonly activated: PoweruserModule[];

  constructor(modules: PoweruserModule[], activated: PoweruserModule[]) {
    this.modules = modules;
    this.activated = activated;
    this.injectStyle();
    this.injectSettingsNavigation();
  }

  private injectStyle() {
    const style = document.createElement("style");
    style.textContent = STYLE;
    document.head.appendChild(style);
  }

  private getSettingsLayout(): HTMLElement | null {
    const main = document.querySelector("main");
    if (main === null) {
      return null;
    }

    return main.querySelector<HTMLElement>(
      ".xrvj5dj.xip3i8l.x1nc4n6v.xxs79tx.x1ueu4ce.x18mwpi"
    );
  }

  private getSettingsContent(layout: HTMLElement): HTMLElement | null {
    return layout.querySelector<HTMLElement>(":scope > div:last-child");
  }

  private isActive(module: PoweruserModule): boolean {
    return this.activated.some((active) => active.id === module.id);
  }

  // Poweruser wird wie die anderen Einstellungslinks in die linke Navigation integriert.
  // Damit Hover und aktiver Zustand exakt zum pr0.app-Design passen, kopieren wir die Klassen
  // des aktuell aktiven regulären Navlinks.
  private injectSettingsNavigation() {
    const ensure = () => {
      if (!location.pathname.startsWith("/settings")) {
        return;
      }

      const layout = this.getSettingsLayout();
      if (layout === null) {
        return;
      }

      const aside = layout.querySelector("aside");
      if (aside === null) {
        return;
      }

      const entry = document.getElementById("p0w-settings-entry") as HTMLAnchorElement | null;
      if (entry === null) {
        const newEntry = document.createElement("a");
        newEntry.id = "p0w-settings-entry";
        newEntry.href = "#p0weruser";
        newEntry.innerHTML = `
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="1em" height="1em" aria-hidden="true">
            <path fill="currentColor" d="M12 2 3 6v6c0 5 3.8 9.3 9 10 5.2-.7 9-5 9-10V6l-9-4Zm0 4.2 5 2.2v3.8c0 3.4-2.1 6.4-5 7.1-2.9-.7-5-3.7-5-7.1V8.4l5-2.2Z"/>
          </svg>
          <span class="x3nfvp2 x6s0dn4 x1cwwn6s">P0weruser</span>
        `;
        newEntry.addEventListener("click", (event) => {
          event.preventDefault();
          event.stopPropagation();
          this.openSettingsPanel();
        });

        aside.appendChild(newEntry);
      }

      this.syncNavigationState();

      if (location.hash !== "#p0weruser") {
        this.closeSettingsPanel();
      }
    };

    ensure();

    document.addEventListener("click", (event) => {
      const target = event.target as HTMLElement | null;
      const link = target?.closest("a[href^=\"/settings/\"]");
      if (link === null || link.id === "p0w-settings-entry") {
        return;
      }

      this.closeSettingsPanel();
    }, true);

    window.addEventListener("popstate", () => this.closeSettingsPanel());
    new MutationObserver(ensure).observe(document.body, { childList: true, subtree: true });
  }

  private syncNavigationState() {
    const entry = document.getElementById("p0w-settings-entry") as HTMLAnchorElement | null;
    if (entry === null) {
      return;
    }

    const activeLink = Array.from(
      document.querySelectorAll<HTMLAnchorElement>("aside a[href^='/settings/']")
    ).find((link) => {
      const href = link.getAttribute("href") ?? "";
      return href === location.pathname;
    });

    if (activeLink !== undefined) {
      entry.className = activeLink.className;
    }

    if (location.hash === "#p0weruser") {
      // Wir übernehmen den visuellen Aktiv-Zustand des regulären Links, ohne dessen href zu ändern.
      entry.setAttribute("aria-current", "page");
    } else {
      entry.removeAttribute("aria-current");
    }
  }

  private openSettingsPanel() {
    const layout = this.getSettingsLayout();
    if (layout === null) {
      return;
    }

    const content = this.getSettingsContent(layout);
    if (content === null) {
      return;
    }

    location.hash = "#p0weruser";
    document.getElementById("p0w-settings-panel")?.remove();

    const panel = document.createElement("div");
    panel.id = "p0w-settings-panel";

    const title = document.createElement("h2");
    title.textContent = "P0weruser";

    const note = document.createElement("p");
    note.className = "p0w-note";
    note.textContent =
      "Einstellungen werden sofort gespeichert. Ein deaktiviertes Modul wird beim nächsten vollständigen Neuladen vollständig entfernt.";

    panel.append(title, note);

    for (const module of this.modules) {
      panel.append(this.buildModule(module));
    }

    Array.from(content.children).forEach((child) => {
      if (child.id !== "p0w-settings-panel") {
        (child as HTMLElement).style.display = "none";
      }
    });
    content.appendChild(panel);
  }

  private buildModule(module: PoweruserModule): HTMLElement {
    const box = document.createElement("section");
    box.className = "p0w-module";

    const header = document.createElement("div");
    header.className = "p0w-module-header";

    const toggle = this.buildToggle(
      "Modul aktiv",
      "Aktiviert oder deaktiviert dieses p0weruser-Modul.",
      this.isActive(module),
      (checked) => this.setModuleActive(module, checked)
    );

    const text = document.createElement("div");
    text.className = "p0w-module-text";
    const title = document.createElement("span");
    title.className = "p0w-module-title";
    title.textContent = module.name;
    const description = document.createElement("span");
    description.className = "p0w-module-description";
    description.innerHTML = module.description;
    text.append(title, description);

    header.append(toggle, text);
    box.append(header);

    if (this.isActive(module) && typeof module.getSettings === "function") {
      for (const setting of module.getSettings()) {
        box.append(this.buildSetting(module, setting));
      }
    }

    return box;
  }

  private setModuleActive(module: PoweruserModule, active: boolean) {
    const current = this.activated.map((item) => item.id);
    const next = active
      ? Array.from(new Set([...current, module.id]))
      : current.filter((id) => id !== module.id);

    window.localStorage.setItem("activated_modules", JSON.stringify(next));

    if (active) {
      // Ein neu aktiviertes Modul kann sofort geladen werden.
      void module.load();
    }
  }

  private closeSettingsPanel() {
    document.getElementById("p0w-settings-panel")?.remove();

    const layout = this.getSettingsLayout();
    if (layout === null) {
      return;
    }

    const content = this.getSettingsContent(layout);
    if (content === null) {
      return;
    }

    Array.from(content.children).forEach((child) => {
      if (child.id !== "p0w-settings-panel") {
        (child as HTMLElement).style.display = "";
      }
    });
  }

  private buildToggle(
    title: string,
    description: string,
    checked: boolean,
    onChange: (checked: boolean) => void
  ): HTMLElement {
    const row = document.createElement("div");
    row.className = "p0w-setting";

    const label = document.createElement("label");
    label.className = "p0w-toggle";

    const input = document.createElement("input");
    input.type = "checkbox";
    input.checked = checked;
    input.addEventListener("change", () => onChange(input.checked));

    const track = document.createElement("span");
    track.className = "p0w-toggle-track";

    const thumb = document.createElement("span");
    thumb.className = "p0w-toggle-thumb";

    label.append(input, track, thumb);

    const text = document.createElement("div");
    text.className = "p0w-setting-text";
    const titleElement = document.createElement("span");
    titleElement.className = "p0w-setting-title";
    titleElement.textContent = title;
    const descriptionElement = document.createElement("span");
    descriptionElement.className = "p0w-setting-description";
    descriptionElement.textContent = description;
    text.append(titleElement, descriptionElement);

    row.append(label, text);
    return row;
  }

  private buildSetting(
    module: PoweruserModule,
    setting: { id: string; title: string; description: string; type: string }
  ): HTMLElement {
    const key = `${module.id}.settings.${setting.id}`;
    const current = Settings.get(key);

    if (setting.type === "text" || setting.type === "number") {
      const row = document.createElement("div");
      row.className = "p0w-setting";

      const text = document.createElement("div");
      text.className = "p0w-setting-text";
      const title = document.createElement("span");
      title.className = "p0w-setting-title";
      title.textContent = stripTags(setting.title);
      const description = document.createElement("span");
      description.className = "p0w-setting-description";
      description.innerHTML = setting.description;
      text.append(title, description);

      const input = document.createElement("input");
      input.type = setting.type;
      input.value = current === true ? (setting.type === "number" ? "1" : "") : String(current);
      input.addEventListener("change", () => {
        const value = setting.type === "number"
          ? String(Number(input.value) || 1)
          : input.value;
        Settings.set(key, value);
      });

      row.append(text, input);
      return row;
    }

    return this.buildToggle(
      stripTags(setting.title),
      stripTags(setting.description),
      Boolean(current),
      (checked) => Settings.set(key, String(checked))
    );
  }

  private open() {
    // Der frühere schwebende Button ist entfernt. Diese Methode bleibt nur als Fallback,
    // falls andere Codepfade sie noch aufrufen.
    this.openSettingsPanel();
  }
}
