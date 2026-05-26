import { z } from "zod";

export interface ApiConfig {
  readonly databaseUrl: string | undefined;
  readonly nasaApiKey: string | undefined;
  readonly port: number;
  readonly redisUrl: string | undefined;
  readonly sceneCacheTtlSeconds: number;
}

const envSchema = z.object({
  DATABASE_URL: z.string().min(1).optional(),
  NASA_API_KEY: z.string().min(1).optional(),
  REDIS_URL: z.string().min(1).optional(),
  YMIR_SCENE_CACHE_TTL_SECONDS: z.coerce.number().int().positive().default(60),
  YMIR_API_PORT: z.coerce.number().int().positive().default(3333)
});

export const readApiConfig = (env: NodeJS.ProcessEnv = process.env): ApiConfig => {
  const parsed = envSchema.parse(env);

  return {
    databaseUrl: parsed.DATABASE_URL,
    nasaApiKey: parsed.NASA_API_KEY,
    port: parsed.YMIR_API_PORT,
    redisUrl: parsed.REDIS_URL,
    sceneCacheTtlSeconds: parsed.YMIR_SCENE_CACHE_TTL_SECONDS
  };
};
