/**
 * Auth Routes
 * POST /api/auth/register  – Public (rate-limited)
 * POST /api/auth/login     – Public (rate-limited)
 * POST /api/auth/logout    – Protected
 * GET  /api/auth/me        – Protected
 */
const { Router } = require('express');
const rateLimit = require('express-rate-limit');
const config = require('../config');
const authenticate = require('../middleware/auth');
const validate = require('../middleware/validate');
const { registerValidation, loginValidation } = require('../middleware/validators');
const { register, login, logout, getMe } = require('../controllers/authController');

const router = Router();

// Rate limiter specifically for auth endpoints to prevent brute-force attacks
const authLimiter = rateLimit({
  windowMs: config.authRateLimitWindowMs,
  max: config.authRateLimitMaxRequests,
  message: { success: false, message: 'Too many authentication attempts. Please try again later.' },
  standardHeaders: true,
  legacyHeaders: false,
});

router.post('/register', authLimiter, registerValidation, validate, register);
router.post('/login', authLimiter, loginValidation, validate, login);
router.post('/logout', authenticate, logout);
router.get('/me', authenticate, getMe);

module.exports = router;
