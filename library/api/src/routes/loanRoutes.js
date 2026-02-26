/**
 * Loan Routes
 * POST /api/loans/checkout          – Authenticated users
 * POST /api/loans/return            – Authenticated users
 * GET  /api/loans                   – Librarian / Admin
 * GET  /api/loans/overdue           – Librarian / Admin
 * GET  /api/loans/patron/:patronId  – Own loans (member) or Librarian / Admin
 */
const { Router } = require('express');
const authenticate = require('../middleware/auth');
const authorize = require('../middleware/authorize');
const validate = require('../middleware/validate');
const { checkoutValidation, returnValidation } = require('../middleware/validators');
const {
  checkoutBook,
  returnBook,
  getAllLoans,
  getLoansByPatron,
  getOverdueLoans,
} = require('../controllers/loanController');

const router = Router();

// All loan routes require authentication
router.use(authenticate);

// Checkout & return – any authenticated user (controller enforces member restrictions)
router.post('/checkout', checkoutValidation, validate, checkoutBook);
router.post('/return', returnValidation, validate, returnBook);

// Overdue – must be defined BEFORE /:patronId to avoid route collision
router.get('/overdue', authorize('admin', 'librarian'), getOverdueLoans);

// All loans – librarian / admin
router.get('/', authorize('admin', 'librarian'), getAllLoans);

// Patron-specific loans – own loans or librarian / admin (controller enforces ownership)
router.get('/patron/:patronId', authorize('admin', 'librarian', 'member'), getLoansByPatron);

module.exports = router;
