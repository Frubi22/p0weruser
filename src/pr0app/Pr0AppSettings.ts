import Settings from "@/core/Settings/Settings";
import { PoweruserModule } from "@/types";

const stripTags = (html: string): string =>
  new DOMParser().parseFromString(html, "text/html").body.textContent ?? "";

const STYLE = `
#p0w-gear{position:fixed;left:12px;bottom:12px;z-index:2147483000;width:34px;height:34px;border-radius:50%;border:1px solid #505052;background:#161618;color:#f2f5f4;font:600 12px sans-serif;cursor:pointer;opacity:.55}
#p0w-gear:hover{opacity:1}
#p0w-settings-entry{display:flex;align-items:center;gap:8px;width:100%;padding:8px 10px;border:0;border-radius:6px;background:transparent;color:inherit;font:inherit;text-align:left;cursor:pointer}
#p0w-settings-entry:hover{background:rgba(255,255,255,.06)}
#p0w-settings-entry[data-active="true"]{background:rgba(238,77,46,.16);color:#ee4d2e}
#p0w-settings-entry .p0w-entry-icon{width:18px;height:18px;display:inline-flex;align-items:center;justify-content:center;border-radius:4px;background:#ee4d2e;color:#fff;font:700 10px sans-serif}
#p0w-overlay{position:fixed;inset:0;z-index:2147483001;background:rgba(0,0,0,.7);display:flex;align-items:center;justify-content:center}
#p0w-panel{background:#1e1e20;color:#f2f5f4;font:14px sans-serif;padding:20px;border-radius:8px;width:min(560px,92vw);max-height:86vh;overflow:auto}
#p0w-panel h2{margin:0 0 4px;font-size:18px}
#p0w-panel h3{margin:16px 0 6px;font-size:14px}
#p0w-panel .p0w-note{color:#a7a7a8;font-size:12px;margin-bottom:12px}
#p0w-panel .p0w-row{display:block;margin:8px 0}
#p0w-panel .p0w-row small{display:block;color:#a7a7a8}
#p0w-panel input[type=text],#p0w-panel input[type=number]{width:100%;padding:6px;background:#161618;color:#f2f5f4;border:1px solid #505052;border-radius:4px}
#p0w-panel .p0w-actions{display:flex;gap:8px;justify-content:flex-end;margin-top:16px}
#p0w-panel button{padding:8px 14px;border:0;border-radius:4px;cursor:pointer;background:#333335;color:#f2f5f4}
#p0w-panel button.p0w-primary{background:#ee4d2e}
`;

export default class Pr0AppSettings {
  private readonly modules: PoweruserModule[];
  private readonly activated: PoweruserModule[];

  constructor(modules: PoweruserModule[], activated: PoweruserModule[]) {
    this.modules = modules;
    this.activated = activated;
    this.injectStyle();
    this.injectButton();
    this.injectSettingsNavigation();
  }

  private injectStyle() {
    const style = document.createElement("style");
    style.textContent = STYLE;
    document.head.appendChild(style);
  }

  private injectButton() {
    const button = document.createElement("button");
    button.id = "p0w-gear";
    button.type = "button";
    button.textContent = "p0";
    button.title = "p0weruser Einstellungen";
    button.addEventListener("click", () => this.open());
    document.body.appendChild(button);
  }

  // Poweruser wird nahtlos in die linke Einstellungs-Navigation integriert. Ein Klick ersetzt
  // ausschließlich den rechten Einstellungsbereich; die pr0.app-Navigation bleibt erhalten.
  private injectSettingsNavigation() {
    const ensure = () => {
      if (!location.pathname.startsWith("/settings")) {
        return;
      }

      const main = document.querySelector("main");
      if (main === null) {
        return;
      }

      const layout = main.querySelector<HTMLElement>(".xrvj5dj.xip3i8l.x1nc4n6v.xxs79tx.x1ueu4ce.x18mwpi");
      if (layout === null) {
        return;
      }

      const aside = layout.querySelector("aside");
      if (aside === null) {
        return;
      }

      if (document.getElementById("p0w-settings-entry") === null) {
        const entry = document.createElement("button");
        entry.id = "p0w-settings-entry";
        entry.type = "button";
        entry.innerHTML = '<span class="p0w-entry-icon">p0</span><span>P0weruser</span>';
        entry.addEventListener("click", (event) => {
          event.preventDefault();
          event.stopPropagation();
          this.openSettingsPanel(layout);
        });

        // Den Eintrag ans Ende der bestehenden Navigation anhängen.
        aside.appendChild(entry);
      }

      const entry = document.getElementById("p0w-settings-entry");
      if (entry !== null) {
        entry.setAttribute(
          "data-active",
          document.getElementById("p0w-settings-panel") !== null ? "true" : "false"
        );
      }
    };

    ensure();
    new MutationObserver(ensure).observe(document.body, { childList: true, subtree: true });
  }

  private openSettingsPanel(layout: HTMLElement) {
    const content = layout.querySelector<HTMLElement>(":scope > div:last-child");
    if (content === null) {
      return;
    }

    // Bestehenden p0weruser-Inhalt entfernen, damit ein erneuter Klick sauber neu aufbaut.
    document.getElementById("p0w-settings-panel")?.remove();

    const panel = document.createElement("div");
    panel.id = "p0w-settings-panel";
    panel.style.color = "inherit";
    panel.style.font = "inherit";

    const title = document.createElement("h2");
    title.textContent = "P0weruser";
    title.style.margin = "0 0 8px";
    title.style.fontSize = "20px";

    const note = document.createElement("p");
    note.className = "p0w-note";
    note.textContent =
      "Experimentell: Es sind nur Module aufgelistet, die bereits für pr0.app portiert wurden.";

    panel.append(title, note);

    for (const module of this.modules) {
      const isActive = this.activated.some((m) => m.id === module.id);

      const label = document.createElement("label");
      label.className = "p0w-row";
      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.checked = isActive;
      checkbox.dataset.module = module.id;
      const name = document.createElement("strong");
      name.textContent = ` ${module.name}`;
      const description = document.createElement("small");
      description.textContent = stripTags(module.description);
      label.append(checkbox, name, description);
      panel.append(label);

      if (isActive && typeof module.getSettings === "function") {
        const heading = document.createElement("h3");
        heading.textContent = `${module.name} – Einstellungen`;
        panel.append(heading);
        for (const setting of module.getSettings()) {
          panel.append(this.buildSetting(module, setting));
        }
      }
    }

    const actions = document.createElement("div");
    actions.className = "p0w-actions";
    const save = document.createElement("button");
    save.type = "button";
    save.className = "p0w-primary";
    save.textContent = "Speichern & neu laden";
    save.addEventListener("click", () => this.save(panel));
    actions.append(save);
    panel.append(actions);

    // Den ursprünglichen Inhalt ausblenden, nicht entfernen: Beim Klick auf einen anderen
    // Einstellungspunkt stellt pr0.app die normale Ansicht wieder her.
    Array.from(content.children).forEach((child) => {
      (child as HTMLElement).style.display = "none";
    });
    content.appendChild(panel);

    const entry = document.getElementById("p0w-settings-entry");
    entry?.setAttribute("data-active", "true");
  }

  private buildSetting(
    module: PoweruserModule,
    setting: { id: string; title: string; description: string; type: string }
  ): HTMLElement {
    const key = `${module.id}.settings.${setting.id}`;
    const current = Settings.get(key);

    const row = document.createElement("label");
    row.className = "p0w-row";

    const input = document.createElement("input");
    input.dataset.setting = key;

    if (setting.type === "text" || setting.type === "number") {
      input.type = setting.type;
      input.value = current === true ? (setting.type === "number" ? "1" : "") : String(current);
      const title = document.createElement("strong");
      title.textContent = stripTags(setting.title);
      const description = document.createElement("small");
      description.textContent = stripTags(setting.description);
      row.append(title, description, input);
    } else {
      input.type = "checkbox";
      input.checked = Boolean(current);
      const title = document.createElement("strong");
      title.textContent = ` ${stripTags(setting.title)}`;
      const description = document.createElement("small");
      description.textContent = stripTags(setting.description);
      row.append(input, title, description);
    }

    return row;
  }

  private save(panel: HTMLElement) {
    const activeIds = Array.from(
      panel.querySelectorAll<HTMLInputElement>("input[data-module]")
    )
      .filter((input) => input.checked)
      .map((input) => input.dataset.module);
    window.localStorage.setItem("activated_modules", JSON.stringify(activeIds));

    for (const input of Array.from(
      panel.querySelectorAll<HTMLInputElement>("input[data-setting]")
    )) {
      const key = input.dataset.setting as string;
      switch (input.type) {
        case "text":
          Settings.set(key, input.value);
          break;
        case "number":
          Settings.set(key, String(Number(input.value) || 1));
          break;
        case "checkbox":
          Settings.set(key, String(input.checked));
          break;
      }
    }

    window.location.reload();
  }

  private open() {
    if (document.getElementById("p0w-overlay") !== null) {
      return;
    }

    const overlay = document.createElement("div");
    overlay.id = "p0w-overlay";
    overlay.addEventListener("click", (e) => {
      if (e.target === overlay) {
        overlay.remove();
      }
    });

    const panel = document.createElement("div");
    panel.id = "p0w-panel";

    const title = document.createElement("h2");
    title.textContent = "p0weruser (pr0.app)";
    const note = document.createElement("div");
    note.className = "p0w-note";
    note.textContent =
      "Experimentell: Es sind nur Module aufgelistet, die bereits für pr0.app portiert wurden.";
    panel.append(title, note);

    for (const module of this.modules) {
      const isActive = this.activated.some((m) => m.id === module.id);

      const label = document.createElement("label");
      label.className = "p0w-row";
      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.checked = isActive;
      checkbox.dataset.module = module.id;
      const name = document.createElement("strong");
      name.textContent = ` ${module.name}`;
      const description = document.createElement("small");
      description.textContent = stripTags(module.description);
      label.append(checkbox, name, description);
      panel.append(label);

      if (isActive && typeof module.getSettings === "function") {
        const heading = document.createElement("h3");
        heading.textContent = `${module.name} – Einstellungen`;
        panel.append(heading);
        for (const setting of module.getSettings()) {
          panel.append(this.buildSetting(module, setting));
        }
      }
    }

    const actions = document.createElement("div");
    actions.className = "p0w-actions";
    const cancel = document.createElement("button");
    cancel.type = "button";
    cancel.textContent = "Abbrechen";
    cancel.addEventListener("click", () => overlay.remove());
    const save = document.createElement("button");
    save.type = "button";
    save.className = "p0w-primary";
    save.textContent = "Speichern & neu laden";
    save.addEventListener("click", () => this.save(panel));
    actions.append(cancel, save);
    panel.append(actions);

    overlay.append(panel);
    document.body.appendChild(overlay);
  }
}
