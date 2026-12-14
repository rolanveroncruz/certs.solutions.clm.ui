import { TestBed } from '@angular/core/testing';
import { provideZonelessChangeDetection } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';

import { CertsService } from './certs-service';
import { environment } from '../../environments/environment';

describe('CertsService', () => {
  let service: CertsService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        provideHttpClient(),
        provideHttpClientTesting(),
      ]
    });
    service = TestBed.inject(CertsService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('should POST the certificate and agent ids to /certs/reissue with the bearer token', () => {
    let response: unknown;
    service.reissueCert({ certificate_id: 'cert-1', agent_id: 'agent-1' })
      .subscribe(r => response = r);

    const req = httpMock.expectOne(`${environment.apiBaseUrl}/certs/reissue`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ certificate_id: 'cert-1', agent_id: 'agent-1' });
    expect(req.request.headers.has('Authorization')).toBeTrue();

    req.flush({ status: 'queued', message: 'ok', command_id: 'cmd-1' });
    expect(response).toEqual({ status: 'queued', message: 'ok', command_id: 'cmd-1' });
  });
});
