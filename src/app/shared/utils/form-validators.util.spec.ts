import { FormControl, Validators } from '@angular/forms';
import { describe, expect, it } from 'vitest';
import { getControlErrorMessage, noWhitespaceOnly, optionalPhone } from './form-validators.util';

describe('form-validators.util', () => {
  it('rejects whitespace-only strings', () => {
    const control = new FormControl('   ', noWhitespaceOnly());
    expect(control.errors).toEqual({ whitespace: true });
  });

  it('accepts valid non-empty strings', () => {
    const control = new FormControl('Elena', noWhitespaceOnly());
    expect(control.errors).toBeNull();
  });

  it('allows empty optional phone values and validates filled ones', () => {
    const control = new FormControl('', optionalPhone());
    expect(control.errors).toBeNull();

    control.setValue('abc');
    expect(control.errors).toEqual({ invalidPhone: true });

    control.setValue('+1 (415) 555-0194');
    expect(control.errors).toBeNull();
  });

  it('returns clear error messages only when touched or dirty', () => {
    const control = new FormControl('', Validators.required);
    expect(getControlErrorMessage(control, 'Full name')).toBe('');

    control.markAsTouched();
    expect(getControlErrorMessage(control, 'Full name')).toBe('Full name is required.');
  });
});
