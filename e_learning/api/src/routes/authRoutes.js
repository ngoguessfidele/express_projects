/**
 * =============================================================================
 * src/routes/authRoutes.js — Authentication Routes
 * =============================================================================
 *
 * WHAT: Defines the URL → handler mapping for registration and login.
 *
 * ROUTES:
 *   POST /api/auth/register — Create a new account
 *   POST /api/auth/login    — Authenticate and get a JWT
 *
 * HOW:
 *   1. Create an Express Router (a mini-app that handles a group of routes).
 *   2. Attach validation middleware BEFORE the controller so bad input never
 *      reaches the business logic.
 *   3. Export the router — server.js mounts it under /api/auth.
 *
 * Learn more: https://expressjs.com/en/guide/routing.html
 * =============================================================================
 */

const { Router } = require('express');
const { register, login } = require('../controllers/authController');
const { validateRegister, validateLogin } = require('../middleware/validators');

const router = Router();

// POST /api/auth/register
router.post('/register', validateRegister, register);

// POST /api/auth/login
router.post('/login', validateLogin, login);

module.exports = router;
