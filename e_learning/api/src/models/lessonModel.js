/**
 * =============================================================================
 * src/models/lessonModel.js — Lesson Data-Access Layer
 * =============================================================================
 *
 * WHAT: CRUD for lessons.  Lessons belong to a course (via courseId).
 *
 * LESSON OBJECT SHAPE:
 *   {
 *     id:        string,          // UUID
 *     courseId:  string,          // FK → course.id
 *     title:     string,
 *     content:   string,         // HTML or Markdown body
 *     order:     number,         // Display order within the course
 *     videoUrl:  string | null,  // Optional video link
 *     duration:  number,         // Duration in minutes
 *     createdAt: string,
 *     updatedAt: string
 *   }
 *
 * =============================================================================
 */

const { readData, writeData } = require('./dataStore');

const FILE = 'lessons.json';

/**
 * Return all lessons for a specific course, sorted by `order`.
 * @param {string} courseId
 * @returns {Promise<Array<object>>}
 */
async function findByCourseId(courseId) {
  const lessons = await readData(FILE);
  return lessons
    .filter((l) => l.courseId === courseId)
    .sort((a, b) => a.order - b.order);
}

/**
 * Find one lesson by its own ID.
 * @param {string} id
 * @returns {Promise<object|undefined>}
 */
async function findById(id) {
  const lessons = await readData(FILE);
  return lessons.find((l) => l.id === id);
}

/**
 * Create and persist a new lesson.
 * @param {object} lesson
 * @returns {Promise<object>}
 */
async function create(lesson) {
  const lessons = await readData(FILE);
  lessons.push(lesson);
  await writeData(FILE, lessons);
  return lesson;
}

/**
 * Update an existing lesson.
 * @param {string} id
 * @param {object} updates
 * @returns {Promise<object|null>}
 */
async function update(id, updates) {
  const lessons = await readData(FILE);
  const index = lessons.findIndex((l) => l.id === id);
  if (index === -1) return null;
  lessons[index] = { ...lessons[index], ...updates, updatedAt: new Date().toISOString() };
  await writeData(FILE, lessons);
  return lessons[index];
}

/**
 * Delete a single lesson.
 * @param {string} id
 * @returns {Promise<boolean>}
 */
async function remove(id) {
  const lessons = await readData(FILE);
  const filtered = lessons.filter((l) => l.id !== id);
  if (filtered.length === lessons.length) return false;
  await writeData(FILE, filtered);
  return true;
}

/**
 * Delete ALL lessons for a course (used when the course itself is deleted).
 * @param {string} courseId
 * @returns {Promise<number>} Number of lessons removed
 */
async function removeByCourseId(courseId) {
  const lessons  = await readData(FILE);
  const filtered = lessons.filter((l) => l.courseId !== courseId);
  const removed  = lessons.length - filtered.length;
  if (removed > 0) await writeData(FILE, filtered);
  return removed;
}

module.exports = { findByCourseId, findById, create, update, remove, removeByCourseId };
