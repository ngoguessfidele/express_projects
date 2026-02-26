/**
 * =============================================================================
 * src/middleware/errorHandler.js — Global Error-Handling Middleware
 * =============================================================================
 *
 * WHAT: A single place that catches ALL errors thrown or passed via next(err)
 *       anywhere in the application and sends a consistent JSON error response.
 *
 * WHY:  Without a centralised handler, every route would need its own
 *       try/catch with response formatting — duplicated, inconsistent, and
 *       easy to forget.  Express recognises error middleware by its FOUR
 *       parameters: (err, req, res, next).
 *
 * HOW:
 *   • If the error is an ApiError (isOperational === true), we trust its
 *     statusCode and message and send them to the client.
 *   • If it's an unexpected error (a bug), we log the full stack and return
 *     a generic 500 so we don't leak internal details.
 *
 * Learn more: https://expressjs.com/en/guide/error-handling.html
 * =============================================================================
 */

/**
 * Global error handler — MUST have exactly 4 parameters so Express treats
 * it as error middleware.
 *
 * @param {Error}  err  - The error object
 * @param {import('express').Request}  req
 * @param {import('express').Response} res
 * @param {Function} next
 */
function errorHandler(err, _req, res, _next) {
  // 1. Determine the status code.
  //    • ApiError instances carry their own statusCode.
  //    • For anything else, default to 500 (Internal Server Error).
  const statusCode = err.statusCode || 500;

  // 2. Determine the message.
  //    • Operational errors (ApiError) have safe, user-facing messages.
  //    • Unexpected errors should NOT leak details — use a generic message.
  const message = err.isOperational
    ? err.message
    : 'An unexpected error occurred. Please try again later.';

  // 3. Log the error for debugging (always — even for operational errors).
  //    In production you'd send this to a logging service (Sentry, Datadog…).
  if (!err.isOperational) {
    console.error('💥 UNEXPECTED ERROR:', err);
  } else {
    console.error(`⚠️  ${statusCode} — ${err.message}`);
  }

  // 4. Send the JSON response.
  res.status(statusCode).json({
    success: false,
    message,
    // In development, include the stack trace for easier debugging.
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack }),
  });
}

module.exports = errorHandler;
