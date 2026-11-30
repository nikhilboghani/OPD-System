import { z } from 'zod';

const envSchema = z.object({
  VITE_API_BASE_URL: z.union([z.string().url(), z.literal('/api/v1')]),
});

const parsedEnv = envSchema.safeParse(import.meta.env);

if (!parsedEnv.success) {
  const fields = parsedEnv.error.issues.map((issue) => issue.path.join('.')).join(', ');
  throw new Error(`Invalid frontend environment configuration: ${fields}`);
}

export const appConfig = {
  apiBaseUrl: parsedEnv.data.VITE_API_BASE_URL,
  environment: import.meta.env.MODE,
} as const;
