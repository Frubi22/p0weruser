import Settings from '@/core/Settings/Settings';
import { ModuleSetting, PoweruserModule } from '@/types';
import { isPr0App } from '@/Platform';
import {
  getItemIdFromLocation,
  LOCATION_CHANGE_EVENT,
  startLocationWatcher,
} from '@/pr0app/Router';
import { watchItem } from '@/pr0app/Media';

const STYLE_ID = 'p0w-selfmademod-style';
const BADGE_ID = 'p0w-selfmademod-badge';
const ORIGINAL_ATTRIBUTE = 'data-p0w-original';
const BLOCKED_ATTRIBUTE = 'data-p0w-blocked';
const COLLAPSED_ATTRIBUTE = 'data-p0w-collapsed';
const TAG_SIGN_ATTRIBUTE = 'data-p0w-tag-sign';

const PR0APP_STYLE = `
#${BADGE_ID}{
  margin: 8px 0;
  padding: 8px 12px;
  border: 1px solid #ee4d2e;
  border-radius: 6px;
  background: rgba(238, 77, 46, .12);
  color: inherit;
  font-size: 13px;
}
[data-item-section="comments"] [${BLOCKED_ATTRIBUTE}="true"] {
  opacity: .55;
  cursor: pointer;
}
[data-item-section="comments"] [${BLOCKED_ATTRIBUTE}="true"]:hover {
  opacity: 1;
}
[data-item-section="comments"] [${COLLAPSED_ATTRIBUTE}="true"] {
  cursor: pointer;
}
.p0w-selfmade-tag-sign {
  margin-left: 4px;
  cursor: pointer;
  opacity: .65;
  font-weight: 600;
}
.p0w-selfmade-tag-sign:hover {
  opacity: 1;
}
.p0w-selfmade-tag-sign[data-blocked="true"] {
  color: #ee4d2e;
  opacity: 1;
}
`;

// Ränge werden auf pr0.app über die Farbe des Punkts nach dem Nutzernamen erkannt.
// Gleichfarbige Ränge lassen sich technisch nicht voneinander unterscheiden.
const RANK_COLORS: Record<string, string> = {
  'Neuschwuchtel': '#e108e9',
  'Mittelaltschwuchtel': '#addc8d',
  'Altschwuchtel': '#008fff',
  'Schwuchtel': '#ffffff',
  'Edler Spender': '#addc8d',
  'Lebende Legende': '#1cb992',
  'Wichtler': '#d23c22',
  'System-Bot': '#ffc166',
  'Moderator': '#008fff',
  'Fliesentischbesitzer': '#6c432b',
};

const num = (key: string): number => {
  const value = Number(Settings.get(key));
  return Number.isFinite(value) ? value : 0;
};

const list = (key: string): string[] =>
  String(Settings.get(key) ?? '')
    .split(',')
    .map((value) => value.trim().toLowerCase())
    .filter(Boolean);

const rgbToHex = (value: string): string => {
  const match = value.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/i);
  if (match === null) {
    return value.toLowerCase();
  }

  const hex = (part: string) => Number(part).toString(16).padStart(2, '0');
  return `#${hex(match[1])}${hex(match[2])}${hex(match[3])}`;
};

const rankColors = (key: string): string[] =>
  list(key)
    .map((rank) => RANK_COLORS[rank.charAt(0).toUpperCase() + rank.slice(1)])
    .filter((color): color is string => typeof color === 'string')
    .map((color) => color.toLowerCase());

export default class SelfmadeMod implements PoweruserModule {
  readonly id = 'SelfmadeMod';
  readonly name = 'selfmade m0d';
  readonly description =
    'Markiert Beiträge nach Benis, Rang und Tag, blockiert Kommentare nach Benis, Rang und Blacklist und kürzt lange Kommentare.';

  private active = false;
  private watcherRegistered = false;
  private observer: MutationObserver | null = null;
  private timer: number | undefined;
  private locationHandler: (() => void) | null = null;

  async load() {
    if (!isPr0App) {
      return;
    }

    this.active = true;

    if (!this.watcherRegistered) {
      this.watcherRegistered = true;
      watchItem(() => this.process());
    }

    startLocationWatcher();
    this.locationHandler = () => this.schedule();
    window.addEventListener(LOCATION_CHANGE_EVENT, this.locationHandler);

    this.observer?.disconnect();
    this.observer = new MutationObserver(() => this.schedule());
    this.observer.observe(document.body, { childList: true, subtree: true });

    this.ensureStyle();
    this.process();
    this.schedule();
  }

  async unload() {
    if (!isPr0App) {
      return;
    }

    this.active = false;

    if (this.locationHandler !== null) {
      window.removeEventListener(LOCATION_CHANGE_EVENT, this.locationHandler);
      this.locationHandler = null;
    }

    this.observer?.disconnect();
    this.observer = null;
    window.clearTimeout(this.timer);
    this.timer = undefined;

    document.getElementById(BADGE_ID)?.remove();
    document.getElementById(STYLE_ID)?.remove();

    document
      .querySelectorAll<HTMLElement>(`[${ORIGINAL_ATTRIBUTE}]`)
      .forEach((element) => {
        const original = element.getAttribute(ORIGINAL_ATTRIBUTE);
        if (original !== null) {
          element.innerHTML = original;
        }
        element.removeAttribute(ORIGINAL_ATTRIBUTE);
        element.removeAttribute(BLOCKED_ATTRIBUTE);
        element.removeAttribute(COLLAPSED_ATTRIBUTE);
      });

    document
      .querySelectorAll<HTMLElement>(`[${TAG_SIGN_ATTRIBUTE}]`)
      .forEach((element) => element.remove());
  }

  getSettings(): ModuleSetting[] {
    return [
      {
        id: 'min_benis',
        title: 'Mindest-Benis für Beiträge',
        description: 'Beiträge mit weniger Benis werden markiert. 0 deaktiviert den Filter.',
        type: 'text',
      },
      {
        id: 'min_average_benis',
        title: 'Mindest-Durchschnittsbenis',
        description: 'Plus geteilt durch Minus. 0 deaktiviert den Filter.',
        type: 'text',
      },
      {
        id: 'blocked_ranks',
        title: 'Ränge blockieren',
        description: 'Rangnamen, kommasepariert. Achtung: Gleichfarbige Ränge werden gemeinsam erkannt.',
        type: 'text',
      },
      {
        id: 'blocked_tags',
        title: 'Blockierte Tags',
        description: 'Wird über die ø-Markierung an den Tags verwaltet.',
        type: 'text',
      },
      {
        id: 'comment_min_benis',
        title: 'Mindest-Benis für Kommentare',
        description: 'Kommentare mit weniger Benis werden blockiert. 0 deaktiviert den Filter.',
        type: 'text',
      },
      {
        id: 'comment_blocked_ranks',
        title: 'Kommentar-Ränge blockieren',
        description: 'Rangnamen, kommasepariert. Achtung: Gleichfarbige Ränge werden gemeinsam erkannt.',
        type: 'text',
      },
      {
        id: 'comment_blacklist',
        title: 'Kommentar-Blacklist',
        description: 'Wörter, kommasepariert. Groß- und Kleinschreibung wird ignoriert.',
        type: 'text',
      },
      {
        id: 'collapse_after_chars',
        title: 'Lange Kommentare ab Zeichen',
        description: 'Kommentare ab dieser Länge werden gekürzt. 0 deaktiviert die Funktion.',
        type: 'text',
      },
    ];
  }

  private ensureStyle() {
    if (document.getElementById(STYLE_ID) === null) {
      const style = document.createElement('style');
      style.id = STYLE_ID;
      style.textContent = PR0APP_STYLE;
      document.head.appendChild(style);
    }
  }

  private schedule() {
    window.clearTimeout(this.timer);
    this.timer = window.setTimeout(() => this.process(), 250);
  }

  private process() {
    if (!this.active) {
      return;
    }

    this.ensureStyle();
    this.processPost();
    this.processComments();
    this.processTags();
  }

  private processPost() {
    const id = getItemIdFromLocation();
    const meta = document.querySelector<HTMLElement>('[data-item-section="meta"]');
    const badge = document.getElementById(BADGE_ID);

    if (id === null || meta === null) {
      badge?.remove();
      return;
    }

    const reasons: string[] = [];
    const minBenis = num('SelfmadeMod.settings.min_benis');
    const minAverage = num('SelfmadeMod.settings.min_average_benis');
    const blockedRanks = rankColors('SelfmadeMod.settings.blocked_ranks');
    const blockedTags = list('SelfmadeMod.settings.blocked_tags');

    const totalBenis = this.getTotalBenis();
    if (minBenis > 0 && totalBenis !== null && totalBenis < minBenis) {
      reasons.push(`Benis zu niedrig (${totalBenis})`);
    }

    const average = this.getAverageBenis();
    if (minAverage > 0 && average !== null && average < minAverage) {
      reasons.push(`Durchschnittsbenis zu niedrig (${average.toFixed(2)})`);
    }

    const userLink = meta.querySelector<HTMLAnchorElement>('a[href^="/user/"]');
    if (userLink !== null && this.hasBlockedRankColor(userLink, blockedRanks)) {
      reasons.push('Rang blockiert');
    }

    const tags = Array.from(meta.querySelectorAll<HTMLAnchorElement>('a[href^="/top/"]'))
      .map((tag) => (tag.textContent ?? '').trim().toLowerCase());
    const blockedTag = tags.find((tag) => blockedTags.includes(tag));
    if (blockedTag !== undefined) {
      reasons.push(`Tag blockiert: ${blockedTag}`);
    }

    if (reasons.length === 0) {
      badge?.remove();
      return;
    }

    if (badge === null) {
      const newBadge = document.createElement('div');
      newBadge.id = BADGE_ID;
      meta.insertBefore(newBadge, meta.firstChild);
    }

    const currentBadge = document.getElementById(BADGE_ID);
    if (currentBadge !== null) {
      currentBadge.textContent = `selfmade m0d: ${reasons.join(' · ')}`;
    }
  }

  private getTotalBenis(): number | null {
    const buttons = Array.from(
      document.querySelectorAll<HTMLButtonElement>('[data-item-section="meta"] button')
    );

    for (const button of buttons) {
      const text = (button.textContent ?? '').trim();
      if (/^\d+$/.test(text)) {
        return Number(text);
      }
    }

    return null;
  }

  private getAverageBenis(): number | null {
    const ratio = document.querySelector<HTMLElement>(
      '[data-item-section="meta"] [title*="plus,"]'
    );
    const title = ratio?.getAttribute('title') ?? '';
    const match = title.match(/^(\d+)\s*plus,\s*(\d+)\s*minus$/i);
    if (match === null) {
      return null;
    }

    const plus = Number(match[1]);
    const minus = Number(match[2]);
    return minus === 0 ? plus : plus / minus;
  }

  private hasBlockedRankColor(link: HTMLAnchorElement, blockedColors: string[]): boolean {
    if (blockedColors.length === 0) {
      return false;
    }

    const color = rgbToHex(window.getComputedStyle(link, '::after').backgroundColor);
    return color !== 'transparent' && blockedColors.includes(color);
  }

  private processComments() {
    const section = document.querySelector('[data-item-section="comments"]');
    if (section === null) {
      return;
    }

    const minBenis = num('SelfmadeMod.settings.comment_min_benis');
    const blockedRanks = rankColors('SelfmadeMod.settings.comment_blocked_ranks');
    const blacklist = list('SelfmadeMod.settings.comment_blacklist');
    const collapseAfter = num('SelfmadeMod.settings.collapse_after_chars');

    for (const article of Array.from(section.querySelectorAll<HTMLElement>('article'))) {
      const message = article.querySelector<HTMLElement>(
        '[data-sentry-component="MessageText"]'
      );
      if (message === null) {
        continue;
      }

      if (!message.hasAttribute(ORIGINAL_ATTRIBUTE)) {
        const footer = article.querySelector('footer');
        if (footer === null) {
          continue;
        }

        const reasons: string[] = [];

        const benisButton = Array.from(footer.querySelectorAll<HTMLButtonElement>('button')).find(
          (button) => /^\d+\s*Benis$/i.test((button.textContent ?? '').trim())
        );
        const benis = benisButton === undefined
          ? null
          : Number((benisButton.textContent ?? '').replace(/\D/g, ''));

        if (minBenis > 0 && benis !== null && benis < minBenis) {
          reasons.push(`Benis zu niedrig (${benis})`);
        }

        const authorLink = footer.querySelector<HTMLAnchorElement>('a[href^="/user/"]');
        if (authorLink !== null && this.hasBlockedRankColor(authorLink, blockedRanks)) {
          reasons.push('Rang blockiert');
        }

        const text = (message.textContent ?? '').trim();
        const lowerText = text.toLowerCase();
        if (blacklist.some((word) => lowerText.includes(word))) {
          reasons.push('Blacklist');
        }

        if (reasons.length > 0) {
          message.setAttribute(ORIGINAL_ATTRIBUTE, message.innerHTML);
          this.showBlockedMessage(message, `[Blockiert] ${reasons.join(' · ')}`);
          continue;
        }

        if (collapseAfter > 0 && text.length > collapseAfter) {
          message.setAttribute(ORIGINAL_ATTRIBUTE, message.innerHTML);
          this.showCollapsedMessage(message, text, collapseAfter);
        }
      }
    }
  }

  // Blockierte Kommentare lassen sich per Klick aus- und wieder einklappen.
  private showBlockedMessage(message: HTMLElement, replacement: string) {
    message.setAttribute(BLOCKED_ATTRIBUTE, 'true');
    message.textContent = replacement;

    message.onclick = () => {
      const original = message.getAttribute(ORIGINAL_ATTRIBUTE);
      if (original === null) {
        return;
      }

      if (message.getAttribute(BLOCKED_ATTRIBUTE) === 'true') {
        message.innerHTML = original;
        message.removeAttribute(BLOCKED_ATTRIBUTE);
      } else {
        message.textContent = replacement;
        message.setAttribute(BLOCKED_ATTRIBUTE, 'true');
      }
    };
  }

  // Gekürzte Kommentare lassen sich per Klick aus- und wieder einklappen.
  private showCollapsedMessage(message: HTMLElement, originalText: string, limit: number) {
    message.setAttribute(COLLAPSED_ATTRIBUTE, 'true');
    message.textContent = `${originalText.slice(0, limit)}…\n[Kommentar zu lang, klicken zum Anzeigen]`;

    message.onclick = () => {
      const original = message.getAttribute(ORIGINAL_ATTRIBUTE);
      if (original === null) {
        return;
      }

      if (message.getAttribute(COLLAPSED_ATTRIBUTE) === 'true') {
        message.innerHTML = original;
        message.removeAttribute(COLLAPSED_ATTRIBUTE);
      } else {
        message.textContent = `${originalText.slice(0, limit)}…\n[Kommentar zu lang, klicken zum Anzeigen]`;
        message.setAttribute(COLLAPSED_ATTRIBUTE, 'true');
      }
    };
  }

  // Fügt den ø-Markierungen der Tags hinzu. Ein Klick blockiert bzw. entblockt einen Tag;
// blockierte Tags markieren den Beitrag, navigieren ihn aber nicht automatisch weg.
  private processTags() {
    const meta = document.querySelector<HTMLElement>('[data-item-section="meta"]');
    if (meta === null) {
      return;
    }

    const blockedTags = list('SelfmadeMod.settings.blocked_tags');
    const tags = meta.querySelectorAll<HTMLAnchorElement>('a[href^="/top/"]');

    for (const tag of Array.from(tags)) {
      const name = (tag.textContent ?? '').trim();
      if (!name) {
        continue;
      }

      let sign = tag.parentElement?.querySelector<HTMLElement>(
        `[${TAG_SIGN_ATTRIBUTE}="true"]`
      ) ?? null;

      if (sign === null) {
        sign = document.createElement('span');
        sign.className = 'p0w-selfmade-tag-sign';
        sign.textContent = 'ø';
        sign.setAttribute(TAG_SIGN_ATTRIBUTE, 'true');
        sign.title = 'Tag blockieren / entblocken';

        sign.addEventListener('click', (event) => {
          event.preventDefault();
          event.stopPropagation();

          const tagName = (tag.textContent ?? '').trim();
          const current = list('SelfmadeMod.settings.blocked_tags');
          const next = current.includes(tagName.toLowerCase())
            ? current.filter((value) => value !== tagName.toLowerCase())
            : [...current, tagName.toLowerCase()];

          Settings.set('SelfmadeMod.settings.blocked_tags', next.join(', '));
          this.process();
        });

        tag.parentElement?.appendChild(sign);
      }

      sign.setAttribute('data-blocked', String(blockedTags.includes(name.toLowerCase())));
    }
  }
}
