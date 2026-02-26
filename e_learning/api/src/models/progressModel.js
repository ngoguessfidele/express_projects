/**
 * =============================================================================
 * src/models/progressModel.js — Progress Data-Access Layer
 * =============================================================================
 *
 * WHAT: Tracks which lessons a student has completed within each course,
 *       enabling a "progress bar" (e.g., "5 of 12 lessons complete — 42 %").
 *
 * PROGRESS OBJECT SHAPE:
 *   {
 *     id:          string,  // UUID
 *     userId:      string,  // FK → user.id
 *     courseId:    string,  // FK → course.id
 *     lessonId:   string,  // FK → lesson.id
 *     completedAt: string  // ISO timestamp
 *   }
 *
 * =============================================================================
 */

const { readData, writeData } = require('./dataStore');

const FILE = 'progress.json';

/**
 * Check if a specific lesson is already marked complete.
 * @param {string} userId
 * @param {string} lessonId
 * @returns {Promise<object|undefined>}
 */
async function findOne(userId, lessonId) {
  const records = await readData(FILE);
  return records.find((p) => p.userId === userId && p.lessonId === lessonId);
}

/**
 * Return all completed-lesson records for a user within a course.
 * @param {string} userId
 * @param {string} courseId
 * @returns {Promise<Array<object>>}
 */
async function findByUserAndCourse(userId, courseId) {
  const records = await readData(FILE);
  return records.filter((p) => p.userId === userId && p.courseId === courseId);
}

/**
 * Mark a lesson as complete.
 * @param {object} record - { id, userId, courseId, lessonId, completedAt }
 * @returns {Promise<object>}
 */
async function create(record) {
  const records = await readData(FILE);
  records.push(record);
  await writeData(FILE, records);
  return record;
}

/**
 * Remove all progress records for a course (cleanup on course delete).
 * @param {string} courseId
 * @returns {Promise<number>}
 */
async function removeByCourseId(courseId) {
  const records  = await readData(FILE);
  const filtered = records.filter((p) => p.courseId !== courseId);
  const removed  = records.length - filtered.length;
  if (removed > 0) await writeData(FILE, filtered);
  return removed;
}

module.exports = { findOne, findByUserAndCourse, create, removeByCourseId };
