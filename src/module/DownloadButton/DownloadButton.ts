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

const DOWNLOAD_ICON =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="1em" height="1em" aria-hidden="true"><path fill="currentColor" d="M11 3a1 1 0 0 1 2 0v9.6l3.3-3.3a1 1 0 1 1 1.4 1.4l-5 5a1 1 0 0 1-1.4 0l-5-5a1 1 0 1 1 1.4-1.4L11 12.6V3Zm-7 15a1 1 0 0 1 2 0v1h12v-1a1 1 0 1 1 2 0v1a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-1Z"/></svg>';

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

    private findReportButton(): HTMLButtonElement | null {
      return document.querySelector<HTMLButtonElement>(
        'button[aria-label="Hochlad melden"], button[title="Hochlad melden"]'
      );
    }

    private refreshPr0AppButton() {
      const id = getItemIdFromLocation();
      const reportButton = this.findReportButton();
      const hasMedia = id !== null && this.findPr0AppMediaUrl() !== null;

      if (!hasMedia || reportButton === null || reportButton.parentElement === null) {
        if (this.pr0AppButton !== null) {
          this.pr0AppButton.remove();
          this.pr0AppButton = null;
        }
        return;
      }

      const container = reportButton.parentElement;

      if (this.pr0AppButton === null) {
        const button = document.createElement("button");
        button.id = "p0weruser-download-button";
        button.type = "button";
        button.title = "Download";
        button.setAttribute("aria-label", "Download");
        button.className = reportButton.className;
        button.innerHTML = DOWNLOAD_ICON;
        button.addEventListener("click", () => this.onPr0AppDownloadClick());
        this.pr0AppButton = button;
      }

      // Direkt vor dem "Hochlad melden"-Button im selben Container platzieren.
      if (
        this.pr0AppButton.parentElement !== container ||
        this.pr0AppButton.nextElementSibling !== reportButton
      ) {
        container.insertBefore(this.pr0AppButton, reportButton);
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
