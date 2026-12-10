import { describe, expect, it } from 'vitest';
import { base64urlToBytes, bytesToBase64url } from '../../../../shared/text/base64url';

describe('base64url', () => {
  it('encodes without padding, with the URL-safe alphabet', () => {
    expect(bytesToBase64url(new Uint8Array([0xfb, 0xff, 0xbf]))).toBe('-_-_');
    expect(bytesToBase64url(new Uint8Array([1]))).toBe('AQ');
    expect(bytesToBase64url(new Uint8Array(16))).toHaveLength(22);
  });

  it('decodes what it encodes', () => {
    const bytes = Uint8Array.from({ length: 256 }, (_value, index) => index);
    expect(base64urlToBytes(bytesToBase64url(bytes))).toEqual(bytes);
  });

  it.each(['a+b/', 'abc=', 'A', 'é'])('rejects %j', (text) => {
    expect(base64urlToBytes(text)).toBeNull();
  });
});
