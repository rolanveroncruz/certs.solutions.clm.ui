import {inject, Injectable} from '@angular/core';
import {HttpClient} from '@angular/common/http';
import {Observable} from 'rxjs';
import {environment} from '../../../environments/environment';

export interface ForgotPasswordResponse {
    message: string;
}

/**
 * Asks the server to email a password reset link. The endpoint is public (the user cannot sign in), so no Bearer
 * header is sent. The server answers the same way whether or not an account exists for the email.
 */
@Injectable({
    providedIn: 'root',
})
export class ForgotPasswordService {
    private readonly http = inject(HttpClient);
    private readonly apiUrl = environment.apiBaseUrl;

    requestReset(email: string): Observable<ForgotPasswordResponse> {
        return this.http.post<ForgotPasswordResponse>(`${this.apiUrl}/auth/forgot-password`, {email: email.trim()});
    }
}
