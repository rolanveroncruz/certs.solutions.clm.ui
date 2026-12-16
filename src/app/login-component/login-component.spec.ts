import { provideZonelessChangeDetection } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { Router, provideRouter } from '@angular/router';

import { LoginComponent } from './login-component';
import { PASSWORD_CHANGED_NOTICE } from '../pages/main-component/change-own-password-dialog/change-own-password-dialog';

describe('LoginComponent', () => {
  let component: LoginComponent;
  let fixture: ComponentFixture<LoginComponent>;

  const providers = () => [
    provideZonelessChangeDetection(),
    provideRouter([{ path: 'forgot-password', component: LoginComponent }]),
    provideHttpClient(),
    provideHttpClientTesting(),
  ];

  async function create() {
    fixture = TestBed.createComponent(LoginComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }

  beforeEach(() => localStorage.clear());

  it('should create', async () => {
    await TestBed.configureTestingModule({ imports: [LoginComponent], providers: providers() }).compileComponents();
    await create();
    expect(component).toBeTruthy();
  });

  it('"Forgot password?" is a real link to /forgot-password (it used to be a dead link)', async () => {
    await TestBed.configureTestingModule({ imports: [LoginComponent], providers: providers() }).compileComponents();
    await create();

    const link = Array.from(fixture.nativeElement.querySelectorAll('a') as NodeListOf<HTMLAnchorElement>)
      .find(a => a.textContent?.includes('Forgot password?'));
    expect(link).toBeTruthy();
    expect(link!.getAttribute('href')).toBe('/forgot-password');
  });

  it('shows no notice on a normal visit', async () => {
    await TestBed.configureTestingModule({ imports: [LoginComponent], providers: providers() }).compileComponents();
    await create();
    expect(component.notice()).toBeNull();
    expect(fixture.nativeElement.querySelector('.login-notice')).toBeNull();
  });

  it('shows the notice passed through router navigation state after a password change', async () => {
    await TestBed.configureTestingModule({ imports: [LoginComponent], providers: providers() }).compileComponents();
    // The component reads the notice from the navigation in progress while it is being created.
    spyOn(TestBed.inject(Router), 'getCurrentNavigation').and.returnValue(
      { extras: { state: { notice: PASSWORD_CHANGED_NOTICE } } } as never);
    await create();

    expect(component.notice()).toBe(PASSWORD_CHANGED_NOTICE);
    expect(fixture.nativeElement.querySelector('.login-notice')?.textContent).toContain('Password changed');
  });
});
