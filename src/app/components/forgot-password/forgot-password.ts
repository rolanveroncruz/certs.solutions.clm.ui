import {Component, inject, OnDestroy, signal} from '@angular/core';
import {RouterLink} from '@angular/router';
import {HttpErrorResponse} from '@angular/common/http';
import {FormBuilder, ReactiveFormsModule, Validators} from '@angular/forms';
import {MatFormFieldModule} from '@angular/material/form-field';
import {MatInputModule} from '@angular/material/input';
import {MatButtonModule} from '@angular/material/button';
import {MatCardModule} from '@angular/material/card';
import {MatIconModule} from '@angular/material/icon';
import {ForgotPasswordService} from './forgot-password-service';

/** Seconds the button stays disabled after a request, to discourage hammering the endpoint. */
export const FORGOT_PASSWORD_COOLDOWN_SECONDS = 15;

/** The one answer shown whatever the server said, so the page never reveals whether an account exists. */
export const FORGOT_PASSWORD_NEUTRAL_MESSAGE =
    'If an account exists for that email, we have sent a reset link. It expires in 30 minutes.';

@Component({
    selector: 'app-forgot-password',
    imports: [
        ReactiveFormsModule,
        RouterLink,
        MatFormFieldModule,
        MatInputModule,
        MatButtonModule,
        MatCardModule,
        MatIconModule,
    ],
    templateUrl: './forgot-password.html',
    styleUrl: './forgot-password.scss',
})
export class ForgotPassword implements OnDestroy {
    private readonly fb = inject(FormBuilder).nonNullable;
    private readonly service = inject(ForgotPasswordService);
    private cooldownTimer: ReturnType<typeof setInterval> | null = null;

    readonly neutralMessage = FORGOT_PASSWORD_NEUTRAL_MESSAGE;

    readonly submitting = signal(false);
    readonly submitted = signal(false);
    readonly cooldown = signal(0);
    // Only for failures the user can act on (no connection, a malformed address); never about the account.
    readonly errorMessage = signal<string | null>(null);

    readonly form = this.fb.group({
        email: ['', [Validators.required, Validators.email]],
    });

    onSubmit(): void {
        if (this.form.invalid) {
            this.form.markAllAsTouched();
            return;
        }
        if (this.submitting() || this.cooldown() > 0) {
            return;
        }
        this.submitting.set(true);
        this.errorMessage.set(null);

        this.service.requestReset(this.form.getRawValue().email).subscribe({
            next: () => this.finish(),
            error: (err: HttpErrorResponse) => {
                if (err.status === 0) {
                    // No response at all: the request never reached the server, so nothing was sent.
                    this.submitting.set(false);
                    this.errorMessage.set('We could not reach the server. Check your connection and try again.');
                    return;
                }
                if (err.status === 400) {
                    this.submitting.set(false);
                    this.errorMessage.set('Please enter a valid email address.');
                    return;
                }
                // Any other answer (including 429 and 5xx) gets the same neutral confirmation.
                this.finish();
            },
        });
    }

    private finish(): void {
        this.submitting.set(false);
        this.submitted.set(true);
        this.startCooldown();
    }

    private startCooldown(): void {
        this.stopCooldown();
        this.cooldown.set(FORGOT_PASSWORD_COOLDOWN_SECONDS);
        this.cooldownTimer = setInterval(() => {
            const left = this.cooldown() - 1;
            this.cooldown.set(Math.max(left, 0));
            if (left <= 0) {
                this.stopCooldown();
            }
        }, 1000);
    }

    private stopCooldown(): void {
        if (this.cooldownTimer !== null) {
            clearInterval(this.cooldownTimer);
            this.cooldownTimer = null;
        }
    }

    ngOnDestroy(): void {
        this.stopCooldown();
    }
}
