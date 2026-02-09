const express = require('express');
const Menu = require('../models/Menu');
const MenuCategory = require('../models/MenuCategory');
const MenuItem = require('../models/MenuItem');
const Restaurant = require('../models/Restaurant');
const LanguagePack = require('../models/LanguagePack');
const Translation = require('../models/Translation');
const QRCode = require('../models/QRCode');
const ScanAnalytics = require('../models/ScanAnalytics');
const Analytics = require('../models/Analytics');

const router = express.Router();

function detectDevice(userAgent) {
  return userAgent?.includes('Mobile') ? 'mobile' : (userAgent?.includes('Tablet') ? 'tablet' : 'desktop');
}

async function getTranslationsForRestaurant(restaurantId, lang) {
  const pack = await LanguagePack.findOne({ restaurantId, language: lang, isActive: true });
  if (pack?.translations) {
    return pack.translations instanceof Map ? Object.fromEntries(pack.translations) : pack.translations;
  }
  return {};
}

/**
 * Public Routes (No Auth Required)
 *
 * GET  /api/public/menu/:slug/:lang      Get public menu by restaurant slug + language
 * GET  /api/public/restaurant/:slug      Get public restaurant info
 * POST /api/public/scan                 Record QR scan (body: { shortCode })
 * GET  /api/public/languages/:slug      Get available languages for restaurant
 */

router.get('/public/restaurant/:slug', async (req, res) => {
  try {
    const restaurant = await Restaurant.findOne({ slug: req.params.slug, isActive: true }).lean({ virtuals: true });
    if (!restaurant) return res.status(404).json({ success: false, message: 'Restaurant not found' });
    res.json({
      success: true,
      restaurant: {
        id: restaurant._id,
        name: restaurant.name || restaurant.restaurantName,
        restaurantName: restaurant.restaurantName,
        slug: restaurant.slug,
        contact: restaurant.contact || {},
        branding: restaurant.branding || {},
        settings: restaurant.settings || {},
      },
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

router.get('/public/languages/:slug', async (req, res) => {
  try {
    const restaurant = await Restaurant.findOne({ slug: req.params.slug, isActive: true }).lean({ virtuals: true });
    if (!restaurant) return res.status(404).json({ success: false, message: 'Restaurant not found' });
    const languages = restaurant.settings?.languages || [];
    const defaultLanguage = restaurant.settings?.defaultLanguage || languages[0] || 'en';
    res.json({ success: true, languages, defaultLanguage });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

router.get('/public/menu/:slug/:lang', async (req, res) => {
  try {
    const { slug, lang } = req.params;
    const restaurant = await Restaurant.findOne({ slug, isActive: true });
    if (!restaurant) return res.status(404).json({ success: false, message: 'Restaurant not found' });
    const menu = await Menu.findOne({ restaurantId: restaurant._id, isDefault: true, isActive: true })
      || await Menu.findOne({ restaurantId: restaurant._id, isActive: true });
    if (!menu) return res.status(404).json({ success: false, message: 'Menu not found' });

    const categories = await MenuCategory.find({ menuId: menu._id, isActive: true }).sort({ order: 1, sortOrder: 1 });
    const items = await MenuItem.find({ menuId: menu._id }).sort({ sortOrder: 1 });
    const translations = await getTranslationsForRestaurant(restaurant._id, lang);

    res.json({
      success: true,
      restaurant: {
        id: restaurant._id,
        name: restaurant.name || restaurant.restaurantName,
        slug: restaurant.slug,
        defaultLanguage: restaurant.settings?.defaultLanguage || restaurant.settings?.languages?.[0] || 'en',
      },
      menu: { ...menu.toObject(), categories, items },
      translations,
      language: lang,
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

router.post('/public/scan', async (req, res) => {
  try {
    const { shortCode } = req.body || {};
    if (!shortCode) return res.status(400).json({ success: false, message: 'shortCode is required' });
    const qr = await QRCode.findOne({ shortCode, isActive: true });
    if (!qr) return res.status(404).json({ success: false, message: 'QR code not found' });

    const userAgent = req.headers['user-agent'];
    const device = detectDevice(userAgent);
    const language = req.headers['accept-language']?.split(',')[0];

    await ScanAnalytics.create({
      qrCodeId: qr._id,
      restaurantId: qr.restaurantId,
      device,
      userAgent,
      language,
      referrer: req.headers.referer,
    });

    await Analytics.create({
      restaurantId: qr.restaurantId,
      eventType: 'scan',
      data: { qrCodeId: qr._id, shortCode: qr.shortCode, tableNumber: qr.tableNumber },
      userAgent,
      device,
      language,
      referrer: req.headers.referer,
    });

    qr.scanCount = (qr.scanCount || 0) + 1;
    qr.lastScanned = new Date();
    await qr.save();

    res.json({ success: true, redirectUrl: qr.url || qr.targetUrl, menuId: qr.menuId, qrCodeId: qr._id });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Public menu by restaurant slug (for QR / web display)
router.get('/menu/slug/:slug', async (req, res) => {
  try {
    const restaurant = await Restaurant.findOne({ slug: req.params.slug, isActive: true });
    if (!restaurant) return res.status(404).json({ success: false, message: 'Restaurant not found' });
    const menu = await Menu.findOne({ restaurantId: restaurant._id, isDefault: true, isActive: true })
      || await Menu.findOne({ restaurantId: restaurant._id, isActive: true });
    if (!menu) return res.status(404).json({ success: false, message: 'Menu not found' });
    const categories = await MenuCategory.find({ menuId: menu._id, isActive: true }).sort({ order: 1, sortOrder: 1 });
    const items = await MenuItem.find({ menuId: menu._id }).sort({ sortOrder: 1 });
    const defLang = restaurant.settings?.defaultLanguage || restaurant.settings?.languages?.[0] || 'en';
    res.json({
      success: true,
      restaurant: { id: restaurant._id, name: restaurant.name || restaurant.restaurantName, slug: restaurant.slug, defaultLanguage: defLang },
      menu: { ...menu.toObject(), categories, items },
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

const publicMenuHandler = async (req, res) => {
  try {
    const { restaurantId, menuId } = req.params;
    const restaurant = await Restaurant.findById(restaurantId);
    if (!restaurant?.isActive) return res.status(404).json({ success: false, message: 'Restaurant not found' });
    let menu;
    if (menuId) {
      menu = await Menu.findOne({ _id: menuId, restaurantId, isActive: true });
    } else {
      menu = await Menu.findOne({ restaurantId, isDefault: true, isActive: true })
        || await Menu.findOne({ restaurantId, isActive: true });
    }
    if (!menu) return res.status(404).json({ success: false, message: 'Menu not found' });
    const categories = await MenuCategory.find({ menuId: menu._id, isActive: true }).sort({ order: 1, sortOrder: 1 });
    const items = await MenuItem.find({ menuId: menu._id }).sort({ sortOrder: 1 });
    const lang = req.query.lang || (restaurant.settings?.defaultLanguage || restaurant.settings?.languages?.[0] || restaurant.defaultLanguage) || 'en';
    let translations = {};
    const pack = await LanguagePack.findOne({ restaurantId, language: lang, isActive: true });
    if (pack?.translations) {
      translations = pack.translations instanceof Map ? Object.fromEntries(pack.translations) : pack.translations;
    }
    res.json({
      success: true,
      restaurant: { id: restaurant._id, name: restaurant.name, slug: restaurant.slug, defaultLanguage: restaurant.defaultLanguage },
      menu: { ...menu.toObject(), categories, items },
      translations,
      language: lang,
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

router.get('/menu/:restaurantId', publicMenuHandler);
router.get('/menu/:restaurantId/:menuId', publicMenuHandler);

// Public language pack for a restaurant
router.get('/restaurants/:restaurantId/language/:language', async (req, res) => {
  try {
    const pack = await LanguagePack.findOne({
      restaurantId: req.params.restaurantId,
      language: req.params.language,
      isActive: true,
    });
    if (!pack) return res.status(404).json({ success: false, message: 'Language pack not found' });
    const translations = pack.translations instanceof Map ? Object.fromEntries(pack.translations) : pack.translations;
    res.json({ success: true, language: pack.language, translations });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;
