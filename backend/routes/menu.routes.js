const express = require('express');
const { body } = require('express-validator');
const { protect, optionalAuth } = require('../middleware/auth.middleware');
const { authorize, restaurantAccess } = require('../middleware/role.middleware');
const { validate } = require('../middleware/validation.middleware');
const menuController = require('../controllers/menu.controller');

const router = express.Router();

router.use(protect);
router.use(restaurantAccess);

router.post(
  '/menus',
  [
    body('name').trim().notEmpty(),
    body('description').optional().trim(),
    body('isDefault').optional().isBoolean(),
    body('schedule').optional().isObject(),
  ],
  validate,
  menuController.createMenu
);

// New structure (restaurant-scoped via restaurantAccess)
router.get('/menus', menuController.listMenus); // list all menus for current restaurant
router.get('/menus/:id', menuController.getMenu);
router.put('/menus/:id', menuController.updateMenu);
router.delete('/menus/:id', menuController.deleteMenu);
router.post('/menus/:id/clone', menuController.cloneMenu);
router.get('/menus/:id/versions', menuController.getMenuHistory);
router.post('/menus/:id/publish', menuController.publishMenu);

// Backward-compatible routes
router.get('/restaurants/:restaurantId/menus', menuController.listMenus);
router.get('/menus/:menuId', menuController.getMenu);
router.put('/menus/:menuId', menuController.updateMenu);
router.delete('/menus/:menuId', menuController.deleteMenu);
router.get('/menus/:menuId/history', menuController.getMenuHistory);
router.get('/restaurants/:restaurantId/menus/scheduled', menuController.getScheduledMenus);

router.post(
  '/categories',
  [
    body('menuId').isMongoId(),
    body('name').trim().notEmpty(),
    body('description').optional().trim(),
    body('sortOrder').optional().isInt(),
    body('image').optional().isURL(),
  ],
  validate,
  menuController.createCategory
);
router.put('/categories/:categoryId', menuController.updateCategory);
router.delete('/categories/:categoryId', menuController.deleteCategory);

router.post(
  '/items',
  [
    body('menuId').isMongoId(),
    body('categoryId').isMongoId(),
    body('name').trim().notEmpty(),
    body('price').isFloat({ min: 0 }),
    body('description').optional().trim(),
    body('images').optional().isArray(),
    body('allergens').optional().isArray(),
    body('dietaryTags').optional().isArray(),
    body('sortOrder').optional().isInt(),
    body('isAvailable').optional().isBoolean(),
  ],
  validate,
  menuController.createItem
);
router.put('/items/:itemId', menuController.updateItem);
router.delete('/items/:itemId', menuController.deleteItem);

module.exports = router;
