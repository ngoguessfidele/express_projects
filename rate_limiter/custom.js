import express from 'express';

const router = express.Router();

/* ---------- Custom Fixed Window (method: fixed) ---------- */
const FIXED_LIMIT = 10;
const FIXED_WINDOW_MS = 30_000;
const fixedStore = new Map(); // ip -> { count, windowStart }

function fixedWindowLimiter(req, res, next) {
  const key = req.ip;
  const now = Date.now();
  const entry = fixedStore.get(key);

  if (!entry || now - entry.windowStart >= FIXED_WINDOW_MS) {
    fixedStore.set(key, { count: 1, windowStart: now });
    return next();
  }

  if (entry.count >= FIXED_LIMIT) {
    return res.status(429).json({ method: 'fixed', error: 'Fixed window rate limit exceeded' });
  }

  entry.count += 1;
  fixedStore.set(key, entry);
  return next();
}

/* ---------- Custom Sliding Window (method: sliding) ---------- */
const SLIDING_LIMIT = 12;
const SLIDING_WINDOW_MS = 30_000;
const slidingStore = new Map(); // ip -> [timestamps]

function slidingWindowLimiter(req, res, next) {
  const key = req.ip;
  const now = Date.now();
  const windowStart = now - SLIDING_WINDOW_MS;
  let arr = slidingStore.get(key) || [];

  arr = arr.filter(ts => ts > windowStart);

  if (arr.length >= SLIDING_LIMIT) {
    const oldest = arr[0];
    const resetIn = Math.ceil((SLIDING_WINDOW_MS - (now - oldest)) / 1000);
    return res.status(429).json({ method: 'sliding', error: 'Sliding window rate limit exceeded', resetIn });
  }

  arr.push(now);
  slidingStore.set(key, arr);
  return next();
}

/* ---------- Token Bucket (method: bucket) ---------- */
const BUCKET_CAPACITY = 15;
const BUCKET_FILL_RATE = 0.5; // tokens per second
const bucketStore = new Map(); // ip -> { tokens, last }

function tokenBucketLimiter(req, res, next) {
  const key = req.ip;
  const now = Date.now();
  const prev = bucketStore.get(key) || { tokens: BUCKET_CAPACITY, last: now };

  const elapsedSec = (now - prev.last) / 1000;
  let tokens = Math.min(BUCKET_CAPACITY, prev.tokens + elapsedSec * BUCKET_FILL_RATE);
  const last = now;

  if (tokens >= 1) {
    tokens -= 1;
    bucketStore.set(key, { tokens, last });
    return next();
  }

  bucketStore.set(key, { tokens, last });
  return res.status(429).json({ method: 'bucket', error: 'Token bucket exhausted' });
}

router.get('/fixed', fixedWindowLimiter, (req, res) => {
  const key = req.ip;
  const e = fixedStore.get(key) || { count: 0, windowStart: Date.now() };
  const remaining = Math.max(0, FIXED_LIMIT - e.count);
  const windowReset = Math.ceil((e.windowStart + FIXED_WINDOW_MS - Date.now()) / 1000);
  res.json({ method: 'fixed', success: true, count: e.count, remaining, windowResetIn: windowReset > 0 ? windowReset : 0 });
});

router.get('/sliding', slidingWindowLimiter, (req, res) => {
  const key = req.ip;
  const arr = slidingStore.get(key) || [];
  const remaining = Math.max(0, SLIDING_LIMIT - arr.length);
  res.json({ method: 'sliding', success: true, requestsInWindow: arr.length, remaining });
});

router.get('/bucket', tokenBucketLimiter, (req, res) => {
  const key = req.ip;
  const entry = bucketStore.get(key) || { tokens: BUCKET_CAPACITY };
  res.json({ method: 'bucket', success: true, tokensLeft: Number((entry.tokens || 0).toFixed(3)), capacity: BUCKET_CAPACITY, refillRatePerSec: BUCKET_FILL_RATE });
});

export default router;
