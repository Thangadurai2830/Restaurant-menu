const express = require('express');
const { body, query } = require('express-validator');
const { protect } = require('../middleware/auth.middleware');
const { restaurantAccess } = require('../middleware/role.middleware');
const { validate } = require('../middleware/validation.middleware');
const { uploadSingle } = require('../middleware/upload.middleware');
const itemsController = require('../controllers/items.controller');

const router = express.Router();

router.use(protect);
router.use(restaurantAccess);

// List with filters
router.get(
  '/items',
  [
    query('menuId').optional().isMongoId(),
    query('categoryId').optional().isMongoId(),
    query('isAvailable').optional().isBoolean().toBoolean(),
    query('isFeatured').optional().isBoolean().toBoolean(),
  ],
  validate,
  itemsController.listItems
);

router.post(
  '/items',
  [
    body('menuId').isMongoId(),
    body('categoryId').isMongoId(),
    body('name').trim().notEmpty(),
    body('price').isFloat({ min: 0 }),
    body('description').optional().trim(),
    body('variants').optional().isArray(),
    body('dietaryInfo').optional().isArray(),
    body('images').optional().isArray(),
    body('modifiers').optional().isArray(),
  ],
  validate,
  itemsController.createItem
);

router.get('/items/:id', itemsController.getItem);
router.put('/items/:id', itemsController.updateItem);
router.delete('/items/:id', itemsController.deleteItem);

router.post('/items/:id/image', uploadSingle, itemsController.uploadItemImage);

router.put(
  '/items/reorder',
  [body('items').isArray(), body('items.*.id').isString().notEmpty(), body('items.*.sortOrder').isNumeric()],
  validate,
  itemsController.bulkReorder
);

module.exports = router;

