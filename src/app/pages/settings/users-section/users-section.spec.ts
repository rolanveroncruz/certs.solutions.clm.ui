import {provideZonelessChangeDetection} from '@angular/core';
import {ComponentFixture, TestBed} from '@angular/core/testing';
import {provideHttpClient} from '@angular/common/http';
import {HttpTestingController, provideHttpClientTesting} from '@angular/common/http/testing';

import {UsersSection} from './users-section';
import {LoginService, Role} from '../../../services/login-service';
import {environment} from '../../../../environments/environment';

const api = environment.apiBaseUrl;

describe('UsersSection', () => {
    let fixture: ComponentFixture<UsersSection>;
    let http: HttpTestingController;

    function signInAs(role: Role) {
        localStorage.clear();
        TestBed.configureTestingModule({
            imports: [UsersSection],
            providers: [provideZonelessChangeDetection(), provideHttpClient(), provideHttpClientTesting()],
        });
        TestBed.inject(LoginService).loginSuccess('a.b.c', {
            user_id: 1, name: 'Ana Cruz', email: 'ana@x.com', client_id: 3, client_name: 'Acme', role,
        });
        http = TestBed.inject(HttpTestingController);
        fixture = TestBed.createComponent(UsersSection);
    }

    afterEach(() => localStorage.clear());

    const text = () => (fixture.nativeElement as HTMLElement).textContent ?? '';

    describe('as a non-admin', () => {
        beforeEach(async () => {
            signInAs('user');
            fixture.detectChanges();
            await fixture.whenStable();
        });

        it('asks only for the admins, never for the user list', async () => {
            // /admins is requested (by the section and the notice share one cached signal, so allow either count).
            const admins = http.match(`${api}/admins`);
            expect(admins.length).toBeGreaterThan(0);
            admins.forEach(r => r.flush([{name: 'Boss Person', email: 'boss@x.com'}]));
            http.expectNone(`${api}/users`);
            fixture.detectChanges();
            await fixture.whenStable();
            expect(text()).toContain('Boss Person');
            expect(text()).toContain('boss@x.com');
        });

        it('shows no action buttons', async () => {
            http.match(`${api}/admins`).forEach(r => r.flush([{name: 'Boss Person', email: 'boss@x.com'}]));
            fixture.detectChanges();
            await fixture.whenStable();
            const el = fixture.nativeElement as HTMLElement;
            expect(text()).toContain('Only administrators can change');
            expect(text()).not.toContain('Add user');
            expect(el.querySelector('button')).toBeNull();
        });
    });

    describe('as an admin', () => {
        beforeEach(async () => {
            signInAs('admin');
            fixture.detectChanges();
            await fixture.whenStable();
        });

        it('lists the users with their roles and offers the actions', async () => {
            http.expectOne(`${api}/users`).flush([
                {id: 1, email: 'ana@x.com', first_name: 'Ana', last_name: 'Cruz', role: 'admin', active: true, created_at: '2026-01-01T00:00:00Z'},
                {id: 2, email: 'bo@x.com', first_name: 'Bo', role: 'user', active: false, created_at: '2026-02-01T00:00:00Z'},
            ]);
            fixture.detectChanges();
            await fixture.whenStable();

            expect(text()).toContain('Add user');
            expect(text()).toContain('bo@x.com');
            expect(text()).toContain('Administrator');
            expect(text()).toContain('Deactivated');
            expect(text()).toContain('(you)');
            expect(text()).not.toContain('Only administrators can change');
        });

        it('never asks for the admins line (it has the full list)', () => {
            http.expectOne(`${api}/users`).flush([]);
            http.expectNone(`${api}/admins`);
        });

        it('drops the admin controls after a demotion, without a new login', async () => {
            http.expectOne(`${api}/users`).flush([
                {id: 1, email: 'ana@x.com', first_name: 'Ana', role: 'admin', active: true, created_at: '2026-01-01T00:00:00Z'},
            ]);
            fixture.detectChanges();
            await fixture.whenStable();
            expect(text()).toContain('Add user');

            // Another admin demoted this user; the next /me answers with the new role.
            TestBed.inject(LoginService).refreshProfile().subscribe();
            http.expectOne(`${api}/me`).flush(
                {id: 1, email: 'ana@x.com', first_name: 'Ana', role: 'user', client_id: 3, client_name: 'Acme'});
            fixture.detectChanges();
            await fixture.whenStable();

            // The section now behaves as for a non-admin: it asks for the admins and shows no controls or user list.
            http.match(`${api}/admins`).forEach(r => r.flush([{name: 'Boss Person', email: 'boss@x.com'}]));
            fixture.detectChanges();
            await fixture.whenStable();
            expect(text()).not.toContain('Add user');
            expect(text()).not.toContain('ana@x.com ');
            expect((fixture.nativeElement as HTMLElement).querySelector('button')).toBeNull();
            expect(text()).toContain('Boss Person');
        });

        it('shows the server\'s message when the list cannot be loaded', async () => {
            http.expectOne(`${api}/users`).flush({message: 'boom'}, {status: 500, statusText: 'Server Error'});
            fixture.detectChanges();
            await fixture.whenStable();
            expect(text()).toContain('boom');
        });
    });
});
