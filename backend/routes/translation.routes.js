const express = require('express');
const { body } = require('express-validator');
const { protect, optionalAuth } = require('../middleware/auth.middleware');
const { restaurantAccess } = require('../middleware/role.middleware');
const { validate } = require('../middleware/validation.middleware');
const translationController = require('../controllers/translation.controller');

const router = express.Router();

// New endpoints structure
router.get('/translations/:restaurantId', protect, restaurantAccess, translationController.listTranslationsForRestaurant);
router.post(
  '/translations/auto',
  protect,
  restaurantAccess,
  [body('targetLangs').isArray().notEmpty(), body('entries').isArray().notEmpty()],
  validate,
  translationController.autoTranslate
);
router.put('/translations/:id', protect, restaurantAccess, translationController.updateTranslationById);
router.post('/translations/export', protect, restaurantAccess, [body('language').trim().notEmpty()], validate, translationController.exportLanguagePack);
router.post('/translations/import', protect, restaurantAccess, [body('language').trim().notEmpty()], validate, translationController.importLanguagePack);

router.post(
  '/language-packs',
  protect,
  restaurantAccess,
  [
    body('language').trim().notEmpty(),
    body('translations').optional().isObject(),
    body('isDefault').optional().isBoolean(),
  ],
  validate,
  translationController.upsertLanguagePack
);

router.get('/restaurants/:restaurantId/language-packs', protect, restaurantAccess, translationController.listLanguagePacks);
router.get('/restaurants/:restaurantId/language-packs/:language', translationController.getLanguagePack); // public for menu display

router.post(
  '/translations',
  protect,
  restaurantAccess,
  [
    body('language').trim().notEmpty(),
    body('entityType').isIn(['menu', 'category', 'item']),
    body('entityId').isMongoId(),
    body('field').trim().notEmpty(),
    body('value').trim().notEmpty(),
  ],
  validate,
  translationController.upsertTranslation
);

router.get('/translations/:entityType/:entityId', protect, restaurantAccess, translationController.getTranslationsForEntity);

router.post(
  '/translations/bulk',
  protect,
  restaurantAccess,
  [body('updates').isArray(), body('updates.*.language').trim().notEmpty(), body('updates.*.entityType').isIn(['menu', 'category', 'item']), body('updates.*.entityId').isMongoId(), body('updates.*.field').trim().notEmpty(), body('updates.*.value').trim().notEmpty()],
  validate,
  translationController.bulkUpdateTranslations
);

module.exports = router;
