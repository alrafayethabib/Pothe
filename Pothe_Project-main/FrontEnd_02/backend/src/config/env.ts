import path from 'path';
import dotenv from 'dotenv';
import { z } from 'zod';

if (process.env.NODE_ENV !== 'production' && process.env.NODE_ENV !== 'test') {
  dotenv.config({ path: path.resolve(__dirname, '../../.env') });
  dotenv.config();
}

const PLACEHOLDER_MARKERS = [
  '<username>',
  '<password>',
  '<cluster>',
  'your-firebase-project-id',
  'YOUR_PRIVATE_KEY_HERE',
];

function hasPlaceholder(val: string): boolean {
  return PLACEHOLDER_MARKERS.some((marker) => val.includes(marker));
}

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  MONGODB_URI: z
    .string()
    .min(1, 'MONGODB_URI is required')
    .refine((v) => !hasPlaceholder(v), 'MONGODB_URI still contains placeholder values'),
  FIREBASE_PROJECT_ID: z
    .string()
    .min(1, 'FIREBASE_PROJECT_ID is required')
    .refine((v) => !hasPlaceholder(v), 'FIREBASE_PROJECT_ID still contains placeholder values'),
  FIREBASE_CLIENT_EMAIL: z
    .string()
    .email('FIREBASE_CLIENT_EMAIL must be a valid email')
    .refine((v) => !hasPlaceholder(v), 'FIREBASE_CLIENT_EMAIL still contains placeholder values'),
  FIREBASE_PRIVATE_KEY: z
    .string()
    .min(1, 'FIREBASE_PRIVATE_KEY is required')
    .refine((v) => !hasPlaceholder(v), 'FIREBASE_PRIVATE_KEY still contains placeholder values')
    .transform((val) => val.replace(/\\n/g, '\n')),
  CORS_ORIGINS: z
    .string()
    .min(1, 'CORS_ORIGINS is required')
    .transform((val) =>
      val
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
    ),
  GOOGLE_MAPS_API_KEY: z.string().optional().default(''),
  CRON_SECRET: z.string().optional().default(''),
  COUNT_GRACE_WINDOW_SECONDS: z.coerce.number().int().positive().default(300),
  ANOMALY_CAPACITY_PERCENT: z.coerce.number().positive().default(120),
  MAX_CAPACITY_PERCENT: z.coerce.number().positive().default(300),
  ALLOWED_PHOTO_HOSTS: z
    .string()
    .default('firebasestorage.googleapis.com,storage.googleapis.com')
    .transform((val) =>
      val
        .split(',')
        .map((s) => s.trim().toLowerCase())
        .filter(Boolean)
    ),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).optional(),
});

export type EnvConfig = z.infer<typeof envSchema>;

let cachedEnv: EnvConfig | null = null;

export function getEnv(): EnvConfig {
  if (cachedEnv) {
    return cachedEnv;
  }

  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    // Only report variable names (never values) to prevent secret leaks.
    const missingOrInvalid = Array.from(
      new Set(parsed.error.issues.map((issue) => String(issue.path[0] || 'UNKNOWN_VAR')))
    );
    throw new Error(
      `Invalid or missing environment configuration for: ${missingOrInvalid.join(', ')}`
    );
  }

  cachedEnv = parsed.data;
  return cachedEnv;
}

export function getMongoUri(): string {
  const uri = process.env.MONGODB_URI?.trim();
  if (!uri || hasPlaceholder(uri)) {
    throw new Error(
      'Invalid or missing environment configuration for: MONGODB_URI (replace placeholder with your real MongoDB Atlas URI)'
    );
  }
  return uri;
}

export function resetEnvCache(): void {
  cachedEnv = null;
}
