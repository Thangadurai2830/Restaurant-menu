const mongoose = require('mongoose');

const qrCodeSchema = new mongoose.Schema(
  {
    restaurantId: { type: mongoose.Schema.Types.ObjectId, ref: 'Restaurant', required: true },
    menuId: { type: mongoose.Schema.Types.ObjectId, ref: 'Menu' },
    tableNumber: { type: String },
    name: { type: String },
    shortCode: { type: String, unique: true },
    url: { type: String },
    targetUrl: { type: String }, // backward compat
    scanCount: { type: Number, default: 0 },
    lastScanned: { type: Date },
    design: {
      color: { type: String, default: '#000000' },
      logo: { type: Boolean, default: false },
      frame: { type: String },
      foreground: { type: String, default: '#000000' },
      background: { type: String, default: '#ffffff' },
      size: { type: Number, default: 256 },
      margin: { type: Number, default: 2 },
    },
    style: { type: mongoose.Schema.Types.Mixed }, // backward compat
    imageUrl: { type: String },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

qrCodeSchema.index({ restaurantId: 1 });
// `shortCode` already creates an index via `unique: true`; avoid duplicate index warnings

module.exports = mongoose.model('QRCode', qrCodeSchema);
