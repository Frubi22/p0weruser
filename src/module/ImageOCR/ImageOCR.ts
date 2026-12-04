import Tesseract from 'tesseract.js';
import Utils from "@/Utils";
import template from "../../../assets/template/ocrPopup.html?raw";
import { PoweruserModule } from "@/types";
import style from './imageOCR.less?inline';
import { loadStyle } from '@/Utils';
import { GM_xmlhttpRequest } from "$";
import { isPr0App } from "@/Platform";
import { findMedia, openPanel, syncFloatingButton, watchItem } from "@/pr0app/Media";

const PR0APP_OCR_BUTTON = "p0weruser-ocr-button";
const PR0APP_OCR_PANEL = "p0weruser-ocr-panel";

export default class ImageOCR implements PoweruserModule {
  readonly id = "ImageOCR";
  readonly name = "Texterkennung";
  readonly description = "Extrahiere Text aus Bildern.";

  readonly searchWording = "Verarbeite Bild...";
  popup?: HTMLDivElement;
  $popup?: JQuery<HTMLDivElement>;
  textbox?: HTMLElement;
  close?: HTMLElement;

  async load() {
    if (isPr0App) {
      this.initPr0App();
      return;
    }

    const popup = document.createElement("div");
    popup.id = "ocr-popup";
    this.popup = popup;
    this.$popup = $(this.popup);
    this.popup.innerHTML = template;
    this.textbox = this.$popup.find(".content")[0];
    this.close = this.$popup.find(".close-popup")[0];

    this.addButton();
    loadStyle(style);
  }

  addButton() {
    let _this = this;

    p.View.Stream.Item = p.View.Stream.Item.extend({
      show: function (
        rowIndex: any,
        itemData: any,
        defaultHeight: any,
        jumpToComment: any
      ) {
        this.parent(rowIndex, itemData, defaultHeight, jumpToComment);

        if (itemData.video === false) {
          let container = this.$image.parent();
          let button = document.createElement("span");
          button.innerHTML = `<span class="fa fa-search ocr-button"></span>`;
          container[0].appendChild(button);

          button.addEventListener("click", () => {
            $(".item-image-wrapper").after(_this.popup!);

            _this.checkImage();
          });

          _this.close!.addEventListener("click", () => {
            _this.togglePopup();
          });
        }
      },
    });

    // Fix audio-controls
    Utils.addVideoConstants();
  }

  checkImage() {
    let image = document.getElementsByClassName(
      "item-image-actual"
    )[0] as HTMLImageElement;
    this.textbox!.innerText = this.searchWording;
    this.popup!.classList.add("visible");

    GM_xmlhttpRequest({
      url: image.src,
      method: "GET",
      responseType: "arraybuffer",
      headers: {
        "cache-control": "no-cache",
        "Upgrade-Insecure-Requests": "1",
      },
      onload: (res: any) => {
        Tesseract.recognize(new Blob([new Uint8Array(res.response)]), "deu")
          .then((result) => {
            this.togglePopup(result.data.text);
          })
          .catch((err) => {
            this.togglePopup();
          });
      },
    });
  }

  togglePopup(text?: string) {
    if (!text) {
      this.popup!.classList.remove("visible");

      return false;
    }

    this.textbox!.innerText = text;
  }

  // ---- pr0.app ----

  private initPr0App() {
    watchItem((id, media) => {
      const eligible = id !== null && media !== null && !media.isVideo;

      syncFloatingButton(PR0APP_OCR_BUTTON, "OCR", 96, eligible, () =>
        this.checkPr0AppImage()
      );

      if (!eligible) {
        const panel = document.getElementById(PR0APP_OCR_PANEL);
        if (panel !== null) panel.remove();
      }
    });
  }

  private checkPr0AppImage() {
    const media = findMedia();
    if (media === null || media.isVideo) return;

    const body = openPanel(PR0APP_OCR_PANEL, "Texterkennung");
    const output = document.createElement("pre");
    output.style.cssText = "white-space:pre-wrap;margin:0;user-select:text;";
    output.textContent = this.searchWording;
    body.append(output);

    GM_xmlhttpRequest({
      url: media.url,
      method: "GET",
      responseType: "arraybuffer",
      headers: {
        "cache-control": "no-cache",
        "Upgrade-Insecure-Requests": "1",
      },
      onload: (res: any) => {
        Tesseract.recognize(new Blob([new Uint8Array(res.response)]), "deu")
          .then((result) => {
            output.textContent = result.data.text || "Kein Text erkannt.";
          })
          .catch((err) => {
            console.error("p0weruser: Texterkennung fehlgeschlagen", err);
            output.textContent = "Texterkennung fehlgeschlagen (Details in der Konsole).";
          });
      },
      onerror: () => {
        output.textContent = "Das Bild konnte nicht geladen werden.";
      },
    });
  }
}
