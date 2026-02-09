const express = require('express');
const { body } = require('express-validator');
const { protect, optionalAuth } = require('../middleware/auth.middleware');
const { restaurantAccess } = require('../middleware/role.middleware');
const { validate } = require('../middleware/validation.middleware');
const qrController = require('../controllers/qr.controller');

const router = express.Router();

// New endpoint structure: /qrcodes
router.get('/qrcodes', protect, restaurantAccess, qrController.listQRCodes);
router.post(
  '/qrcodes',
  protect,
  restaurantAccess,
  [body('menuId').optional().isMongoId(), body('name').optional().trim(), body('style').optional().isObject(), body('design').optional().isObject(), body('tableNumber').optional().isString()],
  validate,
  qrController.createQR
);
router.post(
  '/qrcodes/bulk',
  protect,
  restaurantAccess,
  [
    body('menuId').optional().isMongoId(),
    body('count').optional().isInt({ min: 1, max: 500 }),
    body('prefix').optional().isString(),
    body('start').optional().isInt({ min: 0 }),
    body('tables').optional().isArray(),
    body('style').optional().isObject(),
    body('design').optional().isObject(),
  ],
  validate,
  qrController.bulkCreateQRCodes
);
router.get('/qrcodes/:id', protect, restaurantAccess, qrController.getQRCode);
router.put('/qrcodes/:id', protect, restaurantAccess, qrController.updateQRCode);
router.delete('/qrcodes/:id', protect, restaurantAccess, qrController.deleteQRCode);
router.get('/qrcodes/:id/stats', protect, restaurantAccess, qrController.getQRAnalytics);

router.post(
  '/qr',
  protect,
  restaurantAccess,
  [body('menuId').optional().isMongoId(), body('name').optional().trim(), body('style').optional().isObject()],
  validate,
  qrController.createQR
);

router.get('/restaurants/:restaurantId/qr', protect, restaurantAccess, qrController.listQRCodes);
router.get('/qr/:qrId', protect, qrController.getQRCode);
router.put('/qr/:qrId', protect, restaurantAccess, qrController.updateQRCode);
router.get('/qr/:qrId/analytics', protect, restaurantAccess, qrController.getQRAnalytics);

// Public: record scan and redirect (used when user scans QR)
router.get('/scan/:shortCode', qrController.recordScan);

module.exports = router;
