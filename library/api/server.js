/**
 * Server Entry Point
 * 
 * Seeds the default admin user, then starts the Express server.
 */
const app = require('./src/app');
const config = require('./src/config');
const { seedAdmin } = require('./src/models/store');

const startServer = async () => {
  // Seed the default admin account
  await seedAdmin();

  app.listen(config.port, () => {
    console.log(`\n🔷  Library Management API`);
    console.log(`   Environment : ${config.nodeEnv}`);
    console.log(`   Port        : ${config.port}`);
    console.log(`   URL         : http://localhost:${config.port}/api/health\n`);

    // Log all available endpoints
    console.log('Available Endpoints:');
    console.log('  GET /api/health');
    console.log('  POST /api/auth/register');
    console.log('  POST /api/auth/login');
    console.log('  POST /api/auth/logout');
    console.log('  GET /api/auth/me');
    console.log('  GET /api/books');
    console.log('  GET /api/books/:id');
    console.log('  POST /api/books');
    console.log('  PUT /api/books/:id');
    console.log('  DELETE /api/books/:id');
    console.log('  GET /api/patrons');
    console.log('  GET /api/patrons/:id');
    console.log('  POST /api/patrons');
    console.log('  PUT /api/patrons/:id');
    console.log('  DELETE /api/patrons/:id');
    console.log('  POST /api/loans/checkout');
    console.log('  POST /api/loans/return');
    console.log('  GET /api/loans');
    console.log('  GET /api/loans/overdue');
    console.log('  GET /api/loans/patron/:patronId');
    console.log('  GET /api/users');
    console.log('  GET /api/users/:id');
    console.log('  PUT /api/users/:id');
    console.log('  DELETE /api/users/:id');
    console.log('');
  });
};

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
