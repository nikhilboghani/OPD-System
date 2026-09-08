import 'dotenv/config';
import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(5000),
  MONGODB_URI: z
    .string()
    .url()
    .or(z.string().startsWith('mongodb://'))
    .or(z.string().startsWith('mongodb+srv://')),
  CORS_ORIGIN: z.string().min(1),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  ACCESS_TOKEN_SECRET: z.string().min(32).default('development-access-token-secret-change-me'),
  REFRESH_TOKEN_SECRET: z.string().min(32).default('development-refresh-token-secret-change-me'),
  ACCESS_TOKEN_EXPIRES_IN_SECONDS: z.coerce.number().int().positive().default(900),
  REFRESH_TOKEN_EXPIRES_IN_DAYS: z.coerce.number().int().positive().default(7),
  SYSTEM_ADMIN_USERNAME: z.string().min(3).default('system.admin'),
  SYSTEM_ADMIN_PASSWORD: z.string().min(8).default('admin123'),
  SYSTEM_ADMIN_FIRST_NAME: z.string().min(1).default('System'),
  SYSTEM_ADMIN_LAST_NAME: z.string().min(1).default('Admin'),
});

const parsedEnv = envSchema.safeParse(process.env);

if (!parsedEnv.success) {
  const fields = parsedEnv.error.issues.map((issue) => issue.path.join('.')).join(', ');
  throw new Error(`Invalid environment configuration: ${fields}`);
}

export const env = {
  nodeEnv: parsedEnv.data.NODE_ENV,
  port: parsedEnv.data.PORT,
  mongodbUri: parsedEnv.data.MONGODB_URI,
  corsOrigin: parsedEnv.data.CORS_ORIGIN,
  corsOrigins: parsedEnv.data.CORS_ORIGIN.split(',').map((origin) => origin.trim()).filter(Boolean),
  logLevel: parsedEnv.data.LOG_LEVEL,
  accessTokenSecret: parsedEnv.data.ACCESS_TOKEN_SECRET,
  refreshTokenSecret: parsedEnv.data.REFRESH_TOKEN_SECRET,
  accessTokenExpiresInSeconds: parsedEnv.data.ACCESS_TOKEN_EXPIRES_IN_SECONDS,
  refreshTokenExpiresInDays: parsedEnv.data.REFRESH_TOKEN_EXPIRES_IN_DAYS,
  systemAdminUsername: parsedEnv.data.SYSTEM_ADMIN_USERNAME,
  systemAdminPassword: parsedEnv.data.SYSTEM_ADMIN_PASSWORD,
  systemAdminFirstName: parsedEnv.data.SYSTEM_ADMIN_FIRST_NAME,
  systemAdminLastName: parsedEnv.data.SYSTEM_ADMIN_LAST_NAME,
  isProduction: parsedEnv.data.NODE_ENV === 'production',
  isDevelopment: parsedEnv.data.NODE_ENV === 'development',
  isTest: parsedEnv.data.NODE_ENV === 'test',
} as const;
