export interface LimiterOptions {
  /** window length in ms (default 60000) */
  windowMs?: number;
  /** maximum number of hits inside the window (default 60) */
  max?: number;
  /** custom key function, receives the request object */
  keyGenerator?: (req: unknown) => string;
  /** clock override, useful in tests */
  now?: () => number;
}

export interface LimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  resetAt: number;
  windowMs: number;
}

export interface Limiter {
  /** inspect without recording a hit */
  check(key: string): LimitResult;
  /** record `cost` hits (default 1) */
  consume(key: string, cost?: number): LimitResult;
  /** forget one key, or all keys when called without arguments */
  reset(key?: string): void;
  /** number of tracked keys */
  size(): number;
  /** Express-style middleware */
  middleware(): (req: any, res: any, next: () => void) => unknown;
}

export declare function createLimiter(options?: LimiterOptions): Limiter;
export declare function getDefaults(): LimiterOptions;
