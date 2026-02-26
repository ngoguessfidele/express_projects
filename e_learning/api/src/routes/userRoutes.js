/**
 * =============================================================================
 * src/routes/userRoutes.js — User Profile Routes
 * =============================================================================
 *
 * ROUTES:
 *   GET    /api/users/me      — Get my profile  (authenticated)
 *   PUT    /api/users/me      — Update my profile (authenticated)
 *   GET    /api/users/:id     — Get any user's public profile (authenticated)
 *   GET    /api/users         — List all users (admin only)
 *
 * =============================================================================
 */

const { Router } = require('express');
const { getMe, updateMe, getUserById, getAllUsers } = require('../controllers/userController');
const { authenticate, authorise } = require('../middleware/auth');
const { validateUpdateProfile, validateIdParam } = require('../middleware/validators');

const router = Router();

// All user routes require authentication
router.use(authenticate);

// /me routes MUST come before /:id — otherwise Express treats "me" as an id.
router.get('/me', getMe);
router.put('/me', validateUpdateProfile, updateMe);

// Admin-only route to list all users
router.get('/', authorise('admin'), getAllUsers);

// Public profile by ID
router.get('/:id', validateIdParam, getUserById);

module.exports = router;
