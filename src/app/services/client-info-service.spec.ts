import {provideZonelessChangeDetection} from '@angular/core';
import {TestBed} from '@angular/core/testing';
import {provideHttpClient} from '@angular/common/http';
import {HttpTestingController, provideHttpClientTesting} from '@angular/common/http/testing';

import {ClientInfoService} from './client-info-service';
import {LoginService} from './login-service';
import {ClientInfo} from './client-info.model';
import {environment} from '../../environments/environment';

const sample: ClientInfo = {
    id: 1,
    name: 'Acme',
    account_number: '1234-5678-9abc',
    account_type: 'production',
    status: 'active',
    enabled: true,
    email_address: 'ops@acme.test',
    office_phone: null,
    address: {address: null, address_line_2: null, city: null, state_province: null, postal: null, country: null},
    start_date: '2026-01-01T00:00:00Z',
    end_date: '2027-01-01T00:00:00Z',
    actual_start_date: null,
    created_at: '2026-01-01T00:00:00Z',
    max_agents: 50,
    max_domains: null,
    usage: {agent_count: 2, domain_count: 3, user_count: 1},
    partner: {id: 'p1', short_name: 'Certs', long_name: 'Certs Solutions, OPC'},
    business_info: null,
};

describe('ClientInfoService', () => {
    let service: ClientInfoService;
    let http: HttpTestingController;

    beforeEach(() => {
        localStorage.clear();
        TestBed.configureTestingModule({providers: [provideZonelessChangeDetection(), provideHttpClient(), provideHttpClientTesting()]});
        TestBed.inject(LoginService).token.set('test-token');
        service = TestBed.inject(ClientInfoService);
        http = TestBed.inject(HttpTestingController);
    });

    afterEach(() => http.verify());

    it('loads the client with the bearer token and stores it', () => {
        service.refresh();
        const req = http.expectOne(`${environment.apiBaseUrl}/client`);
        expect(req.request.method).toBe('GET');
        expect(req.request.headers.get('Authorization')).toBe('Bearer test-token');
        expect(service.loading()).toBeTrue();

        req.flush(sample);

        expect(service.clientInfo()).toEqual(sample);
        expect(service.loading()).toBeFalse();
        expect(service.error()).toBeNull();
    });

    it('reports an error and clears the data when the request fails', () => {
        service.refresh();
        http.expectOne(`${environment.apiBaseUrl}/client`).flush('boom', {status: 500, statusText: 'Server Error'});

        expect(service.clientInfo()).toBeNull();
        expect(service.error()).toBe('Could not load subscriber information.');
        expect(service.loading()).toBeFalse();
    });

    it('clear() resets the state', () => {
        service.refresh();
        http.expectOne(`${environment.apiBaseUrl}/client`).flush(sample);
        service.clear();
        expect(service.clientInfo()).toBeNull();
    });
});
