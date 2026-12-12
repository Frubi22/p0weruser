import Settings from "@/core/Settings/Settings";
import { PoweruserModule } from "@/types";

const VERSION = "3.1.2";

const stripTags = (html: string): string =>
  new DOMParser().parseFromString(html, "text/html").body.textContent ?? "";

const NATIVE_ROW = "x78zum5 x6s0dn4";
const NATIVE_LABEL =
  "x1n2onr6 xuhn19z xdwjn22 x1bbhuir x1hzz0wf x1t137rt x1xxhg8u x1uczgqu xdavxqc x1951n4w x1ypdohk xrvj5dj x1pmbctz x6s0dn4 x1qqimka xwjhlje x1i10hfl";
const NATIVE_SWITCH_OUTER = "x3nfvp2 x6s0dn4 x87ps6o";
const NATIVE_SWITCH_INNER = "x1n2onr6 x1rg5ohu xcnyci5 x871ebj";
const NATIVE_INPUT = "x10l6tqk x1i1rx1s xjm9jq1 xg01cxk x47corl";
const NATIVE_TRACK_BASE =
  "x10l6tqk x10a8y8t x1y7jlrs x1sfur2x x1hmns74 x1cpjm7i xkxjkwq x5v36z6 x1ude1a9 x1gfq5ps x9msap3 x1j7mt0p x1p0n3jd";
const NATIVE_TRACK_ON = "x1pdaqjj xw9jt1u";
const NATIVE_TRACK_OFF = "xkci8vo x6efe8m";
const NATIVE_TITLE = "xdpxx8g";
const NATIVE_DESCRIPTION = "x12avvyz x1fj9vlw xdpxx8g xylre3w x1npkx4u";

const STYLE = `
#p0w-settings-panel{display:block;color:inherit;font:inherit}
#p0w-settings-panel h2{margin:0 0 8px;font-size:22px;font-weight:700}
#p0w-settings-panel .p0w-note{margin:0 0 28px;opacity:.6;font-size:13px}
#p0w-settings-panel .p0w-module{margin:0 0 20px}
#p0w-settings-panel .p0w-row{display:flex;align-items:center;gap:8px}
#p0w-settings-panel .p0w-row > label{flex:1}
#p0w-settings-panel .p0w-setting{display:flex;align-items:flex-start;gap:16px;padding:12px 0}
#p0w-settings-panel .p0w-setting-text{flex:1}
#p0w-settings-panel .p0w-setting-title{display:block;font-weight:600}
#p0w-settings-panel .p0w-setting-description{display:block;margin-top:3px;opacity:.6;font-size:13px;line-height:1.45}
#p0w-settings-panel .p0w-chevron{flex:0 0 auto;width:28px;height:28px;border:0;border-radius:6px;background:transparent;color:inherit;cursor:pointer;font-size:18px;line-height:1;transition:transform .18s ease;opacity:.7}
#p0w-settings-panel .p0w-chevron:hover{opacity:1;background:rgba(255,255,255,.06)}
#p0w-settings-panel .p0w-chevron[data-open="true"]{transform:rotate(90deg)}
#p0w-settings-panel .p0w-chevron:disabled{opacity:.25;cursor:default}
#p0w-settings-panel .p0w-nested{margin:4px 0 8px 36px;padding:4px 16px;border-radius:8px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.08)}
#p0w-settings-panel input[type=text]{width:100%;max-width:420px;padding:8px 10px;border:1px solid rgba(255,255,255,.18);border-radius:6px;background:rgba(255,255,255,.06);color:inherit;font:inherit}
#p0w-settings-panel .p0w-rank-options{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}
#p0w-settings-panel .p0w-rank-button{padding:5px 12px;border-radius:999px;font:inherit;font-size:12px;font-weight:600;cursor:pointer;transition:background .15s ease,color .15s ease,border-color .15s ease}
#p0w-settings-panel .p0w-tag-list{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px;min-height:26px}
#p0w-settings-panel .p0w-tag{display:inline-flex;align-items:center;gap:6px;padding:4px 8px 4px 10px;border-radius:4px;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.12);font-size:12px;line-height:1.2}
#p0w-settings-panel .p0w-tag-remove{display:inline-flex;align-items:center;justify-content:center;width:16px;height:16px;padding:0;border:0;border-radius:3px;background:transparent;color:inherit;cursor:pointer;opacity:.6;font-size:14px;line-height:1}
#p0w-settings-panel .p0w-tag-remove:hover{opacity:1;background:rgba(255,255,255,.12)}
#p0w-settings-panel .p0w-tag-input{margin-top:8px!important;max-width:260px!important}
`;

type ExtraSetting = {
  key: string;
  title: string;
  description: string;
  options?: string[];
  optionColors?: Record<string, string>;
  display?: "tags";
};

const hexToRgb = (hex: string): [number, number, number] => {
  const n = parseInt(hex.replace("#", ""), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

const contrastColor = ([r, g, b]: [number, number, number]): string =>
  (r * 299 + g * 587 + b * 114) / 1000 > 150 ? "#111" : "#fff";

export default class Pr0AppSettings {
  private readonly modules: PoweruserModule[];
  private activeIds: string[];
  private readonly running = new Set<string>();
  private originalActiveClassName: string | null = null;
  private readonly collapsed = new Set<string>();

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
    activated.forEach((module) => this.running.add(module.id));
    this.injectStyle();
    this.injectSettingsNavigation();

    if (location.hash === "#p0weruser") {
      this.openSettingsPanelWhenReady();
    }
  }

  private getExtraSettings(module: PoweruserModule): ExtraSetting[] {
    if (typeof module.getSettings !== "function") {
      return [];
    }
    if (
      module.id !== "AnonymousTitle" &&
      module.id !== "DefaultFilter" &&
      module.id !== "SelfmadeMod"
    ) {
      return [];
    }

    return module
      .getSettings()
      .filter((setting) => setting.type === "text")
      .map((setting) => ({
        key: `${module.id}.settings.${setting.id}`,
        title: stripTags(setting.title),
        description: stripTags(setting.description),
        options: setting.options,
        optionColors: setting.optionColors,
        display: setting.display,
      }));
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

  private openSettingsPanelWhenReady(attempt = 0) {
    const layout = this.getSettingsLayout();
    const content = layout === null ? null : this.getSettingsContent(layout);
    const aside = layout?.querySelector("aside") ?? null;

    if (layout !== null && content !== null && aside !== null) {
      this.openSettingsPanel();
      return;
    }

    if (attempt < 40) {
      window.setTimeout(() => this.openSettingsPanelWhenReady(attempt + 1), 200);
    }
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
      } else if (document.getElementById("p0w-settings-panel") === null) {
        this.openSettingsPanel();
      }
    };

    ensure();

    document.addEventListener("click", (event) => {
      const target = event.target as HTMLElement | null;
      const link = target?.closest("a[href^=\"/settings/\"]");
      if (link === null || link === undefined || link.id === "p0w-settings-entry") {
        return;
      }

      if (location.hash === "#p0weruser") {
        history.replaceState(null, "", location.pathname + location.search);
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
    const normalLink = links.find((link) => link !== activeLink);

    if (normalLink === undefined || activeLink === undefined) {
      return;
    }

    if (this.originalActiveClassName === null && activeLink.className !== normalLink.className) {
      this.originalActiveClassName = activeLink.className;
    }

    const activeClass = this.originalActiveClassName ?? activeLink.className;

    if (location.hash === "#p0weruser") {
      entry.className = activeClass;
      activeLink.className = normalLink.className;
    } else {
      entry.className = normalLink.className;
      if (this.originalActiveClassName !== null) {
        activeLink.className = this.originalActiveClassName;
      }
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

    if (location.hash !== "#p0weruser") {
      history.replaceState(null, "", location.pathname + location.search + "#p0weruser");
    }
    document.getElementById("p0w-settings-panel")?.remove();

    const panel = document.createElement("div");
    panel.id = "p0w-settings-panel";

    const title = document.createElement("h2");
    title.textContent = `P0weruser v${VERSION}`;

    const note = document.createElement("p");
    note.className = "p0w-note";
    note.textContent = `Version ${VERSION} · Einstellungen werden sofort gespeichert.`;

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

    this.syncNavigationState();
  }

  private buildModule(module: PoweruserModule): HTMLElement {
    const box = document.createElement("section");
    box.className = "p0w-module";

    const extras = this.getExtraSettings(module);
    const active = this.isActive(module);
    const open = active && !this.collapsed.has(module.id);

    const row = this.buildToggle(
      module.name,
      stripTags(module.description),
      active,
      (checked) => void this.setModuleActive(module, checked)
    );

    if (extras.length > 0) {
      const chevron = document.createElement("button");
      chevron.type = "button";
      chevron.className = "p0w-chevron";
      chevron.textContent = "\u203A";
      chevron.title = "Weitere Einstellungen";
      chevron.setAttribute("aria-label", "Weitere Einstellungen");
      chevron.setAttribute("aria-expanded", String(open));
      chevron.setAttribute("data-open", String(open));
      chevron.disabled = !active;
      chevron.addEventListener("click", () => {
        if (this.collapsed.has(module.id)) {
          this.collapsed.delete(module.id);
        } else {
          this.collapsed.add(module.id);
        }
        this.openSettingsPanel();
      });
      row.append(chevron);
    }

    box.append(row);

    if (extras.length > 0 && open) {
      const nested = document.createElement("div");
      nested.className = "p0w-nested";
      for (const extra of extras) {
        nested.append(this.buildTextSetting(extra, module));
      }
      box.append(nested);
    }

    return box;
  }

  private async setModuleActive(module: PoweruserModule, active: boolean) {
    const next = active
      ? Array.from(new Set([...this.activeIds, module.id]))
      : this.activeIds.filter((id) => id !== module.id);

    this.writeActiveIds(next);

    try {
      if (active) {
        if (!this.running.has(module.id)) {
          await module.load();
          this.running.add(module.id);
        }
      } else if (typeof module.unload === "function") {
        await module.unload();
        this.running.delete(module.id);
      }
    } catch (error) {
      console.error(`p0weruser: Modul ${module.id} konnte nicht umgeschaltet werden`, error);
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

    this.syncNavigationState();
  }

  private buildToggle(
    title: string,
    description: string,
    checked: boolean,
    onChange: (checked: boolean) => void
  ): HTMLElement {
    const row = document.createElement("div");
    row.className = `${NATIVE_ROW} p0w-row`;

    const label = document.createElement("label");
    label.className = NATIVE_LABEL;

    const outer = document.createElement("span");
    outer.className = NATIVE_SWITCH_OUTER;

    const inner = document.createElement("span");
    inner.className = NATIVE_SWITCH_INNER;

    const input = document.createElement("input");
    input.className = NATIVE_INPUT;
    input.type = "checkbox";
    input.checked = checked;
    input.setAttribute("aria-checked", String(checked));

    const track = document.createElement("span");
    const applyTrackState = (value: boolean) => {
      track.className = `${NATIVE_TRACK_BASE} ${value ? NATIVE_TRACK_ON : NATIVE_TRACK_OFF}`;
    };
    applyTrackState(checked);

    input.addEventListener("change", () => {
      const value = input.checked;
      input.setAttribute("aria-checked", String(value));
      applyTrackState(value);
      onChange(value);
    });

    inner.append(input, track);
    outer.append(inner);

    const titleElement = document.createElement("span");
    titleElement.className = NATIVE_TITLE;
    titleElement.textContent = title;

    const descriptionElement = document.createElement("span");
    descriptionElement.className = NATIVE_DESCRIPTION;
    descriptionElement.textContent = description;

    label.append(outer, titleElement, descriptionElement);
    row.append(label);
    return row;
  }

  private styleRankButton(button: HTMLButtonElement, color: string | undefined, selected: boolean) {
    button.dataset.active = String(selected);

    if (color === undefined) {
      button.style.border = "1px solid rgba(255,255,255,.18)";
      button.style.background = selected ? "#ee4d2e" : "rgba(255,255,255,.04)";
      button.style.color = selected ? "#fff" : "inherit";
      return;
    }

    const rgb = hexToRgb(color);
    const [r, g, b] = rgb;

    if (selected) {
      button.style.background = color;
      button.style.border = `1px solid ${color}`;
      button.style.color = contrastColor(rgb);
      button.style.opacity = "1";
    } else {
      button.style.background = `rgba(${r}, ${g}, ${b}, .14)`;
      button.style.border = `1px solid rgba(${r}, ${g}, ${b}, .45)`;
      button.style.color = color;
      button.style.opacity = ".8";
    }
  }

  private buildTextSetting(extra: ExtraSetting, module: PoweruserModule): HTMLElement {
    const row = document.createElement("div");
    row.className = "p0w-setting";

    const text = document.createElement("div");
    text.className = "p0w-setting-text";
    const title = document.createElement("span");
    title.className = "p0w-setting-title";
    title.textContent = extra.title;
    const description = document.createElement("span");
    description.className = "p0w-setting-description";
    description.textContent = extra.description;

    text.append(title, description);

    if (extra.options !== undefined && extra.options.length > 0) {
      const options = document.createElement("div");
      options.className = "p0w-rank-options";

      const current = () => {
        const raw = Settings.get(extra.key);
        if (raw === true || raw === false || raw === undefined || raw === null) {
          return [] as string[];
        }
        return String(raw)
          .split(",")
          .map((value) => value.trim().toLowerCase())
          .filter(Boolean);
      };

      for (const option of extra.options) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "p0w-rank-button";
        button.textContent = option;

        const color = extra.optionColors?.[option];
        this.styleRankButton(button, color, current().includes(option.toLowerCase()));

        button.addEventListener("click", () => {
          const values = current();
          const key = option.toLowerCase();
          const next = values.includes(key)
            ? values.filter((value) => value !== key)
            : [...values, key];

          Settings.set(extra.key, next.join(", "));
          this.styleRankButton(button, color, next.includes(key));
          void module.refresh?.();
        });

        options.append(button);
      }

      text.append(options);
    } else if (extra.display === "tags") {
      text.append(this.buildTagSetting(extra, module));
    } else {
      const input = document.createElement("input");
      input.type = "text";
      const current = Settings.get(extra.key);
      input.value = current === true || current === false ? "" : String(current);
      input.style.marginTop = "8px";
      input.addEventListener("change", () => {
        Settings.set(extra.key, input.value);
        void module.refresh?.();
      });

      text.append(input);
    }

    row.append(text);
    return row;
  }

  // Blacklist als Tag-Liste: bestehende Wörter als Chips, neue per Eingabe hinzufügen.
  private buildTagSetting(extra: ExtraSetting, module: PoweruserModule): HTMLElement {
    const wrapper = document.createElement("div");

    const current = () => {
      const raw = Settings.get(extra.key);
      if (raw === true || raw === false || raw === undefined || raw === null) {
        return [] as string[];
      }
      return String(raw)
        .split(",")
        .map((value) => value.trim())
        .filter(Boolean);
    };

    const save = (values: string[]) => {
      Settings.set(extra.key, values.join(", "));
      void module.refresh?.();
    };

    const list = document.createElement("div");
    list.className = "p0w-tag-list";

    const render = () => {
      list.replaceChildren();

      const values = current();
      if (values.length === 0) {
        const empty = document.createElement("span");
        empty.className = "p0w-setting-description";
        empty.textContent = "Noch keine Wörter blockiert.";
        list.append(empty);
        return;
      }

      for (const value of values) {
        const tag = document.createElement("span");
        tag.className = "p0w-tag";

        const label = document.createElement("span");
        label.textContent = value;

        const remove = document.createElement("button");
        remove.type = "button";
        remove.className = "p0w-tag-remove";
        remove.textContent = "\u00d7";
        remove.title = `"${value}" entfernen`;
        remove.setAttribute("aria-label", `"${value}" entfernen`);
        remove.addEventListener("click", () => {
          save(current().filter((word) => word !== value));
          render();
        });

        tag.append(label, remove);
        list.append(tag);
      }
    };

    const input = document.createElement("input");
    input.type = "text";
    input.className = "p0w-tag-input";
    input.placeholder = "Wort hinzufügen und Enter drücken";
    input.addEventListener("keydown", (event) => {
      if (event.key !== "Enter") {
        return;
      }

      event.preventDefault();
      const value = input.value.trim();
      if (value === "") {
        return;
      }

      const values = current();
      if (!values.some((word) => word.toLowerCase() === value.toLowerCase())) {
        save([...values, value]);
      }
      input.value = "";
      render();
    });

    render();
    wrapper.append(list, input);
    return wrapper;
  }
}
