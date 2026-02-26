/**
 * ============================================================================
 * USERS CONTROLLER (Admin-Only)
 * ============================================================================
 *
 * This controller handles CRUD operations on user accounts and is restricted
 * entirely to the "admin" role.  The route-level middleware enforces this
 * before any of these functions are called (see routes/userRoutes.js).
 *
 * KEY CONCEPTS FOR BEGINNERS:
 * ──────────────────────────
 *   - NEVER return password hashes in API responses.  We strip them using
 *     the `sanitizeUser()` helper before sending JSON to the client.
 *
 *   - UNIQUENESS CHECKS: Before updating a username or email, we must
 *     ensure no other user already has that value.  With a real database
 *     you'd use a unique index; with an in-memory array we do it manually.
 *
 *   - SELF-DELETION PREVENTION: An admin cannot delete their own account.
 *     This avoids locking out all administrators accidentally.
 * ============================================================================
 */

const { users } = require('../models/store');
const { sanitizeUser } = require('../utils/helpers');
const { hashPassword } = require('../utils/password');

// ─── GET /api/users ─────────────────────────────────────────
/**
 * List all user accounts (paginated).
 *
 * Notice that we:
 *   1. Sanitize EVERY user with `.map(sanitizeUser)` before paginating.
 *   2. Support the same ?page=&limit= query parameters as other controllers.
 */
const getAllUsers = (req, res) => {
  const page = parseInt(req.query.page, 10) || 1;
  const limit = parseInt(req.query.limit, 10) || 10;
  const startIndex = (page - 1) * limit;

  // .map() creates a NEW array where each user has the password removed.
  const safeUsers = users.map(sanitizeUser);
  const paginatedUsers = safeUsers.slice(startIndex, startIndex + limit);

  res.json({
    success: true,
    data: paginatedUsers,
    pagination: {
      total: users.length,
      page,
      limit,
      totalPages: Math.ceil(users.length / limit),
    },
  });
};

// ─── GET /api/users/:id ─────────────────────────────────────
/**
 * Retrieve a single user by ID.
 * Simple lookup → sanitize → respond.
 */
const getUserById = (req, res) => {
  const user = users.find((u) => u.id === parseInt(req.params.id, 10));
  if (!user) {
    return res.status(404).json({ success: false, message: 'User not found.' });
  }
  res.json({ success: true, data: sanitizeUser(user) });
};

// ─── PUT /api/users/:id ─────────────────────────────────────
/**
 * Update a user account.
 *
 * This function is `async` because `hashPassword()` (bcrypt) is asynchronous.
 * It also uses try/catch and calls `next(error)` so that any unexpected
 * bcrypt failure is forwarded to the global error handler.
 *
 * UNIQUENESS CHECK PATTERN:
 *   "if the new email is provided AND different from their current email
 *    AND another user already has it → reject"
 *   This three-part condition avoids false positives when the user sends
 *   their CURRENT email in the request body (which is not a conflict).
 */
const updateUser = async (req, res, next) => {
  try {
    // .findIndex() returns the POSITION in the array (or -1 if not found).
    // We need the index to mutate the original object in place.
    const userIndex = users.findIndex((u) => u.id === parseInt(req.params.id, 10));
    if (userIndex === -1) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    const user = users[userIndex];
    const { username, email, password, role } = req.body;

    // ── Uniqueness: email ─────────────────────────────────────
    if (email && email !== user.email && users.find((u) => u.email === email)) {
      return res.status(409).json({ success: false, message: 'Email already in use.' });
    }

    // ── Uniqueness: username ──────────────────────────────────
    if (username && username !== user.username && users.find((u) => u.username === username)) {
      return res.status(409).json({ success: false, message: 'Username already taken.' });
    }

    // ── Partial update — only modify provided fields ──────────
    if (username !== undefined) user.username = username;
    if (email !== undefined) user.email = email;
    if (role !== undefined) user.role = role;
    if (password) {
      // Hash the new password before storing it
      user.password = await hashPassword(password);
    }
    user.updatedAt = new Date().toISOString();

    res.json({ success: true, message: 'User updated successfully.', data: sanitizeUser(user) });
  } catch (error) {
    next(error);  // Forward to global error handler
  }
};

// ─── DELETE /api/users/:id ──────────────────────────────────
/**
 * Delete a user account.
 *
 * SAFETY RULE: An admin cannot delete their own account.  This prevents
 * a scenario where the only admin removes themselves creating a system
 * with no administrator.
 *
 * ARRAY REMOVAL:
 *   `users.splice(index, 1)` removes 1 element at `index` and returns
 *   an array of removed items.  We use destructuring `[deletedUser]` to
 *   grab the first (and only) removed element.
 */
const deleteUser = (req, res) => {
  const userId = parseInt(req.params.id, 10);

  // Self-deletion guard
  if (userId === req.user.id) {
    return res.status(400).json({ success: false, message: 'You cannot delete your own account.' });
  }

  const userIndex = users.findIndex((u) => u.id === userId);
  if (userIndex === -1) {
    return res.status(404).json({ success: false, message: 'User not found.' });
  }

  // Remove from array; destructure the returned single-element array
  const [deletedUser] = users.splice(userIndex, 1);

  res.json({ success: true, message: 'User deleted successfully.', data: sanitizeUser(deletedUser) });
};

module.exports = { getAllUsers, getUserById, updateUser, deleteUser };
