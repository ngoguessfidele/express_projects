/**
 * ============================================================================
 * CENTRALIZED ERROR-HANDLING MIDDLEWARE
 * ============================================================================
 *
 * WHY CENTRALIZE ERROR HANDLING?
 * ------------------------------
 * Without a centralized handler, every route would need its own try/catch
 * with its own error response format.  By having ONE place, we guarantee:
 *   • Consistent JSON error format across the entire API.
 *   • Proper logging of every unhandled error.
 *   • No accidental leaking of stack traces in production.
 *
 * Express has TWO special types of middleware for errors:
 *   1. "404 Not Found" handler – a regular middleware placed AFTER all routes.
 *   2. "Error handler" – identified by having FOUR parameters (err, req, res, next).
 *
 * ORDER MATTERS:
 * --------------
 *   In app.js we register them AFTER all route definitions:
 *     app.use(notFound);      // catches unmatched routes
 *     app.use(errorHandler);  // catches thrown errors
 * ============================================================================
 */

/**
 * 404 Not Found handler.
 *
 * This middleware runs when NO route matched the incoming request.
 * Express goes through all routes top-to-bottom; if none match and none
 * send a response, this middleware takes over.
 *
 * WHY NOT A DEFAULT Express 404?
 * Express would send an HTML page by default, but our API clients expect JSON.
 */
const notFound = (req, res, next) => {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  });
};

/**
 * Global error handler.
 *
 * Express recognizes this as an error handler because it has FOUR parameters.
 * Any time a route or middleware calls `next(error)` or throws an unhandled
 * error, Express skips all remaining regular middleware and jumps here.
 *
 * @param {Error} err   - The error object (may have a custom `.statusCode`).
 * @param {Object} req  - Express request.
 * @param {Object} res  - Express response.
 * @param {Function} _next - Must be declared (4 args) even if unused.
 */
const errorHandler = (err, req, res, _next) => {
  // Always log the full error on the server for debugging
  console.error(`[ERROR] ${err.stack || err.message}`);

  // Use the error's statusCode if set, otherwise default to 500
  const statusCode = err.statusCode || 500;

  // In PRODUCTION, hide internal details for 500 errors to avoid
  // leaking implementation info to attackers.
  // In DEVELOPMENT, show the real error message for easier debugging.
  const message =
    process.env.NODE_ENV === 'production' && statusCode === 500
      ? 'Internal server error'
      : err.message || 'Internal server error';

  res.status(statusCode).json({
    success: false,
    message,
    // Include the stack trace only in non-production environments.
    // The `...()` spread syntax conditionally adds the `stack` property.
    ...(process.env.NODE_ENV !== 'production' && { stack: err.stack }),
  });
};

module.exports = { notFound, errorHandler };
