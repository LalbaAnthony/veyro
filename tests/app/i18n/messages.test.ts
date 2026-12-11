import { describe, expect, it } from 'vitest';
import en from '../../../i18n/locales/en.json';
import fr from '../../../i18n/locales/fr.json';
import type { MessageTree } from '../../types/i18n';

// Written by code point: invisible in the source otherwise.
const NARROW_NO_BREAK_SPACE = String.fromCodePoint(0x202f);
const NO_BREAK_SPACE = String.fromCodePoint(0xa0);

const BEFORE_HIGH_PUNCTUATION = new RegExp(`(?:^|[^${NARROW_NO_BREAK_SPACE}])[;!?]`);
const BEFORE_COLON = new RegExp(`(?:^|[^${NO_BREAK_SPACE}]):`);
const INSIDE_QUOTES = new RegExp(`«(?:[^${NO_BREAK_SPACE}]|$)|(?:^|[^${NO_BREAK_SPACE}])»`);
const BEFORE_UNIT = new RegExp(`[\\d}][ ${NARROW_NO_BREAK_SPACE}](?:h|min|s|ms|j|%)(?!\\p{L})`, 'u');

// Every message of a locale file, by its key path.
function messages(tree: MessageTree, path = '', into = new Map<string, string>()): Map<string, string> {
  for (const [key, value] of Object.entries(tree)) {
    const keyPath = path === '' ? key : `${path}.${key}`;
    if (typeof value === 'string') {
      into.set(keyPath, value);
    } else {
      messages(value, keyPath, into);
    }
  }
  return into;
}

// Breaches of the French Spacing Rule of DESIGN.md in a message: a narrow no-break space before
// ; ! ?, a no-break space before :, inside « » and between a number and its unit.
function frenchSpacingBreaches(message: string): string[] {
  const breaches: string[] = [];
  if (BEFORE_HIGH_PUNCTUATION.test(message)) {
    breaches.push('narrow no-break space before ; ! ?');
  }
  if (BEFORE_COLON.test(message)) {
    breaches.push('no-break space before :');
  }
  if (INSIDE_QUOTES.test(message)) {
    breaches.push('no-break space inside « »');
  }
  if (BEFORE_UNIT.test(message)) {
    breaches.push('no-break space between a number and its unit');
  }
  return breaches;
}

describe('interface messages (I18N-01)', () => {
  const english = messages(en);
  const french = messages(fr);

  it('gives every text in French and in English (I18N-01)', () => {
    expect([...french.keys()].sort()).toEqual([...english.keys()].sort());
    for (const [key, text] of [...english, ...french]) {
      expect(text.trim(), key).not.toBe('');
    }
  });

  it('follows the French Spacing Rule in the French messages (I18N-01)', () => {
    const breaches = [...french].flatMap(([key, text]) =>
      frenchSpacingBreaches(text).map((breach) => `${key}: ${breach}`),
    );
    expect(breaches).toEqual([]);
  });

  it('detects each breach of the French Spacing Rule (I18N-01)', () => {
    expect(frenchSpacingBreaches('Réessayer ?')).toEqual(['narrow no-break space before ; ! ?']);
    expect(frenchSpacingBreaches(`Réessayer${NARROW_NO_BREAK_SPACE}?`)).toEqual([]);
    expect(frenchSpacingBreaches('Source : Le Monde')).toEqual(['no-break space before :']);
    expect(frenchSpacingBreaches(`Source${NO_BREAK_SPACE}: Le Monde`)).toEqual([]);
    expect(frenchSpacingBreaches('« Flux »')).toEqual(['no-break space inside « »']);
    expect(frenchSpacingBreaches(`«${NO_BREAK_SPACE}Flux${NO_BREAK_SPACE}»`)).toEqual([]);
    expect(frenchSpacingBreaches('Réessaie dans {seconds} s')).toEqual([
      'no-break space between a number and its unit',
    ]);
    expect(frenchSpacingBreaches(`Réessaie dans 40${NO_BREAK_SPACE}s`)).toEqual([]);
    expect(frenchSpacingBreaches('Il y a 3 sources')).toEqual([]);
  });
});
