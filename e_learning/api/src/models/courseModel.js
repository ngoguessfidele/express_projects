/**
 * =============================================================================
 * src/models/courseModel.js — Course Data-Access Layer
 * =============================================================================
 *
 * WHAT: CRUD operations for courses stored in data/courses.json.
 *
 * COURSE OBJECT SHAPE:
 *   {
 *     id:               string,   // UUID
 *     title:            string,
 *     description:      string,
 *     instructorId:     string,   // UUID of the creator (an instructor user)
 *     category:         string,   // e.g. "programming", "design", "business"
 *     enrolledStudents: number,   // counter updated on enroll/unenroll
 *     createdAt:        string,
 *     updatedAt:        string
 *   }
 *
 * =============================================================================
 */

const { readData, writeData } = require('./dataStore');

const FILE = 'courses.json';

/** Return all courses. */
async function findAll() {
  return readData(FILE);
}

/**
 * Find a single course by ID.
 * @param {string} id
 * @returns {Promise<object|undefined>}
 */
async function findById(id) {
  const courses = await readData(FILE);
  return courses.find((c) => c.id === id);
}

/**
 * Create and persist a new course.
 * @param {object} course
 * @returns {Promise<object>}
 */
async function create(course) {
  const courses = await readData(FILE);
  courses.push(course);
  await writeData(FILE, courses);
  return course;
}

/**
 * Update an existing course by merging `updates`.
 * @param {string} id
 * @param {object} updates
 * @returns {Promise<object|null>}
 */
async function update(id, updates) {
  const courses = await readData(FILE);
  const index = courses.findIndex((c) => c.id === id);
  if (index === -1) return null;
  courses[index] = { ...courses[index], ...updates, updatedAt: new Date().toISOString() };
  await writeData(FILE, courses);
  return courses[index];
}

/**
 * Delete a course permanently.
 * @param {string} id
 * @returns {Promise<boolean>} true if deleted, false if not found
 */
async function remove(id) {
  const courses = await readData(FILE);
  const filtered = courses.filter((c) => c.id !== id);
  if (filtered.length === courses.length) return false; // nothing removed
  await writeData(FILE, filtered);
  return true;
}

module.exports = { findAll, findById, create, update, remove };
