import {Component, effect, inject, signal} from '@angular/core';
import {MatCardModule} from '@angular/material/card';
import {MatIconModule} from '@angular/material/icon';
import {MatButtonModule} from '@angular/material/button';
import {MatProgressSpinnerModule} from '@angular/material/progress-spinner';
import {RouterLink} from '@angular/router';
import {LoginService} from '../../../services/login-service';
import {CertsService, EabOptions} from '../../../services/certs-service';
import {errorMessage, SettingsService} from '../../../services/settings-service';
import {ManagedEab} from '../../../services/settings.model';
import {AdminNotice} from '../admin-notice/admin-notice';

/**
 * Settings > Certificate access.
 *
 * Admin: the client's EABs (name, CA, validation level). Who may use each one is set per user, under Users.
 * Everyone else: the EABs they may use, and whom to ask for more.
 *
 * An EAB is a purchased entitlement to get certificates from one CA at one validation level. No key or secret is ever
 * shown. Adding, renaming and disabling EABs is not offered here: who adds EABs is still to be decided
 * (settings_eab.md, "Who adds EABs?").
 */
@Component({
    selector: 'app-certificate-access-section',
    standalone: true,
    imports: [MatCardModule, MatIconModule, MatButtonModule, MatProgressSpinnerModule, RouterLink, AdminNotice],
    template: `
        <div class="wrap">
            <app-admin-notice subject="certificate access"></app-admin-notice>

            <h2>Certificate access</h2>
            <p class="lead">
                A certificate credential is an entitlement to get certificates from one certificate authority at one
                validation level. Each certificate requested is billed by the CA.
            </p>

            @if (loading()) {
                <div class="state"><mat-spinner diameter="32"></mat-spinner><span>Loading...</span></div>
            } @else if (error()) {
                <mat-card class="state-card" appearance="outlined">
                    <mat-icon aria-hidden="true">error_outline</mat-icon>
                    <span>{{ error() }}</span>
                    <button mat-stroked-button type="button" (click)="load()">Try again</button>
                </mat-card>
            } @else if (isAdmin()) {
                @if (eabs().length === 0) {
                    <mat-card appearance="outlined" class="empty">
                        <mat-icon aria-hidden="true">verified_user</mat-icon>
                        <div>
                            <strong>No certificate credentials yet.</strong>
                            <p>Credentials are set up by Certs.Solutions. Once they exist, you decide here which of your users may use them.</p>
                        </div>
                    </mat-card>
                } @else {
                    <mat-card appearance="outlined" class="table-card">
                        <table class="table">
                            <thead><tr><th>Name</th><th>Certificate authority</th><th>Validation level</th></tr></thead>
                            <tbody>
                                @for (e of eabs(); track e.eab_id) {
                                    <tr>
                                        <td>{{ e.name }}</td>
                                        <td>{{ e.provider_name }}</td>
                                        <td><span class="chip">{{ e.validation_level }}</span></td>
                                    </tr>
                                }
                            </tbody>
                        </table>
                    </mat-card>
                    <p class="footnote">
                        To change who may use which credential, open
                        <a routerLink="../users">Users</a> and choose "Certificate access" for a person.
                        A new user can request nothing until you grant them access.
                    </p>
                }
            } @else {
                @if (options().length === 0) {
                    <mat-card appearance="outlined" class="empty">
                        <mat-icon aria-hidden="true">lock</mat-icon>
                        <div>
                            <strong>You cannot request certificates yet.</strong>
                            <p>Ask an administrator to give you access to a certificate type.</p>
                        </div>
                    </mat-card>
                } @else {
                    <p class="lead">These are the certificate types you may request.</p>
                    <mat-card appearance="outlined" class="table-card">
                        <table class="table">
                            <thead><tr><th>Name</th><th>Certificate authority</th><th>Validation level</th></tr></thead>
                            <tbody>
                                @for (o of options(); track o.eab_id) {
                                    <tr>
                                        <td>{{ o.name }}</td>
                                        <td>{{ o.provider_name }}</td>
                                        <td><span class="chip">{{ o.validation_level }}</span></td>
                                    </tr>
                                }
                            </tbody>
                        </table>
                    </mat-card>
                }
            }
        </div>
    `,
    styles: [`
        .wrap { display: flex; flex-direction: column; gap: 16px; }
        h2 { margin: 0; font-size: 22px; font-weight: 700; color: #1e293b; }
        .lead { margin: 0; color: #475569; }
        .footnote { margin: 0; color: #64748b; font-size: 13px; }
        .state { display: flex; align-items: center; gap: 16px; padding: 24px; color: #475569; }
        .state-card { display: flex; flex-direction: row; align-items: center; gap: 12px; padding: 20px 24px;
            border-radius: 16px; color: #b91c1c; span { flex: 1; } }
        .empty { display: flex; flex-direction: row; gap: 16px; align-items: flex-start; padding: 20px 24px; border-radius: 16px;
            mat-icon { color: #64748b; } p { margin: 4px 0 0; color: #475569; } }
        .table-card { border-radius: 16px; overflow-x: auto; }
        .table { width: 100%; border-collapse: collapse;
            th, td { text-align: left; padding: 12px 16px; border-bottom: 1px solid #e2e8f0; }
            th { font-size: 12px; text-transform: uppercase; letter-spacing: .04em; color: #64748b; font-weight: 600; }
            tr:last-child td { border-bottom: none; } }
        .chip { display: inline-block; padding: 2px 10px; border-radius: 999px; background: #e0ecff; color: #1d4ed8;
            font-size: 12px; font-weight: 600; }
    `],
})
export class CertificateAccessSection {
    private readonly login = inject(LoginService);
    private readonly settings = inject(SettingsService);
    private readonly certs = inject(CertsService);

    readonly isAdmin = this.login.isAdmin;
    readonly loading = signal(true);
    readonly error = signal<string | null>(null);
    readonly eabs = signal<ManagedEab[]>([]);
    readonly options = signal<EabOptions[]>([]);

    constructor() {
        // Reload when the role changes (a demotion or promotion picked up from /me), so the right view is shown.
        effect(() => {
            this.isAdmin();
            this.load();
        });
    }

    load(): void {
        this.loading.set(true);
        this.error.set(null);
        if (this.isAdmin()) {
            this.settings.listEabs().subscribe({
                next: e => { this.eabs.set(e); this.loading.set(false); },
                error: err => { this.loading.set(false); this.error.set(errorMessage(err, 'Could not load certificate credentials.')); },
            });
        } else {
            this.certs.getEABOptions().subscribe({
                next: o => { this.options.set(o ?? []); this.loading.set(false); },
                error: err => { this.loading.set(false); this.error.set(errorMessage(err, 'Could not load your certificate access.')); },
            });
        }
    }
}
