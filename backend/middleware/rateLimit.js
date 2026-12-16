const { rateLimit } = require('express-rate-limit');

class UpstashRestStore {
  constructor(windowMs, prefix) {
    this.windowMs = windowMs;
    this.prefix = prefix;
    this.url = (process.env.UPSTASH_REDIS_REST_URL || '').replace(/\/+$/, '');
    this.token = process.env.UPSTASH_REDIS_REST_TOKEN || '';
  }

  async _pipeline(commands) {
    const res = await fetch(`${this.url}/pipeline`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(commands)
    });
    if (!res.ok) throw new Error(`Upstash HTTP ${res.status}`);
    return res.json();
  }

  async increment(key) {
    const redisKey = `rl:${this.prefix}:${key}`;
    const results = await this._pipeline([
      ['INCR', redisKey],
      ['PTTL', redisKey]
    ]);
    const totalHits = Number(results[0]?.result || 1);
    let pttl = Number(results[1]?.result ?? -1);
    if (pttl < 0) {
      await this._pipeline([['PEXPIRE', redisKey, this.windowMs]]);
      pttl = this.windowMs;
    }
    return {
      totalHits,
      resetTime: new Date(Date.now() + pttl)
    };
  }

  async decrement(key) {
    const redisKey = `rl:${this.prefix}:${key}`;
    await this._pipeline([['DECR', redisKey]]).catch(() => {});
  }

  async resetKey(key) {
    const redisKey = `rl:${this.prefix}:${key}`;
    await this._pipeline([['DEL', redisKey]]).catch(() => {});
  }
}

function createLimiter({ windowMs, max, prefix, message }) {
  const useUpstash = Boolean(
    process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN
  );

  const options = {
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    message: { success: false, message },
    validate: { xForwardedForHeader: false }
  };

  if (useUpstash) {
    options.store = new UpstashRestStore(windowMs, prefix);
  }

  return rateLimit(options);
}

const loginLimiter = createLimiter({
  windowMs: 15 * 60 * 1000,
  max: 5,
  prefix: 'login',
  message: 'Too many login attempts. Please try again after 15 minutes.'
});

const publicFormLimiter = createLimiter({
  windowMs: 60 * 60 * 1000,
  max: 5,
  prefix: 'form',
  message: 'Too many submissions from this IP. Please try again later.'
});

const apiLimiter = createLimiter({
  windowMs: 15 * 60 * 1000,
  max: 200,
  prefix: 'api',
  message: 'Too many requests. Please slow down and try again shortly.'
});

module.exports = { loginLimiter, publicFormLimiter, apiLimiter };
