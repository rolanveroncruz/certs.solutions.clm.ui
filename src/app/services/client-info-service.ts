import {inject, Injectable, signal} from '@angular/core';
import {HttpClient, HttpHeaders} from '@angular/common/http';
import {Observable, tap} from 'rxjs';
import {environment} from '../../environments/environment';
import {LoginService} from './login-service';
import {ClientInfo} from './client-info.model';

/**
 * Holds the logged-in client's information (GET /api/v1/client).
 *
 * LoginComponent calls load() right after a successful login. The Subscriber Info page
 * calls it again if nothing is loaded, which covers a page refresh (the token is restored
 * from localStorage but this in-memory state is not).
 */
@Injectable({
    providedIn: 'root',
})
export class ClientInfoService {
    private readonly httpClient = inject(HttpClient);
    private readonly loginService = inject(LoginService);
    private readonly apiUrl = `${environment.apiBaseUrl}/client`;

    readonly clientInfo = signal<ClientInfo | null>(null);
    readonly loading = signal(false);
    readonly error = signal<string | null>(null);

    load(): Observable<ClientInfo> {
        this.loading.set(true);
        this.error.set(null);
        const headers = new HttpHeaders({Authorization: `Bearer ${this.loginService.token() ?? ''}`});
        return this.httpClient.get<ClientInfo>(this.apiUrl, {headers}).pipe(
            tap({
                next: info => {
                    this.clientInfo.set(info);
                    this.loading.set(false);
                },
                error: err => {
                    this.clientInfo.set(null);
                    this.error.set(err?.status === 404
                        ? 'Subscriber information was not found.'
                        : 'Could not load subscriber information.');
                    this.loading.set(false);
                },
            }),
        );
    }

    /** Fire-and-forget load; the result lands in the signals above. */
    refresh(): void {
        this.load().subscribe({error: () => { /* surfaced through error() */ }});
    }

    clear(): void {
        this.clientInfo.set(null);
        this.error.set(null);
        this.loading.set(false);
    }
}
