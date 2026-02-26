/**
 * ============================================================================
 * AUTHENTICATION MIDDLEWARE
 * ============================================================================
 *
 * WHAT IS MIDDLEWARE?
 * ------------------
 * In Express, middleware is a function that sits BETWEEN the incoming request
 * and the final route handler.  It can:
 *   • Inspect or modify the request / response objects.
 *   • End the request-response cycle early (e.g. send a 401 error).
 *   • Call `next()` to pass control to the NEXT middleware or route handler.
 *
 * Think of middleware as a chain of security checkpoints at an airport.
 * Each checkpoint inspects your boarding pass before letting you through.
 *
 * WHAT THIS MIDDLEWARE DOES:
 * -------------------------
 *   1. Reads the `Authorization` header from the incoming request.
 *   2. Extracts the JWT token (format: "Bearer <token>").
 *   3. Checks if the token has been blacklisted (i.e. the user logged out).
 *   4. Verifies the token's signature and expiration.
 *   5. If valid, attaches the decoded user info to `req.user` so that
 *      subsequent middleware and route handlers know WHO is making the request.
 *   6. If invalid, sends back a 401 Unauthorized response.
 *
 * USAGE IN ROUTES:
 * ----------------
 *   router.get('/profile', authenticate, (req, res) => {
 *     // req.user is available here because `authenticate` set it
 *     res.json(req.user);
 *   });
 * ============================================================================
 */

const { verifyToken } = require('../utils/token');
const { blacklistedTokens } = require('../models/store');

/**
 * Express middleware function.  The signature `(req, res, next)` tells Express
 * this is a regular middleware (error handlers have 4 arguments).
 */
const authenticate = (req, res, next) => {
  try {
    // ── Step 1: Get the Authorization header ─────────────────────────────
    // Clients send the token like this:
    //   Authorization: Bearer eyJhbGciOiJIUzI1NiIs...
    const authHeader = req.headers.authorization;

    // If the header is missing or doesn't start with "Bearer ", reject.
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ success: false, message: 'Access denied. No token provided.' });
    }

    // ── Step 2: Extract the token part (everything after "Bearer ") ──────
    const token = authHeader.split(' ')[1];

    // ── Step 3: Check the blacklist (logged-out tokens) ─────────────────
    // When a user logs out, their token is added to `blacklistedTokens`.
    // Even though the token is technically still valid (not expired), we
    // treat it as revoked.
    if (blacklistedTokens.has(token)) {
      return res.status(401).json({ success: false, message: 'Token has been invalidated. Please login again.' });
    }

    // ── Step 4: Verify the token's signature and expiration ─────────────
    // `verifyToken` will throw an error if the token is invalid or expired.
    const decoded = verifyToken(token);

    // ── Step 5: Attach user info to the request object ──────────────────
    // After this line, any downstream handler can read `req.user` to know
    // the authenticated user's id, username, and role.
    req.user = decoded;

    // Also store the raw token string – needed later for the logout endpoint
    // to know which token to blacklist.
    req.token = token;

    // ── Step 6: Pass control to the next middleware / route handler ──────
    next();
  } catch (error) {
    // Handle specific JWT errors with user-friendly messages
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({ success: false, message: 'Token has expired. Please login again.' });
    }
    return res.status(401).json({ success: false, message: 'Invalid token.' });
  }
};

module.exports = authenticate;
