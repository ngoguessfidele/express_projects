/**
 * =============================================================================
 * src/utils/asyncHandler.js — Async Route Wrapper
 * =============================================================================
 *
 * WHAT: A tiny wrapper that catches errors thrown inside async route handlers
 *       and forwards them to Express's error-handling middleware.
 *
 * WHY:  Express 4.x does NOT automatically catch errors from async functions.
 *       Without this wrapper, every async handler would need its own
 *       try/catch block — that's repetitive and easy to forget.
 *
 *       NOTE: Express 5.x (which this project uses) DOES handle async errors
 *       natively, but this wrapper is still a widely-used best practice and
 *       makes the intent explicit for educational clarity.
 *
 * HOW:  asyncHandler receives an async function and returns a NEW function
 *       that Express can call.  Inside, we invoke the original function and
 *       attach a .catch(next) so any rejected promise is passed to next(),
 *       which triggers the global error handler.
 *
 * PATTERN: Higher-Order Function — a function that takes a function and
 *          returns a new function.  Very common in JavaScript.
 *
 * @example
 *   // WITHOUT asyncHandler — verbose, repetitive
 *   router.get('/courses', async (req, res, next) => {
 *     try {
 *       const courses = await getCourses();
 *       res.json(courses);
 *     } catch (err) {
 *       next(err);  // easy to forget!
 *     }
 *   });
 *
 *   // WITH asyncHandler — clean and safe
 *   router.get('/courses', asyncHandler(async (req, res) => {
 *     const courses = await getCourses();
 *     res.json(courses);
 *   }));
 *
 * Learn more:
 *   https://expressjs.com/en/guide/error-handling.html
 * =============================================================================
 */

/**
 * Wrap an async Express route handler so rejected promises reach the
 * global error handler automatically.
 *
 * @param {Function} fn - An async (req, res, next) => {} handler
 * @returns {Function}  A wrapped handler that catches errors
 */
const asyncHandler = (fn) => (req, res, next) => {
  // Promise.resolve ensures even synchronous errors become rejections,
  // which .catch(next) will forward to the error-handling middleware.
  Promise.resolve(fn(req, res, next)).catch(next);
};

module.exports = asyncHandler;
