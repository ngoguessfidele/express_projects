/**
 * ============================================================================
 * VALIDATION RESULT CHECKER MIDDLEWARE
 * ============================================================================
 *
 * HOW INPUT VALIDATION WORKS IN THIS PROJECT (2-step process):
 * ------------------------------------------------------------
 *   Step 1: Validation RULES (defined in validators.js) run first.
 *           They inspect the request body/query/params and collect any errors
 *           into an internal list, but they do NOT stop the request.
 *
 *   Step 2: THIS middleware (validate.js) runs next.
 *           It calls `validationResult(req)` to retrieve the error list.
 *           If there ARE errors, it sends a 400 response and STOPS the chain.
 *           If there are NO errors, it calls `next()` to continue.
 *
 * WHY TWO STEPS?
 * --------------
 * This separation lets us collect ALL validation errors at once instead of
 * failing on the first one.  The client gets a complete list of what's wrong,
 * which is a much better user experience.
 *
 * EXAMPLE ROUTE DEFINITION:
 *   router.post('/register',
 *     registerValidation,   // Step 1: array of validation rules
 *     validate,             // Step 2: this middleware checks the results
 *     register              // Step 3: controller (only runs if no errors)
 *   );
 *
 * EXAMPLE ERROR RESPONSE (400 Bad Request):
 *   {
 *     "success": false,
 *     "message": "Validation failed.",
 *     "errors": [
 *       { "field": "email", "message": "Must be a valid email address." },
 *       { "field": "password", "message": "Password must be at least 6 characters." }
 *     ]
 *   }
 * ============================================================================
 */

const { validationResult } = require('express-validator');

const validate = (req, res, next) => {
  // Gather all validation errors that were collected by the preceding rules
  const errors = validationResult(req);

  // If there are errors, send them back as a 400 Bad Request response
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      message: 'Validation failed.',
      // Map each error to a clean { field, message } object.
      // `e.path` is the field name (e.g. "email"), `e.msg` is the error text.
      errors: errors.array().map((e) => ({ field: e.path, message: e.msg })),
    });
  }

  // No errors – continue to the next middleware / route handler
  next();
};

module.exports = validate;
