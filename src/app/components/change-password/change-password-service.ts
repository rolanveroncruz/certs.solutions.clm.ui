import {inject, Injectable} from '@angular/core';
import {HttpClient, HttpHeaders} from '@angular/common/http';
import {environment} from '../../../environments/environment';
import {Observable} from 'rxjs';
import {LoginService} from '../../services/login-service';


export interface TokenValidationResponse{
    valid: boolean;
    message: string;

}

/** Body of a 400 from the server when a new password breaks the password policy. */
export interface PasswordPolicyError {
    message: string;
    rules: string[];
}

/**
 * Password endpoints.
 *  - validateToken / changePassword work with a one-time reset token. They are deliberately unauthenticated:
 *    the token in the URL is the credential, so no Bearer header is sent.
 *  - changeOwnPassword is for a signed-in user and sends the Bearer token.
 */
@Injectable({
  providedIn: 'root',
})
export class ChangePasswordService {
    private http = inject(HttpClient);
    // environment.apiBaseUrl has no trailing slash (e.g. '/api/v1'), so paths below start with '/'.
    private readonly apiUrl = environment.apiBaseUrl;
    private readonly loginService = inject(LoginService);

    public validateToken(uuid_token: string): Observable<TokenValidationResponse>{
        return this.http.get<TokenValidationResponse>(`${this.apiUrl}/reset-token/${encodeURIComponent(uuid_token)}`);
    }
    public changePassword(uuid_token: string, password: string): Observable<any>{
        const payload = {
            new_password: password
        }
        return this.http.patch<any>(`${this.apiUrl}/users/${encodeURIComponent(uuid_token)}/cpwd`, payload);
    }

    /** A signed-in user changes their own password. The user is identified by the Bearer token only. */
    public changeOwnPassword(currentPassword: string, newPassword: string): Observable<{message: string}> {
        const headers = new HttpHeaders({Authorization: `Bearer ${this.loginService.token() ?? ''}`});
        const payload = {
            current_password: currentPassword,
            new_password: newPassword,
        };
        return this.http.post<{message: string}>(`${this.apiUrl}/auth/change-password`, payload, {headers});
    }

}
