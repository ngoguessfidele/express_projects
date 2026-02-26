/**
 * ============================================================================
 * GENERIC HELPER / UTILITY FUNCTIONS
 * ============================================================================
 *
 * This file contains small, reusable functions that don't belong to any
 * specific domain (auth, books, loans…).  Keeping them in a shared module
 * avoids code duplication – a core principle called DRY (Don't Repeat Yourself).
 * ============================================================================
 */

/**
 * Strip sensitive fields from a user object before sending it in an API response.
 *
 * @param {Object} user - A full user object from the store (includes password).
 * @returns {Object} A copy of the user WITHOUT the `password` field.
 *
 * HOW IT WORKS (Destructuring + Rest Syntax):
 *   `const { password, ...safe } = user;`
 *
 *   This is called "object destructuring with rest".  It pulls `password`
 *   into its own variable and collects EVERYTHING ELSE into `safe`.
 *
 *   Example:
 *     Input:  { id: 1, username: 'admin', password: '$2b$10$...' }
 *     Output: { id: 1, username: 'admin' }
 *
 * WHY: We NEVER want to send password hashes to the client, even though
 *      they are hashed.  It's a security best practice.
 */
const sanitizeUser = (user) => {
  const { password, ...safe } = user;
  return safe;
};

/**
 * Generate a human-readable membership ID for library patrons.
 *
 * @param {number} id - The patron's numeric auto-increment ID.
 * @returns {string} A formatted string like "LIB-000042".
 *
 * HOW IT WORKS:
 *   `String(id).padStart(6, '0')` converts the number to a string and
 *   pads it on the LEFT with zeros until it reaches 6 characters.
 *
 *   Examples:
 *     generateMembershipId(1)    → "LIB-000001"
 *     generateMembershipId(42)   → "LIB-000042"
 *     generateMembershipId(1234) → "LIB-001234"
 */
const generateMembershipId = (id) => {
  return `LIB-${String(id).padStart(6, '0')}`;
};

/**
 * Calculate a future date by adding a number of days to today.
 * Used to set the "due date" when a patron checks out a book.
 *
 * @param {number} days - How many days from now.
 * @returns {string} The future date in ISO 8601 format.
 *
 * Example:
 *   If today is 2026-02-10 and days = 14:
 *   calculateDueDate(14) → "2026-02-24T06:00:00.000Z"
 */
const calculateDueDate = (days) => {
  const date = new Date();                   // Current date/time
  date.setDate(date.getDate() + days);       // Add `days` to the current day
  return date.toISOString();                 // Convert to standard string format
};

module.exports = { sanitizeUser, generateMembershipId, calculateDueDate };
