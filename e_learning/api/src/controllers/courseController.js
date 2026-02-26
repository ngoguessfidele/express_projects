/**
 * =============================================================================
 * src/controllers/courseController.js — Course & Lesson Controllers
 * =============================================================================
 *
 * WHAT: Full CRUD for courses and their nested lessons.
 *
 * ENDPOINTS — Courses:
 *   GET    /api/courses              — List all courses (paginated, filterable)
 *   GET    /api/courses/:id          — Get a single course with its lessons
 *   POST   /api/courses              — Create a course (instructor/admin)
 *   PUT    /api/courses/:id          — Update a course (owner/admin)
 *   DELETE /api/courses/:id          — Delete a course (owner/admin)
 *
 * ENDPOINTS — Lessons (nested under a course):
 *   GET    /api/courses/:courseId/lessons              — List lessons for a course
 *   POST   /api/courses/:courseId/lessons              — Add a lesson (owner/admin)
 *   PUT    /api/courses/:courseId/lessons/:lessonId     — Update a lesson
 *   DELETE /api/courses/:courseId/lessons/:lessonId     — Delete a lesson
 *
 * =============================================================================
 */

const CourseModel      = require('../models/courseModel');
const LessonModel      = require('../models/lessonModel');
const EnrollmentModel  = require('../models/enrollmentModel');
const ProgressModel    = require('../models/progressModel');
const generateId       = require('../utils/generateId');
const ApiError         = require('../utils/ApiError');
const asyncHandler     = require('../utils/asyncHandler');
const paginate         = require('../utils/pagination');

// ---------------------------------------------------------------------------
// Course Controllers
// ---------------------------------------------------------------------------

/**
 * GET /api/courses
 *
 * Returns a paginated list of courses.
 * Supports filtering:
 *   ?category=programming   — filter by category
 *   ?search=javascript      — search in title and description
 *   ?page=1&limit=10        — pagination
 */
const getAllCourses = asyncHandler(async (req, res) => {
  let courses = await CourseModel.findAll();

  // Filter by category (case-insensitive)
  if (req.query.category) {
    const cat = req.query.category.toLowerCase();
    courses = courses.filter((c) => c.category.toLowerCase() === cat);
  }

  // Search in title and description (case-insensitive)
  if (req.query.search) {
    const term = req.query.search.toLowerCase();
    courses = courses.filter(
      (c) =>
        c.title.toLowerCase().includes(term) ||
        c.description.toLowerCase().includes(term)
    );
  }

  const result = paginate(courses, req.query.page, req.query.limit);

  res.json({
    success: true,
    ...result,
  });
});

/**
 * GET /api/courses/:id
 *
 * Returns a single course along with its lessons.
 */
const getCourseById = asyncHandler(async (req, res) => {
  const course = await CourseModel.findById(req.params.id);
  if (!course) {
    throw new ApiError(404, 'Course not found.');
  }

  // Also fetch the lessons for this course.
  const lessons = await LessonModel.findByCourseId(course.id);

  res.json({
    success: true,
    data: { ...course, lessons },
  });
});

/**
 * POST /api/courses
 *
 * Creates a new course.  Only instructors and admins can do this.
 * The instructorId is automatically set from the authenticated user.
 */
const createCourse = asyncHandler(async (req, res) => {
  const { title, description, category } = req.body;

  const now = new Date().toISOString();
  const newCourse = {
    id:               generateId(),
    title,
    description,
    instructorId:     req.user.userId,
    category,
    enrolledStudents: 0,
    createdAt:        now,
    updatedAt:        now,
  };

  await CourseModel.create(newCourse);

  res.status(201).json({
    success: true,
    message: 'Course created successfully.',
    data: newCourse,
  });
});

/**
 * PUT /api/courses/:id
 *
 * Updates an existing course.  Only the course owner or an admin can update.
 */
const updateCourse = asyncHandler(async (req, res) => {
  const course = await CourseModel.findById(req.params.id);
  if (!course) {
    throw new ApiError(404, 'Course not found.');
  }

  // Ownership check: only the instructor who created it or an admin.
  if (course.instructorId !== req.user.userId && req.user.role !== 'admin') {
    throw new ApiError(403, 'You can only update your own courses.');
  }

  const { title, description, category } = req.body;
  const updates = {};
  if (title !== undefined) updates.title = title;
  if (description !== undefined) updates.description = description;
  if (category !== undefined) updates.category = category;

  const updated = await CourseModel.update(req.params.id, updates);

  res.json({
    success: true,
    message: 'Course updated successfully.',
    data: updated,
  });
});

/**
 * DELETE /api/courses/:id
 *
 * Deletes a course and all associated lessons, enrollments, and progress.
 * Only the course owner or an admin can delete.
 */
const deleteCourse = asyncHandler(async (req, res) => {
  const course = await CourseModel.findById(req.params.id);
  if (!course) {
    throw new ApiError(404, 'Course not found.');
  }

  // Ownership check
  if (course.instructorId !== req.user.userId && req.user.role !== 'admin') {
    throw new ApiError(403, 'You can only delete your own courses.');
  }

  // Cascade delete: remove lessons, enrollments, and progress records.
  await Promise.all([
    LessonModel.removeByCourseId(req.params.id),
    EnrollmentModel.removeByCourseId(req.params.id),
    ProgressModel.removeByCourseId(req.params.id),
  ]);

  await CourseModel.remove(req.params.id);

  res.json({
    success: true,
    message: 'Course and all associated data deleted successfully.',
  });
});

// ---------------------------------------------------------------------------
// Lesson Controllers
// ---------------------------------------------------------------------------

/**
 * GET /api/courses/:courseId/lessons
 *
 * Returns all lessons for a course, sorted by order.
 */
const getCourseLessons = asyncHandler(async (req, res) => {
  const course = await CourseModel.findById(req.params.courseId);
  if (!course) {
    throw new ApiError(404, 'Course not found.');
  }

  const lessons = await LessonModel.findByCourseId(req.params.courseId);

  res.json({
    success: true,
    data: lessons,
  });
});

/**
 * POST /api/courses/:courseId/lessons
 *
 * Adds a new lesson to a course.  Only the course owner or admin can add lessons.
 */
const createLesson = asyncHandler(async (req, res) => {
  const course = await CourseModel.findById(req.params.courseId);
  if (!course) {
    throw new ApiError(404, 'Course not found.');
  }

  // Ownership check
  if (course.instructorId !== req.user.userId && req.user.role !== 'admin') {
    throw new ApiError(403, 'You can only add lessons to your own courses.');
  }

  const { title, content, order, videoUrl, duration } = req.body;
  const now = new Date().toISOString();

  const newLesson = {
    id:        generateId(),
    courseId:   req.params.courseId,
    title,
    content,
    order:     parseInt(order, 10),
    videoUrl:  videoUrl || null,
    duration:  duration ? parseInt(duration, 10) : null,
    createdAt: now,
    updatedAt: now,
  };

  await LessonModel.create(newLesson);

  res.status(201).json({
    success: true,
    message: 'Lesson created successfully.',
    data: newLesson,
  });
});

/**
 * PUT /api/courses/:courseId/lessons/:lessonId
 *
 * Updates an existing lesson.
 */
const updateLesson = asyncHandler(async (req, res) => {
  const course = await CourseModel.findById(req.params.courseId);
  if (!course) {
    throw new ApiError(404, 'Course not found.');
  }

  // Ownership check
  if (course.instructorId !== req.user.userId && req.user.role !== 'admin') {
    throw new ApiError(403, 'You can only update lessons in your own courses.');
  }

  const lesson = await LessonModel.findById(req.params.lessonId);
  if (!lesson || lesson.courseId !== req.params.courseId) {
    throw new ApiError(404, 'Lesson not found in this course.');
  }

  const { title, content, order, videoUrl, duration } = req.body;
  const updates = {};
  if (title !== undefined) updates.title = title;
  if (content !== undefined) updates.content = content;
  if (order !== undefined) updates.order = parseInt(order, 10);
  if (videoUrl !== undefined) updates.videoUrl = videoUrl || null;
  if (duration !== undefined) updates.duration = parseInt(duration, 10);

  const updated = await LessonModel.update(req.params.lessonId, updates);

  res.json({
    success: true,
    message: 'Lesson updated successfully.',
    data: updated,
  });
});

/**
 * DELETE /api/courses/:courseId/lessons/:lessonId
 *
 * Removes a lesson from a course.
 */
const deleteLesson = asyncHandler(async (req, res) => {
  const course = await CourseModel.findById(req.params.courseId);
  if (!course) {
    throw new ApiError(404, 'Course not found.');
  }

  // Ownership check
  if (course.instructorId !== req.user.userId && req.user.role !== 'admin') {
    throw new ApiError(403, 'You can only delete lessons in your own courses.');
  }

  const lesson = await LessonModel.findById(req.params.lessonId);
  if (!lesson || lesson.courseId !== req.params.courseId) {
    throw new ApiError(404, 'Lesson not found in this course.');
  }

  await LessonModel.remove(req.params.lessonId);

  res.json({
    success: true,
    message: 'Lesson deleted successfully.',
  });
});

module.exports = {
  getAllCourses,
  getCourseById,
  createCourse,
  updateCourse,
  deleteCourse,
  getCourseLessons,
  createLesson,
  updateLesson,
  deleteLesson,
};
