/**
 * ============================================================================
 * ROLE-BASED AUTHORIZATION MIDDLEWARE
 * ============================================================================
 *
 * AUTHENTICATION vs AUTHORIZATION (a common source of confusion):
 * ---------------------------------------------------------------
 *   • AUTHENTICATION = "Who are you?"    → Handled by auth.js (JWT check).
 *   • AUTHORIZATION  = "What can you do?" → Handled by THIS file (role check).
 *
 *   Authentication happens FIRST.  Once we know who the user is, authorization
 *   checks whether their ROLE has permission to access the requested resource.
 *
 * ROLES IN THIS SYSTEM:
 * ---------------------
 *   • member    – Can view books, manage own loans and profile.
 *   • librarian – Everything a member can do + manage all loans and patrons.
 *   • admin     – Full access to everything, including user management.
 *
 * HOW THIS MIDDLEWARE WORKS:
 * -------------------------
 *   `authorize` is a FACTORY FUNCTION – it doesn't directly act as middleware.
 *   Instead, it RETURNS a new middleware function configured with the roles
 *   you specify.  This pattern is called a "closure".
 *
 *   Example:
 *     authorize('admin', 'librarian')
 *     // Returns: (req, res, next) => { ... checks if req.user.role is admin or librarian ... }
 *
 * USAGE IN ROUTES (always AFTER `authenticate`):
 * -----------------------------------------------
 *   router.delete('/books/:id', authenticate, authorize('admin'), deleteBook);
 *   //                          ^ knows WHO    ^ checks ROLE     ^ handler
 * ============================================================================
 */

/**
 * Factory function that creates an authorization middleware.
 *
 * @param {...string} allowedRoles - One or more role names that are allowed.
 * @returns {Function} Express middleware that checks `req.user.role`.
 *
 * BEGINNER TIP – The "..." Syntax (Rest Parameters):
 *   `...allowedRoles` collects ALL arguments into an array.
 *   authorize('admin', 'librarian')  →  allowedRoles = ['admin', 'librarian']
 */
const authorize = (...allowedRoles) => {
  // This inner function is the ACTUAL middleware that Express will call.
  // It "closes over" `allowedRoles` from the outer function (hence: closure).
  return (req, res, next) => {
    // Safety check: if authenticate middleware wasn't called first, req.user
    // won't exist.  This should never happen if routes are set up correctly.
    if (!req.user) {
      return res.status(401).json({ success: false, message: 'Authentication required.' });
    }

    // Check if the user's role is in the allowed list.
    // Array.includes() returns true if the value is found in the array.
    if (!allowedRoles.includes(req.user.role)) {
      // 403 Forbidden = "I know who you are, but you don't have permission."
      // (vs 401 Unauthorized = "I don't know who you are.")
      return res.status(403).json({
        success: false,
        message: 'Access denied. You do not have permission to perform this action.',
      });
    }

    // Role is allowed – proceed to the next middleware or route handler.
    next();
  };
};

module.exports = authorize;
