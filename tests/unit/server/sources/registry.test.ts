import { describe, expect, it } from 'vitest';
import { REGISTRY } from '../../../../server/sources/registry';
import { findSource } from '../../../../shared/catalog/sources';

describe('REGISTRY', () => {
  it('covers the 15 RSS and Atom sources of the catalog, once each (SRC-01)', () => {
    const ids = REGISTRY.map((entry) => entry.sourceId);
    expect(ids).toHaveLength(15);
    expect(new Set(ids).size).toBe(15);
    for (const entry of REGISTRY) {
      expect(findSource(entry.sourceId)?.access).toBe(entry.adapter);
    }
  });

  it('polls over HTTPS at most once an hour (AGG-02)', () => {
    for (const entry of REGISTRY) {
      expect(new URL(entry.endpoint).protocol).toBe('https:');
      expect(entry.minIntervalMinutes).toBeGreaterThanOrEqual(60);
    }
  });

  it('never lists two sources on the same host', () => {
    const hosts = REGISTRY.map((entry) => new URL(entry.endpoint).host);
    expect(new Set(hosts).size).toBe(hosts.length);
  });
});
