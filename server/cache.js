/**
 * Lightweight in-memory TTL cache with stale-while-revalidate fallback.
 */
export class TTLCache {
  constructor(defaultTtlMs = 5 * 60 * 1000) {
    this.defaultTtlMs = defaultTtlMs;
    this.store = new Map();
  }

  get(key) {
    const entry = this.store.get(key);
    if (!entry) return null;
    if (Date.now() > entry.expiresAt) {
      return { value: entry.value, stale: true, updatedAt: entry.updatedAt };
    }
    return { value: entry.value, stale: false, updatedAt: entry.updatedAt };
  }

  set(key, value, ttlMs = this.defaultTtlMs) {
    const now = Date.now();
    this.store.set(key, {
      value,
      updatedAt: now,
      expiresAt: now + ttlMs,
    });
    return value;
  }

  clear() {
    this.store.clear();
  }
}
