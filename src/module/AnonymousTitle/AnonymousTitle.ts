import { ModuleSetting, P, PoweruserModule } from '@/types';
import Settings from '@/core/Settings/Settings';
import { isPr0App } from '@/Platform';
import { getOriginalTitle, rememberOriginalTitle } from '@/pr0app/Title';

export default class AnonymousTitle implements PoweruserModule {
    readonly id = 'AnonymousTitle';
    readonly name = 'Anonymous Title';
    readonly description = 'Entfernt den Top Tag aus dem Titel oder wähle einen eigenen Titel.';

    private observer: MutationObserver | null = null;
    private originalTitle: string | null = null;

    // Wird bei jedem Zugriff frisch gelesen, damit Änderungen in den Einstellungen sofort wirken.
    get customTitle(): unknown {
        return Settings.get('AnonymousTitle.settings.custom_title');
    }

    async load() {
        if (isPr0App) {
            this.applyOnPr0App();
            return;
        }
        this.addListeners();
    }

    async refresh() {
        if (!isPr0App || this.observer === null) {
            return;
        }

        this.applyOnPr0App();
    }

    async unload() {
        if (!isPr0App) {
            return;
        }

        this.observer?.disconnect();
        this.observer = null;

        const restored = this.originalTitle ?? getOriginalTitle();
        if (restored) {
            document.title = restored;
        }
        this.originalTitle = null;
    }

    addListeners() {
        p.mainView.setTitle = () => this.changeTitle();
        window.addEventListener('userSync', () => this.changeTitle());
    }

    private getDesiredTitle(): string {
        const custom = this.customTitle;
        return typeof custom === 'string' && custom.trim() && custom !== 'true' && custom !== 'false'
            ? custom.trim()
            : 'pr0.app – Die Datingplattform für Kellerkinder';
    }

    applyOnPr0App() {
        const apply = () => {
            const desired = this.getDesiredTitle();
            if (document.title !== desired) {
                if (this.originalTitle === null) {
                    this.originalTitle = document.title;
                }
                rememberOriginalTitle(document.title);
                document.title = desired;
            }
        };

        apply();
        this.observer?.disconnect();
        this.observer = new MutationObserver(apply);
        this.observer.observe(document.head, {
            childList: true,
            subtree: true,
            characterData: true,
        });
    }

    changeTitle() {
        const custom = this.customTitle;
        if (typeof custom === "string" && custom) {
            document.title = p.user.inboxCount > 0 ? '[' + p.user.inboxCount + '] ' + custom : custom;
        } else {
            document.title = `${p.user.inboxCount > 0 ? '[' + p.user.inboxCount + ']' : ''} pr0gramm.com – Die Datingplattform für Kellerkinder`;
        }
    }

    getSettings(): ModuleSetting[] {
        return [
            {
                id: 'custom_title',
                title: 'cust0m Title',
                description: 'Wähle einen eigenen Title für die Seite.',
                type: 'text'
            }
        ];
    }
}
