const authorize = (...roles) => (req, res, next) => {
  if (!req.user) return res.status(401).json({ success: false, message: 'Not authorized' });
  if (req.user.role === 'api') return next();
  if (!roles.includes(req.user.role)) {
    return res.status(403).json({ success: false, message: 'Access denied for this role' });
  }
  next();
};

const restaurantAccess = async (req, res, next) => {
  if (!req.user) return res.status(401).json({ success: false, message: 'Not authorized' });
  if (req.user.role === 'api' && req.user.restaurantId) {
    req.restaurantId = req.user.restaurantId._id || req.user.restaurantId;
    return next();
  }
  // Support both :restaurantId and :id param styles
  let restaurantId = req.params.restaurantId || req.params.id || req.body.restaurantId || req.query.restaurantId;
  if (!restaurantId && req.user.restaurantId) restaurantId = req.user.restaurantId.toString();
  if (!restaurantId) return res.status(400).json({ success: false, message: 'Restaurant ID required' });

  // Admin can access any restaurant
  if (req.user.role === 'admin') {
    req.restaurantId = restaurantId;
    return next();
  }

  if (req.user.role === 'owner' && req.user.restaurantId?.toString() !== restaurantId) {
    return res.status(403).json({ success: false, message: 'Access denied to this restaurant' });
  }
  if (['manager', 'staff'].includes(req.user.role) && req.user.restaurantId?.toString() !== restaurantId) {
    return res.status(403).json({ success: false, message: 'Access denied to this restaurant' });
  }
  req.restaurantId = restaurantId;
  next();
};

module.exports = { authorize, restaurantAccess };
