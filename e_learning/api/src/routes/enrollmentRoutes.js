/**
 * =============================================================================
 * src/routes/enrollmentRoutes.js — Enrollment Routes
 * =============================================================================
 *
 * ROUTES:
 *   POST   /api/courses/:courseId/enroll   — Enroll in a course
 *   DELETE /api/courses/:courseId/enroll   — Unenroll from a course
 *   GET    /api/courses/my/enrollments     — List my enrolled courses
 *
 * NOTE: These routes are mounted under /api/courses in server.js,
 *       so the paths here start from that prefix.
 *
 * =============================================================================
 */

const { Router } = require('express');
const { enroll, unenroll, getMyEnrollments } = require('../controllers/enrollmentController');
const { authenticate } = require('../middleware/auth');
const { validateCourseIdParam } = require('../middleware/validators');

const router = Router();

// All enrollment routes require authentication
router.use(authenticate);

// List current user's enrollments
router.get('/my/enrollments', getMyEnrollments);

// Enroll / Unenroll
router.post('/:courseId/enroll', validateCourseIdParam, enroll);
router.delete('/:courseId/enroll', validateCourseIdParam, unenroll);

module.exports = router;
