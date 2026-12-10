import { describe, expect, it } from 'vitest';
import { MAX_REQUEST_BODY_BYTES, readRequestText } from '../../../../server/http/body';

const CHUNK_BYTES = 64 * 1024;

function streamOf(...chunks: Uint8Array[]): ReadableStream<Uint8Array> {
  return new ReadableStream({
    start(controller) {
      for (const chunk of chunks) {
        controller.enqueue(chunk);
      }
      controller.close();
    },
  });
}

// A body that never ends, and whether it was cancelled.
function endlessStream() {
  const state = { cancelled: false };
  const stream = new ReadableStream<Uint8Array>({
    pull(controller) {
      controller.enqueue(new Uint8Array(CHUNK_BYTES));
    },
    cancel() {
      state.cancelled = true;
    },
  });
  return { stream, state };
}

describe('readRequestText', () => {
  it('reads the body as UTF-8 text', async () => {
    const bytes = new TextEncoder().encode('{"keyword":"élection"}');

    expect(await readRequestText(streamOf(bytes.slice(0, 15), bytes.slice(15)), String(bytes.byteLength))).toBe('{"keyword":"élection"}');
  });

  it('reads a missing body as empty text', async () => {
    expect(await readRequestText(undefined, undefined)).toBe('');
  });

  it('accepts a body of exactly 128 KiB', async () => {
    const text = await readRequestText(streamOf(new Uint8Array(CHUNK_BYTES), new Uint8Array(CHUNK_BYTES)), undefined);

    expect(text).toHaveLength(MAX_REQUEST_BODY_BYTES);
  });

  it('refuses a body declared larger than 128 KiB before reading it (413 payload_too_large)', async () => {
    const { stream, state } = endlessStream();

    await expect(readRequestText(stream, String(MAX_REQUEST_BODY_BYTES + 1))).rejects.toMatchObject({ status: 413, code: 'payload_too_large' });
    expect(state.cancelled).toBe(true);
  });

  it('cancels a body that crosses 128 KiB while it is read (413 payload_too_large)', async () => {
    const { stream, state } = endlessStream();

    await expect(readRequestText(stream, undefined)).rejects.toMatchObject({ status: 413, code: 'payload_too_large' });
    expect(state.cancelled).toBe(true);
  });

  it('rejects a body that is not UTF-8 (400 invalid_request)', async () => {
    await expect(readRequestText(streamOf(Uint8Array.of(0x7b, 0xff, 0x7d)), undefined)).rejects.toMatchObject({
      status: 400,
      code: 'invalid_request',
      message: 'The body is not valid UTF-8.',
    });
  });
});
