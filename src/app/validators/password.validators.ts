import {AbstractControl, ValidationErrors} from '@angular/forms';

/**
 * Password rules shown to the user. They mirror the server (validatePassword in the CLM server), which is the
 * authority; this check only gives instant feedback.
 */
export function passwordStrengthValidator(control: AbstractControl): ValidationErrors | null {
    const value = control.value || '';
    const errors: ValidationErrors = {};

    // Test each rule individually and assign a specific error key if it fails
    if (value.length < 8) errors['minLength'] = true;
    if (!/[A-Z]/.test(value)) errors['uppercase'] = true;
    if (!/[0-9]/.test(value)) errors['number'] = true;
    if (!/[^a-zA-Z0-9]/.test(value)) errors['special'] = true;

    // If there are any errors, return the object; otherwise return null (valid)
    return Object.keys(errors).length ? errors : null;
}

/** Group validator: the 'password' and 'confirmPassword' controls must match. */
export function passwordMatchValidator(control: AbstractControl): ValidationErrors | null {
    const password = control.get('password')?.value;
    const confirm = control.get('confirmPassword')?.value;
    return password === confirm ? null : {mismatch: true};
}
