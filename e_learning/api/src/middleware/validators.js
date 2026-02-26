/**
 * =============================================================================
 * src/middleware/validators.js — Input Validation Rules (express-validator)
 * =============================================================================
 *
 * WHAT: Centralised validation chains for every POST / PUT endpoint.
 *
 * WHY:  NEVER trust data from the client.  Malicious or accidental bad input
 *       can crash the server, corrupt data, or open security holes (e.g., SQL
 *       injection — not applicable here, but the discipline transfers).
 *
 *       express-validator lets us declare rules declaratively.  Each rule is
 *       a piece of middleware that checks one field.  If any rule fails, we
 *       collect the errors in `handleValidation` and return a 400 response.
 *
 * HOW:
 *   1. Import { body, param, validationResult } from express-validator.
 *   2. Define an array of validation chains for each endpoint.
 *   3. The last element is always `handleValidation` — a middleware that
 *      calls validationResult(req) and sends errors if any are present.
 *   4. Export arrays and mount them in route files BEFORE the controller:
 *
 *      router.post('/register', validateRegister, register);
 *
 * Learn more: https://express-validator.github.io/docs/
 * =============================================================================
 */

const { body, param, validationResult } = require('express-validator');

// ---------------------------------------------------------------------------
// Shared: validation result checker
// ---------------------------------------------------------------------------

/**
 * Middleware that checks for validation errors accumulated by previous checks.
 *
 * If errors exist, it responds with 400 and a clear list of issues.
 * If no errors, it calls next() to continue to the controller.
 *
 * @example
 *   // Response when validation fails:
 *   {
 *     "success": false,
 *     "message": "Validation failed",
 *     "errors": [
 *       { "field": "email", "message": "Please provide a valid email address" }
 *     ]
 *   }
 */
function handleValidation(req, res, next) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      message: 'Validation failed',
      errors: errors.array().map((err) => ({
        field:   err.path,
        message: err.msg,
      })),
    });
  }
  next();
}

// ---------------------------------------------------------------------------
// Auth validators
// ---------------------------------------------------------------------------

/**
 * Validate the registration payload.
 *
 * Expected body:
 *   { name, email, password, role? }
 *
 * Rules:
 *   • name     — required, 2-100 chars
 *   • email    — required, valid email format
 *   • password — required, min 8 chars (security best practice)
 *   • role     — optional, must be one of the allowed values
 */
const validateRegister = [
  body('name')
    .trim()
    .notEmpty().withMessage('Name is required')
    .isLength({ min: 2, max: 100 }).withMessage('Name must be between 2 and 100 characters'),

  body('email')
    .trim()
    .notEmpty().withMessage('Email is required')
    .isEmail().withMessage('Please provide a valid email address')
    .normalizeEmail(),   // lowercases the domain part

  body('password')
    .notEmpty().withMessage('Password is required')
    .isLength({ min: 8 }).withMessage('Password must be at least 8 characters long')
    .matches(/\d/).withMessage('Password must contain at least one number')
    .matches(/[a-zA-Z]/).withMessage('Password must contain at least one letter'),

  body('role')
    .optional()
    .isIn(['student', 'instructor']).withMessage('Role must be either "student" or "instructor"'),

  handleValidation,
];

/**
 * Validate the login payload.
 */
const validateLogin = [
  body('email')
    .trim()
    .notEmpty().withMessage('Email is required')
    .isEmail().withMessage('Please provide a valid email address'),

  body('password')
    .notEmpty().withMessage('Password is required'),

  handleValidation,
];

// ---------------------------------------------------------------------------
// User profile validators
// ---------------------------------------------------------------------------

const validateUpdateProfile = [
  body('name')
    .optional()
    .trim()
    .isLength({ min: 2, max: 100 }).withMessage('Name must be between 2 and 100 characters'),

  body('bio')
    .optional()
    .trim()
    .isLength({ max: 500 }).withMessage('Bio must be at most 500 characters'),

  handleValidation,
];

// ---------------------------------------------------------------------------
// Course validators
// ---------------------------------------------------------------------------

/**
 * Validate course creation / full update.
 *
 * Expected body:
 *   { title, description, category }
 */
const validateCourse = [
  body('title')
    .trim()
    .notEmpty().withMessage('Course title is required')
    .isLength({ min: 3, max: 200 }).withMessage('Title must be between 3 and 200 characters'),

  body('description')
    .trim()
    .notEmpty().withMessage('Course description is required')
    .isLength({ min: 10, max: 5000 }).withMessage('Description must be between 10 and 5000 characters'),

  body('category')
    .trim()
    .notEmpty().withMessage('Category is required')
    .isLength({ min: 2, max: 50 }).withMessage('Category must be between 2 and 50 characters'),

  handleValidation,
];

const validateCourseUpdate = [
  body('title')
    .optional()
    .trim()
    .isLength({ min: 3, max: 200 }).withMessage('Title must be between 3 and 200 characters'),

  body('description')
    .optional()
    .trim()
    .isLength({ min: 10, max: 5000 }).withMessage('Description must be between 10 and 5000 characters'),

  body('category')
    .optional()
    .trim()
    .isLength({ min: 2, max: 50 }).withMessage('Category must be between 2 and 50 characters'),

  handleValidation,
];

// ---------------------------------------------------------------------------
// Lesson validators
// ---------------------------------------------------------------------------

/**
 * Validate lesson creation.
 *
 * Expected body:
 *   { title, content, order, videoUrl?, duration? }
 */
const validateLesson = [
  body('title')
    .trim()
    .notEmpty().withMessage('Lesson title is required')
    .isLength({ min: 3, max: 200 }).withMessage('Title must be between 3 and 200 characters'),

  body('content')
    .trim()
    .notEmpty().withMessage('Lesson content is required')
    .isLength({ min: 10 }).withMessage('Content must be at least 10 characters'),

  body('order')
    .notEmpty().withMessage('Lesson order is required')
    .isInt({ min: 1 }).withMessage('Order must be a positive integer'),

  body('videoUrl')
    .optional({ values: 'falsy' })
    .isURL().withMessage('Video URL must be a valid URL'),

  body('duration')
    .optional()
    .isInt({ min: 1 }).withMessage('Duration must be a positive integer (minutes)'),

  handleValidation,
];

const validateLessonUpdate = [
  body('title')
    .optional()
    .trim()
    .isLength({ min: 3, max: 200 }).withMessage('Title must be between 3 and 200 characters'),

  body('content')
    .optional()
    .trim()
    .isLength({ min: 10 }).withMessage('Content must be at least 10 characters'),

  body('order')
    .optional()
    .isInt({ min: 1 }).withMessage('Order must be a positive integer'),

  body('videoUrl')
    .optional({ values: 'falsy' })
    .isURL().withMessage('Video URL must be a valid URL'),

  body('duration')
    .optional()
    .isInt({ min: 1 }).withMessage('Duration must be a positive integer (minutes)'),

  handleValidation,
];

// ---------------------------------------------------------------------------
// Param validators (reusable for :id, :courseId, :lessonId)
// ---------------------------------------------------------------------------

const validateIdParam = [
  param('id')
    .notEmpty().withMessage('Resource ID is required in the URL'),
  handleValidation,
];

const validateCourseIdParam = [
  param('courseId')
    .notEmpty().withMessage('Course ID is required in the URL'),
  handleValidation,
];

const validateLessonIdParam = [
  param('lessonId')
    .notEmpty().withMessage('Lesson ID is required in the URL'),
  handleValidation,
];

// ---------------------------------------------------------------------------
// Exports
// ---------------------------------------------------------------------------
module.exports = {
  validateRegister,
  validateLogin,
  validateUpdateProfile,
  validateCourse,
  validateCourseUpdate,
  validateLesson,
  validateLessonUpdate,
  validateIdParam,
  validateCourseIdParam,
  validateLessonIdParam,
};
