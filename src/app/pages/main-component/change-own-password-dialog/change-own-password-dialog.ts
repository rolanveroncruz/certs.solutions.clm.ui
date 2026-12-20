import {Component, inject, signal} from '@angular/core';
import {HttpErrorResponse} from '@angular/common/http';
import {Router} from '@angular/router';
import {AbstractControl, FormBuilder, ReactiveFormsModule, ValidationErrors, Validators} from '@angular/forms';

import {MatDialogModule, MatDialogRef} from '@angular/material/dialog';
import {MatFormFieldModule} from '@angular/material/form-field';
import {MatInputModule} from '@angular/material/input';
import {MatButtonModule} from '@angular/material/button';
import {MatIconModule} from '@angular/material/icon';

import {ChangePasswordService} from '../../../components/change-password/change-password-service';
import {PasswordRules} from '../../../components/password-rules/password-rules';
import {passwordMatchValidator, passwordStrengthValidator} from '../../../validators/password.validators';
import {LoginService} from '../../../services/login-service';
import {ClientInfoService} from '../../../services/client-info-service';

/** The new password must not repeat the current one. Applied to the whole form group. */
export function newDiffersFromCurrentValidator(control: AbstractControl): ValidationErrors | null {
    const current = control.get('currentPassword')?.value;
    const next = control.get('password')?.value;
    return current && next && current === next ? {sameAsCurrent: true} : null;
}

/** Notice shown on the login page after a password change. Passed through router navigation state. */
export const PASSWORD_CHANGED_NOTICE = 'Password changed. Please sign in with your new password.';

@Component({
    selector: 'app-change-own-password-dialog',
    imports: [
        ReactiveFormsModule,
        MatDialogModule,
        MatFormFieldModule,
        MatInputModule,
        MatButtonModule,
        MatIconModule,
        PasswordRules,
    ],
    templateUrl: './change-own-password-dialog.html',
    styleUrl: './change-own-password-dialog.scss',
})
export class ChangeOwnPasswordDialog {
    private readonly fb = inject(FormBuilder);
    private readonly dialogRef = inject(MatDialogRef<ChangeOwnPasswordDialog>);
    private readonly service = inject(ChangePasswordService);
    private readonly loginService = inject(LoginService);
    private readonly clientInfoService = inject(ClientInfoService);
    private readonly router = inject(Router);

    readonly submitting = signal(false);
    readonly errorMessage = signal<string | null>(null);
    // Unmet rules reported by the server (the server is the authority on the password policy).
    readonly serverRules = signal<string[]>([]);

    readonly hideCurrent = signal(true);
    readonly hideNew = signal(true);
    readonly hideConfirm = signal(true);

    readonly form = this.fb.nonNullable.group({
        currentPassword: ['', [Validators.required]],
        password: ['', [Validators.required, passwordStrengthValidator]],
        confirmPassword: ['', [Validators.required]],
    }, {validators: [passwordMatchValidator, newDiffersFromCurrentValidator]});

    submit(): void {
        if (this.form.invalid || this.submitting()) {
            this.form.markAllAsTouched();
            return;
        }
        const {currentPassword, password} = this.form.getRawValue();
        this.submitting.set(true);
        this.errorMessage.set(null);
        this.serverRules.set([]);

        this.service.changeOwnPassword(currentPassword, password).subscribe({
            next: () => {
                this.submitting.set(false);
                this.finishAndSignOut();
            },
            error: (err: HttpErrorResponse) => {
                this.submitting.set(false);
                this.handleError(err);
            },
        });
    }

    cancel(): void {
        this.dialogRef.close(false);
    }

    /** After a change the user signs in again with the new password, exactly as onLogout() does. */
    private finishAndSignOut(): void {
        this.dialogRef.close(true);
        this.loginService.logout();
        this.clientInfoService.clear();
        void this.router.navigateByUrl('/login', {state: {notice: PASSWORD_CHANGED_NOTICE}});
    }

    private handleError(err: HttpErrorResponse): void {
        switch (err.status) {
            case 401:
                // The server only returns 401 here for a wrong current password (or an expired session).
                this.errorMessage.set(err.error?.message ?? 'Current password is incorrect.');
                break;
            case 400: {
                const rules = err.error?.rules;
                if (Array.isArray(rules) && rules.length > 0) {
                    this.serverRules.set(rules);
                }
                this.errorMessage.set(err.error?.message ?? 'The new password does not meet the requirements.');
                break;
            }
            case 429:
                this.errorMessage.set('Too many attempts. Please try again later.');
                break;
            default:
                this.errorMessage.set('An error occurred while changing the password. Please try again.');
        }
    }
}
