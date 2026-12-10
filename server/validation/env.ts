import { z } from 'zod';
import type { ServerEnv } from '../types/env';

// Variables shared by every server process (docs/architecture.md, "Configuration").
// NODE_ENV is set by the image (`development` or `production`), and to `test` by Vitest.
export const serverEnvSchema = z.object({
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/, error: 'must be a postgres:// or postgresql:// URL' }),
  NODE_ENV: z.enum(['development', 'production', 'test']),
});

// The error lists the invalid variables without their values: DATABASE_URL carries the database password.
export function parseServerEnv(source: Readonly<Record<string, string | undefined>>): ServerEnv {
  const result = serverEnvSchema.safeParse(source);
  if (!result.success) {
    const problems = result.error.issues.map((issue) => `- ${issue.path.join('.')}: ${issue.message}`);
    throw new Error(['Invalid environment variables:', ...problems].join('\n'));
  }
  return result.data;
}

let serverEnv: ServerEnv | undefined;

// Read once, on first use at startup; a missing or invalid value throws and stops the process.
export function readServerEnv(): ServerEnv {
  serverEnv ??= parseServerEnv(process.env);
  return serverEnv;
}
