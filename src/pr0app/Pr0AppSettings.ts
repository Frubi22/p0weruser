import Settings from "@/core/Settings/Settings";
import { PoweruserModule } from "@/types";

const stripTags = (html: string): string =>
  new DOMParser().parseFromString(html, "text/html").body.textContent ?? "";

const STYLE = `
#p0w-gear{position:fixed;left:12px;bottom:12px;z-index:2147483000;width:34px;height:34px;border-radius:50%;border:1px solid #505052;background:#161618;color:#f2f5f4;font:600 12px sans-serif;cursor:pointer;opacity:.55}
#p0w-gear:hover{opacity:1}
#p0w-settings-entry{display:flex;align-items:center;gap:10px;width:100%;padding:10px 12px;border:0;border-radius:8px;background:transparent;color:inherit;font:inherit;text-align:left;cursor:pointer;text-decoration:none}
#p0w-settings-entry:hover{background:rgba(255,255,255,.06)}
#p0w-settings-entry[data-active="true"]{background:rgba(238,77,46,.14);color:#ee4d2e}
#p0w-settings-entry svg{flex:0 0 auto}
#p0w-settings-panel{display:block;color:inherit;font:inherit}
#p0w-settings-panel h2{margin:0 0 6px;font-size:22px;font-weight:700}
#p0w-settings-panel .p0w-note{margin:0 0 24px;color:rgba(255,255,255,.6);font-size:13px}
#p0w-settings-panel .p0w-module{margin:0 0 28px}
#p0w-settings-panel .p0w-module-title{display:flex;align-items:center;gap:10px;margin:0 0 4px;font-size:16px;font-weight:600}
#p0w-settings-panel .p0w-module-description{margin:0 0 16px;color:rgba(255,255,255,.6);font-size:13px}
#p0w-settings-panel .p0w-setting{display:flex;align-items:flex-start;gap:12px;padding:14px 0;border-top:1px solid rgba(255,255,255,.08)}
#p0w-settings-panel .p0w-setting:last-child{border-bottom:1px solid rgba(255,255,255,.08)}
#p0w-settings-panel .p0w-setting-text{flex:1}
#p0w-settings-panel .p0w-setting-title{display:block;font-weight:600}
#p0w-settings-panel .p0w-setting-description{display:block;margin-top:2px;color:rgba(255,255,255,.6);font-size:13px}
#p0w-settings-panel .p0w-toggle{position:relative;display:inline-flex;flex:0 0 auto;width:44px;height:24px;cursor:pointer}
#p0w-settings-panel .p0w-toggle input{position:absolute;opacity:0;width:100%;height:100%;margin:0;cursor:pointer}
#p0w-settings-panel .p0w-toggle-track{position:absolute;inset:0;border-radius:999px;background:#3a3a3c;transition:background .18s ease}
#p0w-settings-panel .p0w-toggle-thumb{position:absolute;top:3px;left:3px;width:18px;height:18px;border-radius:50%;background:#fff;transition:transform .18s ease}
#p0w-settings-panel .p0w-toggle input:checked ~ .p0w-toggle-track{background:#ee4d2e}
#p0w-settings-panel .p0w-toggle input:checked ~ .p0w-toggle-thumb{transform:translateX(20px)}
#p0w-settings-panel .p0w-saved{display:inline-flex;align-items:center;gap:4px;margin-left:8px;color:#1db992;font-size:12px;opacity:0;transition:opacity .2s ease}
#p0w-settings-panel .p0w-saved[data-visible="true"]{opacity:1}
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

  // Poweruser wird als normaler NavLink in die linke Einstellungs-Navigation integriert.
  private injectSettingsNavigation() {
    const ensure = () => {
      if (!location.pathname.startsWith("/settings")) {
        return;
      }

      const main = document.querySelector("main");
      if (main === null) {
        return;
      }

      const layout = main.querySelector<HTMLElement>(
        ".xrvj5dj.xip3i8l.x1nc4n6v.xxs79tx.x1ueu4ce.x18mwpi"
      );
      if (layout === null) {
        return;
      }

      const aside = layout.querySelector("aside");
      if (aside === null) {
        return;
      }

      if (document.getElementById("p0w-settings-entry") === null) {
        const entry = document.createElement("a");
        entry.id = "p0w-settings-entry";
        entry.href = "#p0weruser";
        entry.className =
          "x78zum5 x1pha0wt x19o4aab x1w2vvpw x1951n4w x1bk83q6 x1pttcu2 x1ux0ew5 x1jcvuda";
        entry.innerHTML = `
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="1em" height="1em" aria-hidden="true">
            <path fill="currentColor" d="M12 2 3 6v6c0 5 3.8 9.3 9 10 5.2-.7 9-5 9-10V6l-9-4Zm0 4.2 5 2.2v3.8c0 3.4-2.1 6.4-5 7.1-2.9-.7-5-3.7-5-7.1V8.4l5-2.2Z"/>
          </svg>
          <span class="x3nfvp2 x6s0dn4 x1cwwn6s">P0weruser</span>
        `;
        entry.addEventListener("click", (event) => {
          event.preventDefault();
          event.stopPropagation();
          this.openSettingsPanel();
        });

        aside.appendChild(entry);
      }

      // Wenn ein anderer Menüpunkt gewählt wird, entfernt React unser Panel. Falls es noch
      // vorhanden ist, wird es beim nächsten Navigationswechsel entfernt.
      if (location.hash !== "#p0weruser") {
        document.getElementById("p0w-settings-panel")?.remove();
        this.restorePr0AppContent();
      }

      const entry = document.getElementById("p0w-settings-entry");
      entry?.setAttribute(
        "data-active",
        location.hash === "#p0weruser" ? "true" : "false"
      );
    };

    ensure();
    new MutationObserver(ensure).observe(document.body, { childList: true, subtree: true });
  }

  private openSettingsPanel() {
    const main = document.querySelector("main");
    if (main === null) {
      return;
    }

    const layout = main.querySelector<HTMLElement>(
      ".xrvj5dj.xip3i8l.x1nc4n6v.xxs79tx.x1ueu4ce.x18mwpi"
    );
    if (layout === null) {
      return;
    }

    const content = layout.querySelector<HTMLElement>(":scope > div:last-child");
    if (content === null) {
      return;
    }

    location.hash = "#p0weruser";

    // Bestehenden p0weruser-Inhalt entfernen, damit ein erneuter Klick sauber neu aufbaut.
    document.getElementById("p0w-settings-panel")?.remove();

    const panel = document.createElement("div");
    panel.id = "p0w-settings-panel";

    const title = document.createElement("h2");
    title.textContent = "P0weruser";

    const note = document.createElement("p");
    note.className = "p0w-note";
    note.textContent =
      "Experimentell: Es sind nur Module aufgelistet, die bereits für pr0.app portiert wurden.";

    panel.append(title, note);

    for (const module of this.modules) {
      const isActive = this.activated.some((m) => m.id === module.id);

      const moduleBox = document.createElement("section");
      moduleBox.className = "p0w-module";

      const heading = document.createElement("h3");
      heading.className = "p0w-module-title";
      heading.textContent = module.name;

      const description = document.createElement("p");
      description.className = "p0w-module-description";
      description.textContent = stripTags(module.description);

      const activeToggle = this.buildToggle(
        `__module__${module.id}`,
        "Modul aktiv",
        "Aktiviert oder deaktiviert dieses p0weruser-Modul.",
        isActive,
        (checked) => {
          const ids = this.activated.map((m) => m.id);
          const next = checked
            ? Array.from(new Set([...ids, module.id]))
            : ids.filter((id) => id !== module.id);
          window.localStorage.setItem("activated_modules", JSON.stringify(next));
          window.location.reload();
        }
      );

      moduleBox.append(heading, description, activeToggle);

      if (isActive && typeof module.getSettings === "function") {
        for (const setting of module.getSettings()) {
          moduleBox.append(this.buildSetting(module, setting));
        }
      }

      panel.append(moduleBox);
    }

    // Den ursprünglichen Inhalt ausblenden, nicht entfernen: Beim Klick auf einen anderen
    // Einstellungspunkt stellt pr0.app die normale Ansicht wieder her.
    Array.from(content.children).forEach((child) => {
      if (child.id !== "p0w-settings-panel") {
        (child as HTMLElement).style.display = "none";
      }
    });
    content.appendChild(panel);
  }

  private restorePr0AppContent() {
    const main = document.querySelector("main");
    if (main === null) {
      return;
    }

    const layout = main.querySelector<HTMLElement>(
      ".xrvj5dj.xip3i8l.x1nc4n6v.xxs79tx.x1ueu4ce.x18mwpi"
    );
    if (layout === null) {
      return;
    }

    const content = layout.querySelector<HTMLElement>(":scope > div:last-child");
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
    key: string,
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
      description.textContent = stripTags(setting.description);
      text.append(title, description);

      const input = document.createElement("input");
      input.type = setting.type;
      input.value = current === true ? (setting.type === "number" ? "1" : "") : String(current);
      input.style.width = "180px";
      input.style.padding = "7px 10px";
      input.style.border = "1px solid rgba(255,255,255,.18)";
      input.style.borderRadius = "6px";
      input.style.background = "rgba(255,255,255,.06)";
      input.style.color = "inherit";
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
      key,
      stripTags(setting.title),
      stripTags(setting.description),
      Boolean(current),
      (checked) => Settings.set(key, String(checked))
    );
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
