import { provideZonelessChangeDetection } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';

import {
  FORGOT_PASSWORD_COOLDOWN_SECONDS,
  FORGOT_PASSWORD_NEUTRAL_MESSAGE,
  ForgotPassword,
} from './forgot-password';
import { ForgotPasswordService } from './forgot-password-service';

describe('ForgotPassword', () => {
  let fixture: ComponentFixture<ForgotPassword>;
  let component: ForgotPassword;
  let service: jasmine.SpyObj<ForgotPasswordService>;

  beforeEach(async () => {
    jasmine.clock().install();
    service = jasmine.createSpyObj('ForgotPasswordService', ['requestReset']);
    await TestBed.configureTestingModule({
      imports: [ForgotPassword],
      providers: [
        provideZonelessChangeDetection(),
        provideRouter([]),
        { provide: ForgotPasswordService, useValue: service },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(ForgotPassword);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    fixture.destroy();
    jasmine.clock().uninstall();
  });

  const button = () => fixture.nativeElement.querySelector('button[type="submit"]') as HTMLButtonElement;
  const text = () => fixture.nativeElement.textContent as string;

  function enter(email: string) {
    component.form.setValue({ email });
    fixture.detectChanges();
  }

  it('blocks an empty or malformed email without calling the server', () => {
    enter('');
    expect(button().disabled).toBeTrue();
    enter('not-an-email');
    expect(button().disabled).toBeTrue();
    component.onSubmit();
    expect(service.requestReset).not.toHaveBeenCalled();
  });

  it('enables the button for a valid email', () => {
    enter('user@example.com');
    expect(button().disabled).toBeFalse();
  });

  it('shows the neutral confirmation after a successful request', () => {
    service.requestReset.and.returnValue(of({ message: 'ok' }));
    enter('user@example.com');
    component.onSubmit();
    fixture.detectChanges();

    expect(service.requestReset).toHaveBeenCalledOnceWith('user@example.com');
    expect(component.submitted()).toBeTrue();
    expect(text()).toContain(FORGOT_PASSWORD_NEUTRAL_MESSAGE);
    expect(text()).toContain('expires in 30 minutes');
  });

  it('shows the same neutral confirmation for server errors, so nothing about the account is revealed', () => {
    for (const status of [404, 429, 500, 503]) {
      service.requestReset.and.returnValue(throwError(() => new HttpErrorResponse({ status })));
      const f = TestBed.createComponent(ForgotPassword);
      f.componentInstance.form.setValue({ email: 'user@example.com' });
      f.componentInstance.onSubmit();
      f.detectChanges();
      expect(f.nativeElement.textContent).toContain(FORGOT_PASSWORD_NEUTRAL_MESSAGE, `status ${status}`);
      f.destroy();
    }
  });

  it('on a network failure shows a connection error, not the confirmation (nothing was sent)', () => {
    service.requestReset.and.returnValue(throwError(() => new HttpErrorResponse({ status: 0 })));
    enter('user@example.com');
    component.onSubmit();
    fixture.detectChanges();

    expect(component.submitted()).toBeFalse();
    expect(text()).not.toContain(FORGOT_PASSWORD_NEUTRAL_MESSAGE);
    expect(text()).toContain('could not reach the server');
    // The user can try again right away.
    expect(component.cooldown()).toBe(0);
  });

  it('on a 400 asks for a valid address instead of confirming', () => {
    service.requestReset.and.returnValue(throwError(() => new HttpErrorResponse({ status: 400 })));
    enter('user@example.com');
    component.onSubmit();
    fixture.detectChanges();
    expect(component.submitted()).toBeFalse();
    expect(text()).toContain('valid email address');
  });

  it('disables the button while the request is in flight', () => {
    // A request that never completes.
    service.requestReset.and.returnValue(new (class { subscribe() { return { unsubscribe() {} }; } })() as never);
    enter('user@example.com');
    component.onSubmit();
    fixture.detectChanges();
    expect(component.submitting()).toBeTrue();
    expect(button().disabled).toBeTrue();
    // A second click while in flight is ignored.
    component.onSubmit();
    expect(service.requestReset).toHaveBeenCalledTimes(1);
  });

  it('applies a cooldown after a request, then allows another', () => {
    service.requestReset.and.returnValue(of({ message: 'ok' }));
    enter('user@example.com');
    component.onSubmit();
    fixture.detectChanges();

    expect(component.cooldown()).toBe(FORGOT_PASSWORD_COOLDOWN_SECONDS);
    expect(button().disabled).toBeTrue();
    component.onSubmit(); // ignored during the cooldown
    expect(service.requestReset).toHaveBeenCalledTimes(1);

    jasmine.clock().tick(FORGOT_PASSWORD_COOLDOWN_SECONDS * 1000);
    fixture.detectChanges();
    expect(component.cooldown()).toBe(0);
    expect(button().disabled).toBeFalse();

    component.onSubmit();
    expect(service.requestReset).toHaveBeenCalledTimes(2);
  });

  it('has a way back to the sign in page', () => {
    expect(fixture.nativeElement.querySelector('a[href="/login"]')).toBeTruthy();
  });
});
