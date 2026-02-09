const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const User = require('../models/User');
const Restaurant = require('../models/Restaurant');
const ApiKey = require('../models/ApiKey');
const RefreshToken = require('../models/RefreshToken');
const PasswordResetToken = require('../models/PasswordResetToken');

const generateAccessToken = (id) =>
  jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRE || '15m' });

const sha256 = (value) => crypto.createHash('sha256').update(value).digest('hex');

function getClientIp(req) {
  return (
    req.headers['x-forwarded-for']?.toString().split(',')[0]?.trim() ||
    req.socket?.remoteAddress ||
    req.ip
  );
}

async function issueRefreshToken(userId, req) {
  const raw = `rt_${crypto.randomBytes(32).toString('hex')}`;
  const tokenHash = sha256(raw);
  const ttlDays = Number(process.env.REFRESH_TOKEN_TTL_DAYS || 30);
  const expiresAt = new Date(Date.now() + ttlDays * 24 * 60 * 60 * 1000);
  await RefreshToken.create({
    userId,
    tokenHash,
    expiresAt,
    createdByIp: getClientIp(req),
  });
  return raw;
}

async function revokeRefreshToken(tokenHash, req, replacedByTokenHash) {
  await RefreshToken.findOneAndUpdate(
    { tokenHash },
    {
      revokedAt: new Date(),
      revokedByIp: getClientIp(req),
      replacedByTokenHash: replacedByTokenHash || undefined,
    }
  );
}

exports.register = async (req, res) => {
  try {
    const { email, password, name, restaurantName, address, city, country, phone, contactEmail } = req.body;
    const existing = await User.findOne({ email });
    if (existing) return res.status(400).json({ success: false, message: 'Email already registered' });
    const user = await User.create({ email, password, name, role: 'owner' });
    const slug = (restaurantName || name).toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '') + '-' + Date.now();
    const restaurant = await Restaurant.create({
      restaurantName: restaurantName || `${name}'s Restaurant`,
      slug,
      ownerId: user._id,
      contact: {
        phone: phone || undefined,
        email: contactEmail || email,
        address: address || city || country ? { street: address, city, country } : undefined,
      },
      settings: { languages: ['en'], currency: 'USD' },
    });
    await User.findByIdAndUpdate(user._id, { restaurantId: restaurant._id });
    const token = generateAccessToken(user._id);
    const refreshToken = await issueRefreshToken(user._id, req);
    const rest = restaurant.toObject();
    res.status(201).json({
      success: true,
      token,
      refreshToken,
      user: { id: user._id, email: user.email, name: user.name, role: user.role, restaurantId: restaurant._id },
      restaurant: { id: restaurant._id, name: rest.restaurantName, slug: rest.slug, restaurantName: rest.restaurantName },
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email }).select('+password').populate('restaurantId');
    if (!user || !(await user.comparePassword(password))) {
      return res.status(401).json({ success: false, message: 'Invalid email or password' });
    }
    if (!user.isActive) return res.status(401).json({ success: false, message: 'Account is inactive' });
    await User.findByIdAndUpdate(user._id, { lastLogin: new Date() });
    const token = generateAccessToken(user._id);
    const refreshToken = await issueRefreshToken(user._id, req);
    const rest = user.restaurantId ? user.restaurantId.toObject() : null;
    res.json({
      success: true,
      token,
      refreshToken,
      user: { id: user._id, email: user.email, name: user.name, role: user.role, restaurantId: user.restaurantId?._id },
      restaurant: rest ? { id: rest._id, name: rest.restaurantName || rest.name, slug: rest.slug, restaurantName: rest.restaurantName } : null,
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.getMe = async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select('-password').populate('restaurantId');
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });
    res.json({ success: true, user });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * POST /api/auth/refresh
 * Body: { refreshToken }
 * Rotates refresh tokens and returns a new access token + new refresh token.
 */
exports.refresh = async (req, res) => {
  try {
    const { refreshToken } = req.body;
    if (!refreshToken) return res.status(400).json({ success: false, message: 'refreshToken is required' });
    const tokenHash = sha256(refreshToken);
    const existing = await RefreshToken.findOne({ tokenHash });
    if (!existing) return res.status(401).json({ success: false, message: 'Invalid refresh token' });
    if (existing.revokedAt) return res.status(401).json({ success: false, message: 'Refresh token revoked' });
    if (existing.expiresAt < new Date()) return res.status(401).json({ success: false, message: 'Refresh token expired' });

    const user = await User.findById(existing.userId);
    if (!user || !user.isActive) return res.status(401).json({ success: false, message: 'User not found or inactive' });

    // Rotate: issue new refresh token and revoke old
    const newRaw = `rt_${crypto.randomBytes(32).toString('hex')}`;
    const newHash = sha256(newRaw);
    const ttlDays = Number(process.env.REFRESH_TOKEN_TTL_DAYS || 30);
    const expiresAt = new Date(Date.now() + ttlDays * 24 * 60 * 60 * 1000);
    await RefreshToken.create({ userId: user._id, tokenHash: newHash, expiresAt, createdByIp: getClientIp(req) });
    await revokeRefreshToken(tokenHash, req, newHash);

    const token = generateAccessToken(user._id);
    res.json({ success: true, token, refreshToken: newRaw });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * POST /api/auth/logout
 * Body: { refreshToken }
 */
exports.logout = async (req, res) => {
  try {
    const { refreshToken } = req.body;
    if (!refreshToken) return res.status(400).json({ success: false, message: 'refreshToken is required' });
    const tokenHash = sha256(refreshToken);
    await revokeRefreshToken(tokenHash, req);
    res.json({ success: true, message: 'Logged out' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * POST /api/auth/forgot-password
 * Body: { email }
 * NOTE: For production, send reset token via email. In this scaffold we return it in response for dev.
 */
exports.forgotPassword = async (req, res) => {
  try {
    const { email } = req.body;
    const user = await User.findOne({ email: email?.toLowerCase() });
    // Always respond success to avoid account enumeration
    if (!user) return res.json({ success: true, message: 'If the email exists, a reset link was sent.' });

    const raw = `rp_${crypto.randomBytes(32).toString('hex')}`;
    const tokenHash = sha256(raw);
    const ttlMinutes = Number(process.env.RESET_TOKEN_TTL_MINUTES || 30);
    const expiresAt = new Date(Date.now() + ttlMinutes * 60 * 1000);
    await PasswordResetToken.create({ userId: user._id, tokenHash, expiresAt, requestedByIp: getClientIp(req) });

    res.json({
      success: true,
      message: 'If the email exists, a reset link was sent.',
      // Dev-only convenience:
      resetToken: raw,
      expiresAt,
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * POST /api/auth/reset-password
 * Body: { token, newPassword }
 */
exports.resetPassword = async (req, res) => {
  try {
    const { token, newPassword } = req.body;
    if (!token || !newPassword) return res.status(400).json({ success: false, message: 'token and newPassword are required' });
    const tokenHash = sha256(token);
    const prt = await PasswordResetToken.findOne({ tokenHash });
    if (!prt) return res.status(400).json({ success: false, message: 'Invalid reset token' });
    if (prt.usedAt) return res.status(400).json({ success: false, message: 'Reset token already used' });
    if (prt.expiresAt < new Date()) return res.status(400).json({ success: false, message: 'Reset token expired' });

    const user = await User.findById(prt.userId).select('+password');
    if (!user || !user.isActive) return res.status(400).json({ success: false, message: 'User not found or inactive' });

    user.password = newPassword;
    await user.save();

    prt.usedAt = new Date();
    prt.usedByIp = getClientIp(req);
    await prt.save();

    // Optional: revoke all refresh tokens for this user after password reset
    await RefreshToken.updateMany(
      { userId: user._id, $or: [{ revokedAt: { $exists: false } }, { revokedAt: null }] },
      { revokedAt: new Date(), revokedByIp: getClientIp(req) }
    );

    res.json({ success: true, message: 'Password reset successful' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.generateApiKey = async (req, res) => {
  try {
    const restaurantId = req.restaurantId || req.user.restaurantId;
    if (!restaurantId) return res.status(400).json({ success: false, message: 'Restaurant ID required' });
    const { name, permissions, expiresAt } = req.body;
    const { raw, hash, prefix } = ApiKey.generateKey();
    const keyDoc = await ApiKey.create({
      restaurantId,
      name: name || 'API Key',
      keyHash: hash,
      keyPrefix: prefix,
      permissions: permissions || [],
      expiresAt: expiresAt ? new Date(expiresAt) : undefined,
      createdBy: req.user.id,
    });
    res.status(201).json({
      success: true,
      apiKey: { id: keyDoc._id, name: keyDoc.name, key: raw, keyPrefix: prefix, expiresAt: keyDoc.expiresAt },
      message: 'Save the key securely; it will not be shown again.',
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.listApiKeys = async (req, res) => {
  try {
    const restaurantId = req.restaurantId || req.user.restaurantId;
    const keys = await ApiKey.find({ restaurantId }).select('-keyHash').sort({ createdAt: -1 });
    res.json({ success: true, apiKeys: keys });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.revokeApiKey = async (req, res) => {
  try {
    const { keyId } = req.params;
    const key = await ApiKey.findOneAndUpdate(
      { _id: keyId, restaurantId: req.restaurantId || req.user.restaurantId },
      { isActive: false }
    );
    if (!key) return res.status(404).json({ success: false, message: 'API key not found' });
    res.json({ success: true, message: 'API key revoked' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};
