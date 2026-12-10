// Chunks of a response body, each checked to be bytes: undici types the stream as any.
export async function* readBodyChunks(body: ReadableStream): AsyncGenerator<Uint8Array, void, undefined> {
  const reader = body.getReader() as ReadableStreamDefaultReader<unknown>;
  try {
    for (;;) {
      const result = await reader.read();
      if (result.done) {
        return;
      }
      if (!(result.value instanceof Uint8Array)) {
        throw new TypeError('A response body chunk is not a byte array.');
      }
      yield result.value;
    }
  } finally {
    reader.releaseLock();
  }
}
