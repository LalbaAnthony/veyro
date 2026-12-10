import type { z } from 'zod';
import type { serverEnvSchema } from '../validation/env';

export type ServerEnv = z.infer<typeof serverEnvSchema>;
