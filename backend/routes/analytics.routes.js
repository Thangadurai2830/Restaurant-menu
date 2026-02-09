const express = require('express');
const { body } = require('express-validator');
const { protect, optionalAuth } = require('../middleware/auth.middleware');
const { restaurantAccess } = require('../middleware/role.middleware');
const { validate } = require('../middleware/validation.middleware');
const analyticsController = require('../controllers/analytics.controller');

const router = express.Router();

router.post(
  '/analytics/event',
  optionalAuth,
  [
    body('restaurantId').isMongoId(),
    body('menuItemId').optional().isMongoId(),
    body('menuId').optional().isMongoId(),
    body('event').isIn(['view', 'click', 'share', 'favorite']),
    body('sessionId').optional().trim(),
    body('metadata').optional().isObject(),
  ],
  validate,
  analyticsController.trackEvent
);

router.get('/restaurants/:restaurantId/analytics/popularity', protect, restaurantAccess, analyticsController.menuItemPopularity);
router.get('/restaurants/:restaurantId/analytics/scans', protect, restaurantAccess, analyticsController.scanAnalytics);
router.get('/restaurants/:restaurantId/analytics/engagement', protect, restaurantAccess, analyticsController.engagementMetrics);
router.get('/restaurants/:restaurantId/analytics/events', protect, restaurantAccess, analyticsController.listAnalytics);

module.exports = router;
