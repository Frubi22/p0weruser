import Settings from '@/core/Settings/Settings';
import { ModuleSetting, PoweruserModule } from '@/types';
import { isPr0App } from '@/Platform';
import { LOCATION_CHANGE_EVENT, startLocationWatcher } from '@/pr0app/Router';

type Filter = 'SFW' | 'NSFW' | 'NSFL';

const filterFlags: Record<Filter, number> = {
    SFW: 0,
    NSFW: 1,
    NSFL: 2
};

export default class DefaultFilters implements PoweruserModule {
    readonly id = 'DefaultFilter';
    readonly name = 'Standard Filter';
    readonly description = 'Standardfilter, der mit dem Aufruf von pr0 gesetzt wird. ' +
        'Der Filter greift <b><u>nur</u> beim Aufruf der Content-Seite und beim Wechseln ' +
        'zwischen SFW/NSFW/NSFL.</b> ' +
        'Danach kann der Filter vom User angepasst werden. Der Filter greift ' +
        '<b><u>nicht</u> beim Betrachten von User-Uploads oder Sammlungen</b>';
    readonly sfwFilter = Settings.get(`${this.id}.settings.sfw_filter`) as string;
    readonly nsfwFilter = Settings.get(`${this.id}.settings.nsfw_filter`) as string;
    readonly nsflFilter = Settings.get(`${this.id}.settings.nsfl_filter`) as string;

    constructor() { /* */ }


    getSettings(): ModuleSetting[] {
        return [
            {
                id: 'sfw_filter',
                title: 'SFW Filter',
                description: 'Standardfilter für SFW (ohne führendes !) <br />' +
                    'Beispiele:' +
                    '<ul>' +
                    '<li> oc | "original content"</li>' +
                    '<li> s:shit | s:500 & (oc | "original content")</li>' +
                    '</ul>',
                type: 'text'
            },
            {
                id: 'nsfw_filter',
                title: 'NSFW Filter',
                description: 'Standardfilter für NSFW (ohne führendes !) <br />' +
                    'Beispiele:' +
                    '<ul>' +
                    '<li> oc | "original content"</li>' +
                    '<li> s:shit | s:500 & (oc | "original content")</li>' +
                    '</ul>',
                type: 'text'
            },
            {
                id: 'nsfl_filter',
                title: 'NSFL Filter',
                description: 'Standardfilter für NSFL (ohne führendes !) <br />' +
                    'Beispiele:' +
                    '<ul>' +
                    '<li> oc | "original content"</li>' +
                    '<li> s:shit | s:500 & (oc | "original content")</li>' +
                    '</ul>',
                type: 'text'
            },
        ];
    }


    async load() {
        if (isPr0App) {
            this.loadPr0App();
            return;
        }

        if (p.location === 'top' || p.location === 'new') {
            const filter = this.getFilter();
            if (filter) {
                const location = p.location + '/' + encodeURIComponent(filter);
                p.navigateTo(location, p.NAVIGATE.SILENT);
            }
        }
    }

    /**
     * 
     * @returns {string}
     */
    getFilter() {
        const currFilters = this.getCurrentFilters();
        const selectedFilters: string[] = [];

        if (currFilters.includes(filterFlags.SFW)) {
            if (!!this.sfwFilter) {
                selectedFilters.push(`${this.sfwFilter.trim()}`);
            }
        }
        if (currFilters.includes(filterFlags.NSFW)) {
            if (!!this.nsfwFilter) {
                selectedFilters.push(`${this.nsfwFilter.trim()}`);
            }
        }
        if (currFilters.includes(filterFlags.NSFL)) {
            if (!!this.nsflFilter) {
                selectedFilters.push(`${this.nsflFilter.trim()}`);
            }
        }

        if (selectedFilters.length > 0) {
            return "! " + selectedFilters
                .filter(filter => !!filter)
                .map(filter => `(${filter})`).join(" | ");
        }
        return "";
    }

    getCurrentFilters(): number[] {
        const flags = Number(p.user.flags);
        if (isNaN(flags)) {
            throw new Error("Flags could not be parsed");
        }

        const active_filters: number[] = [];

        // SFW
        if ((flags & 1 << 0) !== 0) {
            active_filters.push(filterFlags.SFW);
        }

        // NSFW
        if ((flags & 1 << 1) !== 0) {
            active_filters.push(filterFlags.NSFW);
        }

        // NSFL
        if ((flags & 1 << 2) !== 0) {
            active_filters.push(filterFlags.NSFL);
        }

        return active_filters;
    }

    // ---- pr0.app ----

    // Greift beim Aufruf von /top oder /new ohne Suchbegriff (auch nach der Weiterleitung von "/").
    private loadPr0App() {
        let previousPath = window.location.pathname;

        if (this.applyPr0App()) {
            return;
        }

        startLocationWatcher();
        window.addEventListener(LOCATION_CHANGE_EVENT, () => {
            const cameFromRoot = previousPath === '/';
            previousPath = window.location.pathname;
            if (cameFromRoot) {
                this.applyPr0App();
            }
        });
    }

    private applyPr0App(): boolean {
        const match = window.location.pathname.match(/^\/(top|new)\/?$/);
        if (match === null) {
            return false;
        }

        const filter = this.getPr0AppFilter();
        console.log('[p0weruser] DefaultFilters: Seite =', match[1], ', Filter =', filter || '(keiner)');
        if (!filter) {
            return false;
        }

        // Schutz vor Umleitungsschleifen.
        const key = 'p0w-defaultfilter-ts';
        const last = Number(window.sessionStorage.getItem(key) || 0);
        if (Date.now() - last < 3000) {
            return false;
        }
        window.sessionStorage.setItem(key, String(Date.now()));

        window.location.replace(`/${match[1]}/${encodeURIComponent(filter)}`);
        return true;
    }

    private text(value: unknown): string {
        if (typeof value !== 'string') {
            return '';
        }
        const trimmed = value.trim();
        return trimmed === 'true' || trimmed === 'false' ? '' : trimmed;
    }

    private getPr0AppFilter(): string {
        const flags = this.getPr0AppFlags();
        const selected: string[] = [];

        if (flags.sfw && this.text(this.sfwFilter)) {
            selected.push(this.text(this.sfwFilter));
        }
        if (flags.nsfw && this.text(this.nsfwFilter)) {
            selected.push(this.text(this.nsfwFilter));
        }
        if (flags.nsfl && this.text(this.nsflFilter)) {
            selected.push(this.text(this.nsflFilter));
        }

        if (selected.length === 0) {
            return '';
        }
        return '!' + selected.map((filter) => `(${filter})`).join(' | ');
    }

    // Aktive Filter: bevorzugt aus localStorage (flags:current), sonst aus dem Text des Filter-Buttons.
    private getPr0AppFlags(): { sfw: boolean; nsfw: boolean; nsfl: boolean } {
        const result = { sfw: false, nsfw: false, nsfl: false };
        const fromBits = (bits: number) => {
            result.sfw = (bits & 1) !== 0;
            result.nsfw = (bits & 2) !== 0;
            result.nsfl = (bits & 4) !== 0;
        };
        const fromNames = (names: string[]) => {
            const lower = names.map((n) => n.toLowerCase());
            result.sfw = lower.includes('sfw');
            result.nsfw = lower.includes('nsfw');
            result.nsfl = lower.includes('nsfl');
        };

        const raw = window.localStorage.getItem('flags:current');
        console.log('[p0weruser] DefaultFilters: flags:current =', raw);

        if (raw !== null) {
            try {
                const parsed = JSON.parse(raw);
                if (typeof parsed === 'number') {
                    fromBits(parsed);
                } else if (typeof parsed === 'string' && /^\d+$/.test(parsed)) {
                    fromBits(Number(parsed));
                } else if (Array.isArray(parsed)) {
                    fromNames(parsed.map(String));
                } else if (parsed !== null && typeof parsed === 'object') {
                    fromNames(Object.keys(parsed).filter((k) => (parsed as Record<string, unknown>)[k]));
                } else if (typeof parsed === 'string') {
                    fromNames(parsed.split(/[^a-zA-Z]+/).filter(Boolean));
                }
            } catch {
                if (/^\d+$/.test(raw)) {
                    fromBits(Number(raw));
                } else {
                    fromNames(raw.split(/[^a-zA-Z]+/).filter(Boolean));
                }
            }
        }

        if (result.sfw || result.nsfw || result.nsfl) {
            return result;
        }

        // Fallback: Text des Filter-Buttons, z. B. "SFW".
        const label = (document.querySelector('button[title="Filter"]')?.textContent ?? '').toLowerCase();
        result.nsfw = /\bnsfw\b/.test(label);
        result.nsfl = /\bnsfl\b/.test(label);
        result.sfw = /\bsfw\b/.test(label);
        return result;
    }
}
