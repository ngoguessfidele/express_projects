/**
 * =============================================================================
 * src/routes/progressRoutes.js — Progress Tracking Routes
 * =============================================================================
 *
 * ROUTES:
 *   POST /api/progress/:courseId/:lessonId — Mark a lesson as complete
 *   GET  /api/progress/:courseId           — Get progress for a course
 *
 * =============================================================================
 */

const { Router } = require('express');
const { markLessonComplete, getCourseProgress } = require('../controllers/progressController');
const { authenticate } = require('../middleware/auth');
const { validateCourseIdParam, validateLessonIdParam } = require('../middleware/validators');

const router = Router();

// All progress routes require authentication
router.use(authenticate);

// Get progress for a course
router.get('/:courseId', validateCourseIdParam, getCourseProgress);

// Mark a lesson as complete
router.post('/:courseId/:lessonId', validateCourseIdParam, validateLessonIdParam, markLessonComplete);

module.exports = router;
