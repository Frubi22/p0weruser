import { ModuleSetting, P, PoweruserModule } from '@/types';
import Settings from '@/core/Settings/Settings';
import { isPr0App } from '@/Platform';
import { rememberOriginalTitle } from '@/pr0app/Title';

export default class AnonymousTitle implements PoweruserModule {
    readonly id = 'AnonymousTitle';
    readonly name = 'Anonymous Title';
    readonly description = 'Entfernt den Top Tag aus dem Titel oder wähle einen eigenen Titel.';
    readonly customTitle = Settings.get('AnonymousTitle.settings.custom_title');

    async load() {
        if (isPr0App) {
            this.applyOnPr0App();
            return;
        }
        this.addListeners();
    }

    addListeners() {
        p.mainView.setTitle = () => this.changeTitle();
        window.addEventListener('userSync', () => this.changeTitle());
    }

    // pr0.app (React) setzt den Titel bei jeder Navigation neu (Tags des Posts). Wir beobachten <head>
    // und überschreiben den Titel; der Originaltitel bleibt für andere Module (z. B. DownloadButton) abrufbar.
    applyOnPr0App() {
        const desired =
            typeof this.customTitle === 'string' && this.customTitle
                ? this.customTitle
                : 'pr0.app – Die Datingplattform für Kellerkinder';

        const apply = () => {
            if (document.title !== desired) {
                rememberOriginalTitle(document.title);
                document.title = desired;
            }
        };

        apply();
        new MutationObserver(apply).observe(document.head, {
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
