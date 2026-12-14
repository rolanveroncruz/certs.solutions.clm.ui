import {provideZonelessChangeDetection} from '@angular/core';
import {ComponentFixture, TestBed} from '@angular/core/testing';
import {provideHttpClient} from '@angular/common/http';
import {HttpTestingController, provideHttpClientTesting} from '@angular/common/http/testing';

import {SubscriberInfoComponent} from './subscriber-info-component';
import {environment} from '../../../environments/environment';

describe('SubscriberInfoComponent', () => {
    let fixture: ComponentFixture<SubscriberInfoComponent>;
    let http: HttpTestingController;

    beforeEach(async () => {
        localStorage.clear();
        await TestBed.configureTestingModule({
            imports: [SubscriberInfoComponent],
            providers: [provideZonelessChangeDetection(), provideHttpClient(), provideHttpClientTesting()],
        }).compileComponents();

        fixture = TestBed.createComponent(SubscriberInfoComponent);
        http = TestBed.inject(HttpTestingController);
    });

    it('loads and shows the subscriber, with the partner resolved', async () => {
        fixture.detectChanges();
        http.expectOne(`${environment.apiBaseUrl}/client`).flush({
            id: 1, name: 'Acme Corp', account_number: '1234-5678-9abc', account_type: 'production',
            status: 'active', enabled: true, email_address: 'ops@acme.test', office_phone: null,
            address: {address: '1 Main St', address_line_2: null, city: 'Manila', state_province: null, postal: '1000', country: 'PH'},
            start_date: '2026-01-01T00:00:00Z', end_date: '2027-01-01T00:00:00Z', actual_start_date: null,
            created_at: '2026-01-01T00:00:00Z', max_agents: 50, max_domains: null,
            usage: {agent_count: 2, domain_count: 3, user_count: 1},
            partner: {id: 'p1', short_name: 'Certs', long_name: 'Certs Solutions, OPC'},
            business_info: null,
        });
        await fixture.whenStable();
        fixture.detectChanges();

        const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
        expect(text).toContain('Acme Corp');
        expect(text).toContain('1234-5678-9abc');
        expect(text).toContain('ops@acme.test');
        expect(text).toContain('Certs Solutions, OPC');
        expect(text).toContain('2 / 50');
        expect(text).toContain('Manila, 1000');
        expect(text).not.toContain('Business information');
    });

    it('shows an error with a retry when loading fails', async () => {
        fixture.detectChanges();
        http.expectOne(`${environment.apiBaseUrl}/client`).flush('x', {status: 500, statusText: 'Server Error'});
        await fixture.whenStable();
        fixture.detectChanges();

        const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
        expect(text).toContain('Could not load subscriber information.');
        expect(text).toContain('Try again');
    });
});
