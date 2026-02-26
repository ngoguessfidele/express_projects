/**
 * Book Routes
 * GET    /api/books       – Public (with pagination & search)
 * GET    /api/books/:id   – Public
 * POST   /api/books       – Admin / Librarian
 * PUT    /api/books/:id   – Admin / Librarian
 * DELETE /api/books/:id   – Admin only
 */
const { Router } = require('express');
const authenticate = require('../middleware/auth');
const authorize = require('../middleware/authorize');
const validate = require('../middleware/validate');
const { bookValidation, bookUpdateValidation, paginationValidation } = require('../middleware/validators');
const {
  getAllBooks,
  getBookById,
  createBook,
  updateBook,
  deleteBook,
} = require('../controllers/bookController');

const router = Router();

// Public
router.get('/', paginationValidation, validate, getAllBooks);
router.get('/:id', getBookById);

// Protected – admin & librarian
router.post('/', authenticate, authorize('admin', 'librarian'), bookValidation, validate, createBook);
router.put('/:id', authenticate, authorize('admin', 'librarian'), bookUpdateValidation, validate, updateBook);

// Protected – admin only
router.delete('/:id', authenticate, authorize('admin'), deleteBook);

module.exports = router;
