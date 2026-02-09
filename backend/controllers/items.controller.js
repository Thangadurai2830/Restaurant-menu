const fs = require('fs');
const MenuItem = require('../models/MenuItem');
const Media = require('../models/Media');

const getCloudinary = () => {
  if (process.env.CLOUDINARY_CLOUD_NAME) return require('../config/cloudinary');
  return null;
};

const uploadToCloudinary = async (buffer, folder) => {
  const cloudinary = getCloudinary();
  if (!cloudinary) throw new Error('Cloudinary not configured. Set CLOUDINARY_* in .env');
  return new Promise((resolve, reject) => {
    cloudinary.uploader
      .upload_stream({ folder: folder || 'menu-catalog', resource_type: 'image' }, (err, result) => {
        if (err) reject(err);
        else resolve(result);
      })
      .end(buffer);
  });
};

// GET /api/items?menuId=&categoryId=&q=&isAvailable=&isFeatured=
exports.listItems = async (req, res) => {
  try {
    const restaurantId = req.restaurantId || req.query.restaurantId;
    const {
      menuId,
      categoryId,
      q,
      isAvailable,
      isFeatured,
      dietary,
      priceMin,
      priceMax,
      limit = 200,
      skip = 0,
    } = req.query;

    const filter = { restaurantId };
    if (menuId) filter.menuId = menuId;
    if (categoryId) filter.categoryId = categoryId;
    if (isAvailable !== undefined) filter.isAvailable = String(isAvailable) === 'true';
    if (isFeatured !== undefined) filter.isFeatured = String(isFeatured) === 'true';
    if (dietary) filter.dietaryInfo = { $in: String(dietary).split(',').map(s => s.trim()).filter(Boolean) };
    if (priceMin !== undefined || priceMax !== undefined) {
      filter.price = {};
      if (priceMin !== undefined) filter.price.$gte = Number(priceMin);
      if (priceMax !== undefined) filter.price.$lte = Number(priceMax);
    }
    if (q) {
      filter.$or = [
        { name: { $regex: q, $options: 'i' } },
        { description: { $regex: q, $options: 'i' } },
      ];
    }

    const items = await MenuItem.find(filter)
      .sort({ categoryId: 1, sortOrder: 1, createdAt: -1 })
      .skip(Number(skip))
      .limit(Math.min(Number(limit), 500));

    res.json({ success: true, items });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// GET /api/items/:id
exports.getItem = async (req, res) => {
  try {
    const item = await MenuItem.findById(req.params.id);
    if (!item) return res.status(404).json({ success: false, message: 'Item not found' });
    res.json({ success: true, item });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// POST /api/items (create)
exports.createItem = async (req, res) => {
  try {
    const restaurantId = req.restaurantId || req.body.restaurantId;
    const body = { ...req.body, restaurantId };
    if (body.dietaryTags && !body.dietaryInfo) body.dietaryInfo = body.dietaryTags;
    const item = await MenuItem.create(body);
    res.status(201).json({ success: true, item });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// PUT /api/items/:id
exports.updateItem = async (req, res) => {
  try {
    const item = await MenuItem.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
    if (!item) return res.status(404).json({ success: false, message: 'Item not found' });
    res.json({ success: true, item });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// DELETE /api/items/:id (soft delete => mark unavailable)
exports.deleteItem = async (req, res) => {
  try {
    const item = await MenuItem.findByIdAndUpdate(req.params.id, { isAvailable: false }, { new: true });
    if (!item) return res.status(404).json({ success: false, message: 'Item not found' });
    res.json({ success: true, message: 'Item deleted' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// POST /api/items/:id/image (upload image and attach)
exports.uploadItemImage = async (req, res) => {
  try {
    const restaurantId = req.restaurantId || req.body.restaurantId;
    const item = await MenuItem.findById(req.params.id);
    if (!item) return res.status(404).json({ success: false, message: 'Item not found' });
    if (!req.file) return res.status(400).json({ success: false, message: 'No file uploaded' });

    const buffer = req.file.buffer || (req.file.path && fs.readFileSync(req.file.path));
    if (!buffer) return res.status(400).json({ success: false, message: 'No file data' });

    const result = await uploadToCloudinary(buffer, `restaurant-${restaurantId}/items`);
    item.images = [...(item.images || []), result.secure_url];
    await item.save();

    const media = await Media.create({
      restaurantId,
      entityType: 'item',
      entityId: item._id,
      type: 'image',
      url: result.secure_url,
      publicId: result.public_id,
      width: result.width,
      height: result.height,
      format: result.format,
      sortOrder: item.images.length - 1,
    });

    res.status(201).json({ success: true, item, media });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// PUT /api/items/reorder  body: { items: [{ id, sortOrder }] }
exports.bulkReorder = async (req, res) => {
  try {
    const { items } = req.body;
    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ success: false, message: 'items array required' });
    }
    for (const it of items) {
      if (!it?.id) continue;
      await MenuItem.findByIdAndUpdate(it.id, { sortOrder: it.sortOrder });
    }
    res.json({ success: true, message: 'Items reordered', updated: items.length });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

