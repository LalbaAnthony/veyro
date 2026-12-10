import type { z } from 'zod';
import type { aggregatorEnvSchema, serverEnvSchema } from '../validation/env';

export type ServerEnv = z.infer<typeof serverEnvSchema>;

export type AggregatorEnv = z.infer<typeof aggregatorEnvSchema>;
