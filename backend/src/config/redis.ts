 import Redis from "ioredis";
import { env } from "./env";

export interface CacheClient {
  get(key: string): Promise<string | null>;
  set(key: string, value: string, ttlSeconds?: number): Promise<void>;
  incr(key: string): Promise<number>;
  expire(key: string, ttlSeconds: number): Promise<void>;
  del(key: string): Promise<void>;
}

class InMemoryCache implements CacheClient {
  private store = new Map<string, { value: string; expiresAt: number | null }>();

  async get(key: string): Promise<string | null> {
    const item = this.store.get(key);
    if (!item) return null;
    if (item.expiresAt && Date.now() > item.expiresAt) {
      this.store.delete(key);
      return null;
    }
    return item.value;
  }

  async set(key: string, value: string, ttlSeconds?: number): Promise<void> {
    const expiresAt = ttlSeconds ? Date.now() + ttlSeconds * 1000 : null;
    this.store.set(key, { value, expiresAt });
  }

  async incr(key: string): Promise<number> {
    const current = parseInt((await this.get(key)) || "0", 10) + 1;
    const prev = this.store.get(key);
    this.store.set(key, {
      value: String(current),
      expiresAt: prev?.expiresAt ?? null,
    });
    return current;
  }

  async expire(key: string, ttlSeconds: number): Promise<void> {
    const item = this.store.get(key);
    if (item) {
      item.expiresAt = Date.now() + ttlSeconds * 1000;
    }
  }

  async del(key: string): Promise<void> {
    this.store.delete(key);
  }
}

let cachedClient: CacheClient | null = null;

export function getCache(): CacheClient {
  if (cachedClient) return cachedClient;

  if (env.redisUrl.startsWith("memory://") || env.nodeEnv === "test") {
    cachedClient = new InMemoryCache();
    return cachedClient;
  }

  try {
    const redis = new Redis(env.redisUrl, {
      maxRetriesPerRequest: 1,
      connectTimeout: 2000,
      lazyConnect: true,
    });

    const fallback = new InMemoryCache();
    redis.on("error", () => {
      // Fallback safely if Redis is temporarily unavailable
    });

    cachedClient = {
      async get(key) {
        try {
          return await redis.get(key);
        } catch {
          return fallback.get(key);
        }
      },
      async set(key, value, ttlSeconds) {
        try {
          if (ttlSeconds) await redis.set(key, value, "EX", ttlSeconds);
          else await redis.set(key, value);
        } catch {
          await fallback.set(key, value, ttlSeconds);
        }
      },
      async incr(key) {
        try {
          return await redis.incr(key);
        } catch {
          return fallback.incr(key);
        }
      },
      async expire(key, ttlSeconds) {
        try {
          await redis.expire(key, ttlSeconds);
        } catch {
          await fallback.expire(key, ttlSeconds);
        }
      },
      async del(key) {
        try {
          await redis.del(key);
        } catch {
          await fallback.del(key);
        }
      },
    };
    return cachedClient;
  } catch {
    cachedClient = new InMemoryCache();
    return cachedClient;
  }
}

