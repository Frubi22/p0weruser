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
`;

export default class AdvancedComments implements PoweruserModule {
    readonly id = 'AdvancedComments';
    readonly name = 'Erweiterte Kommentare';
    readonly description = 'Erweitert die Kommentare um Farben und weitere Funktionen';
    readonly isDisplayColorsEnabled = Settings.get('AdvancedComments.settings.display_colors');

    private ownNames = new Set<string>();
    private ownNameTries = 0;
    private timer: number | undefined;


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

    // Kommentare sind <article>-Elemente im Bereich [data-item-section="comments"]. Antworten liegen in
    // verschachtelten Containern; deren Anzahl ergibt die Tiefe.
    private loadPr0App() {
        loadStyle(PR0APP_STYLE);
        this.loadOwnNames();

        const schedule = () => {
            window.clearTimeout(this.timer);
            this.timer = window.setTimeout(() => this.processPr0App(), 200);
        };
        new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true });
        schedule();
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

        this.ownNames = names;
        console.debug('p0weruser: AdvancedComments eigene Namen:', Array.from(names));
        this.processPr0App();
    }

    private processPr0App() {
        const section = document.querySelector('[data-item-section="comments"]');
        if (section === null) {
            return;
        }

        if (this.ownNames.size === 0 && this.ownNameTries < 5) {
            this.loadOwnNames();
        }

        const colorsEnabled = this.isDisplayColorsEnabled !== false && this.isDisplayColorsEnabled !== 'false';
        const articles = Array.from(section.querySelectorAll<HTMLElement>('article'));
        const lastAtDepth: HTMLElement[] = [];

        for (const article of articles) {
            let depth = 0;
            let node = article.parentElement;
            while (node !== null && node !== section) {
                // Antworten liegen in Containern, deren ID auf "-replies" endet.
                if (node.id?.endsWith('-replies')) {
                    depth++;
                }
                node = node.parentElement;
            }

            const parent = depth > 0 ? lastAtDepth[depth - 1] ?? null : null;
            lastAtDepth[depth] = article;
            lastAtDepth.length = depth + 1;

            // Kommentarfarben: Den vorhandenen grauen Balken direkt einfärben.
            if (colorsEnabled && depth > 0) {
                const color = PR0APP_COLORS[(depth - 1) % PR0APP_COLORS.length];
                const borderHost = this.findBorderHost(article);
                if (borderHost !== null) {
                    borderHost.style.borderLeft = `3px solid ${color}`;
                    borderHost.style.borderLeftColor = color;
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
            this.syncParentButton(article, parent);
        }
    }

    // Findet den Container, der den grauen Balken zeichnet. Wir suchen von der Antwort nach oben
    // und nehmen den ersten Vorfahren mit einem sichtbaren linken Rand.
    private findBorderHost(article: HTMLElement): HTMLElement | null {
        let node: HTMLElement | null = article;
        const section = article.closest('[data-item-section="comments"]');

        while (node !== null && node !== section) {
            const style = window.getComputedStyle(node);
            if (parseFloat(style.borderLeftWidth) > 0 && style.borderLeftStyle !== 'none') {
                return node;
            }
            node = node.parentElement;
        }

        return null;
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
