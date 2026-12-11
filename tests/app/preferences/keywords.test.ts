import { describe, expect, it } from 'vitest';
import { addKeyword, removeKeyword } from '../../../app/preferences/keywords';

function listOf(count: number): string[] {
  return Array.from({ length: count }, (_, index) => `keyword ${String(index)}`);
}

describe('excluded keywords (PREF-05)', () => {
  it('adds a word or a phrase as typed, spaces trimmed and collapsed (PREF-05)', () => {
    expect(addKeyword([], '  Java  ')).toEqual({ kind: 'added', keywords: ['Java'] });
    expect(addKeyword(['Java'], 'machine   learning')).toEqual({ kind: 'added', keywords: ['Java', 'machine learning'] });
  });

  it('refuses an empty entry (PREF-05)', () => {
    expect(addKeyword([], '')).toEqual({ kind: 'empty' });
    expect(addKeyword([], '   ')).toEqual({ kind: 'empty' });
    // A lone combining accent normalizes to nothing: it would match no text.
    expect(addKeyword([], '́')).toEqual({ kind: 'empty' });
  });

  it('accepts 50 characters, counted in code points, and refuses 51 (PREF-05)', () => {
    expect(addKeyword([], 'a'.repeat(50)).kind).toBe('added');
    expect(addKeyword([], 'a'.repeat(51))).toEqual({ kind: 'too-long' });
    // 25 emoji: 50 UTF-16 code units, 25 characters.
    expect(addKeyword([], '🦀'.repeat(25)).kind).toBe('added');
  });

  it('ignores a duplicate, ignoring case and accents, and names the entry already listed (PREF-05)', () => {
    expect(addKeyword(['Sécurité'], 'securite')).toEqual({ kind: 'duplicate', keyword: 'Sécurité' });
    expect(addKeyword(['machine learning'], ' Machine  Learning ')).toEqual({ kind: 'duplicate', keyword: 'machine learning' });
  });

  it('accepts 50 entries and refuses the 51st (PREF-05)', () => {
    expect(addKeyword(listOf(49), 'rust').kind).toBe('added');
    expect(addKeyword(listOf(50), 'rust')).toEqual({ kind: 'full' });
  });

  it('removes an entry and keeps the others in their order (PREF-05)', () => {
    expect(removeKeyword(['java', 'rust', 'go'], 'rust')).toEqual(['java', 'go']);
    expect(removeKeyword(['java'], 'absent')).toEqual(['java']);
  });
});
