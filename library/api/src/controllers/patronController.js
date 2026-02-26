/**
 * ============================================================================
 * PATRONS CONTROLLER
 * ============================================================================
 *
 * WHAT IS A PATRON?
 * -----------------
 * A "patron" is a library member – someone who borrows books.
 * Patrons are separate from "users" (login accounts).  A user with the
 * "member" role can optionally be LINKED to a patron record via `userId`.
 *
 * WHY SEPARATE USERS AND PATRONS?
 * --------------------------------
 * Not every patron needs an online account, and not every user is a patron.
 * For example, a librarian has a user account but might not borrow books.
 * This "loose coupling" keeps the data model flexible.
 *
 * OWNERSHIP CHECKS:
 * ------------------
 * Members can only view/update their OWN patron profile.  The controller
 * enforces this by comparing `patron.userId` with `req.user.id`.
 * Librarians and admins can access ANY patron record.
 * ============================================================================
 */

const { patrons, nextPatronId } = require('../models/store');
const { generateMembershipId } = require('../utils/helpers');

// ─── GET /api/patrons ───────────────────────────────────────
/**
 * List all patrons with pagination.
 * Restricted to librarian and admin roles.
 */
const getAllPatrons = (req, res) => {
  // Standard pagination (same pattern as books – see bookController.js for details)
  const page = parseInt(req.query.page, 10) || 1;
  const limit = parseInt(req.query.limit, 10) || 10;
  const startIndex = (page - 1) * limit;

  const paginatedPatrons = patrons.slice(startIndex, startIndex + limit);

  res.json({
    success: true,
    data: paginatedPatrons,
    pagination: {
      total: patrons.length,
      page,
      limit,
      totalPages: Math.ceil(patrons.length / limit),
    },
  });
};

// ─── GET /api/patrons/:id ───────────────────────────────────
/**
 * Get a single patron's details.
 *
 * ACCESS CONTROL:
 *   • Librarian / Admin → can view any patron.
 *   • Member → can ONLY view if this patron is linked to their user account.
 *
 * This is an example of "controller-level authorization" – the route allows
 * all authenticated users through, but the controller checks ownership.
 */
const getPatronById = (req, res) => {
  const patron = patrons.find((p) => p.id === parseInt(req.params.id, 10));
  if (!patron) {
    return res.status(404).json({ success: false, message: 'Patron not found.' });
  }

  // Members can only view their own profile (matched by linked userId)
  if (
    req.user.role === 'member' &&
    patron.userId !== req.user.id
  ) {
    return res.status(403).json({ success: false, message: 'Access denied. You can only view your own profile.' });
  }

  res.json({ success: true, data: patron });
};

// ─── POST /api/patrons ──────────────────────────────────────
/**
 * Register a new patron (library member).
 * Restricted to librarian and admin roles.
 *
 * A unique membership ID is auto-generated (e.g. "LIB-000001").
 * The patron can optionally be linked to a user account via `userId`.
 */
const createPatron = (req, res) => {
  const { name, email } = req.body;

  // Duplicate email check
  if (patrons.find((p) => p.email === email)) {
    return res.status(409).json({ success: false, message: 'A patron with this email already exists.' });
  }

  const id = nextPatronId();
  const newPatron = {
    id,
    name,
    email,
    membershipId: generateMembershipId(id),        // e.g. "LIB-000001"
    joinDate: new Date().toISOString(),
    active: true,                                   // New patrons are active by default
    userId: req.body.userId || null,                // Optional link to a user account
  };

  patrons.push(newPatron);

  res.status(201).json({ success: true, message: 'Patron registered successfully.', data: newPatron });
};

// ─── PUT /api/patrons/:id ───────────────────────────────────
/**
 * Update a patron's information (partial update).
 * Members can only update their OWN profile (same ownership check as above).
 */
const updatePatron = (req, res) => {
  const patronIndex = patrons.findIndex((p) => p.id === parseInt(req.params.id, 10));
  if (patronIndex === -1) {
    return res.status(404).json({ success: false, message: 'Patron not found.' });
  }

  const patron = patrons[patronIndex];

  // Ownership check for members
  if (req.user.role === 'member' && patron.userId !== req.user.id) {
    return res.status(403).json({ success: false, message: 'Access denied. You can only update your own profile.' });
  }

  const { name, email, active } = req.body;

  // If email is changing, ensure the new email isn't already taken
  if (email && email !== patron.email && patrons.find((p) => p.email === email)) {
    return res.status(409).json({ success: false, message: 'A patron with this email already exists.' });
  }

  // Partial update – only change fields that were provided
  if (name !== undefined) patron.name = name;
  if (email !== undefined) patron.email = email;
  if (active !== undefined) patron.active = active;
  patron.updatedAt = new Date().toISOString();

  res.json({ success: true, message: 'Patron updated successfully.', data: patron });
};

// ─── DELETE /api/patrons/:id ────────────────────────────────
/**
 * Delete a patron record.  Admin only.
 */
const deletePatron = (req, res) => {
  const patronIndex = patrons.findIndex((p) => p.id === parseInt(req.params.id, 10));
  if (patronIndex === -1) {
    return res.status(404).json({ success: false, message: 'Patron not found.' });
  }

  const [deletedPatron] = patrons.splice(patronIndex, 1);

  res.json({ success: true, message: 'Patron deleted successfully.', data: deletedPatron });
};

module.exports = { getAllPatrons, getPatronById, createPatron, updatePatron, deletePatron };
