const Menu = require('../models/Menu');
const MenuCategory = require('../models/MenuCategory');
const MenuItem = require('../models/MenuItem');
const MenuVersion = require('../models/MenuVersion');
const { notifyMenuUpdate } = require('../services/notification.service');

const getMenuId = (req) => req.params.id || req.params.menuId;

async function buildMenuSnapshot(menuId) {
  const menu = await Menu.findById(menuId).lean();
  if (!menu) return null;
  const categories = await MenuCategory.find({ menuId, isActive: true }).sort({ order: 1, sortOrder: 1 }).lean();
  const items = await MenuItem.find({ menuId }).sort({ sortOrder: 1 }).lean();
  return { menu, categories, items };
}

exports.createMenu = async (req, res) => {
  try {
    const restaurantId = req.restaurantId || req.body.restaurantId;
    const { name, description, isDefault, schedule, type, status } = req.body;
    if (isDefault) await Menu.updateMany({ restaurantId }, { isDefault: false });
    const menu = await Menu.create({
      restaurantId,
      name,
      description,
      isDefault: !!isDefault,
      schedule,
      type: type || 'main',
      status: status || 'active',
    });
    const io = req.app.get('io');
    if (io) notifyMenuUpdate(io, restaurantId, 'menu_created', menu);
    res.status(201).json({ success: true, menu });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.listMenus = async (req, res) => {
  try {
    const restaurantId = req.restaurantId || req.params.restaurantId;
    const menus = await Menu.find({ restaurantId, isActive: true }).sort({ isDefault: -1, createdAt: -1 });
    res.json({ success: true, menus });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.getMenu = async (req, res) => {
  try {
    const menuId = getMenuId(req);
    const menu = await Menu.findById(menuId).populate('restaurantId');
    if (!menu) return res.status(404).json({ success: false, message: 'Menu not found' });
    const categories = await MenuCategory.find({ menuId: menu._id, isActive: true }).sort({ order: 1, sortOrder: 1 });
    const items = await MenuItem.find({ menuId: menu._id }).sort({ sortOrder: 1 });
    res.json({ success: true, menu: { ...menu.toObject(), categories, items } });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.updateMenu = async (req, res) => {
  try {
    const menuId = getMenuId(req);
    const { name, description, isDefault, isActive, schedule, type, status } = req.body;
    const menu = await Menu.findById(menuId);
    if (!menu) return res.status(404).json({ success: false, message: 'Menu not found' });
    if (isDefault) await Menu.updateMany({ restaurantId: menu.restaurantId }, { isDefault: false });
    Object.assign(menu, { name, description, isDefault, isActive, schedule, type, status }.filter((_, v) => v !== undefined));
    await menu.save();
    // Do not version on every minor update; versions are created on publish and can also be requested via changeNote.
    const io = req.app.get('io');
    if (io) notifyMenuUpdate(io, menu.restaurantId.toString(), 'menu_updated', menu);
    res.json({ success: true, menu });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.deleteMenu = async (req, res) => {
  try {
    const menuId = getMenuId(req);
    const menu = await Menu.findByIdAndUpdate(menuId, { isActive: false });
    if (!menu) return res.status(404).json({ success: false, message: 'Menu not found' });
    const io = req.app.get('io');
    if (io) notifyMenuUpdate(io, menu.restaurantId.toString(), 'menu_deleted', { id: menu._id });
    res.json({ success: true, message: 'Menu deactivated' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.createCategory = async (req, res) => {
  try {
    let restaurantId = req.restaurantId || req.body.restaurantId;
    const { menuId, name, description, sortOrder, order, image, translations } = req.body;
    if (!restaurantId && menuId) {
      const menu = await Menu.findById(menuId).select('restaurantId').lean();
      if (menu) restaurantId = menu.restaurantId;
    }
    const orderNum = order !== undefined ? order : (sortOrder !== undefined ? sortOrder : 0);
    const cat = await MenuCategory.create({
      restaurantId: restaurantId || undefined,
      menuId,
      name,
      description,
      order: orderNum,
      sortOrder: orderNum,
      image,
      translations: translations || undefined,
    });
    const menu = await Menu.findById(menuId);
    if (menu) {
      const io = req.app.get('io');
      if (io) notifyMenuUpdate(io, menu.restaurantId.toString(), 'category_added', cat);
    }
    res.status(201).json({ success: true, category: cat });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.updateCategory = async (req, res) => {
  try {
    const cat = await MenuCategory.findByIdAndUpdate(
      req.params.categoryId,
      req.body,
      { new: true, runValidators: true }
    );
    if (!cat) return res.status(404).json({ success: false, message: 'Category not found' });
    const menu = await Menu.findById(cat.menuId);
    if (menu) {
      const io = req.app.get('io');
      if (io) notifyMenuUpdate(io, menu.restaurantId.toString(), 'category_updated', cat);
    }
    res.json({ success: true, category: cat });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.deleteCategory = async (req, res) => {
  try {
    const cat = await MenuCategory.findById(req.params.categoryId);
    if (!cat) return res.status(404).json({ success: false, message: 'Category not found' });
    await MenuCategory.findByIdAndUpdate(cat._id, { isActive: false });
    const menu = await Menu.findById(cat.menuId);
    if (menu) {
      const io = req.app.get('io');
      if (io) notifyMenuUpdate(io, menu.restaurantId.toString(), 'category_removed', { id: cat._id });
    }
    res.json({ success: true, message: 'Category deactivated' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.createItem = async (req, res) => {
  try {
    const restaurantId = req.restaurantId || req.body.restaurantId;
    const body = { ...req.body };
    if (restaurantId) body.restaurantId = restaurantId;
    if (body.dietaryTags && !body.dietaryInfo) body.dietaryInfo = body.dietaryTags;
    const item = await MenuItem.create(body);
    const menu = await Menu.findById(item.menuId);
    if (menu) {
      const io = req.app.get('io');
      if (io) notifyMenuUpdate(io, menu.restaurantId.toString(), 'item_added', item);
    }
    res.status(201).json({ success: true, item });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.updateItem = async (req, res) => {
  try {
    const item = await MenuItem.findByIdAndUpdate(req.params.itemId, req.body, { new: true, runValidators: true });
    if (!item) return res.status(404).json({ success: false, message: 'Item not found' });
    const menu = await Menu.findById(item.menuId);
    if (menu) {
      const io = req.app.get('io');
      if (io) notifyMenuUpdate(io, menu.restaurantId.toString(), 'item_updated', item);
    }
    res.json({ success: true, item });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.deleteItem = async (req, res) => {
  try {
    const item = await MenuItem.findById(req.params.itemId);
    if (!item) return res.status(404).json({ success: false, message: 'Item not found' });
    await MenuItem.findByIdAndUpdate(item._id, { isAvailable: false });
    const menu = await Menu.findById(item.menuId);
    if (menu) {
      const io = req.app.get('io');
      if (io) notifyMenuUpdate(io, menu.restaurantId.toString(), 'item_removed', { id: item._id });
    }
    res.json({ success: true, message: 'Item deactivated' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.getMenuHistory = async (req, res) => {
  try {
    const menuId = getMenuId(req);
    const versions = await MenuVersion.find({ menuId }).sort({ version: -1 }).limit(50);
    res.json({ success: true, versions });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// POST /api/menus/:id/clone
exports.cloneMenu = async (req, res) => {
  try {
    const menuId = getMenuId(req);
    const source = await Menu.findById(menuId);
    if (!source || !source.isActive) return res.status(404).json({ success: false, message: 'Menu not found' });

    const cloned = await Menu.create({
      restaurantId: source.restaurantId,
      name: req.body?.name || `${source.name} (Copy)`,
      description: source.description,
      type: source.type,
      status: 'draft',
      isDefault: false,
      isActive: true,
      schedule: source.schedule,
      version: 1,
    });

    const categories = await MenuCategory.find({ menuId: source._id, isActive: true }).sort({ order: 1, sortOrder: 1 }).lean();
    const items = await MenuItem.find({ menuId: source._id }).sort({ sortOrder: 1 }).lean();

    const catIdMap = new Map();
    for (const c of categories) {
      const created = await MenuCategory.create({
        restaurantId: c.restaurantId,
        menuId: cloned._id,
        name: c.name,
        description: c.description,
        order: c.order ?? c.sortOrder ?? 0,
        sortOrder: c.sortOrder ?? c.order ?? 0,
        translations: c.translations,
        image: c.image,
        isActive: true,
      });
      catIdMap.set(String(c._id), created._id);
    }

    for (const it of items) {
      const newCategoryId = catIdMap.get(String(it.categoryId)) || it.categoryId;
      await MenuItem.create({
        ...it,
        _id: undefined,
        menuId: cloned._id,
        categoryId: newCategoryId,
        restaurantId: it.restaurantId,
      });
    }

    const io = req.app.get('io');
    if (io) notifyMenuUpdate(io, source.restaurantId.toString(), 'menu_cloned', { sourceId: source._id, clonedId: cloned._id });
    res.status(201).json({ success: true, menu: cloned });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// POST /api/menus/:id/publish
exports.publishMenu = async (req, res) => {
  try {
    const menuId = getMenuId(req);
    const menu = await Menu.findById(menuId);
    if (!menu || !menu.isActive) return res.status(404).json({ success: false, message: 'Menu not found' });

    const snapshot = await buildMenuSnapshot(menuId);
    if (!snapshot) return res.status(404).json({ success: false, message: 'Menu not found' });

    menu.status = 'active';
    menu.version = (menu.version || 0) + 1;
    await menu.save();

    await MenuVersion.create({
      menuId: menu._id,
      version: menu.version,
      snapshot,
      changeNote: req.body?.changeNote || 'Publish',
      createdBy: req.user?.id,
    });

    const io = req.app.get('io');
    if (io) notifyMenuUpdate(io, menu.restaurantId.toString(), 'menu_published', { id: menu._id, version: menu.version });
    res.json({ success: true, menu, publishedVersion: menu.version });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.getScheduledMenus = async (req, res) => {
  try {
    const restaurantId = req.restaurantId || req.params.restaurantId;
    const now = new Date();
    const menus = await Menu.find({
      restaurantId,
      isActive: true,
      'schedule.startDate': { $lte: now },
      $or: [{ 'schedule.endDate': null }, { 'schedule.endDate': { $gte: now } }],
    }).sort({ 'schedule.startDate': 1 });
    res.json({ success: true, menus });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};
