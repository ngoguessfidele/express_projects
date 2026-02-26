/**
 * =============================================================================
 * server.js — Main Entry Point for the E-Learning API
 * =============================================================================
 *
 * WHAT: This file boots the Express application, wires up all middleware and
 *       routes, ensures the data directory exists, and starts listening for
 *       incoming HTTP requests.
 *
 * WHY:  Every Express app needs a single entry point that composes everything
 *       together.  Keeping this file thin (just wiring, no business logic)
 *       follows the "Separation of Concerns" principle — individual pieces
 *       live in /src and can be tested or replaced independently.
 *
 * HOW:
 *   1. Load environment variables from .env using dotenv.
 *   2. Import Express and third-party security / utility middleware.
 *   3. Apply "global" middleware (helmet, cors, JSON parsing, rate-limiter).
 *   4. Mount route groups under their URL prefixes.
 *   5. Attach the global error-handling middleware (must be last).
 *   6. Initialise the data directory, then start listening.
 *
 * Learn more about Express: https://expressjs.com/en/starter/hello-world.html
 * =============================================================================
 */

// -----------------------------------------------------------------------------
// 1. Load environment variables FIRST — before any other code reads process.env
// -----------------------------------------------------------------------------
// dotenv reads the ".env" file and adds its key=value pairs to process.env.
// We call it as early as possible so every module sees the values.
// Learn more: https://www.npmjs.com/package/dotenv
require('dotenv').config();

// -----------------------------------------------------------------------------
// 2. Import dependencies
// -----------------------------------------------------------------------------
const express = require('express');   // The web framework
const helmet  = require('helmet');    // Sets security-related HTTP headers
const cors    = require('cors');      // Enables Cross-Origin Resource Sharing

// Our own modules  ——  organised by responsibility
const { initDataDir }   = require('./src/models/dataStore');
const errorHandler       = require('./src/middleware/errorHandler');
const requestLogger      = require('./src/middleware/requestLogger');

// Route modules
const authRoutes       = require('./src/routes/authRoutes');
const userRoutes       = require('./src/routes/userRoutes');
const courseRoutes     = require('./src/routes/courseRoutes');
const enrollmentRoutes = require('./src/routes/enrollmentRoutes');
const progressRoutes   = require('./src/routes/progressRoutes');

// -----------------------------------------------------------------------------
// 3. Create the Express application
// -----------------------------------------------------------------------------
// express() returns an "app" object — the heart of every Express project.
// We attach middleware and routes to it, then tell it to listen on a port.
const app = express();

// -----------------------------------------------------------------------------
// 4. Global middleware — applied to EVERY incoming request
// -----------------------------------------------------------------------------

// helmet() adds many HTTP headers that protect against common attacks
// (XSS, clickjacking, MIME-sniffing, etc.).  Always use it in production.
// Learn more: https://helmetjs.github.io/
app.use(helmet());

// cors() tells browsers which origins are allowed to call this API.
// By default it allows ALL origins — fine for development.  In production you
// should restrict it:  cors({ origin: 'https://yourfrontend.com' })
// Learn more: https://www.npmjs.com/package/cors
app.use(cors());

// express.json() is built-in middleware that parses incoming JSON bodies.
// Without it, req.body would be undefined for POST / PUT requests.
// "limit" prevents gigantic payloads from crashing the server.
// Learn more: https://expressjs.com/en/api.html#express.json
app.use(express.json({ limit: '10kb' }));

// Our custom request logger prints method, URL, and status for every request.
// This is invaluable for debugging during development.
app.use(requestLogger);

// -----------------------------------------------------------------------------
// 5. Mount route groups
// -----------------------------------------------------------------------------
// Each router handles a logical "section" of the API.  The first argument is
// the URL prefix — Express will strip it before passing to the router.
//
// Example: a POST to "/api/auth/register" hits authRoutes' "/register" handler.
app.use('/api/auth',       authRoutes);
app.use('/api/users',      userRoutes);
app.use('/api/courses',    courseRoutes);
app.use('/api/courses',    enrollmentRoutes);   // /api/courses/:courseId/enroll
app.use('/api/progress',   progressRoutes);

// Root route — welcome message with available endpoints.
app.get('/', (_req, res) => {
  res.json({
    success: true,
    message: 'Welcome to the E-Learning API',
    version: '1.0.0',
    endpoints: {
      auth:        '/api/auth',
      users:       '/api/users',
      courses:     '/api/courses',
      enrollments: '/api/courses/:courseId/enroll',
      progress:    '/api/progress',
      health:      '/api/health'
    }
  });
});

// Simple health-check endpoint — useful for monitoring tools.
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Catch-all for undefined routes — returns a helpful 404 instead of the
// default Express HTML page.
app.all('/{*path}', (req, res) => {
  res.status(404).json({
    success: false,
    message: `Route ${req.method} ${req.originalUrl} not found. Check the API docs at /docs or the README.`
  });
});

// -----------------------------------------------------------------------------
// 6. Global error handler — MUST be registered LAST
// -----------------------------------------------------------------------------
// Express recognises error-handling middleware by its 4-parameter signature:
//   (err, req, res, next)
// Any error thrown or passed via next(err) will land here.
app.use(errorHandler);

// -----------------------------------------------------------------------------
// 7. Log all available endpoints
// -----------------------------------------------------------------------------
function logAllRoutes() {
  console.log('\nAvailable API Endpoints:');
  console.log('='.repeat(60));

  const routes = [
    // Auth
    'POST /api/auth/register',
    'POST /api/auth/login',
    // Users
    'GET /api/users/me',
    'PUT /api/users/me',
    'GET /api/users/:id',
    'GET /api/users (admin only)',
    // Courses
    'GET /api/courses',
    'GET /api/courses/:id',
    'POST /api/courses (instructor/admin)',
    'PUT /api/courses/:id (instructor/admin)',
    'DELETE /api/courses/:id (instructor/admin)',
    // Lessons
    'GET /api/courses/:courseId/lessons',
    'POST /api/courses/:courseId/lessons (instructor/admin)',
    'PUT /api/courses/:courseId/lessons/:lessonId (instructor/admin)',
    'DELETE /api/courses/:courseId/lessons/:lessonId (instructor/admin)',
    // Enrollments
    'GET /api/courses/my/enrollments',
    'POST /api/courses/:courseId/enroll',
    'DELETE /api/courses/:courseId/enroll',
    // Progress
    'GET /api/progress/:courseId',
    'POST /api/progress/:courseId/:lessonId',
    // Health
    'GET /api/health',
    'GET /'
  ];

  routes.forEach(route => {
    console.log(`  ${route}`);
  });

  console.log('='.repeat(60));
  console.log(`Total endpoints: ${routes.length}\n`);
}

// -----------------------------------------------------------------------------
// 8. Start the server
// -----------------------------------------------------------------------------
const PORT = process.env.PORT || 3000;

/**
 * Boot sequence:
 *   1. Create /data directory + empty JSON files if they don't exist.
 *   2. Then start listening for HTTP requests.
 *
 * We await initDataDir() because the API can't function without data files.
 */
async function startServer() {
  try {
    await initDataDir();
    logAllRoutes();  // Log all endpoints
    app.listen(PORT, () => {
      console.log('='.repeat(60));
      console.log(`  E-Learning API running on http://localhost:${PORT}`);
      console.log(`  Environment: ${process.env.NODE_ENV || 'development'}`);
      console.log('='.repeat(60));
    });
  } catch (err) {
    console.error('Failed to start server:', err);
    process.exit(1);
  }
}

startServer();
