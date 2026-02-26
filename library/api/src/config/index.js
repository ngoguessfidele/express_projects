/**
 * ============================================================================
 * APPLICATION CONFIGURATION
 * ============================================================================
 *
 * WHY THIS FILE EXISTS:
 * ---------------------
 * Instead of scattering `process.env.SOME_VAR` calls all over the codebase, we
 * load every setting in ONE place and export a plain JavaScript object.  This
 * pattern is called "centralized configuration" and it gives us:
 *
 *   1. A single source of truth – change a default here, it changes everywhere.
 *   2. Easy testing – you can mock this object in tests.
 *   3. Validation – you can add checks to fail fast if a required value is missing.
 *
 * HOW IT WORKS:
 * -------------
 *   • `require('dotenv').config()` reads the `.env` file in the project root
 *     and loads every KEY=VALUE pair into `process.env`.
 *   • We then read from `process.env` with sensible fallback defaults using
 *     the `||` (OR) operator.  For numbers we use `parseInt()` because
 *     environment variables are ALWAYS strings.
 *
 * BEGINNER TIP:
 * -------------
 *   Never commit your real `.env` file to git – it may contain secrets.
 *   Commit `.env.example` instead so other developers know which variables
 *   they need to provide.
 * ============================================================================
 */

// Load variables from the .env file into process.env
require('dotenv').config();

const config = {
  // ── Server ──────────────────────────────────────────────────────────────
  // The port Express will listen on.  `parseInt(value, 10)` converts the
  // string "3000" to the number 3000 (base-10).
  port: parseInt(process.env.PORT, 10) || 3000,

  // "development" enables verbose error messages; "production" hides them.
  nodeEnv: process.env.NODE_ENV || 'development',

  // ── JWT (JSON Web Tokens) ───────────────────────────────────────────────
  // The secret key used to SIGN and VERIFY tokens.  Anyone who knows this
  // key can forge tokens, so keep it secret in production!
  jwtSecret: process.env.JWT_SECRET || 'fallback_secret_change_me',

  // How long a token stays valid. Examples: '1h', '7d', '24h'.
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '24h',

  // ── CORS (Cross-Origin Resource Sharing) ────────────────────────────────
  // Which frontend origins are allowed to call this API.
  // '*' means "allow everyone" – fine for development, restrict in production.
  corsOrigin: process.env.CORS_ORIGIN || '*',

  // ── Rate Limiting ───────────────────────────────────────────────────────
  // Limits how many requests a single IP can make within a time window.
  // This protects against denial-of-service (DoS) and brute-force attacks.

  // Global limiter: applies to ALL routes
  rateLimitWindowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS, 10) || 15 * 60 * 1000, // 15 minutes
  rateLimitMaxRequests: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS, 10) || 100,       // 100 requests per window

  // Auth limiter: stricter limit for login / register to stop password guessing
  authRateLimitWindowMs: parseInt(process.env.AUTH_RATE_LIMIT_WINDOW_MS, 10) || 15 * 60 * 1000, // 15 minutes
  authRateLimitMaxRequests: parseInt(process.env.AUTH_RATE_LIMIT_MAX_REQUESTS, 10) || 10,       // only 10 attempts

  // ── Business Rules ──────────────────────────────────────────────────────
  // These are library-specific settings that control application behavior.
  maxBooksPerPatron: 5,          // A patron can borrow at most 5 books at a time
  defaultLoanDurationDays: 14,   // Books are due 14 days after checkout
  bcryptSaltRounds: 10,          // Higher = more secure but slower hashing (10 is standard)
};

module.exports = config;
