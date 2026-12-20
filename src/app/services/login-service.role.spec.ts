import {provideZonelessChangeDetection} from '@angular/core';
import {TestBed} from '@angular/core/testing';
import {provideHttpClient} from '@angular/common/http';
import {HttpTestingController, provideHttpClientTesting} from '@angular/common/http/testing';

import {LoggedInUser, LoginService, MeResponse} from './login-service';
import {environment} from '../../environments/environment';

const AUTH_KEY = 'clm_login_v1';

function setup(stored?: object) {
    localStorage.clear();
    if (stored) localStorage.setItem(AUTH_KEY, JSON.stringify(stored));
    TestBed.configureTestingModule({providers: [provideZonelessChangeDetection(), provideHttpClient(), provideHttpClientTesting()]});
    return {service: TestBed.inject(LoginService), http: TestBed.inject(HttpTestingController)};
}

const user = (role: 'admin' | 'user'): LoggedInUser =>
    ({user_id: 1, name: 'Ana Cruz', email: 'ana@x.com', client_id: 3, client_name: 'Acme', role});

describe('LoginService role', () => {
    afterEach(() => localStorage.clear());

    it('is not an admin when signed out', () => {
        const {service} = setup();
        expect(service.isAdmin()).toBeFalse();
    });

    it('is an admin when signed in with the admin role', () => {
        const {service} = setup();
        service.loginSuccess('a.b.c', user('admin'));
        expect(service.isAdmin()).toBeTrue();
    });

    it('is not an admin when signed in as a user', () => {
        const {service} = setup();
        service.loginSuccess('a.b.c', user('user'));
        expect(service.isAdmin()).toBeFalse();
    });

    it('treats a session stored before roles existed as a plain user (fails safe)', () => {
        const old = {user_id: 1, name: 'Ana', email: 'ana@x.com', client_id: 3, client_name: 'Acme'}; // no role
        const {service} = setup({token: 'a.b.c', currentUser: old});
        expect(service.isLoggedIn()).toBeTrue();
        expect(service.isAdmin()).toBeFalse();
    });

    it('takes the role from the login response', () => {
        const {service, http} = setup();
        service.login('ana@x.com', 'pw').subscribe();
        http.expectOne(`${environment.apiBaseUrl}/auth/login`).flush({
            access_token: 'aaa.bbb.ccc', token_type: 'Bearer', expires_in: 3600,
            user: {id: 1, email: 'ana@x.com', first_name: 'Ana', last_name: 'Cruz', client_id: 3, role: 'admin'},
            client: {id: 3, name: 'Acme'},
        });
        expect(service.isAdmin()).toBeTrue();
        expect(JSON.parse(localStorage.getItem(AUTH_KEY)!).currentUser.role).toBe('admin');
    });

    it('refreshProfile replaces a stale stored role with the server\'s answer (demotion without a new login)', () => {
        const {service, http} = setup({token: 'a.b.c', currentUser: user('admin')});
        expect(service.isAdmin()).toBeTrue();

        service.refreshProfile().subscribe();
        const req = http.expectOne(`${environment.apiBaseUrl}/me`);
        expect(req.request.headers.get('Authorization')).toBe('Bearer a.b.c');
        const me: MeResponse = {id: 1, email: 'ana@x.com', first_name: 'Ana', last_name: 'Cruz', role: 'user', client_id: 3, client_name: 'Acme'};
        req.flush(me);

        expect(service.isAdmin()).toBeFalse();
        expect(JSON.parse(localStorage.getItem(AUTH_KEY)!).currentUser.role).toBe('user');
    });

    it('refreshProfile does nothing to a session that ended while the request was in flight', () => {
        const {service, http} = setup({token: 'a.b.c', currentUser: user('admin')});
        service.refreshProfile().subscribe();
        service.logout();
        http.expectOne(`${environment.apiBaseUrl}/me`).flush(
            {id: 1, email: 'ana@x.com', role: 'admin', client_id: 3, client_name: 'Acme'} as MeResponse);
        expect(service.isLoggedIn()).toBeFalse();
        expect(service.isAdmin()).toBeFalse();
        expect(localStorage.getItem(AUTH_KEY)).toBeNull();
    });
});
