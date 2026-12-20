import { provideZonelessChangeDetection } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { MatDialogRef } from '@angular/material/dialog';
import { provideRouter, Router } from '@angular/router';
import { of, throwError } from 'rxjs';

import { ChangeOwnPasswordDialog, PASSWORD_CHANGED_NOTICE } from './change-own-password-dialog';
import { ChangePasswordService } from '../../../components/change-password/change-password-service';
import { LoginService } from '../../../services/login-service';
import { ClientInfoService } from '../../../services/client-info-service';

describe('ChangeOwnPasswordDialog', () => {
  let fixture: ComponentFixture<ChangeOwnPasswordDialog>;
  let component: ChangeOwnPasswordDialog;
  let service: jasmine.SpyObj<ChangePasswordService>;
  let loginService: jasmine.SpyObj<LoginService>;
  let clientInfo: jasmine.SpyObj<ClientInfoService>;
  let dialogRef: jasmine.SpyObj<MatDialogRef<ChangeOwnPasswordDialog>>;
  let navigateByUrl: jasmine.Spy;

  beforeEach(async () => {
    service = jasmine.createSpyObj('ChangePasswordService', ['changeOwnPassword']);
    loginService = jasmine.createSpyObj('LoginService', ['logout']);
    clientInfo = jasmine.createSpyObj('ClientInfoService', ['clear']);
    dialogRef = jasmine.createSpyObj('MatDialogRef', ['close']);

    await TestBed.configureTestingModule({
      imports: [ChangeOwnPasswordDialog],
      providers: [
        provideZonelessChangeDetection(),
        provideRouter([]),
        { provide: ChangePasswordService, useValue: service },
        { provide: LoginService, useValue: loginService },
        { provide: ClientInfoService, useValue: clientInfo },
        { provide: MatDialogRef, useValue: dialogRef },
      ],
    }).compileComponents();

    navigateByUrl = spyOn(TestBed.inject(Router), 'navigateByUrl').and.resolveTo(true);
    fixture = TestBed.createComponent(ChangeOwnPasswordDialog);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  function fill(current: string, next: string, confirm = next) {
    component.form.setValue({ currentPassword: current, password: next, confirmPassword: confirm });
    fixture.detectChanges();
  }
  const submitButton = () =>
    fixture.nativeElement.querySelector('button[type="submit"]') as HTMLButtonElement;

  it('keeps the submit button disabled until the form is valid', () => {
    fill('', '');
    expect(submitButton().disabled).toBeTrue();
    fill('OldPassw0rd!', 'weak');
    expect(submitButton().disabled).toBeTrue();
    fill('OldPassw0rd!', 'NewPassw0rd!', 'Different1!');
    expect(submitButton().disabled).toBeTrue();
    fill('OldPassw0rd!', 'NewPassw0rd!');
    expect(submitButton().disabled).toBeFalse();
  });

  it('refuses a new password equal to the current one', () => {
    fill('SamePassw0rd!', 'SamePassw0rd!');
    expect(component.form.hasError('sameAsCurrent')).toBeTrue();
    expect(submitButton().disabled).toBeTrue();
    expect(fixture.nativeElement.textContent).toContain('must be different from the current one');
  });

  it('sends the current and new password', () => {
    service.changeOwnPassword.and.returnValue(of({ message: 'ok' }));
    fill('OldPassw0rd!', 'NewPassw0rd!');
    component.submit();
    expect(service.changeOwnPassword).toHaveBeenCalledOnceWith('OldPassw0rd!', 'NewPassw0rd!');
  });

  it('on success logs out, clears client info and goes to /login with the notice', () => {
    service.changeOwnPassword.and.returnValue(of({ message: 'ok' }));
    fill('OldPassw0rd!', 'NewPassw0rd!');
    component.submit();

    expect(dialogRef.close).toHaveBeenCalledWith(true);
    expect(loginService.logout).toHaveBeenCalled();
    expect(clientInfo.clear).toHaveBeenCalled();
    expect(navigateByUrl).toHaveBeenCalledWith('/login', { state: { notice: PASSWORD_CHANGED_NOTICE } });
  });

  it('maps 401 to the server message and stays open', () => {
    service.changeOwnPassword.and.returnValue(throwError(() =>
      new HttpErrorResponse({ status: 401, error: { message: 'Current password is incorrect' } })));
    fill('WrongPassw0rd!', 'NewPassw0rd!');
    component.submit();

    expect(component.errorMessage()).toBe('Current password is incorrect');
    expect(loginService.logout).not.toHaveBeenCalled();
    expect(dialogRef.close).not.toHaveBeenCalled();
    expect(navigateByUrl).not.toHaveBeenCalled();
  });

  it('maps 401 without a body to a clear message', () => {
    service.changeOwnPassword.and.returnValue(throwError(() => new HttpErrorResponse({ status: 401 })));
    fill('WrongPassw0rd!', 'NewPassw0rd!');
    component.submit();
    expect(component.errorMessage()).toBe('Current password is incorrect.');
  });

  it('maps 400 to the unmet rules returned by the server', () => {
    service.changeOwnPassword.and.returnValue(throwError(() => new HttpErrorResponse({
      status: 400,
      error: { message: 'Password does not meet the requirements', rules: ['Password must contain at least one number'] },
    })));
    fill('OldPassw0rd!', 'NewPassw0rd!');
    component.submit();
    fixture.detectChanges();

    expect(component.serverRules()).toEqual(['Password must contain at least one number']);
    expect(fixture.nativeElement.textContent).toContain('Password must contain at least one number');
    expect(loginService.logout).not.toHaveBeenCalled();
  });

  it('maps 429 to a try-again-later message', () => {
    service.changeOwnPassword.and.returnValue(throwError(() => new HttpErrorResponse({ status: 429 })));
    fill('OldPassw0rd!', 'NewPassw0rd!');
    component.submit();
    expect(component.errorMessage()).toBe('Too many attempts. Please try again later.');
  });

  it('shows a generic message for any other failure', () => {
    service.changeOwnPassword.and.returnValue(throwError(() => new HttpErrorResponse({ status: 500 })));
    fill('OldPassw0rd!', 'NewPassw0rd!');
    component.submit();
    expect(component.errorMessage()).toContain('An error occurred');
    expect(loginService.logout).not.toHaveBeenCalled();
  });

  it('does not submit an invalid form or submit twice while in flight', () => {
    fill('', '');
    component.submit();
    expect(service.changeOwnPassword).not.toHaveBeenCalled();

    service.changeOwnPassword.and.returnValue(of({ message: 'ok' }));
    fill('OldPassw0rd!', 'NewPassw0rd!');
    component.submitting.set(true);
    component.submit();
    expect(service.changeOwnPassword).not.toHaveBeenCalled();
  });

  it('Cancel closes the dialog without calling the server', () => {
    component.cancel();
    expect(dialogRef.close).toHaveBeenCalledWith(false);
    expect(service.changeOwnPassword).not.toHaveBeenCalled();
  });
});
