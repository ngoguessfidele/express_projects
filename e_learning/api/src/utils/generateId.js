/**
 * =============================================================================
 * src/utils/generateId.js — Unique ID Generator
 * =============================================================================
 *
 * WHAT: Exports a tiny helper that produces a unique, URL-safe string each time
 *       it is called — perfect for database-style primary keys.
 *
 * WHY:  Real databases (PostgreSQL, MongoDB) auto-generate IDs.  Since we store
 *       data in plain JSON files, we need our own ID generator.  Using Node's
 *       built-in `crypto` module means we don't need an extra npm package.
 *
 * HOW:  crypto.randomUUID() returns a v4 UUID like
 *       "3b241101-e2bb-4d7b-8b4c-2cf032282c0e".  UUIDs are practically
 *       guaranteed unique — the chance of collision is astronomically small.
 *
 * Learn more about UUIDs : https://en.wikipedia.org/wiki/UUID
 * Learn more about crypto: https://nodejs.org/api/crypto.html
 * =============================================================================
 */

const crypto = require('crypto');

/**
 * Generate a universally unique identifier (UUID v4).
 *
 * @returns {string} A new UUID, e.g. "a1b2c3d4-e5f6-7890-abcd-ef1234567890"
 *
 * @example
 *   const id = generateId();
 *   console.log(id); // "f47ac10b-58cc-4372-a567-0e02b2c3d479"
 */
function generateId() {
  return crypto.randomUUID();
}

module.exports = generateId;
