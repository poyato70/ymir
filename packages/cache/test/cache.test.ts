import { describe, expect, it, vi } from "vitest";

import { withCache } from "../src/index.js";
import type { CacheResult, YmirCacheClient } from "../src/index.js";

const createMemoryCache = (): YmirCacheClient => {
  const values = new Map<string, unknown>();

  return {
    connect: () => Promise.resolve(),
    disconnect: () => Promise.resolve(),
    delete: (key) => {
      values.delete(key);
      return Promise.resolve();
    },
    getJson: <T>(key: string): Promise<CacheResult<T>> =>
      Promise.resolve(
        values.has(key)
          ? {
              hit: true,
              value: values.get(key) as T
            }
          : {
              hit: false,
              value: null
            }
      ),
    setJson: <T>(key: string, value: T): Promise<void> => {
      values.set(key, value);
      return Promise.resolve();
    }
  };
};

describe("withCache", () => {
  it("stores produced values and returns cache hits on subsequent reads", async () => {
    const cache = createMemoryCache();
    const producer = vi.fn<() => Promise<{ readonly ok: true }>>(() => Promise.resolve({ ok: true }));

    const first = await withCache(cache, "scene", 60, producer);
    const second = await withCache(cache, "scene", 60, producer);

    expect(first.hit).toBe(false);
    expect(second.hit).toBe(true);
    expect(second.value).toEqual({ ok: true });
    expect(producer).toHaveBeenCalledTimes(1);
  });
});
