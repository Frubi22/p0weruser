import { GM_xmlhttpRequest } from "$";
import { PoweruserModule } from "@/types";
import Utils, { loadStyle } from "@/Utils";
import style from "./rep0st.less?inline";
import { isPr0App } from "@/Platform";
import { getItemIdFromLocation } from "@/pr0app/Router";
import {
  findMedia,
  openPanel,
  watchItem,
} from "@/pr0app/Media";

const PR0APP_REP0ST_BUTTON = "p0weruser-rep0st-button";
const PR0APP_REP0ST_PANEL = "p0weruser-rep0st-panel";

// Wiederholungs-/Repost-Icon: zwei Pfeile im Kreis, damit die Funktion sofort erkennbar ist.
const REPOST_ICON_PATH =
  '<path d="M17 1l4 4-4 4V6H8a3 3 0 0 0-3 3v2H3V9a5 5 0 0 1 5-5h9V1Z" fill="currentColor"></path>' +
  '<path d="M7 23l-4-4 4-4v3h9a3 3 0 0 0 3-3v-2h2v2a5 5 0 0 1-5 5H7v3Z" fill="currentColor"></path>';

export default class Rep0st implements PoweruserModule {
  closeBtn = {};
  readonly id = "Rep0st";
  readonly name = "Rep0st Check";
  readonly description = "Frage rene8888, ob es sich um einen rep0st handelt.";
  visible = false;
  $loader?: JQuery<HTMLElement>;
  private panelItemId: number | null = null;
  private pr0AppActive = false;
  private watcherRegistered = false;

  async load() {
    if (isPr0App) {
      this.initPr0App();
      return;
    }

    let _this = this;

    p.View.Stream.Item = p.View.Stream.Item.extend({
      show: function (
        rowIndex: any,
        itemData: any,
        defaultHeight: any,
        jumpToComment: any
      ) {
        this.parent(rowIndex, itemData, defaultHeight, jumpToComment);
        _this.addButton(this.$container);
      },
      remove: function () {
        this.parent();
        _this.visible = false;
      },
    });

    Utils.addVideoConstants();
    loadStyle(style);
  }

  async unload() {
    if (!isPr0App) {
      return;
    }

    this.pr0AppActive = false;
    this.panelItemId = null;
    document.getElementById(PR0APP_REP0ST_BUTTON)?.remove();
    document.getElementById(PR0APP_REP0ST_PANEL)?.remove();
  }

  addButton(container: any) {
    const imgElement = container.find('.item-image-actual:not([src*=".gif"])');
    this.$loader = $(`<span class="fa fa-spinner fa-spin loader"></span>`);

    if (imgElement[0] && imgElement[0].tagName !== "VIDEO") {
      const template = $(
        `<a title="Prüfe, ob es sich um einen Repost handelt" class="repost-link"><span class="fa fa-copy"></span> rep0st?</a>`
      );
      let sourceElement = container.find(".item-details .user");
      sourceElement.after(template);

      template[0].addEventListener("click", () => {
        if (!this.visible) {
          this.checkImage(container, imgElement);
        }
      });
    }
  }

  checkImage(container: any, imgElement: any) {
    let dta = new FormData();
    let result = $("<div></div>");
    let bar = $('<div class="rep0sts"></div>');
    let template = $(
      `<div class="sidebar-head"><span class="fa fa-copy"></span><span class="sidebar-label">Reposts</span></div>`
    );
    let closeBtn = $(`<span class=" fa fa-close close"></span>`);
    template.append(closeBtn);
    bar.append(template);
    bar.append(this.$loader!);
    container.find(".image-main").after(bar);

    closeBtn[0].addEventListener("click", () => {
      this.visible = false;
      bar.remove();
    });

    dta.append("image", new Blob([], { type: "application/octet-stream" }), "");
    dta.append("url", imgElement[0].src);

    let flags = p.user.flagsName.split("+");
    flags = flags.indexOf("all") !== -1 ? ["sfw", "nsfw", "nsfl", "nsfp", "pol"] : flags;
    for (const flag of flags) {
      dta.append("flags", flag);
    }

    GM_xmlhttpRequest({
      url: "https://rep0st.rene8888.at/",
      method: "POST",
      headers: {
        "cache-control": "no-cache",
        "Upgrade-Insecure-Requests": "1",
        Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,image/apng,*/*;q=0.8",
      },
      overrideMimeType: "multipart/form-data",
      // @ts-ignore
      data: dta,
      onload: (res) => {
        let output = [];
        this.visible = true;
        this.$loader!.remove();
        result.html(res.responseText);
        const images = result.find(".search-results a") as JQuery<HTMLAnchorElement>;
        let currentPostId = this.getCurrentPostId();

        for (let i = 1; i < images.length; i++) {
          let postId = parseInt(images[i].href.replace("pr0gramm", "").replace(/\D/g, ""));
          if (currentPostId !== postId) {
            let childrenList = images[i].children[0];
            output.push({
              url: images[i].href,
              img: (childrenList.children[1] as HTMLImageElement).src,
              probability: childrenList.children[0].innerHTML,
            });
          }
        }

        this.displayImages(bar, output);
      },
    });
  }

  getCurrentPostId() {
    return parseInt(window.location.href.replace("pr0gramm", "").replace(/\D/g, ""));
  }

  displayImages(bar: any, urls: any) {
    for (const element of urls) {
      let probabilityContainer = `<div class="probability">${element.probability}</div>`;
      let container = bar.append(
        $(`<a href=${element.url} target="_blank"><img src=${element.img} class="rep0st-thumb" />${probabilityContainer}<span title="Als Repost markieren" class="fa fa-comment"></span></a>`)
      );

      let comment = container.find(`a[href='${element.url}'] > .fa.fa-comment`)[0];
      comment.addEventListener("click", (e: MouseEvent) => {
        e.preventDefault();
        let body = $(document.body);
        const comment = `Re: ${element.url}`;
        let commentField = body.find(".comment:not(.reply)");
        let tagsForm = body.find(".tag-form");

        (commentField[0] as any).value = comment;
        commentField.parent().find('input[type="submit"]')[0].click();
        (tagsForm.find(".item-tagsinput")[0] as any).value = "repost";
        tagsForm.find('input[type="submit"]').click();
      });
    }
  }

  // ---- pr0.app ----

  private initPr0App() {
    this.pr0AppActive = true;

    if (!this.watcherRegistered) {
      this.watcherRegistered = true;
      watchItem((id, media) => {
        if (!this.pr0AppActive) {
          return;
        }

        const eligible = id !== null && media !== null && !media.isVideo && !media.isGif;
        this.syncMetaButton(eligible);

        if (!eligible || this.panelItemId !== id) {
          document.getElementById(PR0APP_REP0ST_PANEL)?.remove();
          this.panelItemId = null;
        }
      });
    }
  }

  // Der Button ist ein Klon des "Hochlad melden"-Buttons (gleiche Klassen, Größe und Abstände),
  // erhält aber ein eindeutiges Repost-Icon.
  private syncMetaButton(eligible: boolean) {
    const reportButton = document.querySelector<HTMLButtonElement>(
      'button[aria-label="Hochlad melden"], button[title="Hochlad melden"]'
    );
    const existing = document.getElementById(PR0APP_REP0ST_BUTTON) as HTMLButtonElement | null;

    if (!eligible || reportButton === null || reportButton.parentElement === null) {
      existing?.remove();
      return;
    }

    const container = reportButton.parentElement;
    let button = existing;

    if (button === null) {
      button = reportButton.cloneNode(true) as HTMLButtonElement;
      button.id = PR0APP_REP0ST_BUTTON;
      button.type = "button";
      button.title = "Prüfe, ob es sich um einen Repost handelt";
      button.setAttribute("aria-label", "Prüfe, ob es sich um einen Repost handelt");

      const svg = button.querySelector("svg");
      if (svg !== null) {
        svg.removeAttribute("id");
        svg.innerHTML = REPOST_ICON_PATH;
      }

      button.addEventListener("click", () => this.checkPr0AppImage());
    }

    if (
      button.parentElement !== container ||
      button.nextElementSibling !== reportButton
    ) {
      container.insertBefore(button, reportButton);
    }
  }

  private getPr0AppFlags(): string[] {
    const known = ["sfw", "nsfw", "nsfl", "nsfp", "pol"];
    const button = document.querySelector<HTMLButtonElement>('button[title="Filter"]');
    const label = (button !== null ? button.textContent || "" : "").toLowerCase();

    if (/\balle\b|\ball\b/.test(label)) {
      return known;
    }
    const found = known.filter((flag) => new RegExp(`\\b${flag}\\b`).test(label));
    return found.length > 0 ? found : ["sfw"];
  }

  private checkPr0AppImage() {
    const id = getItemIdFromLocation();
    const media = findMedia();
    if (id === null || media === null || media.isVideo || media.isGif) return;

    const body = openPanel(PR0APP_REP0ST_PANEL, "Reposts");
    body.textContent = "Suche läuft...";
    this.panelItemId = id;

    const legacyUrl = media.url.replace(/\.pr0\.app\//i, ".pr0gramm.com/");
    const dta = new FormData();
    dta.append("image", new Blob([], { type: "application/octet-stream" }), "");
    dta.append("url", legacyUrl);
    for (const flag of this.getPr0AppFlags()) {
      dta.append("flags", flag);
    }

    GM_xmlhttpRequest({
      url: "https://rep0st.rene8888.at/",
      method: "POST",
      headers: {
        "cache-control": "no-cache",
        "Upgrade-Insecure-Requests": "1",
        Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,image/apng,*/*;q=0.8",
      },
      overrideMimeType: "multipart/form-data",
      // @ts-ignore
      data: dta,
      onload: (res) => this.renderPr0AppResults(body, res.responseText, id),
      onerror: () => {
        body.textContent = "rep0st ist nicht erreichbar.";
      },
    });
  }

  private renderPr0AppResults(body: HTMLDivElement, html: string, currentId: number) {
    const doc = new DOMParser().parseFromString(html, "text/html");
    const links = Array.from(doc.querySelectorAll<HTMLAnchorElement>(".search-results a"));
    body.textContent = "";

    let shown = 0;
    for (let i = 1; i < links.length; i++) {
      const link = links[i];
      const href = link.getAttribute("href") || "";
      const idMatch = href.match(/(\d{3,})(?:[/?#]|$)/);
      if (idMatch === null || Number(idMatch[1]) === currentId) continue;

      const info = link.children[0];
      if (!info) continue;
      const probability = info.children[0] ? info.children[0].textContent || "" : "";
      const thumb = info.children[1] as HTMLImageElement | undefined;
      const rawSrc = thumb ? thumb.getAttribute("src") : null;

      const row = document.createElement("a");
      row.href = `https://pr0.app/new/${idMatch[1]}`;
      row.target = "_blank";
      row.rel = "noopener";
      row.style.cssText = "display:flex;align-items:center;gap:8px;margin:6px 0;color:inherit;text-decoration:none;";

      if (rawSrc !== null) {
        const original = new URL(rawSrc, "https://rep0st.rene8888.at/").href;
        const img = document.createElement("img");
        img.width = 64;
        img.height = 64;
        img.style.objectFit = "cover";
        img.src = original.replace(/\.pr0gramm\.com\//i, ".pr0.app/");
        img.addEventListener("error", () => {
          if (img.src !== original) img.src = original;
        });
        row.append(img);
      }

      const text = document.createElement("span");
      text.textContent = `#${idMatch[1]}  ${probability}`;
      row.append(text);
      body.append(row);
      shown++;
    }

    if (shown === 0) {
      body.textContent = "Keine Reposts gefunden.";
    }
  }
}
