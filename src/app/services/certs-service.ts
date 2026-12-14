import { inject, Injectable } from '@angular/core';
import {HttpClient, HttpHeaders} from '@angular/common/http';
import { Observable } from 'rxjs';
import { AcquireCertRequest, AcquireCertResponse, ReissueCertRequest, ReissueCertResponse } from './certs.model';
import { environment } from '../../environments/environment';
import {LoginService} from './login-service'; // Adjust path as needed

export interface EabOptions{
    eab_id: string;
    name: string;
    provider_id: string;
    provider_name: string;
    validation_level: string;
}
@Injectable({
    providedIn: 'root'
})
export class CertsService {
    private http = inject(HttpClient);
    private readonly apiUrl = `${environment.apiBaseUrl}/certs`;
    private readonly loginService = inject(LoginService);

    private authHeaders(): HttpHeaders {
        const token = this.loginService.token?.() ?? '';
        return new HttpHeaders({ Authorization: `Bearer ${token}` });
    }
    /**
     * Requests a CSR generation from a specific agent.
     * Returns an observable that completes once the command is queued.
     */
    acquireCert(payload: AcquireCertRequest): Observable<AcquireCertResponse> {
        return this.http.post<AcquireCertResponse>(
            `${this.apiUrl}/acquire`,
            payload, {headers: this.authHeaders()}
        );
    }

    /**
     * Reissues an existing certificate (new key, same subject/SANs/expiry) and installs it on the given agent.
     * Returns an observable that completes once the command is queued.
     */
    reissueCert(payload: ReissueCertRequest): Observable<ReissueCertResponse> {
        return this.http.post<ReissueCertResponse>(
            `${this.apiUrl}/reissue`,
            payload, {headers: this.authHeaders()}
        );
    }

    /***
     */
    getEABOptions():Observable<EabOptions[]>{
        return this.http.get<EabOptions[]>(
            `${environment.apiBaseUrl}/eab-options`,
            {headers: this.authHeaders()});
    }
}
