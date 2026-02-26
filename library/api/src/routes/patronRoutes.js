/**
 * Patron Routes
 * GET    /api/patrons       – Librarian / Admin
 * GET    /api/patrons/:id   – Own profile (member) or Librarian / Admin
 * POST   /api/patrons       – Librarian / Admin
 * PUT    /api/patrons/:id   – Own profile (member) or Librarian / Admin
 * DELETE /api/patrons/:id   – Admin only
 */
const { Router } = require('express');
const authenticate = require('../middleware/auth');
const authorize = require('../middleware/authorize');
const validate = require('../middleware/validate');
const {
  patronValidation,
  patronUpdateValidation,
  paginationValidation,
} = require('../middleware/validators');
const {
  getAllPatrons,
  getPatronById,
  createPatron,
  updatePatron,
  deletePatron,
} = require('../controllers/patronController');

const router = Router();

// All routes require authentication
router.use(authenticate);

// Librarian / Admin
router.get('/', authorize('admin', 'librarian'), paginationValidation, validate, getAllPatrons);
router.post('/', authorize('admin', 'librarian'), patronValidation, validate, createPatron);

// Own profile or Librarian / Admin (controller enforces ownership check for members)
router.get('/:id', authorize('admin', 'librarian', 'member'), getPatronById);
router.put('/:id', authorize('admin', 'librarian', 'member'), patronUpdateValidation, validate, updatePatron);

// Admin only
router.delete('/:id', authorize('admin'), deletePatron);

module.exports = router;
