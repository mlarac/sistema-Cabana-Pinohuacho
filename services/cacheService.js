const DEFAULT_TTL_MS = 5 * 60 * 1000; // 5 minutos
const MAX_ENTRIES = 250;

const store = new Map();
const metrics = { hits: 0, misses: 0 };

function get(key) {
  const entry = store.get(key);
  if (!entry) {
    metrics.misses++;
    return undefined;
  }
  if (entry.expiresAt <= Date.now()) {
    store.delete(key);
    metrics.misses++;
    return undefined;
  }
  metrics.hits++;
  return entry.value;
}

function set(key, value, ttlMs = DEFAULT_TTL_MS) {
  if (store.size >= MAX_ENTRIES && !store.has(key)) {
    const oldestKey = store.keys().next().value;
    if (oldestKey !== undefined) store.delete(oldestKey);
  }
  store.set(key, {
    value,
    expiresAt: Date.now() + ttlMs
  });
}

function del(key) {
  store.delete(key);
}

function invalidatePrefix(prefix) {
  for (const key of store.keys()) {
    if (key.startsWith(prefix)) {
      store.delete(key);
    }
  }
}

function invalidateCalendarAndPriceCache() {
  invalidatePrefix('avail:');
  invalidatePrefix('price:');
}

function clear() {
  store.clear();
  metrics.hits = 0;
  metrics.misses = 0;
}

async function getOrSet(key, loader, ttlMs = DEFAULT_TTL_MS) {
  const cached = get(key);
  if (cached !== undefined) {
    return cached;
  }
  const fresh = await loader();
  set(key, fresh, ttlMs);
  return fresh;
}

function stats() {
  return {
    size: store.size,
    hits: metrics.hits,
    misses: metrics.misses
  };
}

module.exports = {
  DEFAULT_TTL_MS,
  get,
  set,
  del,
  invalidatePrefix,
  invalidateCalendarAndPriceCache,
  clear,
  getOrSet,
  stats
};
