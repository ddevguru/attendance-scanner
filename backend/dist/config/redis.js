"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.getCache = getCache;
const ioredis_1 = __importDefault(require("ioredis"));
const env_1 = require("./env");
class InMemoryCache {
    store = new Map();
    async get(key) {
        const item = this.store.get(key);
        if (!item)
            return null;
        if (item.expiresAt && Date.now() > item.expiresAt) {
            this.store.delete(key);
            return null;
        }
        return item.value;
    }
    async set(key, value, ttlSeconds) {
        const expiresAt = ttlSeconds ? Date.now() + ttlSeconds * 1000 : null;
        this.store.set(key, { value, expiresAt });
    }
    async incr(key) {
        const current = parseInt((await this.get(key)) || "0", 10) + 1;
        const prev = this.store.get(key);
        this.store.set(key, {
            value: String(current),
            expiresAt: prev?.expiresAt ?? null,
        });
        return current;
    }
    async expire(key, ttlSeconds) {
        const item = this.store.get(key);
        if (item) {
            item.expiresAt = Date.now() + ttlSeconds * 1000;
        }
    }
    async del(key) {
        this.store.delete(key);
    }
}
let cachedClient = null;
function getCache() {
    if (cachedClient)
        return cachedClient;
    if (env_1.env.redisUrl.startsWith("memory://") || env_1.env.nodeEnv === "test") {
        cachedClient = new InMemoryCache();
        return cachedClient;
    }
    try {
        const redis = new ioredis_1.default(env_1.env.redisUrl, {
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
                }
                catch {
                    return fallback.get(key);
                }
            },
            async set(key, value, ttlSeconds) {
                try {
                    if (ttlSeconds)
                        await redis.set(key, value, "EX", ttlSeconds);
                    else
                        await redis.set(key, value);
                }
                catch {
                    await fallback.set(key, value, ttlSeconds);
                }
            },
            async incr(key) {
                try {
                    return await redis.incr(key);
                }
                catch {
                    return fallback.incr(key);
                }
            },
            async expire(key, ttlSeconds) {
                try {
                    await redis.expire(key, ttlSeconds);
                }
                catch {
                    await fallback.expire(key, ttlSeconds);
                }
            },
            async del(key) {
                try {
                    await redis.del(key);
                }
                catch {
                    await fallback.del(key);
                }
            },
        };
        return cachedClient;
    }
    catch {
        cachedClient = new InMemoryCache();
        return cachedClient;
    }
}
