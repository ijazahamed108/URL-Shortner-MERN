import 'dotenv/config';
import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(5001),

  MONGO_URI: z.string().min(1),

  BASE_URL: z.string().url().default('http://localhost:5001'),

  CORS_ORIGINS: z
    .string()
    .default('http://localhost:5173')
    .transform((v) =>
      v
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
    ),

  TRUST_PROXY: z.coerce.boolean().default(false),

  SHORT_CODE_LENGTH: z.coerce.number().int().min(4).max(16).default(7),

  DEFAULT_EXPIRY_MINUTES: z.coerce.number().int().min(1).default(60 * 24 * 7),
  MIN_EXPIRY_MINUTES: z.coerce.number().int().min(1).default(1),
  MAX_EXPIRY_MINUTES: z.coerce.number().int().min(1).default(60 * 24 * 365),

  // Maximum number of short links kept at any time. When creating a new link
  // would exceed this, the least-used links (lowest click count) are evicted.
  MAX_LINKS: z.coerce.number().int().min(1).default(100),

  RATE_LIMIT_WINDOW_MS: z.coerce.number().int().min(1000).default(15 * 60 * 1000),
  RATE_LIMIT_MAX: z.coerce.number().int().min(1).default(100),
});

export const env = envSchema.parse(process.env);

