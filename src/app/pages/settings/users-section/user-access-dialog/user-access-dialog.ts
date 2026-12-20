import {Component, inject, OnInit, signal} from '@angular/core';
import {MAT_DIALOG_DATA, MatDialogModule, MatDialogRef} from '@angular/material/dialog';
import {MatCheckboxModule} from '@angular/material/checkbox';
import {MatButtonModule} from '@angular/material/button';
import {MatProgressSpinnerModule} from '@angular/material/progress-spinner';
import {forkJoin} from 'rxjs';
import {errorMessage, SettingsService} from '../../../../services/settings-service';
import {displayUserName, ManagedEab, ManagedUser} from '../../../../services/settings.model';

export interface UserAccessDialogData {
    user: ManagedUser;
}

/**
 * Which of the client's certificate types (EABs) one user may request. Restricting someone to DV, or allowing them EV,
 * is done here: there is no separate permission (user_roles_and_management.md, "Who may request what").
 */
@Component({
    selector: 'app-user-access-dialog',
    standalone: true,
    imports: [MatDialogModule, MatCheckboxModule, MatButtonModule, MatProgressSpinnerModule],
    template: `
        <h2 mat-dialog-title>Certificate access: {{ name }}</h2>
        <mat-dialog-content class="content">
            @if (loading()) {
                <div class="state"><mat-spinner diameter="28"></mat-spinner><span>Loading...</span></div>
            } @else if (eabs().length === 0) {
                <p class="hint">
                    This client has no certificate credentials yet, so there is nothing to grant.
                    Certs.Solutions sets these up.
                </p>
            } @else {
                <p class="hint">Tick the certificate types this user may request. Each one is billed by the CA.</p>
                <ul class="eabs">
                    @for (e of eabs(); track e.eab_id) {
                        <li>
                            <mat-checkbox [checked]="selected().has(e.eab_id)" (change)="toggle(e.eab_id, $event.checked)">
                                <span class="eab-name">{{ e.name }}</span>
                                <span class="eab-meta">{{ e.provider_name }} · {{ e.validation_level }}</span>
                            </mat-checkbox>
                        </li>
                    }
                </ul>
                @if (selected().size === 0) {
                    <p class="hint">With nothing ticked, this user cannot request any certificate.</p>
                }
            }
            @if (error()) {
                <div class="error" role="alert">{{ error() }}</div>
            }
        </mat-dialog-content>
        <mat-dialog-actions align="end">
            <button mat-button type="button" (click)="ref.close()" [disabled]="saving()">Cancel</button>
            <button mat-flat-button color="primary" type="button" (click)="save()"
                    [disabled]="loading() || saving() || eabs().length === 0">Save</button>
        </mat-dialog-actions>
    `,
    styles: [`
        .content { min-width: 380px; }
        .state { display: flex; gap: 12px; align-items: center; padding: 12px 0; color: #475569; }
        .hint { color: #475569; font-size: 13px; margin: 0 0 8px; }
        ul.eabs { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; }
        .eab-name { font-weight: 600; margin-right: 8px; }
        .eab-meta { color: #64748b; font-size: 13px; }
        .error { margin-top: 12px; padding: 10px 12px; border-radius: 8px; background: #fef2f2; color: #b91c1c; }
    `],
})
export class UserAccessDialog implements OnInit {
    readonly ref = inject(MatDialogRef<UserAccessDialog, boolean>);
    private readonly settings = inject(SettingsService);
    readonly data = inject<UserAccessDialogData>(MAT_DIALOG_DATA);

    readonly name = displayUserName(this.data.user);
    readonly loading = signal(true);
    readonly saving = signal(false);
    readonly error = signal<string | null>(null);
    readonly eabs = signal<ManagedEab[]>([]);
    readonly selected = signal<Set<string>>(new Set());

    ngOnInit(): void {
        forkJoin({
            eabs: this.settings.listEabs(),
            access: this.settings.getUserEabAccess(this.data.user.id),
        }).subscribe({
            next: ({eabs, access}) => {
                this.eabs.set(eabs);
                this.selected.set(new Set(access.eab_ids));
                this.loading.set(false);
            },
            error: err => {
                this.loading.set(false);
                this.error.set(errorMessage(err, 'Could not load certificate access.'));
            },
        });
    }

    toggle(id: string, on: boolean): void {
        const next = new Set(this.selected());
        if (on) next.add(id); else next.delete(id);
        this.selected.set(next);
    }

    save(): void {
        this.saving.set(true);
        this.error.set(null);
        this.settings.setUserEabAccess(this.data.user.id, [...this.selected()]).subscribe({
            next: () => this.ref.close(true),
            error: err => {
                this.saving.set(false);
                this.error.set(errorMessage(err, 'Could not save certificate access.'));
            },
        });
    }
}
