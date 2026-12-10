// One JSON object per line on standard output, errors on standard error: Docker collects both.
// Never pass a request body or preferences (P-02).
export function log(
  level: 'info' | 'warn' | 'error',
  msg: string,
  fields: Readonly<Record<string, string | number | boolean | null>> = {},
): void {
  const line = JSON.stringify({ level, msg, ...fields, time: new Date().toISOString() });
  if (level === 'error') {
    console.error(line);
  } else {
    console.log(line);
  }
}
