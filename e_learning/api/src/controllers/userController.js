/**
 * =============================================================================
 * src/controllers/userController.js — User Profile Controllers
 * =============================================================================
 *
 * WHAT: Handlers for viewing and updating user profiles.
 *
 * ENDPOINTS:
 *   GET    /api/users/me          — Get the current user's profile
 *   PUT    /api/users/me          — Update the current user's profile
 *   GET    /api/users/:id         — Get any user's public profile
 *   GET    /api/users             — List all users (admin only)
 *
 * =============================================================================
 */

const UserModel    = require('../models/userModel');
const ApiError     = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const paginate     = require('../utils/pagination');

/**
 * Remove sensitive fields before sending user data to the client.
 * @param {object} user
 * @returns {object}
 */
function sanitiseUser(user) {
  const { password, ...safe } = user;
  return safe;
}

// ---------------------------------------------------------------------------
// Controllers
// ---------------------------------------------------------------------------

/**
 * GET /api/users/me
 *
 * Returns the authenticated user's own profile.
 * req.user is set by the authenticate middleware.
 */
const getMe = asyncHandler(async (req, res) => {
  const user = await UserModel.findById(req.user.userId);
  if (!user) {
    throw new ApiError(404, 'User not found. Your account may have been deleted.');
  }

  res.json({
    success: true,
    data: sanitiseUser(user),
  });
});

/**
 * PUT /api/users/me
 *
 * Updates the authenticated user's profile (name, bio).
 * Email and password changes would typically be separate endpoints
 * with additional verification steps.
 */
const updateMe = asyncHandler(async (req, res) => {
  const { name, bio } = req.body;

  // Build an updates object with only the fields that were provided.
  const updates = {};
  if (name !== undefined) updates.name = name;
  if (bio !== undefined) updates.bio = bio;

  if (Object.keys(updates).length === 0) {
    throw new ApiError(400, 'No fields to update. Provide at least "name" or "bio".');
  }

  const updatedUser = await UserModel.update(req.user.userId, updates);
  if (!updatedUser) {
    throw new ApiError(404, 'User not found.');
  }

  res.json({
    success: true,
    message: 'Profile updated successfully.',
    data: sanitiseUser(updatedUser),
  });
});

/**
 * GET /api/users/:id
 *
 * Returns a public profile for any user (no password included).
 * Useful for viewing instructor profiles on course pages.
 */
const getUserById = asyncHandler(async (req, res) => {
  const user = await UserModel.findById(req.params.id);
  if (!user) {
    throw new ApiError(404, 'User not found.');
  }

  res.json({
    success: true,
    data: sanitiseUser(user),
  });
});

/**
 * GET /api/users
 *
 * Returns a paginated list of all users.  Admin only.
 * Supports ?page=1&limit=10 query parameters.
 */
const getAllUsers = asyncHandler(async (req, res) => {
  const users = await UserModel.findAll();

  // Sanitise all users (remove passwords) before paginating.
  const safeUsers = users.map(sanitiseUser);

  const result = paginate(safeUsers, req.query.page, req.query.limit);

  res.json({
    success: true,
    ...result,
  });
});

module.exports = { getMe, updateMe, getUserById, getAllUsers };
