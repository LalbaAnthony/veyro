import { z } from 'zod';
import type { AggregatorEnv, ServerEnv } from '../types/env';

// Variables shared by every server process (docs/architecture.md, "Configuration").
// NODE_ENV is set by the image (`development` or `production`), and to `test` by Vitest.
export const serverEnvSchema = z.object({
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/, error: 'must be a postgres:// or postgresql:// URL' }),
  NODE_ENV: z.enum(['development', 'production', 'test']),
});

// The aggregator also needs the public URL of Veyro, included in its User-Agent (AGG-02).
export const aggregatorEnvSchema = serverEnvSchema.extend({
  PUBLIC_URL: z.url({ protocol: /^https?$/, error: 'must be an http:// or https:// URL' }),
});

// The error lists the invalid variables without their values: DATABASE_URL carries the database password.
function parseEnv<T>(schema: z.ZodType<T>, source: Readonly<Record<string, string | undefined>>): T {
  const result = schema.safeParse(source);
  if (!result.success) {
    const problems = result.error.issues.map((issue) => `- ${issue.path.join('.')}: ${issue.message}`);
    throw new Error(['Invalid environment variables:', ...problems].join('\n'));
  }
  return result.data;
}

export function parseServerEnv(source: Readonly<Record<string, string | undefined>>): ServerEnv {
  return parseEnv(serverEnvSchema, source);
}

export function parseAggregatorEnv(source: Readonly<Record<string, string | undefined>>): AggregatorEnv {
  return parseEnv(aggregatorEnvSchema, source);
}

let serverEnv: ServerEnv | undefined;

// Read once, on first use at startup; a missing or invalid value throws and stops the process.
export function readServerEnv(): ServerEnv {
  serverEnv ??= parseServerEnv(process.env);
  return serverEnv;
}

// Read once by the aggregator at startup.
export function readAggregatorEnv(): AggregatorEnv {
  return parseAggregatorEnv(process.env);
}
