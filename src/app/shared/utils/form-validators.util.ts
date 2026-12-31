import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

const PHONE_PATTERN = /^\+?[\d\s\-()]{7,20}$/;

export function noWhitespaceOnly(): ValidatorFn {
  return (control: AbstractControl<string | null>): ValidationErrors | null => {
    const value = control.value;
    if (value === null || value === '') {
      return null;
    }
    return value.trim().length === 0 ? { whitespace: true } : null;
  };
}

export function optionalPhone(): ValidatorFn {
  return (control: AbstractControl<string | null>): ValidationErrors | null => {
    const value = (control.value ?? '').trim();
    if (value.length === 0) {
      return null;
    }
    return PHONE_PATTERN.test(value) ? null : { invalidPhone: true };
  };
}

export function getControlErrorMessage(
  control: AbstractControl | null,
  label: string,
): string {
  if (!control || !control.errors || (!control.touched && !control.dirty)) {
    return '';
  }

  if (control.hasError('required') || control.hasError('whitespace')) {
    return `${label} is required.`;
  }
  if (control.hasError('email')) {
    return 'Enter a valid email address.';
  }
  if (control.hasError('minlength')) {
    const requiredLength = (control.getError('minlength') as { requiredLength: number }).requiredLength;
    return `${label} must be at least ${requiredLength} characters.`;
  }
  if (control.hasError('maxlength')) {
    const requiredLength = (control.getError('maxlength') as { requiredLength: number }).requiredLength;
    return `${label} must be ${requiredLength} characters or fewer.`;
  }
  if (control.hasError('invalidPhone')) {
    return 'Enter a valid phone number (7–20 digits).';
  }
  if (control.hasError('requiredTrue')) {
    return `Please confirm ${label.toLowerCase()} to continue.`;
  }

  return `${label} is invalid.`;
}
