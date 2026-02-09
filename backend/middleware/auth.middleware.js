const jwt = require('jsonwebtoken');
const User = require('../models/User');
const ApiKey = require('../models/ApiKey');

const protect = async (req, res, next) => {
  let token;
  const authHeader = req.headers.authorization;
  if (authHeader?.startsWith('Bearer ')) {
    token = authHeader.split(' ')[1];
  }
  if (authHeader?.startsWith('ApiKey ')) {
    const apiKey = authHeader.split(' ')[1];
    const keyDoc = await ApiKey.findOne({ keyPrefix: apiKey.substring(0, 12), isActive: true }).populate('restaurantId');
    if (keyDoc?.verifyKey(apiKey)) {
      keyDoc.lastUsedAt = new Date();
      await keyDoc.save();
      req.user = { id: keyDoc.restaurantId.ownerId, restaurantId: keyDoc.restaurantId._id, role: 'api', apiKey: keyDoc };
      return next();
    }
  }
  if (!token) {
    return res.status(401).json({ success: false, message: 'Not authorized' });
  }
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.id).select('+password');
    if (!user || !user.isActive) {
      return res.status(401).json({ success: false, message: 'User not found or inactive' });
    }
    req.user = user;
    next();
  } catch (err) {
    return res.status(401).json({ success: false, message: 'Invalid token' });
  }
};

const optionalAuth = async (req, res, next) => {
  let token;
  const authHeader = req.headers.authorization;
  if (authHeader?.startsWith('Bearer ')) {
    token = authHeader.split(' ')[1];
  }
  if (!token) return next();
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.id);
    if (user?.isActive) req.user = user;
  } catch (_) {}
  next();
};

module.exports = { protect, optionalAuth };
