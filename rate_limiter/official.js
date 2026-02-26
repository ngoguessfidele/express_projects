import express from 'express';
import rateLimit, { ipKeyGenerator } from 'express-rate-limit';

const router = express.Router();

/* ---------- Official: Memory Store (method: general) ---------- */
const generalLimiter = rateLimit({
  windowMs: 30_000,
  max: 8,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler: (req, res) =>
    res.status(429).json({ method: 'general', error: 'Too many requests' }),
});

/* ---------- Official + API Key (method: key) ---------- */
const apiKeyLimiter = rateLimit({
  windowMs: 30_000,
  max: 15,
  keyGenerator: (req) => {
    const k = req.header('x-api-key');
    return k ? `api:${k}` : ipKeyGenerator(req);
  },
  handler: (req, res) => res.status(429).json({ method: 'key', error: 'API key rate limit exceeded' }),
});

/* ---------- Login Limiter (method: login) ---------- */
const loginLimiter = rateLimit({
  windowMs: 60_000,
  max: 4,
  handler: (req, res) => res.status(429).json({ method: 'login', error: 'Too many login attempts' }),
});

router.get('/general', generalLimiter, (req, res) => {
  res.json({ method: 'general', success: true, message: 'OK' });
});

router.get('/key', apiKeyLimiter, (req, res) => {
  const usedKey = req.header('x-api-key') || null;
  res.json({ method: 'key', success: true, by: usedKey ? `api:${usedKey}` : req.ip });
});

router.post('/login', loginLimiter, (req, res) => {
  res.json({ method: 'login', success: true, message: 'logged (dummy)' });
});

export default router;
