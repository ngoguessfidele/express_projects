/**
 * =============================================================================
 * src/controllers/progressController.js — Progress Tracking Controllers
 * =============================================================================
 *
 * WHAT: Allows students to mark lessons as complete and view their progress
 *       within a course (e.g., "5 of 12 lessons complete — 42%").
 *
 * ENDPOINTS:
 *   POST /api/progress/:courseId/:lessonId   — Mark a lesson as complete
 *   GET  /api/progress/:courseId             — Get progress for a course
 *
 * =============================================================================
 */

const ProgressModel   = require('../models/progressModel');
const CourseModel     = require('../models/courseModel');
const LessonModel     = require('../models/lessonModel');
const EnrollmentModel = require('../models/enrollmentModel');
const generateId      = require('../utils/generateId');
const ApiError        = require('../utils/ApiError');
const asyncHandler    = require('../utils/asyncHandler');

// ---------------------------------------------------------------------------
// Controllers
// ---------------------------------------------------------------------------

/**
 * POST /api/progress/:courseId/:lessonId
 *
 * Marks a lesson as complete for the authenticated user.
 *
 * Pre-conditions:
 *   • The user must be enrolled in the course.
 *   • The lesson must belong to the course.
 *   • The lesson must not already be marked as complete.
 */
const markLessonComplete = asyncHandler(async (req, res) => {
  const { courseId, lessonId } = req.params;
  const userId = req.user.userId;

  // 1. Verify the course exists
  const course = await CourseModel.findById(courseId);
  if (!course) {
    throw new ApiError(404, 'Course not found.');
  }

  // 2. Verify the user is enrolled
  const enrollment = await EnrollmentModel.findEnrollment(userId, courseId);
  if (!enrollment) {
    throw new ApiError(403, 'You must be enrolled in this course to track progress.');
  }

  // 3. Verify the lesson exists and belongs to this course
  const lesson = await LessonModel.findById(lessonId);
  if (!lesson || lesson.courseId !== courseId) {
    throw new ApiError(404, 'Lesson not found in this course.');
  }

  // 4. Check if already completed
  const existing = await ProgressModel.findOne(userId, lessonId);
  if (existing) {
    throw new ApiError(409, 'This lesson is already marked as complete.');
  }

  // 5. Create the progress record
  const record = {
    id:          generateId(),
    userId,
    courseId,
    lessonId,
    completedAt: new Date().toISOString(),
  };
  await ProgressModel.create(record);

  res.status(201).json({
    success: true,
    message: 'Lesson marked as complete.',
    data: record,
  });
});

/**
 * GET /api/progress/:courseId
 *
 * Returns the user's progress in a specific course, including:
 *   • The list of completed lesson IDs
 *   • Total lessons in the course
 *   • Completion percentage
 */
const getCourseProgress = asyncHandler(async (req, res) => {
  const { courseId } = req.params;
  const userId = req.user.userId;

  // 1. Verify the course exists
  const course = await CourseModel.findById(courseId);
  if (!course) {
    throw new ApiError(404, 'Course not found.');
  }

  // 2. Get all lessons in the course
  const lessons = await LessonModel.findByCourseId(courseId);
  const totalLessons = lessons.length;

  // 3. Get all completed lessons for this user in this course
  const completedRecords = await ProgressModel.findByUserAndCourse(userId, courseId);
  const completedCount = completedRecords.length;

  // 4. Calculate percentage
  const percentage = totalLessons > 0
    ? Math.round((completedCount / totalLessons) * 100)
    : 0;

  res.json({
    success: true,
    data: {
      courseId,
      courseTitle: course.title,
      totalLessons,
      completedLessons: completedCount,
      percentage,
      completedLessonIds: completedRecords.map((r) => r.lessonId),
    },
  });
});

module.exports = { markLessonComplete, getCourseProgress };
