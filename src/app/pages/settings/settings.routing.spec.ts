import {provideZonelessChangeDetection} from '@angular/core';
import {TestBed} from '@angular/core/testing';
import {provideHttpClient} from '@angular/common/http';
import {HttpTestingController, provideHttpClientTesting} from '@angular/common/http/testing';
import {provideRouter, Router} from '@angular/router';
import {RouterTestingHarness} from '@angular/router/testing';

import {routes} from '../../app.routes';
import {LoginService, Role} from '../../services/login-service';
import {authInterceptor} from '../../services/auth.interceptor';
import {withInterceptors} from '@angular/common/http';

function configure(role: Role | null) {
    localStorage.clear();
    TestBed.configureTestingModule({
        providers: [
            provideZonelessChangeDetection(),
            provideRouter(routes),
            provideHttpClient(withInterceptors([authInterceptor])),
            provideHttpClientTesting(),
        ],
    });
    if (role) {
        TestBed.inject(LoginService).loginSuccess('a.b.c', {
            user_id: 1, name: 'Ana Cruz', email: 'ana@x.com', client_id: 3, client_name: 'Acme', role,
        });
    }
}

describe('Settings routes', () => {
    afterEach(() => {
        TestBed.inject(HttpTestingController).match(() => true); // drop background loads
        localStorage.clear();
    });

    it('sends a signed-out visitor to the login page', async () => {
        configure(null);
        await TestBed.inject(Router).navigateByUrl('/main/settings/users');
        expect(TestBed.inject(Router).url).toBe('/login');
    });

    it('redirects the old subscriber-info address to Settings > Account', async () => {
        configure('user');
        await TestBed.inject(Router).navigateByUrl('/main/subscriber-info');
        expect(TestBed.inject(Router).url).toBe('/main/settings/account');
    });

    it('opens the first section for /main/settings', async () => {
        configure('user');
        await TestBed.inject(Router).navigateByUrl('/main/settings');
        expect(TestBed.inject(Router).url).toBe('/main/settings/account');
    });

    for (const role of ['user', 'admin'] as Role[]) {
        it(`lets a ${role} open every section`, async () => {
            configure(role);
            for (const section of ['account', 'users', 'certificate-access', 'dns']) {
                await TestBed.inject(Router).navigateByUrl(`/main/settings/${section}`);
                expect(TestBed.inject(Router).url).toBe(`/main/settings/${section}`);
            }
        });
    }

    it('lists all four sections and the four-entry main menu', async () => {
        configure('user');
        const harness = await RouterTestingHarness.create('/main/settings/dns');
        const html = (harness.routeNativeElement as HTMLElement).ownerDocument.body.textContent ?? '';
        for (const label of ['Dashboard', 'Discoveries', 'Agents', 'Settings', 'Account', 'Users', 'Certificate access', 'DNS-01']) {
            expect(html).withContext(label).toContain(label);
        }
        expect(html).not.toContain('Subscriber Info');
    });
});
