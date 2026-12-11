import { describe, expect, it } from 'vitest';
import { withEnabled } from '../../../app/preferences/update';

describe('switching an entry on or off (PREF-02 to PREF-04, SRCP-02)', () => {
  it('lists a switched-off entry once, and removes it when switched on again (SRCP-02)', () => {
    expect(withEnabled([], 'lobsters', false)).toEqual(['lobsters']);
    expect(withEnabled(['lobsters'], 'lobsters', false)).toEqual(['lobsters']);
    expect(withEnabled(['lobsters', 'korben'], 'lobsters', true)).toEqual(['korben']);
    expect(withEnabled(['korben'], 'lobsters', true)).toEqual(['korben']);
  });
});
