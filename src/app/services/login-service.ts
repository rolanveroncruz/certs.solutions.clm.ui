import {isPlatformBrowser} from '@angular/common';
import {computed, Inject, Injectable, PLATFORM_ID, signal} from '@angular/core';
import {environment} from '../../environments/environment';
import {HttpClient} from '@angular/common/http';
import {catchError, Observable, tap, throwError} from 'rxjs';


type PersistedAuth = {
    token: string;
    currentUser: LoggedInUser;
}

export interface LoginRequest {
    email: string;
    password: string;
}

export type Role = 'admin' | 'user';

export interface LoginUser {
    id: number;
    email: string;
    first_name: string;
    last_name: string;
    client_id: number;
    role: Role;
}

/** GET /api/v1/me */
export interface MeResponse {
    id: number;
    email: string;
    first_name?: string;
    last_name?: string;
    role: Role;
    client_id: number;
    client_name: string;
}

export interface LoginClient {
    id: number;
    name: string;
}

export interface LoginResponse {
    access_token: string;
    token_type: string;
    expires_in: number;
    user: LoginUser;
    client: LoginClient;
}

export interface LoggedInUser {
    user_id: number;
    name: string;
    email: string;
    client_id: number;
    client_name: string;
    /**
     * The role as last reported by the server. In local storage it is only a hint for the first paint:
     * refreshProfile() replaces it with the server's answer, and the server enforces it regardless.
     */
    role: Role;
}

const EMPTY_USER: LoggedInUser = {user_id: 0, name: '', email: '', client_id: 0, client_name: '', role: 'user'};

const AUTH_KEY = 'clm_login_v1';

@Injectable({
    providedIn: 'root',
})
export class LoginService {
    private readonly isBrowser: boolean;
    private apiUrl = environment.apiBaseUrl;

    // ---- state (signals) -------
    readonly currentUser = signal<LoggedInUser>({...EMPTY_USER});
    readonly token = signal<string | null>(null);


    // ---- derived state -------
    readonly isLoggedIn = computed(() => !!this.token());
    readonly clientId = computed(()=> this.currentUser().client_id);
    readonly clientName = computed(()=>this.currentUser().client_name);
    /**
     * The single source of truth for "may this user change settings" in the UI (admin_ui.md U6).
     * Convenience only: the server refuses every change from a non-admin with 403.
     */
    readonly isAdmin = computed(() => this.isLoggedIn() && this.currentUser().role === 'admin');

    constructor(@Inject(PLATFORM_ID) platformId: object, private httpClient: HttpClient) {
        this.isBrowser = isPlatformBrowser(platformId);

        if (this.isBrowser) {
            this.restoreFromStorage();
        }

    }


    /*
    login takes an email and a password, and attempts logging in at the server.
    On success, it calls this.loginSuccess() which stores the user and the access_token into localStorage.
    Services can then read token() to get the current access token, and currentUser() to get the current user.
    If login fails, it clears the session state (token and currentUser) and returns an error.
     */
    login(email: string, password: string): Observable<LoginResponse> {
        this.clearSessionState();

        const body: LoginRequest = {email, password};
        console.log("In Service, Login Request. Attempting login");
        return this.httpClient.post<LoginResponse>(`${this.apiUrl}/auth/login`, body).pipe(
            tap(response => {
                let isValid = this.isValid(response);
                if (isValid) {
                    /* Successful Login()
                     */
                    console.log("In Service, Login Success. Storing token and user info");
                    const user: LoggedInUser = {
                        user_id: response.user.id,
                        name: response.user.first_name + ' ' + response.user.last_name,
                        email: response.user.email,
                        client_id: response.client.id,
                        client_name: response.client.name,
                        role: response.user.role === 'admin' ? 'admin' : 'user',
                    }
                    console.log(" Calling loginSuccess with token and user info: ", response, response.access_token, "  ", user, " ")
                    this.loginSuccess(response.access_token, user);

                } else {
                    this.clearSessionState();
                    console.log("In Service, Login Failed (invalid response)");
                }
            })
            , catchError(err => {
                this.clearSessionState();
                return throwError(() => err);
            })
        )
    }

    loginSuccess(token: string, user: LoggedInUser) {
        console.log("In Service, Login Success. Storing token and user info", token, user);
        this.currentUser.set(user);
        this.token.set(token);
        this.persistToStorage();
    }

    // Check if the response is valid. If so, write it to the local storage.
    isValid(x: any): boolean {
        const x_check = x && typeof x === 'object';
        const valid_token = typeof x.access_token === 'string' && x.access_token.length > 0
            && looksLikeJwt(x.access_token);
        const valid_token_type =  x.token_type && typeof x.token_type==="string" && x.token_type === 'Bearer';
        const valid_expires_in = x.expires_in && typeof x.expires_in === 'number' && x.expires_in > 0;
        const valid_user = typeof x.user.id === 'number' && x.user.id > 0 &&
            x.user.first_name.trim().length > 0 &&
            typeof x.user.email === 'string' && x.user.email.trim().length > 0 && x.user.email.includes('@');
        const valid_client = typeof x.client.id === 'number' && x.client.id > 0 &&
            typeof x.client.name === 'string' && x.client.name.trim().length > 0;
        return x_check && valid_token_type && valid_expires_in && valid_user && valid_client;
    }

    logout() {
        this.clearSessionState();
    }

    /**
     * Reads the caller's profile and role from the server (GET /api/v1/me) and stores them.
     *
     * Called when the app starts with a stored token, and after anything that could change the role, so a demotion
     * made by another admin is picked up without logging out. A 401 is handled by the HTTP interceptor (sign out).
     */
    refreshProfile(): Observable<MeResponse> {
        const headers = {Authorization: `Bearer ${this.token() ?? ''}`};
        return this.httpClient.get<MeResponse>(`${this.apiUrl}/me`, {headers}).pipe(
            tap(me => {
                // The session may have ended while the request was in flight.
                if (!this.token()) return;
                const first = me.first_name ?? '';
                const last = me.last_name ?? '';
                this.currentUser.set({
                    user_id: me.id,
                    name: `${first} ${last}`.trim() || me.email,
                    email: me.email,
                    client_id: me.client_id,
                    client_name: me.client_name,
                    role: me.role === 'admin' ? 'admin' : 'user',
                });
                this.persistToStorage();
            }),
        );
    }

    /** Fire-and-forget refreshProfile(); failures are handled by the interceptor or ignored (the stored role stays). */
    refreshProfileQuietly(): void {
        if (!this.token()) return;
        this.refreshProfile().subscribe({error: () => { /* 401 is handled by the interceptor */ }});
    }

    /** Ends the session because the server said so (401). The caller navigates to the login page. */
    expireSession() {
        this.clearSessionState();
    }

    // ---------- persistence helpers ----------------------
    private clearStorage() {
        if (!this.isBrowser) return;
        localStorage.removeItem(AUTH_KEY);
    }

    private persistToStorage() {
        if (!this.isBrowser) return;

        const token = this.token();
        if (!token) return;

        const payLoad: PersistedAuth = {
            token,
            currentUser: this.currentUser()
        };

        localStorage.setItem(AUTH_KEY, JSON.stringify(payLoad));
    }

    private restoreFromStorage() {
        const raw = localStorage.getItem(AUTH_KEY);
        if (!raw) return;
        try {
            const parsed = JSON.parse(raw) as Partial<PersistedAuth>;
            if (typeof parsed.token === 'string' && parsed.token.length > 0) {
                this.token.set(parsed.token);
            } else {
                this.token.set(null);
            }
            if (parsed.currentUser && typeof parsed.currentUser === 'object') {
                // Sessions stored before roles existed have no role: treat them as a plain user until /me answers.
                this.currentUser.set({...EMPTY_USER, ...parsed.currentUser});
            } else {
                this.currentUser.set({...EMPTY_USER});
            }
        } catch {
            localStorage.removeItem(AUTH_KEY);
        }
    }

    // CHANGE: central helper to wipe session (memory + storage)
    private clearSessionState() {
        this.currentUser.set({...EMPTY_USER});
        this.token.set(null);
        this.clearStorage();
    }
}

function looksLikeJwt(token: unknown): boolean {
    if (typeof token !== 'string') return false;
    const parts = token.split('.');
    return parts.length === 3 && parts.every(p => p.length > 0);
}

function isRecordOfStrings(x: unknown): boolean {
    if (!x || typeof x !== 'object' || Array.isArray(x)) return false;
    return Object.values(x as Record<string, unknown>).every(v => typeof v === 'string');

}
