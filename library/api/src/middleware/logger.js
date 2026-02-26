/**
 * ============================================================================
 * REQUEST LOGGING MIDDLEWARE
 * ============================================================================
 *
 * WHAT THIS DOES:
 * ---------------
 * Logs every HTTP request that hits the server in this format:
 *   [2026-02-10T06:15:42.000Z] GET /api/books 200 - 12ms
 *    ^timestamp                ^method ^URL   ^status ^time
 *
 * This is invaluable for debugging ("did the request even reach the server?"),
 * performance monitoring ("why is this endpoint slow?"), and auditing.
 *
 * HOW IT WORKS:
 * -------------
 *   1. When a request comes in, we record the current time (`Date.now()`).
 *   2. We attach a listener to the `finish` event of the response object.
 *      This event fires AFTER Express has finished sending the response.
 *   3. Inside the listener, we calculate how many milliseconds elapsed.
 *
 * WHY `res.on('finish', ...)` INSTEAD OF LOGGING IMMEDIATELY?
 * -----------------------------------------------------------
 * At the start of the middleware, we don't know the status code yet
 * (it hasn't been set by the route handler).  The `finish` event fires
 * after the response is fully sent, so `res.statusCode` is available.
 *
 * BEGINNER TIP – Event Emitters:
 * Node.js objects like `res` are "EventEmitters".  You can listen for events
 * with `.on('eventName', callback)`.  Common response events: 'finish', 'close'.
 * ============================================================================
 */

const logger = (req, res, next) => {
  // Record when the request started (milliseconds since epoch)
  const start = Date.now();

  // Listen for the response to finish, THEN log.
  // This runs asynchronously – it does NOT block the response from being sent.
  res.on('finish', () => {
    const duration = Date.now() - start;  // How long the request took
    const logLine = `[${new Date().toISOString()}] ${req.method} ${req.originalUrl} ${res.statusCode} - ${duration}ms`;
    console.log(logLine);
  });

  // IMPORTANT: call next() so the request continues to the next middleware.
  // If you forget this, the request will hang forever!
  next();
};

module.exports = logger;
