import Settings from "@/core/Settings/Settings";
import { PoweruserModule } from "@/types";

const stripTags = (html: string): string =>
  new DOMParser().parseFromString(html, "text/html").body.textContent ?? "";

const STYLE = `
#p0w-gear{position:fixed;left:12px;bottom:12px;z-index:2147483000;width:34px;height:34px;border-radius:50%;border:1px solid #505052;background:#161618;color:#f2f5f4;font:600 12px sans-serif;cursor:pointer;opacity:.55}
#p0w-gear:hover{opacity:1}
#p0w-settings-entry{display:inline-flex;align-items:center;gap:8px;margin:12px 0;padding:8px 14px;border:1px solid #505052;border-radius:6px;background:#1e1e20;color:#f2f5f4;font:600 13px sans-serif;cursor:pointer}
#p0w-settings-entry:hover{border-color:#ee4d2e;color:#ee4d2e}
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
    this.injectSettingsEntry();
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

  // Auf der pr0.app-Einstellungsseite wird ein eigener Einstieg angezeigt. React kann die Seite
  // beim Navigieren neu rendern; deshalb wird der Button bei Bedarf erneut eingefügt.
  private injectSettingsEntry() {
    const ensure = () => {
      if (!location.pathname.startsWith("/settings")) {
        return;
      }

      if (document.getElementById("p0w-settings-entry") !== null) {
        return;
      }

      const main = document.querySelector("main");
      if (main === null) {
        return;
      }

      const button = document.createElement("button");
      button.id = "p0w-settings-entry";
      button.type = "button";
      button.textContent = "p0weruser-Einstellungen";
      button.addEventListener("click", () => this.open());

      main.insertBefore(button, main.firstChild);
    };

    ensure();
    new MutationObserver(ensure).observe(document.body, { childList: true, subtree: true });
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
}
