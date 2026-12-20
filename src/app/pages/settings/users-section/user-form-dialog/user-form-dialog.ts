import {Component, inject, signal} from '@angular/core';
import {FormBuilder, ReactiveFormsModule, Validators} from '@angular/forms';
import {MAT_DIALOG_DATA, MatDialogModule, MatDialogRef} from '@angular/material/dialog';
import {MatFormFieldModule} from '@angular/material/form-field';
import {MatInputModule} from '@angular/material/input';
import {MatSelectModule} from '@angular/material/select';
import {MatButtonModule} from '@angular/material/button';
import {errorMessage, SettingsService} from '../../../../services/settings-service';
import {InviteUserResponse, ManagedUser} from '../../../../services/settings.model';
import {Role} from '../../../../services/login-service';

/** Pass a user to edit; pass nothing to invite a new one. */
export interface UserFormDialogData {
    user?: ManagedUser;
    /** The signed-in admin's own id, so the dialog can warn about demoting oneself. */
    currentUserId: number;
}

/** What the dialog closes with when it saved something. */
export interface UserFormDialogResult {
    /** Set when a new user was invited; carries the "email could not be sent" message, if any. */
    invite?: InviteUserResponse;
    updated?: ManagedUser;
}

@Component({
    selector: 'app-user-form-dialog',
    standalone: true,
    imports: [ReactiveFormsModule, MatDialogModule, MatFormFieldModule, MatInputModule, MatSelectModule, MatButtonModule],
    template: `
        <h2 mat-dialog-title>{{ editing ? 'Edit user' : 'Add user' }}</h2>
        <mat-dialog-content class="content">
            <form [formGroup]="form" (ngSubmit)="submit()" id="user-form">
                <mat-form-field appearance="outline" subscriptSizing="dynamic">
                    <mat-label>Email</mat-label>
                    <input matInput type="email" formControlName="email" autocomplete="off"
                           [readonly]="editing" required>
                    @if (form.controls.email.hasError('email') || form.controls.email.hasError('required')) {
                        <mat-error>A valid email address is required.</mat-error>
                    }
                </mat-form-field>

                <mat-form-field appearance="outline" subscriptSizing="dynamic">
                    <mat-label>First name</mat-label>
                    <input matInput formControlName="first_name" autocomplete="off" required maxlength="100">
                </mat-form-field>

                <mat-form-field appearance="outline" subscriptSizing="dynamic">
                    <mat-label>Last name</mat-label>
                    <input matInput formControlName="last_name" autocomplete="off" maxlength="100">
                </mat-form-field>

                <mat-form-field appearance="outline" subscriptSizing="dynamic">
                    <mat-label>Role</mat-label>
                    <mat-select formControlName="role">
                        <mat-option value="user">User</mat-option>
                        <mat-option value="admin">Administrator</mat-option>
                    </mat-select>
                </mat-form-field>

                @if (demotingSelf()) {
                    <p class="hint">You are removing your own administrator access. You will not be able to undo this yourself.</p>
                }
                @if (!editing) {
                    <p class="hint">
                        The person receives an email to choose their own password. You never see or set it.
                        A new user can request no certificates until you grant access to a certificate type.
                    </p>
                }
            </form>

            @if (error()) {
                <div class="error" role="alert">{{ error() }}</div>
            }
        </mat-dialog-content>
        <mat-dialog-actions align="end">
            <button mat-button type="button" (click)="cancel()" [disabled]="submitting()">Cancel</button>
            <button mat-flat-button color="primary" type="submit" form="user-form"
                    [disabled]="form.invalid || submitting()">
                {{ editing ? 'Save' : 'Add user' }}
            </button>
        </mat-dialog-actions>
    `,
    styles: [`
        .content { display: flex; flex-direction: column; gap: 4px; min-width: 360px; }
        form { display: flex; flex-direction: column; gap: 16px; padding-top: 8px; }
        .hint { margin: 0; color: #475569; font-size: 13px; }
        .error { margin-top: 12px; padding: 10px 12px; border-radius: 8px; background: #fef2f2; color: #b91c1c; }
    `],
})
export class UserFormDialog {
    private readonly fb = inject(FormBuilder).nonNullable;
    private readonly ref = inject(MatDialogRef<UserFormDialog, UserFormDialogResult>);
    private readonly settings = inject(SettingsService);
    readonly data = inject<UserFormDialogData>(MAT_DIALOG_DATA);

    readonly editing = !!this.data.user;
    readonly submitting = signal(false);
    readonly error = signal<string | null>(null);

    readonly form = this.fb.group({
        email: [this.data.user?.email ?? '', [Validators.required, Validators.email]],
        first_name: [this.data.user?.first_name ?? '', [Validators.required]],
        last_name: [this.data.user?.last_name ?? ''],
        role: [(this.data.user?.role ?? 'user') as Role],
    });

    demotingSelf(): boolean {
        const u = this.data.user;
        return !!u && u.id === this.data.currentUserId && u.role === 'admin' && this.form.controls.role.value !== 'admin';
    }

    cancel(): void {
        this.ref.close();
    }

    submit(): void {
        if (this.form.invalid || this.submitting()) return;
        const v = this.form.getRawValue();
        this.submitting.set(true);
        this.error.set(null);

        const fail = (err: unknown) => {
            this.submitting.set(false);
            this.error.set(errorMessage(err, 'The change could not be saved. Please try again.'));
        };

        if (this.data.user) {
            this.settings.updateUser(this.data.user.id, {
                first_name: v.first_name.trim(), last_name: v.last_name.trim(), role: v.role,
            }).subscribe({next: updated => this.ref.close({updated}), error: fail});
        } else {
            this.settings.inviteUser({
                email: v.email.trim(), first_name: v.first_name.trim(), last_name: v.last_name.trim(), role: v.role,
            }).subscribe({next: invite => this.ref.close({invite}), error: fail});
        }
    }
}
