/**
 * =============================================================================
 * src/middleware/requestLogger.js — Simple HTTP Request Logger
 * =============================================================================
 *
 * WHAT: Logs every incoming request's method, URL, and response status code
 *       to the console.
 *
 * WHY:  During development, seeing each request as it arrives is invaluable
 *       for debugging.  In production you'd use a structured logger like
 *       winston or pino — this is a lightweight educational version.
 *
 * HOW:  We hook into the response's 'finish' event (fires after the response
 *       has been fully sent) to capture the final status code.
 *
 * Learn more about middleware: https://expressjs.com/en/guide/using-middleware.html
 * =============================================================================
 */

/**
 * Express middleware that logs each request to the console.
 *
 * Output format:
 *   [2024-01-15T10:30:00.000Z] GET    /api/courses  → 200  (45 ms)
 *
 * @param {import('express').Request}  req
 * @param {import('express').Response} res
 * @param {Function} next
 */
function requestLogger(req, res, next) {
  const start = Date.now();

  // The 'finish' event fires when the response has been sent to the client.
  res.on('finish', () => {
    const duration = Date.now() - start;
    const timestamp = new Date().toISOString();
    const method = req.method.padEnd(6);  // Align output: "GET   ", "POST  "
    const url = req.originalUrl;
    const status = res.statusCode;

    // Colour-code the status for quick scanning in the terminal.
    let statusColour;
    if (status >= 500) statusColour = '\x1b[31m';       // Red
    else if (status >= 400) statusColour = '\x1b[33m';  // Yellow
    else if (status >= 300) statusColour = '\x1b[36m';  // Cyan
    else statusColour = '\x1b[32m';                      // Green
    const reset = '\x1b[0m';

    console.log(
      `[${timestamp}] ${method} ${url}  → ${statusColour}${status}${reset}  (${duration} ms)`
    );
  });

  next();
}

module.exports = requestLogger;
