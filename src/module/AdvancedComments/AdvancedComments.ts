import Settings from '@/core/Settings/Settings';
import { ModuleSetting, P, PoweruserModule } from '@/types';
import { loadStyle } from "@/Utils";
import style from "./advancedComments.less?inline";
import { isPr0App } from "@/Platform";

// Farbfolge wie auf der alten Seite (erste Antwortebene = erste Farbe).
const PR0APP_COLORS = [
    '#ee4d2e', '#1db992', '#bfbc06', '#008fff', '#ff0082',
    '#ee2e2e', '#f7ea19', '#19f7a6', '#ee4d2e', '#8c19f7',
    '#19f743', '#b9791d', '#1db9b3', '#ffffff', '#1db992',
    '#bfbc06', '#008fff', '#ff0082', '#ee2e2e', '#f7ea19',
];

const PR0APP_STYLE_ID = 'p0w-advancedcomments-style';

const PR0APP_STYLE = `
[data-item-section="comments"] article[data-p0w-own] [data-sentry-component="MessageText"] {
    border: 1px solid #ee4d2e;
    border-radius: 4px;
    background: rgba(238, 77, 46, .08);
    padding: 2px 6px;
}
[data-item-section="comments"] article[data-p0w-flash] { outline: 2px solid #ee4d2e; outline-offset: -2px; }
button[data-p0w-up] { background: none; border: 0; color: inherit; cursor: pointer; opacity: .7; padding: 0 6px; font: inherit; }
button[data-p0w-up]:hover { opacity: 1; }
[data-item-section="comments"] [data-p0w-color] button[title^="Antworten auf "][title$=" einklappen"] {
    background-color: var(--p0w-comment-color) !important;
}
`;

export default class AdvancedComments implements PoweruserModule {
    readonly id = 'AdvancedComments';
    readonly name = 'Erweiterte Kommentare';
    readonly description = 'Erweitert die Kommentare um Farben und weitere Funktionen';
    readonly isDisplayColorsEnabled = Settings.get('AdvancedComments.settings.display_colors');

    private ownNames = new Set<string>();
    private ownNameTries = 0;
    private timer: number | undefined;
    private interval: number | undefined;
    private observer: MutationObserver | null = null;
    private lastArticleCount = -1;
    private loadedOnPr0App = false;


    static handleMouseover(pId: string, source: HTMLElement) {
        const elem = $(`#${pId} .comment-content`);
        source.title = elem[0].innerText;
    }


    async load() {
        if (isPr0App) {
            this.loadPr0App();
            return;
        }

        this.prepareComments();
        loadStyle(style);
    }

    // Entfernt alles, was das Modul auf pr0.app verändert hat. Auf pr0gramm.com ist ein Entladen
    // nicht vorgesehen und wird erst beim nächsten Neuladen wirksam.
    async unload() {
        if (!isPr0App) {
            return;
        }

        this.unloadPr0App();
    }


    getSettings(): ModuleSetting[] {
        return [
            {
                id: 'display_colors',
                title: 'Kommentarfarben',
                description: 'Färbe Kommentarebenen ein!',
                type: "checkbox"
            }
        ];
    }


    prepareComments() {
        window.addEventListener('commentsLoaded', () => {
            if (!this.isDisplayColorsEnabled) {
                $('.comments').addClass('no-colors');
            }

            const comments = $('.comments .comment-box .comment');
            for (const element of comments.toArray()) {
                const container = $(element);
                const comment = $(container.parents('.comment-box')[0]).prev('.comment');
                const userHref = (container.find('.comment-foot > a.user')[0] as HTMLAnchorElement).href;
                const isOwnComment = userHref.substr(userHref.lastIndexOf('/') + 1) === p.user.name;

                if (comment[0]) {
                    const pId = comment[0].id;
                    let elem = document.createElement('a');
                    elem.href = `#${pId}`;
                    elem.className = 'fa fa-level-up action preview-link';
                    container.find('.comment-foot').append(elem);

                    if (isOwnComment) {
                        container[0].classList.add('own-comment');
                    }

                    elem.addEventListener('mouseover', () => {
                        AdvancedComments.handleMouseover(pId, elem);
                    });
                }
            }
        });
    }

    // ---- pr0.app ----

    private loadPr0App() {
        if (this.loadedOnPr0App) {
            return;
        }
        this.loadedOnPr0App = true;
        this.ownNameTries = 0;
        this.lastArticleCount = -1;

        if (document.getElementById(PR0APP_STYLE_ID) === null) {
            const styleElement = document.createElement('style');
            styleElement.id = PR0APP_STYLE_ID;
            styleElement.textContent = PR0APP_STYLE;
            document.head.appendChild(styleElement);
        }

        this.loadOwnNames();

        const schedule = () => {
            window.clearTimeout(this.timer);
            this.timer = window.setTimeout(() => this.processPr0App(), 200);
        };
        this.observer = new MutationObserver(schedule);
        this.observer.observe(document.body, { childList: true, subtree: true });

        // React kann Kommentare beim Postwechsel rendern, ohne dass unser Observer eine verwertbare
        // Änderung sieht. Ein leichter Intervall prüft daher, ob Kommentare vorhanden, aber noch
        // ungärbt sind.
        this.interval = window.setInterval(() => {
            const section = document.querySelector('[data-item-section="comments"]');
            if (section === null) {
                return;
            }

            const count = section.querySelectorAll('article').length;
            const colored = section.querySelectorAll('[data-p0w-color]').length;

            if (count > 0 && (colored === 0 || count !== this.lastArticleCount)) {
                this.processPr0App();
            }
        }, 500);

        this.processPr0App();
    }

    private unloadPr0App() {
        this.loadedOnPr0App = false;

        this.observer?.disconnect();
        this.observer = null;
        window.clearTimeout(this.timer);
        window.clearInterval(this.interval);
        this.timer = undefined;
        this.interval = undefined;

        document.getElementById(PR0APP_STYLE_ID)?.remove();

        document.querySelectorAll<HTMLElement>('[data-p0w-color]').forEach((element) => {
            element.style.removeProperty('--p0w-comment-color');
            element.removeAttribute('data-p0w-color');
        });
        document.querySelectorAll('[data-p0w-own]').forEach((element) => element.removeAttribute('data-p0w-own'));
        document.querySelectorAll('[data-p0w-flash]').forEach((element) => element.removeAttribute('data-p0w-flash'));
        document.querySelectorAll('button[data-p0w-up]').forEach((element) => element.remove());

        this.ownNames = new Set<string>();
        this.lastArticleCount = -1;
    }

    private async loadOwnNames() {
        this.ownNameTries++;
        const names = new Set<string>();

        const label = document
            .querySelector('button[aria-label$="Profil und Einstellungen"]')
            ?.getAttribute('aria-label');
        if (label) {
            const name = label.replace(/\s*[\u2013\u2014-]?\s*Profil und Einstellungen\s*$/, '').trim();
            if (name) {
                names.add(name.toLowerCase());
            }
        }

        try {
            const response = await fetch('/api/user/name', {
                credentials: 'same-origin',
                headers: { Accept: 'application/json' },
            });
            if (response.ok) {
                const json = await response.json();
                const name = typeof json === 'string' ? json : json?.name;
                if (typeof name === 'string' && name) {
                    names.add(name.toLowerCase());
                }
            }
        } catch (error) {
            console.debug('p0weruser: Benutzername konnte nicht geladen werden', error);
        }

        // Wurde das Modul inzwischen entladen, darf nichts mehr gesetzt werden.
        if (!this.loadedOnPr0App) {
            return;
        }

        this.ownNames = names;
        console.debug('p0weruser: AdvancedComments eigene Namen:', Array.from(names));
        this.processPr0App();
    }

    private processPr0App() {
        if (!this.loadedOnPr0App) {
            return;
        }

        const section = document.querySelector('[data-item-section="comments"]');
        if (section === null) {
            return;
        }

        if (this.ownNames.size === 0 && this.ownNameTries < 5) {
            this.loadOwnNames();
        }

        const colorsEnabled = this.isDisplayColorsEnabled !== false && this.isDisplayColorsEnabled !== 'false';
        const articles = Array.from(section.querySelectorAll<HTMLElement>('article'));

        // Zuordnung: ID eines Antworten-Containers -> übergeordneter Kommentar.
        // Der Balken-Button im Eltern-Kommentar verweist mit aria-controls auf den Container.
        const parentByRepliesId = new Map<string, HTMLElement>();
        for (const article of articles) {
            const controls = article
                .querySelector<HTMLButtonElement>('button[aria-controls$="-replies"]')
                ?.getAttribute('aria-controls');
            if (controls) {
                parentByRepliesId.set(controls, article);
            }
        }

        // Echte Antworttiefe über die Elternkette bestimmen. Das ist stabil, auch wenn React
        // Container beim Ein- und Ausklappen verschiebt oder wiederverwendet.
        const depthByArticle = new Map<HTMLElement, number>();
        for (const article of articles) {
            let depth = 0;
            let current = article;

            while (true) {
                const replies = current.closest<HTMLElement>('[id$="-replies"]');
                if (replies === null || replies === undefined) {
                    break;
                }

                const parent = parentByRepliesId.get(replies.id);
                if (parent === undefined || parent === current) {
                    break;
                }

                depth++;
                current = parent;
            }

            depthByArticle.set(article, depth);
        }

        // Zuerst alle bisherigen Farbmarkierungen entfernen. Nach dem Einklappen können Container
        // wiederverwendet werden; ohne Reset blieben sonst Farben der vorherigen Struktur bestehen.
        if (colorsEnabled) {
            for (const replies of Array.from(section.querySelectorAll<HTMLElement>('[id$="-replies"]'))) {
                replies.style.removeProperty('--p0w-comment-color');
                replies.removeAttribute('data-p0w-color');
            }
        }

        for (const article of articles) {
            const depth = depthByArticle.get(article) ?? 0;

            // Kommentarfarben: Nur den klickbaren grauen Balken färben, nicht den Pfeil-Button.
            if (colorsEnabled && depth > 0) {
                const replies = article.closest<HTMLElement>('[id$="-replies"]');
                const bar = replies?.querySelector<HTMLButtonElement>(
                    'button[title^="Antworten auf "][title$=" einklappen"]'
                );
                if (replies !== null && replies !== undefined && bar !== null && bar !== undefined) {
                    const color = PR0APP_COLORS[(depth - 1) % PR0APP_COLORS.length];
                    replies.style.setProperty('--p0w-comment-color', color);
                    replies.setAttribute('data-p0w-color', '');
                }
            }

            // Eigene Kommentare: Rahmen statt roter Schrift.
            const author = article.querySelector('footer a[href^="/user/"]')?.textContent?.trim().toLowerCase();
            if (author && this.ownNames.has(author)) {
                article.setAttribute('data-p0w-own', '');
            } else {
                article.removeAttribute('data-p0w-own');
            }

            // Sprung zum Eltern-Kommentar
            const replies = article.closest<HTMLElement>('[id$="-replies"]');
            const parent = replies ? parentByRepliesId.get(replies.id) ?? null : null;
            this.syncParentButton(article, parent);
        }

        this.lastArticleCount = articles.length;
    }

    private syncParentButton(article: HTMLElement, parent: HTMLElement | null) {
        const footer = article.querySelector('footer');
        if (footer === null) {
            return;
        }

        let button = footer.querySelector<HTMLButtonElement>('button[data-p0w-up]');
        if (parent === null) {
            button?.remove();
            return;
        }

        const parentHref = parent.querySelector('a[href*=":comment"]')?.getAttribute('href') ?? null;
        const parentText = parent.querySelector('[data-sentry-component="MessageText"]')?.textContent?.trim() ?? '';

        if (button === null) {
            button = document.createElement('button');
            button.type = 'button';
            button.setAttribute('data-p0w-up', '');
            button.textContent = '\u2191';
            button.addEventListener('click', (event) => {
                event.preventDefault();
                event.stopPropagation();
                const href = button!.getAttribute('data-p0w-up-href');
                if (!href) {
                    return;
                }
                const link = Array.from(document.querySelectorAll('article a[href*=":comment"]'))
                    .find((a) => a.getAttribute('href') === href);
                const target = link?.closest('article') as HTMLElement | null | undefined;
                if (target) {
                    target.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    target.setAttribute('data-p0w-flash', '');
                    window.setTimeout(() => target.removeAttribute('data-p0w-flash'), 1200);
                }
            });
            footer.appendChild(button);
        }

        const title = parentText.length > 300 ? `${parentText.slice(0, 300)}\u2026` : parentText;
        if (button.title !== title) {
            button.title = title;
        }
        if (parentHref !== null && button.getAttribute('data-p0w-up-href') !== parentHref) {
            button.setAttribute('data-p0w-up-href', parentHref);
        }
    }
}
