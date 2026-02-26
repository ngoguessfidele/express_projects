/**
 * =============================================================================
 * src/controllers/authController.js — Authentication Controllers
 * =============================================================================
 *
 * WHAT: Handles user registration and login.
 *
 * WHY:  Authentication is the gateway to the API.  Users register once, then
 *       log in to receive a JWT token that grants access to protected routes.
 *
 * ENDPOINTS:
 *   POST /api/auth/register — Create a new account
 *   POST /api/auth/login    — Authenticate and receive a JWT
 *
 * =============================================================================
 */

const bcrypt       = require('bcrypt');
const jwt          = require('jsonwebtoken');
const UserModel    = require('../models/userModel');
const generateId   = require('../utils/generateId');
const ApiError     = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

// ---------------------------------------------------------------------------
// Configuration
// ---------------------------------------------------------------------------

// Number of salt rounds for bcrypt.  Higher = more secure but slower.
// 12 is a good balance for most applications.
const SALT_ROUNDS = 12;

// JWT expiry — how long a token stays valid after being issued.
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '7d';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/**
 * Create a JWT token containing the user's ID and role.
 *
 * @param {object} user - The user object (must have id and role)
 * @returns {string} Signed JWT token
 */
function signToken(user) {
  return jwt.sign(
    { userId: user.id, role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: JWT_EXPIRES_IN }
  );
}

/**
 * Remove sensitive fields (like password) before sending user data to client.
 *
 * WHY: You should NEVER return the hashed password to the client — even though
 *      it's hashed, it's still sensitive information.
 *
 * @param {object} user - The full user object
 * @returns {object} A sanitised copy without the password field
 */
function sanitiseUser(user) {
  const { password, ...safe } = user;
  return safe;
}

// ---------------------------------------------------------------------------
// Controllers
// ---------------------------------------------------------------------------

/**
 * POST /api/auth/register
 *
 * Creates a new user account.
 *
 * Flow:
 *   1. Check if email is already taken.
 *   2. Hash the password with bcrypt.
 *   3. Save the new user to the data store.
 *   4. Generate a JWT so the user is logged in immediately.
 *   5. Return the token and user profile (without password).
 */
const register = asyncHandler(async (req, res) => {
  const { name, email, password, role } = req.body;

  // 1. Check for duplicate email
  const existing = await UserModel.findByEmail(email);
  if (existing) {
    throw new ApiError(409, 'An account with this email already exists.');
  }

  // 2. Hash the password — NEVER store plain text!
  const hashedPassword = await bcrypt.hash(password, SALT_ROUNDS);

  // 3. Build the user object
  const now = new Date().toISOString();
  const newUser = {
    id:        generateId(),
    name,
    email:     email.toLowerCase(),
    password:  hashedPassword,
    role:      role || 'student',   // Default to student if not specified
    bio:       '',
    createdAt: now,
    updatedAt: now,
  };

  // 4. Persist to data store
  await UserModel.create(newUser);

  // 5. Generate token
  const token = signToken(newUser);

  // 6. Respond
  res.status(201).json({
    success: true,
    message: 'Registration successful. Welcome!',
    data: {
      token,
      user: sanitiseUser(newUser),
    },
  });
});

/**
 * POST /api/auth/login
 *
 * Authenticates a user with email and password.
 *
 * Flow:
 *   1. Look up the user by email.
 *   2. Compare the provided password against the stored hash.
 *   3. If valid, generate and return a JWT.
 */
const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  // 1. Find the user
  const user = await UserModel.findByEmail(email);
  if (!user) {
    // Don't reveal whether the email exists — use a generic message.
    throw new ApiError(401, 'Invalid email or password.');
  }

  // 2. Compare passwords
  const isMatch = await bcrypt.compare(password, user.password);
  if (!isMatch) {
    throw new ApiError(401, 'Invalid email or password.');
  }

  // 3. Generate token
  const token = signToken(user);

  // 4. Respond
  res.json({
    success: true,
    message: 'Login successful.',
    data: {
      token,
      user: sanitiseUser(user),
    },
  });
});

module.exports = { register, login };
