// Tiny in-memory rate limiter. For several server instances use a shared store such as Redis.
export function createLimiter({ windowMs = 15 * 60 * 1000, max = 30 } = {}) {
  const hits = new Map();
  setInterval(() => { const now = Date.now(); for (const [k, v] of hits) if (v.reset < now) hits.delete(k); }, Math.min(windowMs, 60 * 1000)).unref();
  /** true while `key` is still within its allowance */
  return (key) => {
    const now = Date.now();
    let h = hits.get(key);
    if (!h || h.reset < now) { h = { count: 0, reset: now + windowMs }; hits.set(key, h); }
    return ++h.count <= max;
  };
}

/** Express middleware. key(req) defaults to the client IP. */
export function rateLimit({ windowMs, max, key = (req) => req.ip } = {}) {
  const allow = createLimiter({ windowMs, max });
  return (req, res, next) => (allow(key(req)) ? next() : res.status(429).json({ error: 'too_many_requests' }));
}
