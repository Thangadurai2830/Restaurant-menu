const Restaurant = require('../models/Restaurant');

// GET /api/restaurants (admin only)
exports.listRestaurants = async (req, res) => {
  try {
    const restaurants = await Restaurant.find({ isActive: true }).sort({ createdAt: -1 }).lean();
    res.json({ success: true, restaurants });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// GET /api/restaurants/:id
exports.getRestaurant = async (req, res) => {
  try {
    const restaurant = await Restaurant.findById(req.params.id);
    if (!restaurant || !restaurant.isActive) {
      return res.status(404).json({ success: false, message: 'Restaurant not found' });
    }
    res.json({ success: true, restaurant });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// PUT /api/restaurants/:id
exports.updateRestaurant = async (req, res) => {
  try {
    const updates = { ...req.body };
    // Prevent changing ownerId via this route unless admin explicitly wants it elsewhere
    delete updates.ownerId;
    delete updates.slug; // keep slug stable; use a dedicated endpoint if needed

    const restaurant = await Restaurant.findOneAndUpdate(
      { _id: req.params.id, isActive: true },
      updates,
      { new: true, runValidators: true }
    );
    if (!restaurant) return res.status(404).json({ success: false, message: 'Restaurant not found' });
    res.json({ success: true, restaurant });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// DELETE /api/restaurants/:id  (soft delete)
exports.deleteRestaurant = async (req, res) => {
  try {
    const restaurant = await Restaurant.findOneAndUpdate(
      { _id: req.params.id, isActive: true },
      { isActive: false },
      { new: true }
    );
    if (!restaurant) return res.status(404).json({ success: false, message: 'Restaurant not found' });
    res.json({ success: true, message: 'Restaurant deleted' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// POST /api/restaurants/:id/branding
exports.updateBranding = async (req, res) => {
  try {
    const { logo, colors, font } = req.body;
    const restaurant = await Restaurant.findOneAndUpdate(
      { _id: req.params.id, isActive: true },
      {
        $set: {
          ...(logo !== undefined ? { 'branding.logo': logo } : {}),
          ...(colors !== undefined ? { 'branding.colors': colors } : {}),
          ...(font !== undefined ? { 'branding.font': font } : {}),
        },
      },
      { new: true, runValidators: true }
    );
    if (!restaurant) return res.status(404).json({ success: false, message: 'Restaurant not found' });
    res.json({ success: true, restaurant });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

