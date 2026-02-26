/**
 * ============================================================================
 * PASSWORD HASHING UTILITIES (bcrypt)
 * ============================================================================
 *
 * WHY HASH PASSWORDS?
 * -------------------
 * Storing passwords in plain text is the #1 security mistake.  If your data
 * is ever leaked, every user's password is exposed.  Hashing is a ONE-WAY
 * transformation:  you can go from password → hash, but you can NEVER reverse
 * a hash back into the original password.
 *
 * WHAT IS bcrypt?
 * ---------------
 * bcrypt is a password-hashing algorithm designed to be SLOW on purpose.
 * Being slow means an attacker who tries to guess passwords by brute force
 * (trying millions of combinations) will take an impractically long time.
 *
 * WHAT ARE SALT ROUNDS?
 * ---------------------
 * A "salt" is random data added to the password BEFORE hashing.  This ensures
 * that two users with the same password get DIFFERENT hashes.
 * "Salt rounds" (also called the "cost factor") controls how many times the
 * algorithm iterates.  Higher = slower = more secure.  10 is the standard
 * balance between security and speed.
 *
 *   Rounds | Approximate time per hash
 *   -------|---------------------------
 *      10  |  ~100 ms
 *      12  |  ~300 ms
 *      14  |  ~1 sec
 *
 * ASYNC / AWAIT:
 * --------------
 * Both functions below return Promises (they are `async`).  bcrypt does its
 * heavy computation on a separate thread so it doesn't block the main
 * Node.js event loop and slow down other requests.
 * ============================================================================
 */

const bcrypt = require('bcrypt');
const config = require('../config');

/**
 * Hash a plaintext password.
 *
 * @param {string} plainPassword - The user's raw password (e.g. "myP@ss123").
 * @returns {Promise<string>} A bcrypt hash string like "$2b$10$Xq...".
 *
 * Example:
 *   const hash = await hashPassword('hello123');
 *   // hash → "$2b$10$K1Oj5yQG..."  (60 characters)
 */
const hashPassword = async (plainPassword) => {
  return bcrypt.hash(plainPassword, config.bcryptSaltRounds);
};

/**
 * Compare a plaintext password with a bcrypt hash.
 *
 * @param {string} plainPassword  - What the user typed in the login form.
 * @param {string} hashedPassword - The hash stored in our data store.
 * @returns {Promise<boolean>} `true` if the password matches, `false` otherwise.
 *
 * HOW IT WORKS:
 *   bcrypt extracts the salt from the stored hash, re-hashes the plain
 *   password with that same salt, and checks if the result matches.
 *   This is why we DON'T need to store the salt separately.
 */
const comparePassword = async (plainPassword, hashedPassword) => {
  return bcrypt.compare(plainPassword, hashedPassword);
};

module.exports = { hashPassword, comparePassword };
