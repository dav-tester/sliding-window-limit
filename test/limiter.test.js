'use strict';

const test = require('node:test');
const assert = require('node:assert');

const { createLimiter } = require('../index.js');

function clock(start) {
  let t = start;
  return { now: () => t, advance: (ms) => { t += ms; } };
}

test('allows up to the maximum inside the window', () => {
  const c = clock(1000);
  const limiter = createLimiter({ windowMs: 1000, max: 3, now: c.now });
  assert.strictEqual(limiter.consume('a').allowed, true);
  assert.strictEqual(limiter.consume('a').allowed, true);
  assert.strictEqual(limiter.consume('a').allowed, true);
  const blocked = limiter.consume('a');
  assert.strictEqual(blocked.allowed, false);
  assert.strictEqual(blocked.remaining, 0);
});

test('the window slides', () => {
  const c = clock(1000);
  const limiter = createLimiter({ windowMs: 1000, max: 2, now: c.now });
  limiter.consume('a');
  limiter.consume('a');
  assert.strictEqual(limiter.consume('a').allowed, false);
  c.advance(1001);
  assert.strictEqual(limiter.consume('a').allowed, true);
});

test('no burst at the window boundary', () => {
  const c = clock(0);
  const limiter = createLimiter({ windowMs: 1000, max: 2, now: c.now });
  limiter.consume('a');
  c.advance(900);
  limiter.consume('a');
  c.advance(200); // first hit is now 1100ms old, second is 200ms old
  const res = limiter.consume('a');
  assert.strictEqual(res.allowed, true);
  assert.strictEqual(limiter.consume('a').allowed, false);
});

test('check does not record a hit', () => {
  const limiter = createLimiter({ windowMs: 1000, max: 1, now: () => 0 });
  assert.strictEqual(limiter.check('a').allowed, true);
  assert.strictEqual(limiter.check('a').allowed, true);
  assert.strictEqual(limiter.consume('a').allowed, true);
  assert.strictEqual(limiter.check('a').allowed, false);
});

test('keys are independent', () => {
  const limiter = createLimiter({ windowMs: 1000, max: 1, now: () => 0 });
  assert.strictEqual(limiter.consume('a').allowed, true);
  assert.strictEqual(limiter.consume('b').allowed, true);
  assert.strictEqual(limiter.size(), 2);
});

test('consume with a cost', () => {
  const limiter = createLimiter({ windowMs: 1000, max: 5, now: () => 0 });
  assert.strictEqual(limiter.consume('a', 3).allowed, true);
  assert.strictEqual(limiter.consume('a', 3).allowed, false);
  assert.strictEqual(limiter.consume('a', 2).allowed, true);
});

test('reset clears one key or everything', () => {
  const limiter = createLimiter({ windowMs: 1000, max: 1, now: () => 0 });
  limiter.consume('a');
  limiter.consume('b');
  limiter.reset('a');
  assert.strictEqual(limiter.consume('a').allowed, true);
  limiter.reset();
  assert.strictEqual(limiter.size(), 0);
});

test('middleware sets headers and calls next', () => {
  const limiter = createLimiter({ windowMs: 1000, max: 1, now: () => 0 });
  const headers = {};
  const res = { setHeader: (k, v) => { headers[k] = v; } };
  let called = 0;
  const next = () => { called += 1; };
  const mw = limiter.middleware();
  mw({ ip: '1.2.3.4' }, res, next);
  assert.strictEqual(called, 1);
  assert.strictEqual(headers['X-RateLimit-Limit'], '1');
  assert.strictEqual(headers['X-RateLimit-Remaining'], '0');
  mw({ ip: '1.2.3.4' }, res, next);
  assert.strictEqual(called, 1);
});

test('middleware answers 429 when blocked', () => {
  const limiter = createLimiter({ windowMs: 1000, max: 0, now: () => 0 });
  let status = 0;
  const res = {
    setHeader: () => {},
    status: (code) => { status = code; return { send: () => undefined }; },
  };
  limiter.middleware()({ ip: '1.2.3.4' }, res, () => { throw new Error('should not run'); });
  assert.strictEqual(status, 429);
});
