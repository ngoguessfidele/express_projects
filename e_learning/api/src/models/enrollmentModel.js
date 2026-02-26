/**
 * =============================================================================
 * src/models/enrollmentModel.js — Enrollment Data-Access Layer
 * =============================================================================
 *
 * WHAT: Tracks which students are enrolled in which courses.
 *
 * WHY:  This is a classic "many-to-many" relationship: one student can enrol
 *       in many courses, and one course can have many students.  In a
 *       relational database you'd use a JOIN table — here we use a flat array
 *       of { userId, courseId } objects in enrollments.json.
 *
 * ENROLLMENT OBJECT SHAPE:
 *   {
 *     id:         string,  // UUID
 *     userId:     string,  // FK → user.id  (the student)
 *     courseId:   string,  // FK → course.id
 *     enrolledAt: string   // ISO timestamp
 *   }
 *
 * =============================================================================
 */

const { readData, writeData } = require('./dataStore');

const FILE = 'enrollments.json';

/**
 * Check whether a student is already enrolled in a course.
 * @param {string} userId
 * @param {string} courseId
 * @returns {Promise<object|undefined>} The enrollment record, or undefined
 */
async function findEnrollment(userId, courseId) {
  const enrollments = await readData(FILE);
  return enrollments.find((e) => e.userId === userId && e.courseId === courseId);
}

/**
 * Get all enrollments for a given user (to list "my courses").
 * @param {string} userId
 * @returns {Promise<Array<object>>}
 */
async function findByUserId(userId) {
  const enrollments = await readData(FILE);
  return enrollments.filter((e) => e.userId === userId);
}

/**
 * Get all enrollments for a given course.
 * @param {string} courseId
 * @returns {Promise<Array<object>>}
 */
async function findByCourseId(courseId) {
  const enrollments = await readData(FILE);
  return enrollments.filter((e) => e.courseId === courseId);
}

/**
 * Create a new enrollment.
 * @param {object} enrollment
 * @returns {Promise<object>}
 */
async function create(enrollment) {
  const enrollments = await readData(FILE);
  enrollments.push(enrollment);
  await writeData(FILE, enrollments);
  return enrollment;
}

/**
 * Remove an enrollment (unenroll).
 * @param {string} userId
 * @param {string} courseId
 * @returns {Promise<boolean>}
 */
async function remove(userId, courseId) {
  const enrollments = await readData(FILE);
  const filtered = enrollments.filter(
    (e) => !(e.userId === userId && e.courseId === courseId)
  );
  if (filtered.length === enrollments.length) return false;
  await writeData(FILE, filtered);
  return true;
}

/**
 * Remove ALL enrollments for a course (used when a course is deleted).
 * @param {string} courseId
 * @returns {Promise<number>}
 */
async function removeByCourseId(courseId) {
  const enrollments = await readData(FILE);
  const filtered    = enrollments.filter((e) => e.courseId !== courseId);
  const removed     = enrollments.length - filtered.length;
  if (removed > 0) await writeData(FILE, filtered);
  return removed;
}

module.exports = { findEnrollment, findByUserId, findByCourseId, create, remove, removeByCourseId };
