/**
 * ============================================================================
 * AUTH CONTROLLER
 * ============================================================================
 *
 * WHAT IS A CONTROLLER?
 * ---------------------
 * In the MVC (Model-View-Controller) pattern, a controller contains the
 * business logic for a specific group of endpoints.  It receives the request
 * from the route, processes it (validation, data manipulation), and sends
 * back a response.
 *
 * This controller handles four authentication actions:
 *   1. register – create a new user account
 *   2. login    – authenticate and return a JWT
 *   3. logout   – blacklist the current JWT
 *   4. getMe    – return the currently authenticated user's profile
 *
 * FLOW FOR REGISTER:
 *   Client sends POST { username, email, password }
 *   → Controller checks for duplicate email/username
 *   → Hashes the password (never store plain text!)
 *   → Saves the new user to the store
 *   → Generates a JWT and returns it with the user data
 *
 * FLOW FOR LOGIN:
 *   Client sends POST { email, password }
 *   → Controller finds the user by email
 *   → Compares the provided password with the stored hash
 *   → If match: generates a JWT and returns it
 *   → If no match: sends 401 Unauthorized
 *
 * SECURITY BEST PRACTICE:
 *   Notice that the error message for login says "Invalid email or password"
 *   without specifying WHICH one is wrong.  This prevents attackers from
 *   learning whether an email is registered (a technique called "user
 *   enumeration").
 * ============================================================================
 */

const { users, blacklistedTokens, nextUserId } = require('../models/store');
const { hashPassword, comparePassword } = require('../utils/password');
const { generateToken } = require('../utils/token');
const { sanitizeUser } = require('../utils/helpers');

// ─── POST /api/auth/register ────────────────────────────────
/**
 * Register a new user.
 *
 * This is an `async` function because password hashing (`hashPassword`)
 * is asynchronous.  We use try/catch to handle any unexpected errors
 * and pass them to Express's error handler via `next(error)`.
 */
const register = async (req, res, next) => {
  try {
    // Destructure the fields we expect from the request body.
    // At this point, the data has already been validated by the
    // `registerValidation` + `validate` middleware in the route.
    const { username, email, password, role } = req.body;

    // ── Duplicate checks ──────────────────────────────────────
    // Array.find() returns the first match or `undefined`.
    // If a user with this email already exists, return 409 Conflict.
    if (users.find((u) => u.email === email)) {
      return res.status(409).json({ success: false, message: 'Email already registered.' });
    }

    if (users.find((u) => u.username === username)) {
      return res.status(409).json({ success: false, message: 'Username already taken.' });
    }

    // ── Hash the password ─────────────────────────────────────
    // NEVER store passwords as plain text.  `hashPassword` uses bcrypt
    // with 10 salt rounds (configured in config/index.js).
    const hashedPassword = await hashPassword(password);

    // ── Create the user object ────────────────────────────────
    const newUser = {
      id: nextUserId(),                      // Auto-incrementing ID
      username,                              // Shorthand for `username: username`
      email,
      password: hashedPassword,              // The bcrypt hash, NOT the plain password
      role: role || 'member',                // Default role if not specified
      createdAt: new Date().toISOString(),   // Timestamp in ISO 8601 format
    };

    // Push into the in-memory array (would be a DB insert in production)
    users.push(newUser);

    // ── Generate a JWT ────────────────────────────────────────
    // The token contains { id, username, role } so the client can
    // immediately start making authenticated requests.
    const token = generateToken(newUser);

    // ── Send the response ─────────────────────────────────────
    // 201 Created is the correct status code for resource creation.
    // `sanitizeUser` strips the password before sending.
    res.status(201).json({
      success: true,
      message: 'User registered successfully.',
      data: { user: sanitizeUser(newUser), token },
    });
  } catch (error) {
    // If anything unexpected happens, pass to the global error handler
    next(error);
  }
};

// ─── POST /api/auth/login ───────────────────────────────────
/**
 * Authenticate a user and return a JWT.
 */
const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    // Look up the user by email
    const user = users.find((u) => u.email === email);
    if (!user) {
      // SECURITY: Use a vague message so attackers can't enumerate emails
      return res.status(401).json({ success: false, message: 'Invalid email or password.' });
    }

    // Compare the plaintext password with the stored bcrypt hash
    const isMatch = await comparePassword(password, user.password);
    if (!isMatch) {
      return res.status(401).json({ success: false, message: 'Invalid email or password.' });
    }

    // Credentials are valid – issue a token
    const token = generateToken(user);

    // 200 OK (default) – login doesn't create a new resource
    res.json({
      success: true,
      message: 'Login successful.',
      data: { user: sanitizeUser(user), token },
    });
  } catch (error) {
    next(error);
  }
};

// ─── POST /api/auth/logout ──────────────────────────────────
/**
 * Logout by blacklisting the current token.
 *
 * Since JWTs are stateless (the server doesn't store sessions), we can't
 * truly "destroy" a token.  Instead, we add it to a blacklist.  The
 * `authenticate` middleware checks the blacklist on every request.
 *
 * NOTE: `req.token` was set by the `authenticate` middleware.
 */
const logout = (req, res) => {
  blacklistedTokens.add(req.token);
  res.json({ success: true, message: 'Logged out successfully.' });
};

// ─── GET /api/auth/me ───────────────────────────────────────
/**
 * Return the authenticated user's profile.
 *
 * `req.user` (set by `authenticate` middleware) contains { id, username, role }.
 * We look up the full user record from the store to return all fields
 * (minus the password, thanks to `sanitizeUser`).
 */
const getMe = (req, res) => {
  const user = users.find((u) => u.id === req.user.id);
  if (!user) {
    return res.status(404).json({ success: false, message: 'User not found.' });
  }

  res.json({ success: true, data: sanitizeUser(user) });
};

module.exports = { register, login, logout, getMe };
