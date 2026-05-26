import { createClient } from "redis";
import type { RedisClientType } from "redis";

export interface CacheClientOptions {
  readonly url?: string;
  readonly namespace?: string;
}

export interface CacheWriteOptions {
  readonly ttlSeconds?: number;
}

export interface CacheResult<T> {
  readonly hit: boolean;
  readonly value: T | null;
}

export interface YmirCacheClient {
  readonly connect: () => Promise<void>;
  readonly disconnect: () => Promise<void>;
  readonly delete: (key: string) => Promise<void>;
  readonly getJson: <T>(key: string) => Promise<CacheResult<T>>;
  readonly setJson: <T>(key: string, value: T, options?: CacheWriteOptions) => Promise<void>;
}

const DEFAULT_REDIS_URL = "redis://localhost:6379";
const DEFAULT_NAMESPACE = "ymir";

const createNamespacedKey = (namespace: string, key: string): string => `${namespace}:${key}`;

export const createCacheClient = (options: CacheClientOptions = {}): YmirCacheClient => {
  const namespace = options.namespace ?? DEFAULT_NAMESPACE;
  const client: RedisClientType = createClient({
    url: options.url ?? process.env.REDIS_URL ?? DEFAULT_REDIS_URL
  });

  return {
    connect: async () => {
      if (!client.isOpen) {
        await client.connect();
      }
    },
    disconnect: async () => {
      if (client.isOpen) {
        await client.quit();
      }
    },
    delete: async (key) => {
      await client.del(createNamespacedKey(namespace, key));
    },
    getJson: async <T>(key: string): Promise<CacheResult<T>> => {
      const payload = await client.get(createNamespacedKey(namespace, key));

      if (payload === null) {
        return {
          hit: false,
          value: null
        };
      }

      return {
        hit: true,
        value: JSON.parse(payload) as T
      };
    },
    setJson: async (key, value, writeOptions = {}) => {
      const namespacedKey = createNamespacedKey(namespace, key);
      const payload = JSON.stringify(value);

      if (writeOptions.ttlSeconds === undefined) {
        await client.set(namespacedKey, payload);
        return;
      }

      await client.set(namespacedKey, payload, {
        EX: writeOptions.ttlSeconds
      });
    }
  };
};

export const withCache = async <T>(
  cache: YmirCacheClient,
  key: string,
  ttlSeconds: number,
  producer: () => Promise<T>
): Promise<CacheResult<T>> => {
  const cached = await cache.getJson<T>(key);

  if (cached.hit) {
    return cached;
  }

  const value = await producer();
  await cache.setJson(key, value, { ttlSeconds });

  return {
    hit: false,
    value
  };
};
