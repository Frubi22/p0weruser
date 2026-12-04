import { ModuleSetting, P, PoweruserModule } from '@/types';
import Settings from '@/core/Settings/Settings';
import { isPr0App } from '@/Platform';
import { getOriginalTitle, rememberOriginalTitle } from '@/pr0app/Title';

export default class AnonymousTitle implements PoweruserModule {
    readonly id = 'AnonymousTitle';
    readonly name = 'Anonymous Title';
    readonly description = 'Entfernt den Top Tag aus dem Titel oder wähle einen eigenen Titel.';
    readonly customTitle = Settings.get('AnonymousTitle.settings.custom_title');

    private observer: MutationObserver | null = null;
    private originalTitle: string | null = null;

    async load() {
        if (isPr0App) {
            this.applyOnPr0App();
            return;
        }
        this.addListeners();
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

    applyOnPr0App() {
        const desired =
            typeof this.customTitle === 'string' && this.customTitle
                ? this.customTitle
                : 'pr0.app – Die Datingplattform für Kellerkinder';

        const apply = () => {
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
        if (typeof this.customTitle === "string" && this.customTitle) {
            document.title = p.user.inboxCount > 0 ? '[' + p.user.inboxCount + '] ' + this.customTitle : this.customTitle;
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
