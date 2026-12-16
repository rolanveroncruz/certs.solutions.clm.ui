import {Component, input} from '@angular/core';
import {ValidationErrors} from '@angular/forms';
import {MatIconModule} from '@angular/material/icon';

/**
 * The live checklist of password rules. Give it the errors of the password control (the keys produced by
 * passwordStrengthValidator); a rule shows as satisfied when its key is absent.
 */
@Component({
    selector: 'app-password-rules',
    imports: [MatIconModule],
    templateUrl: './password-rules.html',
    styleUrl: './password-rules.scss',
})
export class PasswordRules {
    /** The password control's errors (null/undefined when every rule passes). */
    errors = input<ValidationErrors | null | undefined>(null);

    readonly rules: ReadonlyArray<{ key: string; label: string }> = [
        {key: 'minLength', label: 'At least 8 characters'},
        {key: 'uppercase', label: 'At least 1 uppercase letter'},
        {key: 'number', label: 'At least 1 number'},
        {key: 'special', label: 'At least 1 special character'},
    ];

    satisfied(key: string): boolean {
        return !this.errors()?.[key];
    }
}
