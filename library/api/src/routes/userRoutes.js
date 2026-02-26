/**
 * User Routes (Admin only)
 * GET    /api/users       – List all users
 * GET    /api/users/:id   – Get user details
 * PUT    /api/users/:id   – Update user
 * DELETE /api/users/:id   – Delete user
 */
const { Router } = require('express');
const authenticate = require('../middleware/auth');
const authorize = require('../middleware/authorize');
const validate = require('../middleware/validate');
const { userUpdateValidation, paginationValidation } = require('../middleware/validators');
const {
  getAllUsers,
  getUserById,
  updateUser,
  deleteUser,
} = require('../controllers/userController');

const router = Router();

// All user-management routes are admin-only
router.use(authenticate, authorize('admin'));

router.get('/', paginationValidation, validate, getAllUsers);
router.get('/:id', getUserById);
router.put('/:id', userUpdateValidation, validate, updateUser);
router.delete('/:id', deleteUser);

module.exports = router;
