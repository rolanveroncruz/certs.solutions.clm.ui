import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';

import { ChangePasswordService } from './change-password-service';
import { LoginService } from '../../services/login-service';
import { environment } from '../../../environments/environment';

describe('ChangePasswordService', () => {
  let service: ChangePasswordService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideZonelessChangeDetection(), provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(ChangePasswordService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('validateToken GETs /reset-token/{token} with no double slash and no Authorization header', () => {
    service.validateToken('abc-123').subscribe();
    const req = http.expectOne(`${environment.apiBaseUrl}/reset-token/abc-123`);
    expect(req.request.method).toBe('GET');
    expect(req.request.headers.has('Authorization')).toBeFalse();
    expect(req.request.url).not.toContain('//reset-token');
    req.flush({ valid: true, message: 'Token valid' });
  });

  it('changePassword PATCHes /users/{token}/cpwd with the new password (no double slash)', () => {
    service.changePassword('abc-123', 'NewPassw0rd!').subscribe();
    const req = http.expectOne(`${environment.apiBaseUrl}/users/abc-123/cpwd`);
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual({ new_password: 'NewPassw0rd!' });
    expect(req.request.headers.has('Authorization')).toBeFalse();
    // The regression this guards: `${apiUrl}/users/...` where apiUrl already ended in '/'.
    expect(req.request.url.replace(/^https?:\/\//, '')).not.toContain('//');
    req.flush({ message: 'Password updated successfully' });
  });

  it('changeOwnPassword POSTs /auth/change-password with both passwords and the Bearer token', () => {
    TestBed.inject(LoginService).token.set('header.payload.signature');
    service.changeOwnPassword('OldPassw0rd!', 'NewPassw0rd!').subscribe();
    const req = http.expectOne(`${environment.apiBaseUrl}/auth/change-password`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ current_password: 'OldPassw0rd!', new_password: 'NewPassw0rd!' });
    expect(req.request.headers.get('Authorization')).toBe('Bearer header.payload.signature');
    req.flush({ message: 'Password updated successfully' });
  });

  it('URL-encodes the token so it cannot alter the path', () => {
    service.validateToken('a/b?c').subscribe();
    const req = http.expectOne(`${environment.apiBaseUrl}/reset-token/a%2Fb%3Fc`);
    req.flush({ valid: false, message: '' });
  });
});
