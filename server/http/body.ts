import { readBodyChunks } from '../validation/http';
import { ApiError } from './api';

// Request bodies are limited to 128 KiB (docs/architecture.md, "Security").
export const MAX_REQUEST_BODY_BYTES = 128 * 1024;

function tooLarge(): ApiError {
  return new ApiError(413, 'payload_too_large', `The body exceeds the limit of ${MAX_REQUEST_BODY_BYTES} bytes.`);
}

// Reads a request body as UTF-8 text. A body declared larger than the limit is refused before it is
// read; a body that crosses the limit while it is read is cancelled at that point.
export async function readRequestText(body: ReadableStream | undefined, declaredLength: string | undefined): Promise<string> {
  if (Number(declaredLength ?? Number.NaN) > MAX_REQUEST_BODY_BYTES) {
    await body?.cancel();
    throw tooLarge();
  }
  if (body === undefined) {
    return '';
  }
  const chunks: Uint8Array[] = [];
  let size = 0;
  for await (const chunk of readBodyChunks(body)) {
    size += chunk.byteLength;
    if (size > MAX_REQUEST_BODY_BYTES) {
      break;
    }
    chunks.push(chunk);
  }
  if (size > MAX_REQUEST_BODY_BYTES) {
    await body.cancel();
    throw tooLarge();
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch (error) {
    if (error instanceof TypeError) {
      throw new ApiError(400, 'invalid_request', 'The body is not valid UTF-8.', { cause: error });
    }
    throw error;
  }
}
