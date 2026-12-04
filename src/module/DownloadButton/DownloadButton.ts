import Settings from '@/core/Settings/Settings';
import { ModuleSetting, P, PoweruserModule, StreamItem } from '@/types';
import { isPr0App } from '@/Platform';
import {
  getItemIdFromLocation,
  LOCATION_CHANGE_EVENT,
  startLocationWatcher,
} from '@/pr0app/Router';
import { getOriginalTitle } from '@/pr0app/Title';

// Medien auf pr0.app liegen auf img.pr0.app / full.pr0.app / vid*.pr0.app (Thumbnails auf thumb.pr0.app).
const PR0APP_MEDIA_URL = /^https?:\/\/(?:img|full|vid[\w-]*)\.pr0\.app\//i;

export default class DownloadButton implements PoweruserModule {
    readonly id = 'DownloadButton';
    readonly name = 'Download-Button';
    readonly description = 'Fügt einen Button zu jedem Post hinzu, um den Post in höchster Qualität herunterzuladen.';
    readonly isDownloadButtonEnabled = Settings.get("DownloadImage.settings.download_button");

    private pr0AppButton: HTMLButtonElement | null = null;
    private pr0AppTimer: number | undefined;

    async load() {
      if (isPr0App) {
        this.initPr0AppButton();
        return;
      }
      this.initDownloadButton();
    }

    createButton(data: StreamItem) {
      const itemInfoBox = document.querySelectorAll(".item-info")[0];
      const downloadButton = document.createElement("button");
      downloadButton.setAttribute("id", "p0weruser-download-button");
      downloadButton.textContent = "D0wnload";
      downloadButton.onclick = this.onDownloadClick.bind(this, data);

      itemInfoBox.append(downloadButton);
    }

    initDownloadButton() {
      if(!this.isDownloadButtonEnabled) return;

      window.addEventListener('itemOpened', (ev: Event & any) => {
        this.createButton(ev.data.itemData);
      });
    }

    onDownloadClick(data: StreamItem) {
      const mediaUrl = `https:${data.image}`;
      const tags = data.tags;
      const typeMatch = mediaUrl.match(/\.([a-zA-Z0-9]+)$/);
      const type = typeMatch !== null ? typeMatch[0] : ".unknown";
      const fileNameTags = tags.slice(0, tags.length - 3).map(e => e.tag);

      fetch(mediaUrl, { cache: "no-cache" })
        .then(res => res.blob())
        .then(blob => {
          const tempLink = document.createElement("a");
          tempLink.href = window.URL.createObjectURL(blob);
          tempLink.download = fileNameTags.join("_") + type;
          tempLink.click();
        });
    }

    // ---- pr0.app ----

    private initPr0AppButton() {
      if (!this.isDownloadButtonEnabled) return;

      startLocationWatcher();
      const schedule = () => {
        window.clearTimeout(this.pr0AppTimer);
        this.pr0AppTimer = window.setTimeout(() => this.refreshPr0AppButton(), 250);
      };
      window.addEventListener(LOCATION_CHANGE_EVENT, schedule);
      new MutationObserver(schedule).observe(document.body, {
        childList: true,
        subtree: true,
      });
      schedule();
    }

    // Sucht das größte sichtbare Bild/Video, dessen URL auf einem pr0.app-Medienhost liegt.
    private findPr0AppMediaUrl(): string | null {
      let bestUrl: string | null = null;
      let bestArea = 0;

      const elements = Array.from(
        document.querySelectorAll<HTMLImageElement | HTMLVideoElement>("img, video")
      );
      for (const el of elements) {
        const source = el.querySelector("source");
        const url = el.currentSrc || el.src || (source !== null ? source.src : "");
        if (!url || !PR0APP_MEDIA_URL.test(url)) continue;

        const rect = el.getBoundingClientRect();
        const area = rect.width * rect.height;
        if (area > bestArea) {
          bestArea = area;
          bestUrl = url;
        }
      }
      return bestUrl;
    }

    private refreshPr0AppButton() {
      const id = getItemIdFromLocation();
      const hasMedia = id !== null && this.findPr0AppMediaUrl() !== null;

      if (!hasMedia) {
        if (this.pr0AppButton !== null) {
          this.pr0AppButton.remove();
          this.pr0AppButton = null;
        }
        return;
      }

      if (this.pr0AppButton === null || !document.body.contains(this.pr0AppButton)) {
        const button = document.createElement("button");
        button.id = "p0weruser-download-button";
        button.type = "button";
        button.textContent = "D0wnload";
        button.style.cssText =
          "padding:6px 12px;border:1px solid rgba(255,255,255,.18);border-radius:6px;background:rgba(255,255,255,.06);color:inherit;font:600 13px sans-serif;cursor:pointer;";
        button.addEventListener("click", () => this.onPr0AppDownloadClick());

        const meta = document.querySelector('[data-item-section="meta"]');
        const reportButton = Array.from(meta?.querySelectorAll("button") ?? [])
          .find((candidate) => /hochladen\s+melden/i.test(candidate.textContent ?? ""));

        if (meta !== null) {
          if (reportButton !== undefined) {
            reportButton.insertAdjacentElement("beforebegin", button);
          } else {
            meta.appendChild(button);
          }
        } else {
          document.body.appendChild(button);
        }

        this.pr0AppButton = button;
      }
    }

    private buildPr0AppFileName(id: number, url: string): string {
      const extMatch = new URL(url).pathname.match(/\.[a-zA-Z0-9]+$/);
      const ext = extMatch !== null ? extMatch[0] : ".bin";

      // Titel auf pr0.app: "tag1, tag2, tag3 - pr0.app"
      const title = getOriginalTitle();
      const suffix = /\s-\spr0\.app\s*$/i;
      const tags = suffix.test(title)
        ? title
            .replace(suffix, "")
            .split(",")
            .map((t) => t.trim())
            .filter(Boolean)
            .slice(0, 6)
        : [];
      const safeTags = tags.map((t) => t.replace(/[\\/:*?"<>|\s]+/g, "-")).join("_");

      return `${id}${safeTags ? "_" + safeTags : ""}${ext}`;
    }

    private onPr0AppDownloadClick() {
      const id = getItemIdFromLocation();
      const url = this.findPr0AppMediaUrl();
      if (id === null || url === null) return;

      const fileName = this.buildPr0AppFileName(id, url);
      fetch(url, { cache: "no-cache" })
        .then((res) => {
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          return res.blob();
        })
        .then((blob) => {
          const link = document.createElement("a");
          link.href = window.URL.createObjectURL(blob);
          link.download = fileName;
          link.click();
          window.setTimeout(() => window.URL.revokeObjectURL(link.href), 10000);
        })
        .catch((err) => {
          console.error("p0weruser: Download fehlgeschlagen, öffne Medium im neuen Tab", err);
          window.open(url, "_blank");
        });
    }

    getSettings(): ModuleSetting[] {
        return [
            {
                id: 'download_button',
                title: 'Download-Button anzeigen',
                description: 'Lade deinen Lieblingspost herunter!',
                type: "checkbox"
            }
        ];
    }
}
