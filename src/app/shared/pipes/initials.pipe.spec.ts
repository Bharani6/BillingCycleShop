import { describe, expect, it } from 'vitest';
import { InitialsPipe } from './initials.pipe';

describe('InitialsPipe', () => {
  const pipe = new InitialsPipe();

  it('extracts first and last initials for full names', () => {
    expect(pipe.transform('Elena Vance')).toBe('EV');
    expect(pipe.transform('  Marcus   Chen  ')).toBe('MC');
  });

  it('uses first two letters for single-word names', () => {
    expect(pipe.transform('Vanguard')).toBe('VA');
  });

  it('returns fallback for empty input', () => {
    expect(pipe.transform('')).toBe('?');
    expect(pipe.transform(null)).toBe('?');
    expect(pipe.transform(undefined)).toBe('?');
  });
});
