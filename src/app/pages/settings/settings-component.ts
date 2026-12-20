import {Component} from '@angular/core';
import {RouterLink, RouterLinkActive, RouterOutlet} from '@angular/router';
import {MatIconModule} from '@angular/material/icon';

type SettingsSection = {
    label: string;
    icon: string;
    route: string; // relative to /main/settings
};

/**
 * The Settings area (admin_ui.md). A shell with a tab list for the sections; each section is a child route, so it
 * can be bookmarked and the browser's back button works. Visible to every signed-in user: admins can change things,
 * everyone else sees the same screens read-only.
 */
@Component({
    selector: 'app-settings',
    standalone: true,
    imports: [RouterOutlet, RouterLink, RouterLinkActive, MatIconModule],
    template: `
        <div class="settings">
            <nav class="tabs" aria-label="Settings sections">
                @for (s of sections; track s.route) {
                    <a class="tab" [routerLink]="s.route" routerLinkActive="is-active">
                        <mat-icon aria-hidden="true">{{ s.icon }}</mat-icon>
                        <span>{{ s.label }}</span>
                    </a>
                }
            </nav>
            <section class="section">
                <router-outlet></router-outlet>
            </section>
        </div>
    `,
    styles: [`
        .settings { display: flex; gap: 24px; align-items: flex-start; }
        .tabs { display: flex; flex-direction: column; gap: 4px; min-width: 220px; position: sticky; top: 16px; }
        .tab {
            display: flex; align-items: center; gap: 12px; padding: 10px 14px; border-radius: 10px;
            color: #334155; text-decoration: none; font-weight: 500;
        }
        .tab:hover { background: #f1f5f9; }
        .tab.is-active { background: #e0ecff; color: #1d4ed8; }
        .section { flex: 1; min-width: 0; }
        @media (max-width: 800px) {
            .settings { flex-direction: column; }
            .tabs { flex-direction: row; flex-wrap: wrap; min-width: 0; position: static; }
        }
    `],
})
export class SettingsComponent {
    readonly sections: SettingsSection[] = [
        {label: 'Account', icon: 'badge', route: 'account'},
        {label: 'Users', icon: 'group', route: 'users'},
        {label: 'Certificate access', icon: 'verified_user', route: 'certificate-access'},
        {label: 'DNS-01', icon: 'dns', route: 'dns'},
    ];
}
