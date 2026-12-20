import {provideZonelessChangeDetection} from '@angular/core';
import {TestBed} from '@angular/core/testing';
import {HttpClient, provideHttpClient, withInterceptors} from '@angular/common/http';
import {HttpTestingController, provideHttpClientTesting} from '@angular/common/http/testing';
import {Router} from '@angular/router';

import {authInterceptor} from './auth.interceptor';
import {LoginService} from './login-service';
import {environment} from '../../environments/environment';

describe('authInterceptor', () => {
    let http: HttpClient;
    let ctrl: HttpTestingController;
    let login: LoginService;
    let router: Router;

    beforeEach(() => {
        localStorage.clear();
        TestBed.configureTestingModule({
            providers: [
                provideZonelessChangeDetection(),
                provideHttpClient(withInterceptors([authInterceptor])),
                provideHttpClientTesting(),
            ],
        });
        login = TestBed.inject(LoginService);
        login.loginSuccess('a.b.c', {user_id: 1, name: 'Ana', email: 'a@x.com', client_id: 3, client_name: 'Acme', role: 'admin'});
        router = TestBed.inject(Router);
        spyOn(router, 'navigateByUrl').and.resolveTo(true);
        http = TestBed.inject(HttpClient);
        ctrl = TestBed.inject(HttpTestingController);
    });

    afterEach(() => {
        ctrl.verify();
        localStorage.clear();
    });

    it('adds the bearer token to API calls', () => {
        http.get(`${environment.apiBaseUrl}/users`).subscribe();
        const req = ctrl.expectOne(`${environment.apiBaseUrl}/users`);
        expect(req.request.headers.get('Authorization')).toBe('Bearer a.b.c');
        req.flush([]);
    });

    it('does not overwrite a header a service already set', () => {
        http.get(`${environment.apiBaseUrl}/users`, {headers: {Authorization: 'Bearer mine'}}).subscribe();
        const req = ctrl.expectOne(`${environment.apiBaseUrl}/users`);
        expect(req.request.headers.get('Authorization')).toBe('Bearer mine');
        req.flush([]);
    });

    it('does not send the token to other hosts', () => {
        http.get('https://example.org/x').subscribe();
        const req = ctrl.expectOne('https://example.org/x');
        expect(req.request.headers.has('Authorization')).toBeFalse();
        req.flush({});
    });

    it('does not send the token to the login endpoint', () => {
        http.post(`${environment.apiBaseUrl}/auth/login`, {}).subscribe({error: () => undefined});
        const req = ctrl.expectOne(`${environment.apiBaseUrl}/auth/login`);
        expect(req.request.headers.has('Authorization')).toBeFalse();
        req.flush({}, {status: 401, statusText: 'Unauthorized'});
        // A wrong password is not a session ending.
        expect(login.isLoggedIn()).toBeTrue();
        expect(router.navigateByUrl).not.toHaveBeenCalled();
    });

    it('signs the user out and goes to the login page on 401', () => {
        http.get(`${environment.apiBaseUrl}/client`).subscribe({error: () => undefined});
        ctrl.expectOne(`${environment.apiBaseUrl}/client`).flush('nope', {status: 401, statusText: 'Unauthorized'});
        expect(login.isLoggedIn()).toBeFalse();
        expect(login.isAdmin()).toBeFalse();
        expect(router.navigateByUrl).toHaveBeenCalledWith('/login', jasmine.anything());
    });

    it('re-reads the role on 403 and does not sign out', () => {
        http.post(`${environment.apiBaseUrl}/users`, {}).subscribe({error: () => undefined});
        ctrl.expectOne(`${environment.apiBaseUrl}/users`).flush('no', {status: 403, statusText: 'Forbidden'});
        expect(login.isLoggedIn()).toBeTrue();

        const me = ctrl.expectOne(`${environment.apiBaseUrl}/me`);
        me.flush({id: 1, email: 'a@x.com', first_name: 'Ana', role: 'user', client_id: 3, client_name: 'Acme'});
        expect(login.isAdmin()).toBeFalse();
    });

    it('does not loop when /me itself answers 403', () => {
        let failed = 0;
        http.get(`${environment.apiBaseUrl}/me`).subscribe({error: () => failed++});
        ctrl.expectOne(`${environment.apiBaseUrl}/me`).flush('no', {status: 403, statusText: 'Forbidden'});
        expect(failed).toBe(1);
        expect(ctrl.match(`${environment.apiBaseUrl}/me`).length).toBe(0); // no retry, no refresh request
        expect(login.isLoggedIn()).toBeTrue();
    });

    it('passes the error on to the caller so the screen can show its message', (done) => {
        http.post(`${environment.apiBaseUrl}/users`, {}).subscribe({
            error: err => {
                expect(err.status).toBe(409);
                done();
            },
        });
        ctrl.expectOne(`${environment.apiBaseUrl}/users`).flush({message: 'x'}, {status: 409, statusText: 'Conflict'});
    });
});
