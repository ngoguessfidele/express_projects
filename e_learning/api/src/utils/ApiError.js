/**
 * =============================================================================
 * src/utils/ApiError.js — Custom Application Error Class
 * =============================================================================
 *
 * WHAT: A small Error subclass that carries an HTTP status code alongside the
 *       usual error message.
 *
 * WHY:  JavaScript's built-in Error only has a `message` and a `stack`.
 *       When something goes wrong in a controller (e.g., "Course not found"),
 *       we need to tell the error-handler middleware WHICH HTTP status to send
 *       (404 in this case).  By attaching `statusCode` to the error object we
 *       keep that information flowing through the middleware chain automatically.
 *
 * HOW:  We extend the native Error class.  When we throw new ApiError(404, '…')
 *       anywhere in our code, the global errorHandler middleware (see
 *       src/middleware/errorHandler.js) catches it and returns the right status.
 *
 * PATTERN: This is called the "Application Error" or "Operational Error"
 *          pattern — it separates expected errors (bad input, missing resource)
 *          from unexpected bugs (null pointer, syntax error).
 *
 * Learn more about custom errors:
 *   https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Error#custom_error_types
 * =============================================================================
 */

class ApiError extends Error {
  /**
   * Create a new API error.
   *
   * @param {number} statusCode - HTTP status code (400, 401, 403, 404, 500…)
   * @param {string} message    - Human-readable error description
   *
   * @example
   *   throw new ApiError(404, 'Course not found');
   *   throw new ApiError(403, 'You do not have permission to edit this course');
   */
  constructor(statusCode, message) {
    // Call the parent Error constructor so `this.message` and `this.stack` work.
    super(message);

    // Attach the HTTP status code so the error handler can read it.
    this.statusCode = statusCode;

    // Mark this error as "operational" — meaning it was thrown deliberately,
    // not because of a programming bug.  The error handler uses this flag
    // to decide how much detail to reveal to the client.
    this.isOperational = true;

    // Capture the stack trace, excluding this constructor from the trace.
    // This makes debugging easier because the trace starts at the throw site.
    Error.captureStackTrace(this, this.constructor);
  }
}

module.exports = ApiError;
