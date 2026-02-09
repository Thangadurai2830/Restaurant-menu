const Media = require('../models/Media');
const MenuItem = require('../models/MenuItem');
const MenuCategory = require('../models/MenuCategory');

const getCloudinary = () => {
  if (process.env.CLOUDINARY_CLOUD_NAME) return require('../config/cloudinary');
  return null;
};

const uploadToCloudinary = async (buffer, folder) => {
  const cloudinary = getCloudinary();
  if (!cloudinary) return Promise.reject(new Error('Cloudinary not configured. Set CLOUDINARY_* in .env'));
  return new Promise((resolve, reject) => {
    cloudinary.uploader.upload_stream(
      { folder: folder || 'menu-catalog', resource_type: 'auto' },
      (err, result) => {
        if (err) reject(err);
        else resolve(result);
      }
    ).end(buffer);
  });
};

exports.uploadImage = async (req, res) => {
  try {
    if (!req.file && !req.files?.length) return res.status(400).json({ success: false, message: 'No file uploaded' });
    const restaurantId = req.restaurantId || req.body.restaurantId;
    const { entityType, entityId, sortOrder } = req.body;
    const file = req.file || (req.files && req.files[0]);
    const buffer = file?.buffer || (file?.path && require('fs').readFileSync(file.path));
    if (!buffer) return res.status(400).json({ success: false, message: 'No file data' });
    const result = await uploadToCloudinary(buffer, `restaurant-${restaurantId}`);
    const media = await Media.create({
      restaurantId,
      entityType: entityType || 'item',
      entityId,
      type: 'image',
      url: result.secure_url,
      publicId: result.public_id,
      width: result.width,
      height: result.height,
      format: result.format,
      sortOrder: sortOrder || 0,
    });
    if (entityType === 'item' && entityId) {
      await MenuItem.findByIdAndUpdate(entityId, { $push: { images: result.secure_url } });
    }
    if (entityType === 'category' && entityId) {
      await MenuCategory.findByIdAndUpdate(entityId, { image: result.secure_url });
    }
    res.status(201).json({ success: true, media });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.uploadVideo = async (req, res) => {
  try {
    if (!req.file && !req.files?.length) return res.status(400).json({ success: false, message: 'No file uploaded' });
    const restaurantId = req.restaurantId || req.body.restaurantId;
    const { entityType, entityId } = req.body;
    const file = req.file || (req.files && req.files[0]);
    const buffer = file?.buffer || (file?.path && require('fs').readFileSync(file.path));
    if (!buffer) return res.status(400).json({ success: false, message: 'No file data' });
    const result = await uploadToCloudinary(buffer, `restaurant-${restaurantId}/videos`);
    const media = await Media.create({
      restaurantId,
      entityType: entityType || 'item',
      entityId,
      type: 'video',
      url: result.secure_url,
      publicId: result.public_id,
      format: result.format,
    });
    if (entityType === 'item' && entityId) {
      await MenuItem.findByIdAndUpdate(entityId, { video: result.secure_url });
    }
    res.status(201).json({ success: true, media });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.listMedia = async (req, res) => {
  try {
    const restaurantId = req.restaurantId || req.params.restaurantId;
    const { entityType, entityId } = req.query;
    const filter = { restaurantId };
    if (entityType) filter.entityType = entityType;
    if (entityId) filter.entityId = entityId;
    const media = await Media.find(filter).sort({ sortOrder: 1, createdAt: -1 });
    res.json({ success: true, media });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.deleteMedia = async (req, res) => {
  try {
    const media = await Media.findById(req.params.mediaId);
    if (!media) return res.status(404).json({ success: false, message: 'Media not found' });
    if (media.publicId) {
      const cloudinary = getCloudinary();
      if (cloudinary) {
        try {
          await cloudinary.uploader.destroy(media.publicId, { resource_type: media.type === 'video' ? 'video' : 'image' });
        } catch (_) {}
      }
    }
    await Media.findByIdAndDelete(media._id);
    res.json({ success: true, message: 'Media deleted' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.reorderMedia = async (req, res) => {
  try {
    const { order } = req.body; // [{ id, sortOrder }]
    for (const o of order || []) {
      await Media.findByIdAndUpdate(o.id, { sortOrder: o.sortOrder });
    }
    res.json({ success: true, message: 'Order updated' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};
