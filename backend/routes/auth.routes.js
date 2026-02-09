const express = require('express');
const { body } = require('express-validator');
const { protect, optionalAuth } = require('../middleware/auth.middleware');
const { authorize, restaurantAccess } = require('../middleware/role.middleware');
const { validate } = require('../middleware/validation.middleware');
const authController = require('../controllers/auth.controller');

const router = express.Router();

router.post(
  '/register',
  [
    body('email').isEmail().normalizeEmail(),
    body('password').isLength({ min: 6 }),
    body('name').trim().notEmpty(),
  ],
  validate,
  authController.register
);

router.post(
  '/login',
  [body('email').isEmail().normalizeEmail(), body('password').notEmpty()],
  validate,
  authController.login
);

router.post(
  '/refresh',
  [body('refreshToken').isString().notEmpty()],
  validate,
  authController.refresh
);

router.post(
  '/logout',
  [body('refreshToken').isString().notEmpty()],
  validate,
  authController.logout
);

router.post(
  '/forgot-password',
  [body('email').isEmail().normalizeEmail()],
  validate,
  authController.forgotPassword
);

router.post(
  '/reset-password',
  [body('token').isString().notEmpty(), body('newPassword').isLength({ min: 6 })],
  validate,
  authController.resetPassword
);

router.get('/me', protect, authController.getMe);

router.post(
  '/api-keys',
  protect,
  authorize('owner', 'manager'),
  restaurantAccess,
  [body('name').optional().trim(), body('permissions').optional().isArray(), body('expiresAt').optional().isISO8601()],
  validate,
  authController.generateApiKey
);

router.get('/api-keys', protect, restaurantAccess, authController.listApiKeys);
router.delete('/api-keys/:keyId', protect, authorize('owner', 'manager'), restaurantAccess, authController.revokeApiKey);

module.exports = router;
