import {provideZonelessChangeDetection} from '@angular/core';
import {ComponentFixture, TestBed} from '@angular/core/testing';
import {provideHttpClient} from '@angular/common/http';
import {HttpTestingController, provideHttpClientTesting} from '@angular/common/http/testing';

import {DnsSection, parseNames} from './dns-section';
import {LoginService, Role} from '../../../services/login-service';
import {environment} from '../../../../environments/environment';

const api = environment.apiBaseUrl;

const zones = [
    {id: 'z1', zone: 'example.com', method: 'credential', credential_name: 'Main Cloudflare', provider_type: 'cloudflare',
        covers: ['example.com', '*.example.com', 'subdomains of example.com']},
    {id: 'd1', zone: 'denr.gov.ph', method: 'delegation', covers: ['denr.gov.ph', '*.denr.gov.ph', 'subdomains of denr.gov.ph'],
        delegation_target: 'acme.certs.solutions'},
];
const credentials = [
    {id: 'c1', name: 'Main Cloudflare', provider_type: 'cloudflare', zone_count: 1, created_at: '2026-01-01T00:00:00Z'},
];
const delegations = [
    {id: 'd1', zone: 'denr.gov.ph', created_at: '2026-02-01T00:00:00Z', enabled: true,
        records: [{name: 'denr.gov.ph', record: '_acme-challenge.denr.gov.ph', target: 'denr-gov-ph.acme.certs.solutions'}]},
];
const types = [{type: 'cloudflare', label: 'Cloudflare', client_self_service: true, least_privilege: '', fields: []}];

describe('DnsSection', () => {
    let fixture: ComponentFixture<DnsSection>;
    let http: HttpTestingController;

    function signInAs(role: Role) {
        localStorage.clear();
        TestBed.configureTestingModule({
            imports: [DnsSection],
            providers: [provideZonelessChangeDetection(), provideHttpClient(), provideHttpClientTesting()],
        });
        TestBed.inject(LoginService).loginSuccess('a.b.c', {
            user_id: 1, name: 'Ana Cruz', email: 'ana@x.com', client_id: 3, client_name: 'Acme', role,
        });
        http = TestBed.inject(HttpTestingController);
        fixture = TestBed.createComponent(DnsSection);
    }

    async function load(data: {z?: unknown[]; c?: unknown[]; d?: unknown[]} = {}) {
        fixture.detectChanges();
        http.expectOne(`${api}/dns/zones`).flush(data.z ?? zones);
        http.expectOne(`${api}/dns/credentials`).flush(data.c ?? credentials);
        http.expectOne(`${api}/dns/delegations`).flush(data.d ?? delegations);
        http.expectOne(`${api}/dns/types`).flush(types);
        // The non-admin notice asks for the admins as well.
        http.match(`${api}/admins`).forEach(r => r.flush([{name: 'Boss Person', email: 'boss@x.com'}]));
        fixture.detectChanges();
        await fixture.whenStable();
    }

    afterEach(() => localStorage.clear());

    const text = () => (fixture.nativeElement as HTMLElement).textContent ?? '';

    describe('as a non-admin', () => {
        beforeEach(() => signInAs('user'));

        it('shows the zones, the credential names and the records to publish', async () => {
            await load();
            expect(text()).toContain('example.com');
            expect(text()).toContain('Main Cloudflare');
            expect(text()).toContain('Cloudflare');
            expect(text()).toContain('CNAME delegation');
            expect(text()).toContain('_acme-challenge.denr.gov.ph');
            expect(text()).toContain('denr-gov-ph.acme.certs.solutions');
            expect(text()).toContain('*.example.com');
        });

        it('says who to ask and offers no way to change anything', async () => {
            await load();
            expect(text()).toContain('Only administrators can change DNS settings');
            expect(text()).toContain('Boss Person');
            const labels = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('button'))
                .map(b => (b.textContent ?? '').trim());
            // "Check now" and "Copy" only read or copy; there is no add, edit, replace or remove.
            for (const l of labels) {
                expect(l).not.toMatch(/add|edit|replace|remove|delete|release/i);
            }
            expect(text()).not.toContain('made by Certs.Solutions for now');
        });

        it('lets a non-admin run the read-only check, and shows when a record is missing', async () => {
            await load();
            const check = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('button'))
                .find(b => (b.textContent ?? '').includes('Check wildcard record'))!;
            check.click();
            const req = http.expectOne(`${api}/dns/delegations/check`);
            expect(req.request.method).toBe('POST');
            expect(req.request.body).toEqual({zone: 'denr.gov.ph', names: []});
            req.flush([{name: 'denr.gov.ph', record: '_acme-challenge.denr.gov.ph', target: 'denr-gov-ph.acme.certs.solutions',
                ok: false, detail: 'no CNAME found. Publish: _acme-challenge.denr.gov.ph CNAME denr-gov-ph.acme.certs.solutions'}]);
            fixture.detectChanges();
            await fixture.whenStable();
            // A missing zone record is information, not a failure: it is only needed for a wildcard or the bare domain.
            expect(text()).toContain('Not published');
            expect(text()).toContain('only request certificates for');
            expect(text()).toContain('no CNAME found');
            expect((fixture.nativeElement as HTMLElement).querySelector('.zone-record .result.bad')).toBeNull();
        });

        it('explains that the zone record is optional and is for wildcards', async () => {
            await load();
            expect(text()).toContain('Bare domain and wildcard (optional)');
            expect(text()).toContain('do not need this for individual servers');
            expect(text()).toContain('*.denr.gov.ph');
        });

        it('confirms a record that is in place', async () => {
            await load();
            (Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('button'))
                .find(b => (b.textContent ?? '').includes('Check wildcard record'))!).click();
            http.expectOne(`${api}/dns/delegations/check`).flush([{name: 'denr.gov.ph', record: 'r', target: 't', ok: true, detail: 'in place'}]);
            fixture.detectChanges();
            await fixture.whenStable();
            expect(text()).toContain('In place.');
        });

        function typeName(value: string) {
            const input = (fixture.nativeElement as HTMLElement).querySelector('input.name-input') as HTMLInputElement;
            input.value = value;
            input.dispatchEvent(new Event('input'));
            fixture.detectChanges();
        }
        function clickCheckServer() {
            (Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('button'))
                .find(b => (b.textContent ?? '').includes('Check server'))!).click();
        }

        it('checks the record for a server name, not just the zone', async () => {
            await load();
            typeName('MesCoring.denr.gov.ph');
            clickCheckServer();
            const req = http.expectOne(`${api}/dns/delegations/check`);
            expect(req.request.body).toEqual({zone: 'denr.gov.ph', names: ['mescoring.denr.gov.ph']});
            req.flush([{name: 'mescoring.denr.gov.ph', record: '_acme-challenge.mescoring.denr.gov.ph',
                target: 'mescoring-denr-gov-ph.acme.certs.solutions', ok: true, detail: 'in place'}]);
            fixture.detectChanges();
            await fixture.whenStable();
            expect(text()).toContain('_acme-challenge.mescoring.denr.gov.ph');
            expect(text()).toContain('mescoring-denr-gov-ph.acme.certs.solutions');
            expect(text()).toContain('In place.');
        });

        it('shows what to publish for a server whose record is missing', async () => {
            await load();
            typeName('mescoring.denr.gov.ph');
            clickCheckServer();
            http.expectOne(`${api}/dns/delegations/check`).flush([{name: 'mescoring.denr.gov.ph',
                record: '_acme-challenge.mescoring.denr.gov.ph', target: 'mescoring-denr-gov-ph.acme.certs.solutions',
                ok: false, detail: 'no CNAME found. Publish: _acme-challenge.mescoring.denr.gov.ph CNAME mescoring-denr-gov-ph.acme.certs.solutions'}]);
            fixture.detectChanges();
            await fixture.whenStable();
            expect(text()).toContain('no CNAME found');
        });

        it('refuses a name outside the zone, and an empty box, without calling the server', async () => {
            await load();
            typeName('other.example.org');
            clickCheckServer();
            fixture.detectChanges();
            expect(text()).toContain('is not inside denr.gov.ph');
            typeName('   ');
            clickCheckServer();
            fixture.detectChanges();
            expect(text()).toContain('Enter a server name');
            http.expectNone(`${api}/dns/delegations/check`);
        });

        it('does not treat a lookalike suffix as inside the zone', async () => {
            await load();
            typeName('evildenr.gov.ph');
            clickCheckServer();
            fixture.detectChanges();
            expect(text()).toContain('is not inside denr.gov.ph');
            http.expectNone(`${api}/dns/delegations/check`);
        });

        it('parses several names, drops duplicates and trailing dots', () => {
            expect(parseNames('A.denr.gov.ph, b.denr.gov.ph.\n a.denr.gov.ph;;')).toEqual(['a.denr.gov.ph', 'b.denr.gov.ph']);
            expect(parseNames('  ')).toEqual([]);
        });

        it('explains that nothing is set up, and that it is not their job', async () => {
            await load({z: [], c: [], d: []});
            expect(text()).toContain('No DNS zones are set up yet');
            expect(text()).toContain('not something you need to set up');
        });
    });

    describe('as an admin', () => {
        beforeEach(() => signInAs('admin'));

        it('sees the same data, no "ask an administrator" notice, and who changes DNS today', async () => {
            await load();
            expect(text()).toContain('Main Cloudflare');
            expect(text()).not.toContain('Only administrators can change');
            expect(text()).toContain('made by Certs.Solutions for now');
            http.expectNone(`${api}/admins`);
        });

        it('is told what to do first when nothing is set up', async () => {
            await load({z: [], c: [], d: []});
            expect(text()).toContain('Certs.Solutions sets up DNS-01 for you');
        });
    });

    it('never renders a stored secret, even if the server wrongly sent one', async () => {
        signInAs('admin');
        await load({
            c: [{id: 'c1', name: 'Main', provider_type: 'cloudflare', zone_count: 1, created_at: '2026-01-01T00:00:00Z',
                config: 'SECRET-MARKER', api_token: 'SECRET-MARKER'}],
        });
        expect(text()).not.toContain('SECRET-MARKER');
    });

    it('shows the server message when loading fails, with a way to retry', async () => {
        signInAs('user');
        fixture.detectChanges();
        http.expectOne(`${api}/dns/zones`).flush({message: 'boom'}, {status: 500, statusText: 'Server Error'});
        http.expectOne(`${api}/dns/credentials`).flush([]);
        http.expectOne(`${api}/dns/delegations`).flush([]);
        http.expectOne(`${api}/dns/types`).flush([]);
        http.match(`${api}/admins`).forEach(r => r.flush([]));
        fixture.detectChanges();
        await fixture.whenStable();
        expect(text()).toContain('boom');
        expect(text()).toContain('Try again');
    });
});
