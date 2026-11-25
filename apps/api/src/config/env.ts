import { z } from 'zod';

const WEAK_SECRETS = ['troque-isto', 'changeme', 'secret', 'jwt-secret'];

const baseSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
  WEB_ORIGIN: z.string().url().default('http://localhost:5173'),
  DATABASE_URL: z.string().min(1),
  JWT_SECRET: z.string().min(1),
  // Short on purpose: a stolen token stops working within the day.
  JWT_EXPIRES_IN: z.string().min(1).default('12h'),
});

/** In production a guessable JWT secret lets anyone forge an administrator token: refuse to start. */
export const envSchema = baseSchema.superRefine((env, ctx) => {
  if (env.NODE_ENV === 'production') {
    if (env.JWT_SECRET.length < 32 || WEAK_SECRETS.includes(env.JWT_SECRET.toLowerCase())) {
      ctx.addIssue({
        code: 'custom',
        path: ['JWT_SECRET'],
        message:
          'em produção precisa ter ao menos 32 caracteres e não pode ser um valor padrão (gere com: openssl rand -hex 32)',
      });
    }
  }
});

export type Env = z.infer<typeof baseSchema>;

export function validateEnv(config: Record<string, unknown>): Env {
  const result = envSchema.safeParse(config);
  if (!result.success) {
    const problems = result.error.issues
      .map((i) => `  - ${i.path.join('.')}: ${i.message}`)
      .join('\n');
    throw new Error(`Variáveis de ambiente inválidas:\n${problems}`);
  }
  return result.data;
}
