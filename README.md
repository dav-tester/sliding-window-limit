# sliding-window-limit

In-memory sliding window rate limiter. Unlike a fixed window it does not allow a
burst at the boundary: every hit is timestamped and only hits inside the last
`windowMs` count.

## Install

```sh
npm install sliding-window-limit
```

## Usage

```js
const { createLimiter } = require('sliding-window-limit');

const limiter = createLimiter({ windowMs: 60_000, max: 30 });

const res = limiter.consume('user-42');
if (!res.allowed) {
  // res.resetAt is a timestamp in ms
}
```

As Express middleware:

```js
app.use(createLimiter({ windowMs: 60_000, max: 100 }).middleware());
```

The middleware sets `X-RateLimit-Limit`, `X-RateLimit-Remaining` and
`X-RateLimit-Reset`, and answers `429` when the window is full.

## API

| method | description |
| --- | --- |
| `check(key)` | inspect the window without recording a hit |
| `consume(key, cost = 1)` | record hits and return the decision |
| `reset(key?)` | forget one key, or every key |
| `size()` | number of tracked keys |
| `middleware()` | Express-style middleware |

Every call returns `{ allowed, limit, remaining, resetAt, windowMs }`.

## Notes

- Keys are kept in memory; the limiter is per process.
- Pass `now` to control the clock in tests.

## License

MIT
