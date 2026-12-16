import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';

import { ForgotPasswordService } from './forgot-password-service';
import { environment } from '../../../environments/environment';

describe('ForgotPasswordService', () => {
  let service: ForgotPasswordService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideZonelessChangeDetection(), provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(ForgotPasswordService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('POSTs the trimmed email to /auth/forgot-password with no Authorization header', () => {
    service.requestReset('  user@example.com ').subscribe();
    const req = http.expectOne(`${environment.apiBaseUrl}/auth/forgot-password`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ email: 'user@example.com' });
    expect(req.request.headers.has('Authorization')).toBeFalse();
    req.flush({ message: 'ok' }, { status: 202, statusText: 'Accepted' });
  });
});
