import {Component, inject, OnInit, signal} from '@angular/core';
import {ActivatedRoute, Router, RouterLink} from '@angular/router';
import {HttpErrorResponse} from '@angular/common/http';
import {ChangePasswordService, PasswordPolicyError} from './change-password-service';
import {FormBuilder, ReactiveFormsModule, Validators} from '@angular/forms';
import {passwordMatchValidator, passwordStrengthValidator} from '../../validators/password.validators';
import {PasswordRules} from '../password-rules/password-rules';
import {MatFormFieldModule} from '@angular/material/form-field';
import {MatInputModule} from '@angular/material/input';
import {MatButtonModule} from '@angular/material/button';
import {MatCardModule} from '@angular/material/card';
import {MatIconModule} from '@angular/material/icon';

// Kept as re-exports so existing imports of these names keep working.
export {passwordStrengthValidator, passwordMatchValidator};

const INVALID_LINK_MESSAGE = 'This link is invalid or has expired.';

@Component({
  selector: 'app-change-password',
    imports: [
        ReactiveFormsModule,
        MatFormFieldModule,
        MatInputModule,
        MatButtonModule,
        MatCardModule,
        MatIconModule,
        RouterLink,
        PasswordRules,
    ],
  templateUrl: './change-password.html',
  styleUrl: './change-password.scss',
})
export class ChangePassword implements OnInit {
    private readonly route = inject(ActivatedRoute);
    private readonly router = inject(Router);
    private readonly changePasswordService = inject(ChangePasswordService);
    private fb = inject(FormBuilder);

    // Required signals and properties
    uuidIsValid = signal<boolean>(false);
    uuidIsValidMessage = signal<string|null>(null);
    userUuid: string | null = null;

    // true once the password was changed, so the page can offer a way to sign in.
    passwordChanged = signal<boolean>(false);
    // true when the link itself is unusable (as opposed to a transient error), so the page can offer a new link.
    linkIsUnusable = signal<boolean>(false);
    submitting = signal<boolean>(false);
    // Unmet rules reported by the server (the server is the authority on the password policy).
    serverRules = signal<string[]>([]);
    submitError = signal<string|null>(null);

    // Add signals to track password visibility
    hidePassword = signal<boolean>(true);
    hideConfirm = signal<boolean>(true);

    // Define the Reactive Form with validation rules
    passwordForm = this.fb.group({ // ✅
        password: ['', [
            Validators.required,
            passwordStrengthValidator
        ]],
        confirmPassword: ['', Validators.required] // ✅
    }, { validators: passwordMatchValidator }); // ✅ Apply the matching validator to the whole group

    ngOnInit(): void{
        this.userUuid = this.route.snapshot.paramMap.get('req_uuid');

        // The token is a credential: never log it.
        if (!this.userUuid) {
            this.linkIsUnusable.set(true);
            this.uuidIsValidMessage.set(INVALID_LINK_MESSAGE);
            return;
        }

        this.changePasswordService.validateToken(this.userUuid).subscribe({
            next: (response) => {
                this.uuidIsValid.set(response.valid);
                if (!response.valid) {
                    this.linkIsUnusable.set(true);
                    this.uuidIsValidMessage.set(response.message || INVALID_LINK_MESSAGE);
                }
            },
            error: () => {
                this.uuidIsValidMessage.set("We could not check this link. Please try again later.");
            }
        });
    }

    // ✅ Form submission handler
    onSubmit(): void { // ✅
        if (!this.passwordForm.valid || !this.userUuid || this.submitting()) {
            return;
        }
        const newPassword = this.passwordForm.value.password;
        this.submitting.set(true);
        this.submitError.set(null);
        this.serverRules.set([]);
        this.changePasswordService.changePassword(this.userUuid, newPassword!).subscribe({
            next: () => {
                this.submitting.set(false);
                this.passwordChanged.set(true);
                this.uuidIsValid.set(false);
                this.uuidIsValidMessage.set("Password changed successfully.");
            },
            error: (error: HttpErrorResponse) => {
                this.submitting.set(false);
                this.handleSubmitError(error);
            }
        })
    }

    goToLogin(): void {
        void this.router.navigate(['/login'], {state: {notice: 'Password changed. Please sign in with your new password.'}});
    }

    private handleSubmitError(error: HttpErrorResponse): void {
        if (error.status === 400) {
            const body = error.error as Partial<PasswordPolicyError> & {valid?: boolean};
            if (Array.isArray(body?.rules) && body.rules.length > 0) {
                // The password broke a rule the server enforces. The link is still good, so keep the form.
                this.serverRules.set(body.rules);
                this.submitError.set(body.message ?? 'Password does not meet the requirements.');
                return;
            }
            // Invalid, used or expired link.
            this.uuidIsValid.set(false);
            this.linkIsUnusable.set(true);
            this.uuidIsValidMessage.set(INVALID_LINK_MESSAGE);
            return;
        }
        this.submitError.set('An error occurred while changing the password. Please try again.');
    }
}
