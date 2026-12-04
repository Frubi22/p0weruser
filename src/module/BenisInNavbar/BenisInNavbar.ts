import { ModuleSetting, PoweruserModule, UserSyncEvent } from '@/types';
import Settings from "@/core/Settings/Settings";
import style from './benisInNavbar.less?inline';
import { loadStyle } from '@/Utils';
import { isPr0App } from '@/Platform';

const PR0APP_BENIS_ID = "p0weruser-benis";

export default class BenisInNavbar implements PoweruserModule {
    readonly #BENIS_PLACEHOLDER = "-";

    readonly id = 'BenisInNavbar';
    readonly name = 'Benis in Navigation';
    readonly description = 'Zeigt deinen aktuellen Benis in der Headerleiste an';

    readonly isLegacyIcon = Settings.get(`${this.id}.settings.lagcy_icon`) as boolean;
    readonly showUsername = Settings.get(`${this.id}.settings.show_username`) as boolean;

    target = document.getElementById('user-profile-name');
    benis = this.#BENIS_PLACEHOLDER;

    private observer: MutationObserver | null = null;
    private interval: number | undefined;
    private timer: number | undefined;

    async load() {
        if (isPr0App) {
            this.loadPr0App();
            return;
        }

        if(this.target === null) {
            throw new Error("Could not find target");
        }

        if (this.isLegacyIcon) {
            this.target.classList.add('legacy');
        }

        this.addListener();
        this.addBenis();
        loadStyle(style);
    }

    async unload() {
        if (!isPr0App) {
            return;
        }

        this.observer?.disconnect();
        this.observer = null;
        window.clearTimeout(this.timer);
        window.clearInterval(this.interval);
        this.timer = undefined;
        this.interval = undefined;
        document.getElementById(PR0APP_BENIS_ID)?.remove();
    }

    getSettings(): ModuleSetting[] {
        if (isPr0App) {
            return [];
        }

        return [
            {
                id: 'legacy_icon',
                title: 'cust0m Icon',
                description: 'Nutze das alte Icon vom cust0m-pr0gramm.',
                type: "checkbox"
            },
            {
                id: 'show_username',
                title: 'Benutzername neben der Benisanzeige',
                description: 'Zeigt neben der Benisanzeige deinen Nutzernamen an.',
                type: "checkbox"
            }
        ];
    }

    addBenis() {
        let showUsername = Settings.get('BenisInNavbar.settings.show_username');
        this.target!!.innerText = showUsername ? p.user.name + ' (' + this.benis + ')' : this.benis;
    }

    addListener() {
        window.addEventListener('userSync', async (e: unknown) => {
          const benisFromEvent = (e as UserSyncEvent).data.score;
          const fetchBenisFromApi: () => Promise<number> = async () => {
            const response = await fetch("/api/user/score", {
              credentials: "same-origin",
              headers: { Accept: "application/json" },
            });
            const apiResult = await response.json();
            if (apiResult.score) {
              return Number(apiResult.score);
            }
            throw new Error("score not found in api result");
          };

          const determinedBenis: number | undefined = benisFromEvent !== undefined
            ? benisFromEvent
            : await fetchBenisFromApi().catch(() => undefined);

          this.benis = String(determinedBenis || this.#BENIS_PLACEHOLDER);
          this.addBenis();
        });
    }

    private loadPr0App() {
        let score: string | null = null;
        let warned = false;

        const render = () => {
            const button = document.querySelector('button[aria-label$="Profil und Einstellungen"]');
            let chip = document.getElementById(PR0APP_BENIS_ID);

            if (button === null || score === null) {
                if (chip !== null) chip.remove();
                return;
            }
            if (chip === null) {
                chip = document.createElement("span");
                chip.id = PR0APP_BENIS_ID;
                chip.style.cssText = "margin-left:6px;font-weight:600;opacity:.9;";
                button.appendChild(chip);
            }
            const text = `(${score})`;
            if (chip.textContent !== text) {
                chip.textContent = text;
            }
        };

        const refresh = async () => {
            try {
                const response = await fetch("/api/user/score", {
                    credentials: "same-origin",
                    headers: { Accept: "application/json" },
                });
                if (!response.ok) {
                    throw new Error(`HTTP ${response.status}`);
                }
                const apiResult = await response.json();
                if (apiResult.score === undefined || apiResult.score === null) {
                    throw new Error("score not found in api result");
                }
                score = String(apiResult.score);
            } catch (error) {
                score = null;
                if (!warned) {
                    warned = true;
                    console.warn("p0weruser: Benis konnte auf pr0.app nicht geladen werden", error);
                }
            }
            render();
        };

        this.observer?.disconnect();
        this.observer = new MutationObserver(() => {
            window.clearTimeout(this.timer);
            this.timer = window.setTimeout(render, 200);
        });
        this.observer.observe(document.body, { childList: true, subtree: true });

        window.clearInterval(this.interval);
        this.interval = window.setInterval(refresh, 60000);
        refresh();
    }
}
