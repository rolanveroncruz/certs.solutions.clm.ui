import {Component, computed, inject, input, OnInit} from '@angular/core';
import {MatIconModule} from '@angular/material/icon';
import {LoginService} from '../../../services/login-service';
import {SettingsService} from '../../../services/settings-service';

/**
 * The line shown at the top of every Settings section to a non-admin: "Only administrators can change these
 * settings", followed by the client's admins, so the user knows whom to ask (admin_ui.md U8).
 * Renders nothing for an admin.
 */
@Component({
    selector: 'app-admin-notice',
    standalone: true,
    imports: [MatIconModule],
    template: `
        @if (!isAdmin()) {
            <div class="notice" role="note">
                <mat-icon aria-hidden="true">info</mat-icon>
                <div>
                    <div>{{ what() }}</div>
                    @if (admins(); as list) {
                        @if (list.length > 0) {
                            <div class="ask">
                                Ask:
                                @for (a of list; track a.email; let last = $last) {
                                    <span class="admin"><strong>{{ a.name }}</strong>
                                        (<a [href]="'mailto:' + a.email">{{ a.email }}</a>)</span>{{ last ? '' : ', ' }}
                                }
                            </div>
                        } @else {
                            <div class="ask">Contact Certs.Solutions support.</div>
                        }
                    }
                </div>
            </div>
        }
    `,
    styles: [`
        .notice {
            display: flex; gap: 12px; align-items: flex-start;
            padding: 12px 16px; border-radius: 12px;
            background: #eff6ff; border: 1px solid #bfdbfe; color: #1e3a8a;
        }
        mat-icon { flex: none; color: #2563eb; }
        .ask { margin-top: 2px; color: #334155; }
        .admin + .admin { margin-left: 2px; }
        a { color: inherit; }
    `],
})
export class AdminNotice implements OnInit {
    private readonly login = inject(LoginService);
    private readonly settings = inject(SettingsService);

    /** What cannot be changed here, in a few words, for example "DNS settings". */
    readonly subject = input<string>('these settings');

    readonly isAdmin = this.login.isAdmin;
    readonly admins = this.settings.admins;
    readonly what = computed(() => `Only administrators can change ${this.subject()}.`);

    ngOnInit(): void {
        if (!this.isAdmin() && this.admins() === null) {
            this.settings.loadAdmins().subscribe({error: () => this.settings.admins.set([])});
        }
    }
}
