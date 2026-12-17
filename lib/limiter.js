'use strict';

const defaults = {
  windowMs: 60000,
  max: 60,
  keyGenerator: null,
  now: null,
};

function configure(partial) {
  if (partial && typeof partial === 'object') Object.assign(defaults, partial);
}

function getDefaults() {
  return Object.assign({}, defaults);
}

function createLimiter(options) {
  const opts = Object.assign({}, defaults, options || {});
  const clock = typeof opts.now === 'function' ? opts.now : Date.now;
  const buckets = new Map();

  function prune(key, t) {
    const arr = buckets.get(key);
    if (!arr) return [];
    const cutoff = t - opts.windowMs;
    let i = 0;
    while (i < arr.length && arr[i] <= cutoff) i += 1;
    if (i > 0) arr.splice(0, i);
    return arr;
  }

  function check(key) {
    const t = clock();
    const arr = prune(key, t);
    if (arr.length === 0) buckets.set(key, arr);
    const remaining = Math.max(0, opts.max - arr.length - 1);
    const resetAt = arr.length ? arr[0] + opts.windowMs : t + opts.windowMs;
    return {
      allowed: arr.length < opts.max,
      limit: opts.max,
      remaining: arr.length < opts.max ? remaining : 0,
      resetAt: resetAt,
      windowMs: opts.windowMs,
    };
  }

  function consume(key, cost) {
    const n = typeof cost === 'number' && cost > 0 ? Math.floor(cost) : 1;
    const t = clock();
    const arr = prune(key, t);
    if (arr.length === 0) buckets.set(key, arr);
    if (arr.length + n > opts.max) {
      return {
        allowed: false,
        limit: opts.max,
        remaining: Math.max(0, opts.max - arr.length),
        resetAt: arr.length ? arr[0] + opts.windowMs : t + opts.windowMs,
        windowMs: opts.windowMs,
      };
    }
    for (let i = 0; i < n; i += 1) arr.push(t);
    return {
      allowed: true,
      limit: opts.max,
      remaining: Math.max(0, opts.max - arr.length),
      resetAt: arr[0] + opts.windowMs,
      windowMs: opts.windowMs,
    };
  }

  function reset(key) {
    if (key === undefined) buckets.clear();
    else buckets.delete(key);
  }

  function size() {
    return buckets.size;
  }

  function keyFor(req) {
    if (typeof opts.keyGenerator === 'function') return String(opts.keyGenerator(req));
    return String((req && (req.ip || (req.socket && req.socket.remoteAddress))) || 'anonymous');
  }

  function middleware() {
    return function rateLimitMiddleware(req, res, next) {
      const result = consume(keyFor(req), 1);
      if (res && typeof res.setHeader === 'function') {
        res.setHeader('X-RateLimit-Limit', String(result.limit));
        res.setHeader('X-RateLimit-Remaining', String(result.remaining));
        res.setHeader('X-RateLimit-Reset', String(Math.ceil(result.resetAt / 1000)));
      }
      if (!result.allowed) {
        if (res && typeof res.status === 'function') {
          res.status(429).send('Too many requests');
          return undefined;
        }
        if (res && typeof res.end === 'function') {
          res.statusCode = 429;
          res.end('Too many requests');
          return undefined;
        }
        return undefined;
      }
      return next();
    };
  }

  return {
    check: check,
    consume: consume,
    reset: reset,
    size: size,
    middleware: middleware,
  };
}

module.exports = {
  createLimiter: createLimiter,
  configure: configure,
  getDefaults: getDefaults,
};
