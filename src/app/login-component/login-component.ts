import {Component, inject, signal} from '@angular/core';
import {MatCard, MatCardActions, MatCardContent, MatCardHeader} from '@angular/material/card';
import {MatIcon} from '@angular/material/icon';
import {MatFormField, MatInput, MatLabel, MatSuffix} from '@angular/material/input';
import {MatButton, MatIconButton} from '@angular/material/button';

import {ReactiveFormsModule, FormBuilder, Validators} from '@angular/forms';

// (A) ADDED: router (optional, for redirect after login)
import {Router, RouterLink} from '@angular/router';
import {LoginService} from '../services/login-service';
import {ClientInfoService} from '../services/client-info-service';
import {firstValueFrom} from 'rxjs';

@Component({
    selector: 'app-login-component',
    imports: [
        MatCard,
        MatCardHeader,
        MatIcon,
        MatCardContent,
        MatFormField,
        MatLabel,
        MatSuffix,
        MatButton,
        MatCardActions,
        MatInput,
        MatIconButton,
        ReactiveFormsModule,
        RouterLink,
    ],
    templateUrl: './login-component.html',
    styleUrl: './login-component.scss',
})
export class LoginComponent {
    private readonly fb = inject(FormBuilder).nonNullable;
    private loginService = inject(LoginService);
    private clientInfoService = inject(ClientInfoService);
    private router = inject(Router);

    currentYear = new Date().getFullYear();

    hidePassword = signal(true);
    isSubmitting = signal(false);
    errorText = signal<string | null>(null);
    // A one-off message from another screen, e.g. "Password changed. Please sign in with your new password."
    // It travels in router navigation state, so it is gone after a refresh and never appears in the URL.
    notice = signal<string | null>(
        (inject(Router).getCurrentNavigation()?.extras.state?.['notice'] as string | undefined) ?? null
    );

    readonly form = this.fb.group({
        email: ['', [Validators.required, Validators.email]],
        password: ['', [Validators.required]],
        rememberMe: [false]
    })

    togglePasswordVisibility(): void {
        this.hidePassword.set(!this.hidePassword());
    }

    async onSubmit(event?: Event): Promise<void> {
        this.errorText.set(null);
        console.log("In Login Component, onSubmit");
        event?.preventDefault();

        if (this.form.invalid) {
            this.form.markAllAsTouched();
            return;
        }

        if (this.isSubmitting()) return;
        this.isSubmitting.set(true);

        const {email, password} = this.form.getRawValue();

        this.loginService.login(email ?? '', password ?? '').subscribe({
            next: (response) => {
                console.log("Login response: ", response);
                if (this.loginService.isLoggedIn()) {
                    console.log("Login successful. Navigating to dashboard.");
                    // Pull the subscriber (client) information now, so the Subscriber Info page is ready.
                    this.clientInfoService.refresh();
                    this.router.navigateByUrl('/main/dashboard').then();
                } else {
                    console.log("Login failed.");
                }
            },
            error: (error: any) => {
                console.log("Login failed:", error);
                if (error?.status === 401) {
                    this.errorText.set("Unauthorized: " + error.error.message );
                } else {
                    this.errorText.set("An unexpected error occurred.");
                }
                this.isSubmitting.set(false);
            },
            complete: () => {
                this.isSubmitting.set(false);
            }
        })
    }
}
