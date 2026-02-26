/**
 * =============================================================================
 * src/middleware/auth.js — Authentication & Authorisation Middleware
 * =============================================================================
 *
 * WHAT:
 *   • `authenticate` — verifies the JWT in the Authorization header and
 *     attaches the decoded user payload to `req.user`.
 *   • `authorise(...roles)` — checks that `req.user.role` is in the allowed
 *     list.  Must be called AFTER `authenticate`.
 *
 * WHY:
 *   Many routes should only be accessible to logged-in users (authentication)
 *   and some should be restricted to specific roles like "instructor" or
 *   "admin" (authorisation).  Putting these checks in reusable middleware
 *   means we don't repeat the same code in every controller.
 *
 *   "Middleware" is a function that sits between the incoming request and
 *   the final route handler.  It can inspect the request, modify it, or
 *   short-circuit with an error response.
 *
 *   Authentication flow:
 *     1. Client sends:  Authorization: Bearer <token>
 *     2. `authenticate` extracts the token from the header.
 *     3. jwt.verify() checks the signature and expiry.
 *     4. If valid, the decoded payload (userId, role) is stored on req.user.
 *     5. next() passes control to the next middleware / route handler.
 *
 * HOW JWT works (simplified):
 *   • At login, the server creates a token:
 *       jwt.sign({ userId, role }, SECRET, { expiresIn: '7d' })
 *   • The token is a long string with three dot-separated parts:
 *       header.payload.signature
 *   • The client stores it (usually in localStorage) and sends it with
 *     every request in the Authorization header.
 *   • jwt.verify() re-derives the signature from the header + payload and
 *     compares it with the signature in the token.  If they match, the
 *     token hasn't been tampered with.
 *
 * Learn more:
 *   JWT intro  : https://jwt.io/introduction
 *   jsonwebtoken: https://www.npmjs.com/package/jsonwebtoken
 * =============================================================================
 */

const jwt      = require('jsonwebtoken');
const ApiError = require('../utils/ApiError');

// ---------------------------------------------------------------------------
// 1. authenticate — verify the JWT and attach req.user
// ---------------------------------------------------------------------------

/**
 * Express middleware that verifies a Bearer JWT token.
 *
 * On success, sets req.user = { userId, role } and calls next().
 * On failure, throws a 401 ApiError.
 *
 * @param {import('express').Request}  req
 * @param {import('express').Response} res
 * @param {Function} next
 */
function authenticate(req, _res, next) {
  // 1. Read the Authorization header.  It should look like:
  //    "Bearer eyJhbGciOiJIUzI1NiIs..."
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    // No token provided — the user is not logged in.
    throw new ApiError(401, 'Authentication required. Please provide a valid token in the Authorization header (Bearer <token>).');
  }

  // 2. Extract the token (everything after "Bearer ").
  const token = authHeader.split(' ')[1];

  try {
    // 3. Verify the token.  jwt.verify() will throw if:
    //    • The signature doesn't match (token was tampered with)
    //    • The token has expired (past `exp` claim)
    //    • The token is malformed
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // 4. Attach the payload to the request object so downstream handlers
    //    can access the current user's id and role.
    req.user = {
      userId: decoded.userId,
      role:   decoded.role,
    };

    // 5. Pass control to the next middleware / route handler.
    next();
  } catch (err) {
    // Provide friendly messages for common JWT errors.
    if (err.name === 'TokenExpiredError') {
      throw new ApiError(401, 'Token has expired. Please log in again.');
    }
    if (err.name === 'JsonWebTokenError') {
      throw new ApiError(401, 'Invalid token. Please log in again.');
    }
    throw new ApiError(401, 'Authentication failed.');
  }
}

// ---------------------------------------------------------------------------
// 2. authorise — role-based access control
// ---------------------------------------------------------------------------

/**
 * Factory function that returns middleware restricting access to certain roles.
 *
 * WHY a factory?  Because the allowed roles change per route.  We can't
 * hard-code them inside a single function.  Instead we return a NEW middleware
 * function that "closes over" the roles array.  This is a closure — one of
 * JavaScript's most powerful patterns.
 *
 * @param  {...string} roles - Roles allowed to continue (e.g. 'instructor', 'admin')
 * @returns {Function} Express middleware
 *
 * @example
 *   // Only instructors and admins can create courses:
 *   router.post('/courses', authenticate, authorise('instructor', 'admin'), createCourse);
 */
function authorise(...roles) {
  return (req, _res, next) => {
    // req.user is set by the `authenticate` middleware above.
    if (!req.user) {
      throw new ApiError(401, 'Authentication required before authorisation.');
    }

    if (!roles.includes(req.user.role)) {
      throw new ApiError(
        403,
        `Access denied. This action requires one of the following roles: ${roles.join(', ')}. Your role: ${req.user.role}.`
      );
    }

    next();
  };
}

module.exports = { authenticate, authorise };
