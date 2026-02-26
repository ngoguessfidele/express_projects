/**
 * ============================================================================
 * JWT (JSON Web Token) UTILITIES
 * ============================================================================
 *
 * WHAT IS A JWT?
 * --------------
 * A JSON Web Token is a compact, URL-safe string that carries a "payload"
 * (some data) and a cryptographic signature.  It has three parts separated
 * by dots:   HEADER.PAYLOAD.SIGNATURE
 *
 *   • HEADER   – says which algorithm was used (e.g. HS256).
 *   • PAYLOAD  – the data you choose to embed (user id, role, etc.).
 *   • SIGNATURE – created by combining header + payload + your SECRET KEY.
 *                 It proves the token hasn't been tampered with.
 *
 * HOW WE USE JWTs IN THIS API:
 * ----------------------------
 *   1. User logs in  →  server creates a JWT containing { id, username, role }.
 *   2. Server sends the JWT to the client.
 *   3. Client sends the JWT in every future request via the header:
 *        Authorization: Bearer <token>
 *   4. Server VERIFIES the token on each request using the same secret key.
 *      If valid, the user is "authenticated".
 *
 * WHY NOT SESSIONS?
 * -----------------
 * JWTs are "stateless" — the server doesn't need to store session data.
 * This makes it easy to scale across multiple servers.
 * ============================================================================
 */

const jwt = require('jsonwebtoken');   // The library that creates & verifies JWTs
const config = require('../config');   // Our centralized configuration

/**
 * Generate (sign) a new JWT for a user.
 *
 * @param {Object} user - Must contain at least { id, username, role }.
 * @returns {string} A signed JWT string the client will store and send back.
 *
 * WHAT GOES INTO THE TOKEN:
 *   • id       – so we know WHICH user this token belongs to.
 *   • username – handy to display in the client without another API call.
 *   • role     – so the authorization middleware can check permissions.
 *
 * IMPORTANT: Never put sensitive data (password, credit card) in the payload
 *            because anyone can decode the payload (it's only base64-encoded,
 *            NOT encrypted).  The signature only prevents TAMPERING, not reading.
 */
const generateToken = (user) => {
  return jwt.sign(
    // Payload – the data embedded in the token
    { id: user.id, username: user.username, role: user.role },
    // Secret key – used to create the signature
    config.jwtSecret,
    // Options – `expiresIn` makes the token invalid after the given duration
    { expiresIn: config.jwtExpiresIn }
  );
};

/**
 * Verify a JWT and return its decoded payload.
 *
 * @param {string} token - The JWT string from the Authorization header.
 * @returns {Object} The decoded payload (e.g. { id, username, role, iat, exp }).
 * @throws {JsonWebTokenError}  – if the token is malformed or the signature is wrong.
 * @throws {TokenExpiredError}  – if the token's `exp` timestamp is in the past.
 *
 * HOW IT WORKS:
 *   jwt.verify() recalculates the signature using the payload + secret and
 *   compares it to the signature in the token.  If they match, the token
 *   is authentic and hasn't been modified.
 */
const verifyToken = (token) => {
  return jwt.verify(token, config.jwtSecret);
};

module.exports = { generateToken, verifyToken };
