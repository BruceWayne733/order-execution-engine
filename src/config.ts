import { z } from 'zod';

const envSchema = z.object({
  PORT: z.coerce.number().default(3000),
  HOST: z.string().default('0.0.0.0'),
  LOG_LEVEL: z.string().default('info'),
  REDIS_URL: z.string().default('redis://localhost:6379'),
  DATABASE_URL: z.string().default('postgres://postgres:postgres@localhost:5432/orders'),
  ORDER_QUEUE_NAME: z.string().default('order-execution')
});

export type Env = z.infer<typeof envSchema>;

export function getEnv(processEnv: NodeJS.ProcessEnv = process.env): Env {
  return envSchema.parse(processEnv);
}
