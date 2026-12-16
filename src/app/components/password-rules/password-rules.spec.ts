import { provideZonelessChangeDetection } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { PasswordRules } from './password-rules';

describe('PasswordRules', () => {
  let fixture: ComponentFixture<PasswordRules>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PasswordRules],
      providers: [provideZonelessChangeDetection()],
    }).compileComponents();
    fixture = TestBed.createComponent(PasswordRules);
  });

  function satisfiedLabels(): string[] {
    return Array.from(fixture.nativeElement.querySelectorAll('.rule.satisfied') as NodeListOf<HTMLElement>)
      .map(e => e.textContent!.replace(/\s+/g, ' ').trim());
  }

  it('shows all four rules', () => {
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('.rule').length).toBe(4);
  });

  it('marks every rule satisfied when there are no errors', () => {
    fixture.componentRef.setInput('errors', null);
    fixture.detectChanges();
    expect(satisfiedLabels().length).toBe(4);
  });

  it('marks only the failing rules as unsatisfied', () => {
    fixture.componentRef.setInput('errors', { uppercase: true, special: true });
    fixture.detectChanges();
    const ok = satisfiedLabels();
    expect(ok.length).toBe(2);
    expect(ok.some(t => t.includes('At least 8 characters'))).toBeTrue();
    expect(ok.some(t => t.includes('At least 1 number'))).toBeTrue();
  });
});
