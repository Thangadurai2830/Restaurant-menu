const express = require('express');
const { body } = require('express-validator');
const { protect } = require('../middleware/auth.middleware');
const { authorize, restaurantAccess } = require('../middleware/role.middleware');
const { validate } = require('../middleware/validation.middleware');
const restaurantsController = require('../controllers/restaurants.controller');

const router = express.Router();

// Admin-only list of all restaurants
router.get('/restaurants', protect, authorize('admin'), restaurantsController.listRestaurants);

// Owner/admin: get/update/delete own restaurant; admin can access any via restaurantAccess
router.get('/restaurants/:id', protect, restaurantAccess, restaurantsController.getRestaurant);
router.put('/restaurants/:id', protect, restaurantAccess, restaurantsController.updateRestaurant);
router.delete('/restaurants/:id', protect, restaurantAccess, restaurantsController.deleteRestaurant);

router.post(
  '/restaurants/:id/branding',
  protect,
  restaurantAccess,
  [
    body('logo').optional().isString(),
    body('colors').optional().isObject(),
    body('font').optional().isString(),
  ],
  validate,
  restaurantsController.updateBranding
);

module.exports = router;

