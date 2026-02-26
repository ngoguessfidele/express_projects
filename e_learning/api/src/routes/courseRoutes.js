/**
 * =============================================================================
 * src/routes/courseRoutes.js — Course & Lesson Routes
 * =============================================================================
 *
 * ROUTES — Courses:
 *   GET    /api/courses              — List all courses (public)
 *   GET    /api/courses/:id          — Get a single course (public)
 *   POST   /api/courses              — Create a course (instructor/admin)
 *   PUT    /api/courses/:id          — Update a course (owner/admin)
 *   DELETE /api/courses/:id          — Delete a course (owner/admin)
 *
 * ROUTES — Lessons (nested):
 *   GET    /api/courses/:courseId/lessons              — List lessons (public)
 *   POST   /api/courses/:courseId/lessons              — Add lesson (owner/admin)
 *   PUT    /api/courses/:courseId/lessons/:lessonId     — Update lesson (owner/admin)
 *   DELETE /api/courses/:courseId/lessons/:lessonId     — Delete lesson (owner/admin)
 *
 * =============================================================================
 */

const { Router } = require('express');
const {
  getAllCourses,
  getCourseById,
  createCourse,
  updateCourse,
  deleteCourse,
  getCourseLessons,
  createLesson,
  updateLesson,
  deleteLesson,
} = require('../controllers/courseController');
const { authenticate, authorise } = require('../middleware/auth');
const {
  validateCourse,
  validateCourseUpdate,
  validateLesson,
  validateLessonUpdate,
  validateIdParam,
  validateCourseIdParam,
  validateLessonIdParam,
} = require('../middleware/validators');

const router = Router();

// ---- Course routes ----

// Public: anyone can browse courses
router.get('/', getAllCourses);
router.get('/:id', validateIdParam, getCourseById);

// Protected: only instructors/admins can create, update, delete courses
router.post('/', authenticate, authorise('instructor', 'admin'), validateCourse, createCourse);
router.put('/:id', authenticate, authorise('instructor', 'admin'), validateIdParam, validateCourseUpdate, updateCourse);
router.delete('/:id', authenticate, authorise('instructor', 'admin'), validateIdParam, deleteCourse);

// ---- Lesson routes (nested under courses) ----

// Public: anyone can see lessons
router.get('/:courseId/lessons', validateCourseIdParam, getCourseLessons);

// Protected: only the course owner or admin can manage lessons
router.post('/:courseId/lessons', authenticate, authorise('instructor', 'admin'), validateCourseIdParam, validateLesson, createLesson);
router.put('/:courseId/lessons/:lessonId', authenticate, authorise('instructor', 'admin'), validateCourseIdParam, validateLessonIdParam, validateLessonUpdate, updateLesson);
router.delete('/:courseId/lessons/:lessonId', authenticate, authorise('instructor', 'admin'), validateCourseIdParam, validateLessonIdParam, deleteLesson);

module.exports = router;
