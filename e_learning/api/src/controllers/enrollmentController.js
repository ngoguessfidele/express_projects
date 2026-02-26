/**
 * =============================================================================
 * src/controllers/enrollmentController.js — Enrollment Controllers
 * =============================================================================
 *
 * WHAT: Handles enrolling and unenrolling students from courses, as well as
 *       listing a student's enrolled courses.
 *
 * ENDPOINTS:
 *   POST   /api/courses/:courseId/enroll   — Enroll in a course
 *   DELETE /api/courses/:courseId/enroll   — Unenroll from a course
 *   GET    /api/courses/my/enrollments     — List the current user's enrollments
 *
 * =============================================================================
 */

const EnrollmentModel  = require('../models/enrollmentModel');
const CourseModel      = require('../models/courseModel');
const generateId       = require('../utils/generateId');
const ApiError         = require('../utils/ApiError');
const asyncHandler     = require('../utils/asyncHandler');

// ---------------------------------------------------------------------------
// Controllers
// ---------------------------------------------------------------------------

/**
 * POST /api/courses/:courseId/enroll
 *
 * Enrolls the authenticated student in a course.
 *
 * Flow:
 *   1. Verify the course exists.
 *   2. Check the user isn't already enrolled.
 *   3. Create the enrollment record.
 *   4. Increment the course's enrolledStudents counter.
 */
const enroll = asyncHandler(async (req, res) => {
  const { courseId } = req.params;
  const userId = req.user.userId;

  // 1. Does the course exist?
  const course = await CourseModel.findById(courseId);
  if (!course) {
    throw new ApiError(404, 'Course not found.');
  }

  // 2. Already enrolled?
  const existing = await EnrollmentModel.findEnrollment(userId, courseId);
  if (existing) {
    throw new ApiError(409, 'You are already enrolled in this course.');
  }

  // 3. Create enrollment
  const enrollment = {
    id:         generateId(),
    userId,
    courseId,
    enrolledAt: new Date().toISOString(),
  };
  await EnrollmentModel.create(enrollment);

  // 4. Increment counter
  await CourseModel.update(courseId, {
    enrolledStudents: (course.enrolledStudents || 0) + 1,
  });

  res.status(201).json({
    success: true,
    message: 'Successfully enrolled in the course.',
    data: enrollment,
  });
});

/**
 * DELETE /api/courses/:courseId/enroll
 *
 * Unenrolls the authenticated student from a course.
 */
const unenroll = asyncHandler(async (req, res) => {
  const { courseId } = req.params;
  const userId = req.user.userId;

  // Check enrollment exists
  const existing = await EnrollmentModel.findEnrollment(userId, courseId);
  if (!existing) {
    throw new ApiError(404, 'You are not enrolled in this course.');
  }

  await EnrollmentModel.remove(userId, courseId);

  // Decrement counter
  const course = await CourseModel.findById(courseId);
  if (course) {
    await CourseModel.update(courseId, {
      enrolledStudents: Math.max((course.enrolledStudents || 0) - 1, 0),
    });
  }

  res.json({
    success: true,
    message: 'Successfully unenrolled from the course.',
  });
});

/**
 * GET /api/courses/my/enrollments
 *
 * Returns all courses the authenticated user is enrolled in.
 * Enriches each enrollment with the course details.
 */
const getMyEnrollments = asyncHandler(async (req, res) => {
  const userId = req.user.userId;

  const enrollments = await EnrollmentModel.findByUserId(userId);

  // Enrich with course details
  const enriched = await Promise.all(
    enrollments.map(async (enrollment) => {
      const course = await CourseModel.findById(enrollment.courseId);
      return {
        ...enrollment,
        course: course || null,
      };
    })
  );

  res.json({
    success: true,
    data: enriched,
  });
});

module.exports = { enroll, unenroll, getMyEnrollments };
