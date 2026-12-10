import { describe, expect, it } from 'vitest';
import { parseAggregatorArgs } from '../../../../server/validation/args';

describe('parseAggregatorArgs', () => {
  it('runs on a schedule by default (AGG-01)', () => {
    expect(parseAggregatorArgs([])).toEqual({ once: false });
  });

  it('runs a single collection with --once', () => {
    expect(parseAggregatorArgs(['--once'])).toEqual({ once: true });
  });

  it('rejects an unknown option', () => {
    expect(() => parseAggregatorArgs(['--twice'])).toThrow(/Unknown option\(s\): --twice/);
  });
});
