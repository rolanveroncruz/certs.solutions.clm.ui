import { provideZonelessChangeDetection } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { MatDialog } from '@angular/material/dialog';
import { MatMenuHarness } from '@angular/material/menu/testing';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';

import { MainComponent } from './main-component';
import { ChangeOwnPasswordDialog } from './change-own-password-dialog/change-own-password-dialog';

describe('MainComponent', () => {
  let component: MainComponent;
  let fixture: ComponentFixture<MainComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MainComponent],
      providers: [provideZonelessChangeDetection(), provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    fixture = TestBed.createComponent(MainComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('onChangePassword opens the change password dialog', () => {
    const open = spyOn(TestBed.inject(MatDialog), 'open');
    component.onChangePassword();
    expect(open).toHaveBeenCalled();
    expect(open.calls.mostRecent().args[0]).toBe(ChangeOwnPasswordDialog);
  });

  it('the user menu has a "Change password" item above Logout that opens the dialog', async () => {
    const open = spyOn(TestBed.inject(MatDialog), 'open');
    const loader = TestbedHarnessEnvironment.loader(fixture);
    const menu = await loader.getHarness(MatMenuHarness.with({ triggerIconName: 'account_circle' }));
    await menu.open();

    const items = await menu.getItems();
    const texts = await Promise.all(items.map(i => i.getText()));
    const change = texts.findIndex(t => t.includes('Change password'));
    const logout = texts.findIndex(t => t.includes('Logout'));
    expect(change).toBeGreaterThanOrEqual(0);
    expect(change).toBeLessThan(logout);

    await items[change].click();
    expect(open).toHaveBeenCalled();
    expect(open.calls.mostRecent().args[0]).toBe(ChangeOwnPasswordDialog);
  });
});
