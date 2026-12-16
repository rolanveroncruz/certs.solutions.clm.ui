import { provideZonelessChangeDetection } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter, Router } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { of, throwError } from 'rxjs';

import { ChangePassword, passwordStrengthValidator } from './change-password';
import { ChangePasswordService } from './change-password-service';
import { FormControl } from '@angular/forms';

describe('ChangePassword', () => {
  let fixture: ComponentFixture<ChangePassword>;
  let component: ChangePassword;
  let service: jasmine.SpyObj<ChangePasswordService>;

  async function setup(token: string | null) {
    service = jasmine.createSpyObj('ChangePasswordService', ['validateToken', 'changePassword']);
    await TestBed.configureTestingModule({
      imports: [ChangePassword],
      providers: [
        provideZonelessChangeDetection(),
        provideRouter([]),
        { provide: ChangePasswordService, useValue: service },
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap(token ? { req_uuid: token } : {}) } } },
      ],
    }).compileComponents();
  }

  function create() {
    fixture = TestBed.createComponent(ChangePassword);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }

  function fill(password: string, confirm = password) {
    component.passwordForm.setValue({ password, confirmPassword: confirm });
    fixture.detectChanges();
  }

  it('shows the form for a valid link', async () => {
    await setup('tok');
    service.validateToken.and.returnValue(of({ valid: true, message: 'Token valid' }));
    create();
    expect(component.uuidIsValid()).toBeTrue();
    expect(fixture.nativeElement.querySelector('form')).toBeTruthy();
  });

  it('shows the neutral message and a "Request a new link" action for an invalid link', async () => {
    await setup('tok');
    service.validateToken.and.returnValue(of({ valid: false, message: 'This link is invalid or has expired.' }));
    create();
    const text = fixture.nativeElement.textContent as string;
    expect(component.uuidIsValid()).toBeFalse();
    expect(text).toContain('This link is invalid or has expired.');
    const link = fixture.nativeElement.querySelector('a[href="/forgot-password"]');
    expect(link).toBeTruthy();
  });

  it('does not call the server and offers a new link when the route has no token', async () => {
    await setup(null);
    create();
    expect(service.validateToken).not.toHaveBeenCalled();
    expect(component.linkIsUnusable()).toBeTrue();
  });

  it('never writes the token to the console', async () => {
    await setup('super-secret-token');
    service.validateToken.and.returnValue(of({ valid: true, message: '' }));
    const log = spyOn(console, 'log');
    const err = spyOn(console, 'error');
    create();
    fill('Abcdef1!');
    service.changePassword.and.returnValue(of({}));
    component.onSubmit();
    const printed = JSON.stringify([...log.calls.allArgs(), ...err.calls.allArgs()]);
    expect(printed).not.toContain('super-secret-token');
  });

  it('keeps Save disabled until the rules and the match validator pass', async () => {
    await setup('tok');
    service.validateToken.and.returnValue(of({ valid: true, message: '' }));
    create();
    const button = () => fixture.nativeElement.querySelector('button[type="submit"]') as HTMLButtonElement;

    fill('weak');
    expect(button().disabled).toBeTrue();
    fill('Abcdef1!', 'Different1!');
    expect(button().disabled).toBeTrue();
    fill('Abcdef1!');
    expect(button().disabled).toBeFalse();
  });

  it('on success shows a "Go to sign in" action that navigates to /login', async () => {
    await setup('tok');
    service.validateToken.and.returnValue(of({ valid: true, message: '' }));
    create();
    const router = TestBed.inject(Router);
    const navigate = spyOn(router, 'navigate').and.resolveTo(true);
    service.changePassword.and.returnValue(of({ message: 'Password updated successfully' }));
    fill('Abcdef1!');
    component.onSubmit();
    fixture.detectChanges();

    expect(component.passwordChanged()).toBeTrue();
    const button = Array.from(fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>)
      .find(b => b.textContent?.includes('Go to sign in'));
    expect(button).toBeTruthy();
    button!.click();
    expect(navigate).toHaveBeenCalledWith(['/login'], {state: {notice: 'Password changed. Please sign in with your new password.'}});
  });

  it('keeps the form and lists the rules when the server rejects the password (400 with rules)', async () => {
    await setup('tok');
    service.validateToken.and.returnValue(of({ valid: true, message: '' }));
    create();
    service.changePassword.and.returnValue(throwError(() => new HttpErrorResponse({
      status: 400,
      error: { message: 'Password does not meet the requirements', rules: ['Password must contain at least one number'] },
    })));
    fill('Abcdef1!');
    component.onSubmit();
    fixture.detectChanges();

    expect(component.uuidIsValid()).toBeTrue();
    expect(component.serverRules()).toEqual(['Password must contain at least one number']);
    expect(fixture.nativeElement.textContent).toContain('Password must contain at least one number');
  });

  it('treats a 400 without rules as an unusable link', async () => {
    await setup('tok');
    service.validateToken.and.returnValue(of({ valid: true, message: '' }));
    create();
    service.changePassword.and.returnValue(throwError(() => new HttpErrorResponse({
      status: 400,
      error: { valid: false, message: 'This link is invalid or has expired.' },
    })));
    fill('Abcdef1!');
    component.onSubmit();
    fixture.detectChanges();

    expect(component.uuidIsValid()).toBeFalse();
    expect(component.linkIsUnusable()).toBeTrue();
  });

  it('shows a generic error for a server failure and keeps the form', async () => {
    await setup('tok');
    service.validateToken.and.returnValue(of({ valid: true, message: '' }));
    create();
    service.changePassword.and.returnValue(throwError(() => new HttpErrorResponse({ status: 500 })));
    fill('Abcdef1!');
    component.onSubmit();

    expect(component.uuidIsValid()).toBeTrue();
    expect(component.submitError()).toContain('error occurred');
  });
});

describe('passwordStrengthValidator', () => {
  const run = (v: string) => passwordStrengthValidator(new FormControl(v));

  it('accepts a password meeting every rule', () => expect(run('Abcdef1!')).toBeNull());
  it('reports each failing rule', () => {
    expect(run('abc')).toEqual({ minLength: true, uppercase: true, number: true, special: true });
    expect(run('Abcdefg1')).toEqual({ special: true });
  });
});
