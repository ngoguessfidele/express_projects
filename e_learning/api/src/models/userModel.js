/**
 * =============================================================================
 * src/models/userModel.js — User Data-Access Layer
 * =============================================================================
 *
 * WHAT: CRUD helpers for user accounts stored in data/users.json.
 *
 * WHY:  Keeping data access in a dedicated "model" file means controllers
 *       never touch the file system directly.  If you later migrate to a real
 *       database, you only change THIS file — all controllers stay the same.
 *       This is the "Repository" pattern.
 *
 * USER OBJECT SHAPE:
 *   {
 *     id:        string,   // UUID
 *     name:      string,
 *     email:     string,   // unique
 *     password:  string,   // bcrypt hash — NEVER store plain text!
 *     role:      string,   // "student" | "instructor" | "admin"
 *     bio:       string,
 *     createdAt: string,   // ISO 8601 timestamp
 *     updatedAt: string
 *   }
 *
 * =============================================================================
 */

const { readData, writeData } = require('./dataStore');

const FILE = 'users.json';

// ---------------------------------------------------------------------------
// Read helpers
// ---------------------------------------------------------------------------

/**
 * Return every user record.
 * @returns {Promise<Array<object>>}
 */
async function findAll() {
  return readData(FILE);
}

/**
 * Find a single user by their unique ID.
 *
 * @param {string} id - The user's UUID
 * @returns {Promise<object|undefined>} The user object, or undefined
 */
async function findById(id) {
  const users = await readData(FILE);
  return users.find((u) => u.id === id);
}

/**
 * Find a single user by email address.
 *
 * WHY: We look up by email during login (the user provides email + password).
 *      Emails must be unique — enforced at registration time.
 *
 * @param {string} email
 * @returns {Promise<object|undefined>}
 */
async function findByEmail(email) {
  const users = await readData(FILE);
  // Lowercase comparison so "Alice@Example.com" matches "alice@example.com".
  return users.find((u) => u.email.toLowerCase() === email.toLowerCase());
}

// ---------------------------------------------------------------------------
// Write helpers
// ---------------------------------------------------------------------------

/**
 * Persist a new user object (already contains hashed password & ID).
 *
 * @param {object} user - The complete user object to store
 * @returns {Promise<object>} The same user object (for convenience)
 */
async function create(user) {
  const users = await readData(FILE);
  users.push(user);
  await writeData(FILE, users);
  return user;
}

/**
 * Update an existing user by merging `updates` into the stored object.
 *
 * @param {string} id      - UUID of the user to update
 * @param {object} updates - Key-value pairs to merge (e.g. { name: 'Bob' })
 * @returns {Promise<object|null>} The updated user, or null if not found
 *
 * @example
 *   await update('abc-123', { name: 'New Name', bio: 'Hello!' });
 */
async function update(id, updates) {
  const users = await readData(FILE);
  const index = users.findIndex((u) => u.id === id);
  if (index === -1) return null;

  // Spread merges old fields with new ones; new values override old ones.
  users[index] = { ...users[index], ...updates, updatedAt: new Date().toISOString() };
  await writeData(FILE, users);
  return users[index];
}

module.exports = { findAll, findById, findByEmail, create, update };
