import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideZonelessChangeDetection } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { AgentsComponent } from './agents-component';
import { AgentsService } from '../../services/agents-service';
import { CertsService } from '../../services/certs-service';
import { AgentCertificateRowFlat } from '../../services/agents.model';

describe('AgentsComponent', () => {
  let component: AgentsComponent;
  let fixture: ComponentFixture<AgentsComponent>;
  let agentsService: AgentsService;

  const mockRow: AgentCertificateRowFlat = {
    agentId: 'agent-1',
    agentIdentity: 'agent-one',
    hostname: 'host-1',
    isOnline: true,
    lastDiscoveryRequestedAt: '2026-11-01T09:00:00Z',
    lastDiscoveryCompletedAt: '2026-11-01T09:01:00Z',
    lastSuccessfulDiscoveryAt: '2026-11-01T09:01:00Z',
    lastDiscoveryStatus: 'success',
    mtlsCertIssuedAt: '2026-10-01T00:00:00Z',
    mtlsCertExpiresAt: '2027-10-01T00:00:00Z',
    mtlsCertDaysRemaining: 300,
    serviceId: 'svc-123',
    serviceName: 'Web Service',
    serviceStale: true,
    serviceStaleSince: '2026-11-01T10:00:00Z',
    domainId: 'dom-456',
    domainName: 'example.com',
    domainLastSeen: '2026-11-01T10:00:00Z',
    domainStale: true,
    domainStaleSince: '2026-11-01T10:00:00Z',
    deploymentId: 'dep-789',
    certPath: '/etc/ssl/cert.pem',
    Issuer: 'Let\'s Encrypt',
    certExpiry: '2026-12-01T10:00:00Z',
    certIsPresent: true,
    certIsManaged: true,
    certIsPubliclySeen: true,
    registryCertificateId: 'reg-cert-1',
    renewalConfigurationId: null,
    renewalConfigurationName: null,
    renewsDaysBeforeExpiry: 30,
    scheduledRenewalDate: null,
    providerId: 'prov-1',
    providerName: 'Provider 1',
    certStale: true,
    certStaleSince: '2026-11-01T10:00:00Z'
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AgentsComponent],
      providers: [
        provideZonelessChangeDetection(),
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([])
      ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(AgentsComponent);
    component = fixture.componentInstance;
    agentsService = TestBed.inject(AgentsService);
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should configure custom cell templates for service, domain, and issuer columns', () => {
    const serviceCol = component.columnDefs.find(c => c.key === 'serviceName');
    const domainCol = component.columnDefs.find(c => c.key === 'domainName');
    const issuerCol = component.columnDefs.find(c => c.key === 'Issuer');

    expect(serviceCol).toBeTruthy();
    expect(serviceCol?.customCellTemplate).toBe(component.ServiceCell);

    expect(domainCol).toBeTruthy();
    expect(domainCol?.customCellTemplate).toBe(component.DomainCell);

    expect(issuerCol).toBeTruthy();
    expect(issuerCol?.customCellTemplate).toBe(component.IssuerCell);
  });

  describe('Reissue action', () => {
    let certsService: CertsService;

    beforeEach(() => {
      certsService = TestBed.inject(CertsService);
    });

    const reissueButton = () =>
      component.columnDefs.find(c => c.key === 'actions')?.actionButtons?.find(b => b.id === 'reissue');

    it('should add a reissue action beside renew, request and manage', () => {
      const ids = component.columnDefs.find(c => c.key === 'actions')?.actionButtons?.map(b => b.id);
      expect(ids).toEqual(['renew', 'request', 'manage', 'reissue']);
      expect(reissueButton()?.customTemplate).toBe(component.ReissueBtn);
    });

    it('should show reissue only for managed rows that have a registry certificate', () => {
      const hidden = reissueButton()!.hidden!;
      expect(hidden({ ...mockRow })).toBeFalse();
      expect(hidden({ ...mockRow, certIsManaged: false })).toBeTrue();
      expect(hidden({ ...mockRow, registryCertificateId: null })).toBeTrue();
    });

    it('should honour the server can_reissue flag when it is present', () => {
      const hidden = reissueButton()!.hidden!;
      expect(hidden({ ...mockRow, canReissue: false })).toBeTrue();
      expect(hidden({ ...mockRow, canReissue: true })).toBeFalse();
      // null/undefined = server did not say (older server): fall back to showing it for managed certificates
      expect(hidden({ ...mockRow, canReissue: null })).toBeFalse();
    });

    it('should confirm, call the API with the row certificate and agent, and start the progress banner', () => {
      const confirmSpy = spyOn(window, 'confirm').and.returnValue(true);
      const reissueSpy = spyOn(certsService, 'reissueCert').and.returnValue(
        of({ status: 'queued', message: 'ok', command_id: 'cmd-1' })
      );
      const bannerSpy = spyOn(component, 'startRequestProgressBanner');

      component.reissueCertificate(mockRow);

      const prompt = confirmSpy.calls.mostRecent()?.args[0] as string;
      expect(prompt).toContain('example.com');
      expect(prompt.toLowerCase()).toContain('does not extend the validity');
      expect(reissueSpy).toHaveBeenCalledOnceWith({ certificate_id: 'reg-cert-1', agent_id: 'agent-1' });
      expect(bannerSpy).toHaveBeenCalledTimes(1);
    });

    it('should do nothing if the user cancels the confirmation', () => {
      spyOn(window, 'confirm').and.returnValue(false);
      const reissueSpy = spyOn(certsService, 'reissueCert');
      const bannerSpy = spyOn(component, 'startRequestProgressBanner');

      component.reissueCertificate(mockRow);

      expect(reissueSpy).not.toHaveBeenCalled();
      expect(bannerSpy).not.toHaveBeenCalled();
    });

    it('should not call the API when the row has no registry certificate', () => {
      const confirmSpy = spyOn(window, 'confirm').and.returnValue(true);
      const reissueSpy = spyOn(certsService, 'reissueCert');

      component.reissueCertificate({ ...mockRow, registryCertificateId: null });

      expect(confirmSpy).not.toHaveBeenCalled();
      expect(reissueSpy).not.toHaveBeenCalled();
    });

    it('should show the server error text and no banner when the API rejects the request', () => {
      spyOn(window, 'confirm').and.returnValue(true);
      spyOn(console, 'error');
      const alertSpy = spyOn(window, 'alert');
      const bannerSpy = spyOn(component, 'startRequestProgressBanner');
      spyOn(certsService, 'reissueCert').and.returnValue(
        throwError(() => ({ status: 409, error: 'Atlas credentials not configured\n' }))
      );

      component.reissueCertificate(mockRow);

      expect(alertSpy).toHaveBeenCalledWith('Atlas credentials not configured');
      expect(bannerSpy).not.toHaveBeenCalled();
    });

    it('should fall back to a generic message when the error has no body', () => {
      spyOn(window, 'confirm').and.returnValue(true);
      spyOn(console, 'error');
      const alertSpy = spyOn(window, 'alert');
      spyOn(certsService, 'reissueCert').and.returnValue(throwError(() => ({ status: 0, error: null })));

      component.reissueCertificate(mockRow);

      expect(alertSpy).toHaveBeenCalledWith('Failed to reissue certificate');
    });
  });

  describe('Stale Item Deletion with Cascade Confirmation Prompts', () => {
    it('should prompt confirmation warning about cascading domain and cert deletion when deleting stale service', () => {
      const confirmSpy = spyOn(window, 'confirm').and.returnValue(true);
      const deleteServiceSpy = spyOn(agentsService, 'deleteStaleService').and.returnValue(of(undefined));
      const loadAgentsSpy = spyOn(component, 'loadAgents');

      component.deleteStaleService(mockRow);

      expect(confirmSpy).toHaveBeenCalled();
      const promptText = confirmSpy.calls.mostRecent()?.args[0] as string;
      expect(promptText?.toLowerCase()).toContain('deleting a stale service will also delete stale domains and certificate deployments');
      expect(deleteServiceSpy).toHaveBeenCalledWith('svc-123');
      expect(loadAgentsSpy).toHaveBeenCalled();
    });

    it('should not call deleteStaleService if user cancels confirmation', () => {
      spyOn(window, 'confirm').and.returnValue(false);
      const deleteServiceSpy = spyOn(agentsService, 'deleteStaleService');

      component.deleteStaleService(mockRow);

      expect(deleteServiceSpy).not.toHaveBeenCalled();
    });

    it('should prompt confirmation warning about deleting associated certificate deployment when deleting stale domain', () => {
      const confirmSpy = spyOn(window, 'confirm').and.returnValue(true);
      const deleteDomainSpy = spyOn(agentsService, 'deleteStaleDomain').and.returnValue(of(undefined));
      const loadAgentsSpy = spyOn(component, 'loadAgents');

      component.deleteStaleDomain(mockRow);

      expect(confirmSpy).toHaveBeenCalled();
      const promptText = confirmSpy.calls.mostRecent()?.args[0] as string;
      expect(promptText?.toLowerCase()).toContain('deleting a stale domain will delete the associated certificate deployment');
      expect(deleteDomainSpy).toHaveBeenCalledWith('dom-456');
      expect(loadAgentsSpy).toHaveBeenCalled();
    });

    it('should not call deleteStaleDomain if user cancels confirmation', () => {
      spyOn(window, 'confirm').and.returnValue(false);
      const deleteDomainSpy = spyOn(agentsService, 'deleteStaleDomain');

      component.deleteStaleDomain(mockRow);

      expect(deleteDomainSpy).not.toHaveBeenCalled();
    });

    it('should prompt confirmation when deleting stale certificate deployment', () => {
      const confirmSpy = spyOn(window, 'confirm').and.returnValue(true);
      const deleteCertSpy = spyOn(agentsService, 'deleteStaleCertDeployment').and.returnValue(of(undefined));
      const loadAgentsSpy = spyOn(component, 'loadAgents');

      component.deleteStaleCertDeployment(mockRow);

      expect(confirmSpy).toHaveBeenCalled();
      expect(deleteCertSpy).toHaveBeenCalledWith('dep-789');
      expect(loadAgentsSpy).toHaveBeenCalled();
    });

    it('should not call deleteStaleCertDeployment if user cancels confirmation', () => {
      spyOn(window, 'confirm').and.returnValue(false);
      const deleteCertSpy = spyOn(agentsService, 'deleteStaleCertDeployment');

      component.deleteStaleCertDeployment(mockRow);

      expect(deleteCertSpy).not.toHaveBeenCalled();
    });
  });
});
