/**
 * ============================================================================
 * INPUT VALIDATION SCHEMAS (express-validator)
 * ============================================================================
 *
 * WHY VALIDATE INPUT?
 * -------------------
 * NEVER trust data from the client.  Users (and attackers) can send anything:
 * empty strings, SQL injection, scripts, wrong data types, etc.  Validation
 * ensures data meets our expectations BEFORE it reaches the controller.
 *
 * HOW express-validator WORKS:
 * ----------------------------
 * express-validator provides "validation chains" – function calls that you
 * chain together to describe the rules for each field.
 *
 *   body('email')                   // target the `email` field in the request body
 *     .trim()                       // remove leading/trailing whitespace
 *     .notEmpty().withMessage(...)   // must not be empty
 *     .isEmail().withMessage(...)    // must look like an email address
 *
 * Each chain is middleware, so we put them in an ARRAY and pass the whole
 * array to the route definition.  They run in order, collecting errors into
 * an internal list.  The `validate` middleware (validate.js) then checks
 * that list and returns a 400 response if there are any errors.
 *
 * COMMON VALIDATORS USED BELOW:
 * ─────────────────────────────
 *   body('field')   – validate a field from req.body  (POST/PUT data)
 *   query('field')  – validate a field from req.query (URL query ?key=value)
 *   param('field')  – validate a field from req.params (URL path :id)
 *
 *   .trim()           – remove whitespace from both ends
 *   .notEmpty()       – must not be empty (after trimming)
 *   .isEmail()        – must match email format
 *   .isLength({min, max}) – string length constraints
 *   .isInt({min, max})    – must be an integer within range
 *   .isIn([...])          – must be one of the listed values
 *   .isBoolean()          – must be true or false
 *   .optional()           – skip validation if the field is absent (for updates)
 *   .withMessage('...')   – custom error message if the preceding check fails
 *
 * CREATE vs UPDATE PATTERN:
 * -------------------------
 *   \u2022 For CREATE (POST): fields are REQUIRED – we use .notEmpty().
 *   \u2022 For UPDATE (PUT):  fields are OPTIONAL – we use .optional() so users\n *     can send only the fields they want to change (partial update).\n * ============================================================================\n */
const { body, param, query } = require('express-validator');

// ─── Auth Validators ────────────────────────────────────────
// These validate the data users send when registering or logging in.

/**
 * Registration validation rules.
 * Required fields: username, email, password.
 * Optional: role (defaults to 'member' in the controller).
 */
const registerValidation = [
  body('username')
    .trim()                                                       // Remove whitespace
    .notEmpty().withMessage('Username is required.')               // Can't be blank
    .isLength({ min: 3, max: 30 }).withMessage('Username must be 3-30 characters.'),
  body('email')
    .trim()
    .notEmpty().withMessage('Email is required.')
    .isEmail().withMessage('Must be a valid email address.'),      // Uses regex internally
  body('password')
    .notEmpty().withMessage('Password is required.')
    .isLength({ min: 6 }).withMessage('Password must be at least 6 characters.'),
  body('role')
    .optional()                                                    // Only validate if provided
    .isIn(['admin', 'librarian', 'member']).withMessage('Role must be admin, librarian, or member.'),
];

/**
 * Login validation rules.
 * Only email and password are needed – no username since we authenticate by email.
 */
const loginValidation = [
  body('email')
    .trim()
    .notEmpty().withMessage('Email is required.')
    .isEmail().withMessage('Must be a valid email address.'),
  body('password')
    .notEmpty().withMessage('Password is required.'),
];

// ─── Book Validators ────────────────────────────────────────
// Books have both a "create" schema (all fields required) and an "update"
// schema (all fields optional so you can do partial updates).

/**
 * Book creation – all fields required.
 * ISBN must be 10-13 characters (ISBN-10 or ISBN-13 standard).
 */
const bookValidation = [
  body('title')
    .trim()
    .notEmpty().withMessage('Title is required.'),
  body('author')
    .trim()
    .notEmpty().withMessage('Author is required.'),
  body('isbn')
    .trim()
    .notEmpty().withMessage('ISBN is required.')
    .isLength({ min: 10, max: 13 }).withMessage('ISBN must be 10-13 characters.'),
  body('publicationYear')
    .notEmpty().withMessage('Publication year is required.')
    .isInt({ min: 1000, max: new Date().getFullYear() })
    .withMessage(`Publication year must be between 1000 and ${new Date().getFullYear()}.`),
  body('genre')
    .trim()
    .notEmpty().withMessage('Genre is required.'),
  body('totalCopies')
    .notEmpty().withMessage('Total copies is required.')
    .isInt({ min: 1 }).withMessage('Total copies must be at least 1.'),
];

/**
 * Book update – all fields optional (partial update / PATCH-style).
 * .optional() means: "if this field is missing from the body, skip it".
 */
const bookUpdateValidation = [
  body('title').optional().trim().notEmpty().withMessage('Title cannot be empty.'),
  body('author').optional().trim().notEmpty().withMessage('Author cannot be empty.'),
  body('isbn').optional().trim().isLength({ min: 10, max: 13 }).withMessage('ISBN must be 10-13 characters.'),
  body('publicationYear')
    .optional()
    .isInt({ min: 1000, max: new Date().getFullYear() })
    .withMessage(`Publication year must be between 1000 and ${new Date().getFullYear()}.`),
  body('genre').optional().trim().notEmpty().withMessage('Genre cannot be empty.'),
  body('totalCopies').optional().isInt({ min: 0 }).withMessage('Total copies must be >= 0.'),
];

// ─── Patron Validators ──────────────────────────────────────
// Patrons are library members.  We validate their name and email.

/** Patron creation – name and email required. */
const patronValidation = [
  body('name')
    .trim()
    .notEmpty().withMessage('Name is required.'),
  body('email')
    .trim()
    .notEmpty().withMessage('Email is required.')
    .isEmail().withMessage('Must be a valid email address.'),
];

/** Patron update – all fields optional for partial updates. */
const patronUpdateValidation = [
  body('name').optional().trim().notEmpty().withMessage('Name cannot be empty.'),
  body('email').optional().trim().isEmail().withMessage('Must be a valid email address.'),
  body('active').optional().isBoolean().withMessage('Active must be a boolean.'),
];

// ─── Loan Validators ────────────────────────────────────────
// Loan operations (checkout / return) only need the IDs of related records.

/** Checkout – requires which book and which patron. */
const checkoutValidation = [
  body('bookId')
    .notEmpty().withMessage('Book ID is required.')
    .isInt({ min: 1 }).withMessage('Book ID must be a positive integer.'),
  body('patronId')
    .notEmpty().withMessage('Patron ID is required.')
    .isInt({ min: 1 }).withMessage('Patron ID must be a positive integer.'),
];

/** Return – requires the loan ID to know which loan to close. */
const returnValidation = [
  body('loanId')
    .notEmpty().withMessage('Loan ID is required.')
    .isInt({ min: 1 }).withMessage('Loan ID must be a positive integer.'),
];

// ─── User Validators ────────────────────────────────────────
// Admin-only user management.  All fields optional since it's an update.

/** User update by admin. */
const userUpdateValidation = [
  body('username').optional().trim().isLength({ min: 3, max: 30 }).withMessage('Username must be 3-30 characters.'),
  body('email').optional().trim().isEmail().withMessage('Must be a valid email address.'),
  body('role')
    .optional()
    .isIn(['admin', 'librarian', 'member']).withMessage('Role must be admin, librarian, or member.'),
];

// ─── Pagination / Search Query Validators ───────────────────
// These are reused across any endpoint that supports pagination.
// `query('page')` validates the ?page= query string parameter.

/** Validates ?page= and ?limit= query parameters. */
const paginationValidation = [
  query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer.'),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit must be 1-100.'),
];

module.exports = {
  registerValidation,
  loginValidation,
  bookValidation,
  bookUpdateValidation,
  patronValidation,
  patronUpdateValidation,
  checkoutValidation,
  returnValidation,
  userUpdateValidation,
  paginationValidation,
};
