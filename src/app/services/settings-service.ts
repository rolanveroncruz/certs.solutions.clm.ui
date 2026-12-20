import {inject, Injectable, signal} from '@angular/core';
import {HttpClient} from '@angular/common/http';
import {Observable, tap} from 'rxjs';
import {environment} from '../../environments/environment';
import {
    AdminContact, DnsCheckResult, DnsCredential, DnsDelegation, DnsHealth, DnsProviderInfo, DnsZone, EabAccess,
    InviteUserRequest, InviteUserResponse, ManagedEab, ManagedUser, UpdateUserRequest,
} from './settings.model';

/**
 * Calls behind the Settings area. The bearer token is added by the auth interceptor.
 *
 * Every call here is scoped to the caller's own client by the server. The write calls are refused with 403 unless the
 * caller is an active administrator; the UI only offers them to admins, but that is a convenience, not the control.
 */
@Injectable({providedIn: 'root'})
export class SettingsService {
    private readonly http = inject(HttpClient);
    private readonly api = environment.apiBaseUrl;

    /** The client's administrators (name and email), for the "ask an administrator" line (U8). Any user. */
    readonly admins = signal<AdminContact[] | null>(null);

    loadAdmins(): Observable<AdminContact[]> {
        return this.http.get<AdminContact[]>(`${this.api}/admins`).pipe(tap(a => this.admins.set(a)));
    }

    // ---- users (admin only)

    listUsers(): Observable<ManagedUser[]> {
        return this.http.get<ManagedUser[]>(`${this.api}/users`);
    }

    inviteUser(body: InviteUserRequest): Observable<InviteUserResponse> {
        return this.http.post<InviteUserResponse>(`${this.api}/users`, body);
    }

    updateUser(id: number, body: UpdateUserRequest): Observable<ManagedUser> {
        return this.http.patch<ManagedUser>(`${this.api}/users/${id}`, body);
    }

    deactivateUser(id: number): Observable<ManagedUser> {
        return this.http.post<ManagedUser>(`${this.api}/users/${id}/deactivate`, {});
    }

    reactivateUser(id: number): Observable<ManagedUser> {
        return this.http.post<ManagedUser>(`${this.api}/users/${id}/reactivate`, {});
    }

    sendReset(id: number): Observable<{message: string}> {
        return this.http.post<{message: string}>(`${this.api}/users/${id}/send-reset`, {});
    }

    // ---- certificate access (admin only)

    listEabs(): Observable<ManagedEab[]> {
        return this.http.get<ManagedEab[]>(`${this.api}/eabs`);
    }

    getUserEabAccess(userId: number): Observable<EabAccess> {
        return this.http.get<EabAccess>(`${this.api}/users/${userId}/eab-access`);
    }

    setUserEabAccess(userId: number, eabIds: string[]): Observable<EabAccess> {
        return this.http.put<EabAccess>(`${this.api}/users/${userId}/eab-access`, {eab_ids: eabIds});
    }

    // ---- DNS-01 (read side; open to every user of the client, and never returns a secret)

    listDnsTypes(): Observable<DnsProviderInfo[]> {
        return this.http.get<DnsProviderInfo[]>(`${this.api}/dns/types`);
    }

    listDnsCredentials(): Observable<DnsCredential[]> {
        return this.http.get<DnsCredential[]>(`${this.api}/dns/credentials`);
    }

    listDnsZones(): Observable<DnsZone[]> {
        return this.http.get<DnsZone[]>(`${this.api}/dns/zones`);
    }

    listDnsDelegations(): Observable<DnsDelegation[]> {
        return this.http.get<DnsDelegation[]>(`${this.api}/dns/delegations`);
    }

    getDnsHealth(): Observable<DnsHealth> {
        return this.http.get<DnsHealth>(`${this.api}/dns/health`);
    }

    /** Looks the CNAMEs up in public DNS now. An empty `names` checks the zone itself. Changes nothing. */
    checkDnsDelegation(zone: string, names: string[] = []): Observable<DnsCheckResult[]> {
        return this.http.post<DnsCheckResult[]>(`${this.api}/dns/delegations/check`, {zone, names});
    }
}

/** The text to show for a failed call: the server's own message when it sent one, otherwise a fallback. */
export function errorMessage(err: any, fallback: string): string {
    const e = err?.error;
    if (e && typeof e === 'object' && typeof e.message === 'string' && e.message) return e.message;
    if (typeof e === 'string' && e.trim() && e.length < 300 && !e.trimStart().startsWith('<')) return e.trim();
    if (err?.status === 403) return 'Only administrators can do this.';
    return fallback;
}
