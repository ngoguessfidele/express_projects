/**
 * ============================================================================
 * LOANS CONTROLLER
 * ============================================================================
 *
 * This is the most complex controller because it enforces the core BUSINESS
 * RULES of a library.  Business rules are requirements that come from the
 * real world (how a library actually operates), not from technology.
 *
 * LIBRARY BUSINESS RULES ENFORCED HERE:
 * --------------------------------------
 *   1. A book must EXIST and have available copies to be checked out.
 *   2. A patron must EXIST and have an ACTIVE account.
 *   3. Members can only checkout/return for their OWN patron account.
 *   4. A patron cannot checkout the same book TWICE simultaneously.
 *   5. A patron with OVERDUE books cannot checkout new ones.
 *   6. A patron has a MAXIMUM number of active loans (default: 5).
 *   7. Returning a book increments the available copies.
 *   8. A loan that was already returned cannot be returned again.
 *
 * LOAN LIFECYCLE:
 * ───────────────
 *   Checkout → Loan created with status="active"
 *           → book.availableCopies decremented
 *
 *   Return   → Loan updated: status="returned", returnDate set
 *           → book.availableCopies incremented
 *           → If returnDate > dueDate, the response flags it as overdue
 * ============================================================================
 */

const { loans, books, patrons, nextLoanId } = require('../models/store');
const config = require('../config');
const { calculateDueDate } = require('../utils/helpers');

// ─── POST /api/loans/checkout ───────────────────────────────
/**
 * Checkout (borrow) a book.
 *
 * This single function demonstrates how to implement multiple validation
 * checks in sequence.  Each check returns early if it fails (the "guard
 * clause" pattern), keeping the code flat instead of deeply nested.
 */
const checkoutBook = (req, res) => {
  const { bookId, patronId } = req.body;

  // Convert from string to integer (form/JSON data may arrive as strings)
  const bookIdInt = parseInt(bookId, 10);
  const patronIdInt = parseInt(patronId, 10);

  // ── Rule 1: Book must exist ─────────────────────────────────
  const book = books.find((b) => b.id === bookIdInt);
  if (!book) {
    return res.status(404).json({ success: false, message: 'Book not found.' });
  }

  // ── Rule 2: Patron must exist and be active ─────────────────
  const patron = patrons.find((p) => p.id === patronIdInt);
  if (!patron) {
    return res.status(404).json({ success: false, message: 'Patron not found.' });
  }
  if (!patron.active) {
    return res.status(400).json({ success: false, message: 'Patron account is inactive.' });
  }

  // ── Rule 3: Members can only checkout for themselves ────────
  // A "member" user must be linked to the patron via `patron.userId`.
  // Librarians and admins can checkout for any patron.
  if (req.user.role === 'member' && patron.userId !== req.user.id) {
    return res.status(403).json({
      success: false,
      message: 'Members can only checkout books for their own patron account.',
    });
  }

  // ── Rule 1 (continued): Book must have available copies ─────
  if (book.availableCopies <= 0) {
    return res.status(400).json({ success: false, message: 'No copies of this book are currently available.' });
  }

  // ── Rule 4: No duplicate active checkout ────────────────────
  // Check if this patron already has an ACTIVE loan for this exact book.
  const existingLoan = loans.find(
    (l) => l.bookId === bookIdInt && l.patronId === patronIdInt && l.status === 'active'
  );
  if (existingLoan) {
    return res.status(400).json({ success: false, message: 'Patron already has this book checked out.' });
  }

  // ── Rule 5: No checkout if patron has overdue books ─────────
  // `.some()` returns true as soon as it finds ONE matching element.
  const now = new Date();
  const hasOverdue = loans.some(
    (l) => l.patronId === patronIdInt && l.status === 'active' && new Date(l.dueDate) < now
  );
  if (hasOverdue) {
    return res.status(400).json({
      success: false,
      message: 'Cannot checkout. Patron has overdue books that must be returned first.',
    });
  }

  // ── Rule 6: Maximum books per patron ────────────────────────
  // `.filter()` returns all matching elements; we check the count.
  const activeLoans = loans.filter((l) => l.patronId === patronIdInt && l.status === 'active');
  if (activeLoans.length >= config.maxBooksPerPatron) {
    return res.status(400).json({
      success: false,
      message: `Patron has reached the maximum checkout limit of ${config.maxBooksPerPatron} books.`,
    });
  }

  // ── All checks passed – create the loan record ──────────────
  const newLoan = {
    id: nextLoanId(),
    bookId: bookIdInt,
    patronId: patronIdInt,
    checkoutDate: new Date().toISOString(),
    dueDate: calculateDueDate(config.defaultLoanDurationDays),  // 14 days from now
    returnDate: null,                                            // Not returned yet
    status: 'active',
  };

  loans.push(newLoan);

  // ── Update book inventory ───────────────────────────────────
  // Decrement available copies (one less copy on the shelf)
  book.availableCopies -= 1;

  // 201 Created – respond with loan details and updated book availability
  res.status(201).json({
    success: true,
    message: 'Book checked out successfully.',
    data: {
      loan: newLoan,
      book: { id: book.id, title: book.title, availableCopies: book.availableCopies },
    },
  });
};

// ─── POST /api/loans/return ─────────────────────────────────
/**
 * Return a borrowed book.
 *
 * The client sends the `loanId` to identify which loan to close.
 * The system updates the loan status and increments the book's available copies.
 */
const returnBook = (req, res) => {
  const { loanId } = req.body;
  const loanIdInt = parseInt(loanId, 10);

  // Find the loan record
  const loan = loans.find((l) => l.id === loanIdInt);
  if (!loan) {
    return res.status(404).json({ success: false, message: 'Loan record not found.' });
  }

  // ── Rule 8: Can't return an already-returned book ───────────
  if (loan.status === 'returned') {
    return res.status(400).json({ success: false, message: 'This book has already been returned.' });
  }

  // ── Rule 3: Members can only return their own loans ─────────
  if (req.user.role === 'member') {
    const patron = patrons.find((p) => p.id === loan.patronId);
    if (!patron || patron.userId !== req.user.id) {
      return res.status(403).json({ success: false, message: 'Members can only return their own loans.' });
    }
  }

  // ── Mark the loan as returned ───────────────────────────────
  loan.status = 'returned';
  loan.returnDate = new Date().toISOString();

  // ── Update book inventory ───────────────────────────────────
  // Increment available copies (the copy is back on the shelf)
  const book = books.find((b) => b.id === loan.bookId);
  if (book) {
    book.availableCopies += 1;
  }

  // Check if the return was late (overdue)
  const isOverdue = new Date(loan.returnDate) > new Date(loan.dueDate);

  res.json({
    success: true,
    message: isOverdue ? 'Book returned (overdue).' : 'Book returned successfully.',
    data: {
      loan,
      overdue: isOverdue,    // Let the client know if there might be a fine
    },
  });
};

// ─── GET /api/loans ─────────────────────────────────────────
/**
 * List all loan records with pagination and optional status filter.
 * Restricted to librarian and admin roles.
 *
 * Query parameters:
 *   ?page=1               Page number
 *   ?limit=10             Items per page
 *   ?status=active        Filter: "active" or "returned"
 */
const getAllLoans = (req, res) => {
  const page = parseInt(req.query.page, 10) || 1;
  const limit = parseInt(req.query.limit, 10) || 10;
  const startIndex = (page - 1) * limit;

  // Optional status filter
  let result = [...loans];
  if (req.query.status) {
    result = result.filter((l) => l.status === req.query.status);
  }

  const paginatedLoans = result.slice(startIndex, startIndex + limit);

  res.json({
    success: true,
    data: paginatedLoans,
    pagination: {
      total: result.length,
      page,
      limit,
      totalPages: Math.ceil(result.length / limit),
    },
  });
};

// ─── GET /api/loans/patron/:patronId ────────────────────────
/**
 * Get a specific patron's loan history.
 * Members can only view their OWN loans; librarians/admins can view any.
 */
const getLoansByPatron = (req, res) => {
  const patronIdInt = parseInt(req.params.patronId, 10);

  const patron = patrons.find((p) => p.id === patronIdInt);
  if (!patron) {
    return res.status(404).json({ success: false, message: 'Patron not found.' });
  }

  // Ownership check for members
  if (req.user.role === 'member' && patron.userId !== req.user.id) {
    return res.status(403).json({ success: false, message: 'Access denied. You can only view your own loans.' });
  }

  // Filter all loans belonging to this patron
  const patronLoans = loans.filter((l) => l.patronId === patronIdInt);

  res.json({ success: true, data: patronLoans, total: patronLoans.length });
};

// ─── GET /api/loans/overdue ─────────────────────────────────
/**
 * List all currently overdue loans.
 * Restricted to librarian and admin roles.
 *
 * A loan is overdue when:
 *   status === 'active' AND dueDate is in the past
 */
const getOverdueLoans = (req, res) => {
  const now = new Date();
  const overdueLoans = loans.filter(
    (l) => l.status === 'active' && new Date(l.dueDate) < now
  );

  res.json({ success: true, data: overdueLoans, total: overdueLoans.length });
};

module.exports = { checkoutBook, returnBook, getAllLoans, getLoansByPatron, getOverdueLoans };
