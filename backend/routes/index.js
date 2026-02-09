const express = require('express');
const authRoutes = require('./auth.routes');
const menuRoutes = require('./menu.routes');
const translationRoutes = require('./translation.routes');
const qrRoutes = require('./qr.routes');
const analyticsRoutes = require('./analytics.routes');
const mediaRoutes = require('./media.routes');
const publicRoutes = require('./public.routes');
const restaurantsRoutes = require('./restaurants.routes');
const itemsRoutes = require('./items.routes');

const router = express.Router();

router.use('/auth', authRoutes);
router.use(publicRoutes); // /api/menu/:slug, /api/menu/:restaurantId/:menuId, /api/restaurants/:id/language/:lang
router.use(menuRoutes);   // /api/menus, /api/restaurants/:id/menus, etc.
router.use(translationRoutes);
router.use(qrRoutes);
router.use(analyticsRoutes);
router.use(mediaRoutes);
router.use(restaurantsRoutes);
router.use(itemsRoutes);

module.exports = router;
