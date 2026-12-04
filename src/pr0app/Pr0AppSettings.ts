import Settings from "@/core/Settings/Settings";
import { PoweruserModule } from "@/types";

const stripTags = (html: string): string =>
  new DOMParser().parseFromString(html, "text/html").body.textContent ?? "";

const STYLE = `
#p0w-settings-panel{display:block;color:inherit;font:inherit}
#p0w-settings-panel h2{margin:0 0 8px;font-size:22px;font-weight:700}
#p0w-settings-panel .p0w-note{margin:0 0 28px;color:rgba(255,255,255,.6);font-size:13px}
#p0w-settings-panel .p0w-module{margin:0 0 32px}
#p0w-settings-panel .p0w-module-title{margin:0 0 4px;font-size:16px;font-weight:600}
#p0w-settings-panel .p0w-module-description{margin:0 0 18px;color:rgba(255,255,255,.6);font-size:13px;line-height:1.45}
#p0w-settings-panel .p0w-setting{display:flex;align-items:flex-start;gap:16px;padding:12px 0}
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
  private activeIds: string[];
  private originalActiveClassName: string | null = null;

  constructor(modules: PoweruserModule[], activated: PoweruserModule[]) {
    const seen = new Set<string>();
    this.modules = modules.filter((module) => {
      if (seen.has(module.id)) {
        return false;
      }
      seen.add(module.id);
      return true;
    });

    this.activeIds = this.readActiveIds();
    this.injectStyle();
    this.injectSettingsNavigation();
  }

  private readActiveIds(): string[] {
    try {
      const value = window.localStorage.getItem("activated_modules");
      const parsed = value === null ? [] : JSON.parse(value);
      return Array.isArray(parsed) ? parsed.map(String) : [];
    } catch {
      return [];
    }
  }

  private writeActiveIds(ids: string[]) {
    this.activeIds = Array.from(new Set(ids));
    window.localStorage.setItem("activated_modules", JSON.stringify(this.activeIds));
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
    return this.activeIds.includes(module.id);
  }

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

    const links = Array.from(
      document.querySelectorAll<HTMLAnchorElement>("aside a[href^='/settings/']")
    ).filter((link) => link.id !== "p0w-settings-entry");

    const activeLink = links.find(
      (link) => link.getAttribute("href") === location.pathname
    );
    const normalLink = links.find((link) => link !== activeLink) ?? links[0];

    if (normalLink !== undefined) {
      entry.className = normalLink.className;
    }

    if (location.hash === "#p0weruser") {
      if (activeLink !== undefined) {
        if (this.originalActiveClassName === null) {
          this.originalActiveClassName = activeLink.className;
        }
        entry.className = activeLink.className;
        activeLink.className = normalLink?.className ?? activeLink.className;
      }
    } else if (this.originalActiveClassName !== null && activeLink !== undefined) {
      activeLink.className = this.originalActiveClassName;
      this.originalActiveClassName = null;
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

    const title = document.createElement("h3");
    title.className = "p0w-module-title";
    title.textContent = module.name;

    const description = document.createElement("p");
    description.className = "p0w-module-description";
    description.innerHTML = module.description;

    box.append(title, description);

    const settings = typeof module.getSettings === "function" ? module.getSettings() : [];

    if (settings.length === 0) {
      // Module ohne eigene Einstellungen erhalten einen Modul-Toggle.
      box.append(
        this.buildToggle(
          module.name,
          stripTags(module.description),
          this.isActive(module),
          (checked) => this.setModuleActive(module, checked)
        )
      );
      return box;
    }

    // Bei Modulen mit Einstellungen ist der erste Checkbox-Toggle gleichzeitig der Modul-Toggle.
    // Dadurch gibt es keinen doppelten Toggle mit dem Modulnamen.
    let primaryHandled = false;

    for (const setting of settings) {
      const isPrimaryCheckbox =
        !primaryHandled &&
        setting.type === "checkbox";

      if (isPrimaryCheckbox) {
        primaryHandled = true;
        box.append(
          this.buildPrimaryToggle(module, setting)
        );
        continue;
      }

      box.append(this.buildSetting(module, setting));
    }

    return box;
  }

  private buildPrimaryToggle(
    module: PoweruserModule,
    setting: { id: string; title: string; description: string; type: string }
  ): HTMLElement {
    const settingKey = `${module.id}.settings.${setting.id}`;
    const settingValue = Boolean(Settings.get(settingKey));
    const moduleActive = this.isActive(module);

    return this.buildToggle(
      module.name,
      stripTags(setting.description),
      moduleActive,
      (checked) => {
        Settings.set(settingKey, String(checked));
        this.setModuleActive(module, checked);
      }
    );
  }

  private setModuleActive(module: PoweruserModule, active: boolean) {
    const next = active
      ? Array.from(new Set([...this.activeIds, module.id]))
      : this.activeIds.filter((id) => id !== module.id);

    this.writeActiveIds(next);

    if (active) {
      void module.load();
    }

    this.openSettingsPanel();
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
}
