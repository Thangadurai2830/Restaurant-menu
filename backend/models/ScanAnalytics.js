const mongoose = require('mongoose');

const scanAnalyticsSchema = new mongoose.Schema(
  {
    qrCodeId: { type: mongoose.Schema.Types.ObjectId, ref: 'QRCode', required: true },
    restaurantId: { type: mongoose.Schema.Types.ObjectId, ref: 'Restaurant', required: true },
    scannedAt: { type: Date, default: Date.now },
    device: { type: String }, // mobile, tablet, desktop
    userAgent: { type: String },
    language: { type: String },
    location: {
      country: { type: String },
      city: { type: String },
      coordinates: { type: [Number] },
    },
    referrer: { type: String },
  },
  { timestamps: true }
);

scanAnalyticsSchema.index({ qrCodeId: 1, scannedAt: -1 });
scanAnalyticsSchema.index({ restaurantId: 1, scannedAt: -1 });

module.exports = mongoose.model('ScanAnalytics', scanAnalyticsSchema);
