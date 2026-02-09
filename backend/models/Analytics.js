const mongoose = require('mongoose');

/**
 * Unified analytics collection for all event types:
 * 'scan', 'item_view', 'item_click', 'language_change', 'share', 'favorite', etc.
 */
const analyticsSchema = new mongoose.Schema(
  {
    restaurantId: { type: mongoose.Schema.Types.ObjectId, ref: 'Restaurant', required: true },
    eventType: { type: String, required: true }, // 'scan', 'item_view', 'language_change', ...
    data: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    }, // event-specific payload (qrCodeId, menuItemId, menuId, language, etc.)
    timestamp: { type: Date, default: Date.now },
    userAgent: { type: String },
    device: { type: String },
    language: { type: String },
    location: {
      country: { type: String },
      city: { type: String },
      coordinates: { type: [Number] },
    },
    sessionId: { type: String },
    referrer: { type: String },
  },
  { timestamps: true }
);

analyticsSchema.index({ restaurantId: 1, eventType: 1, timestamp: -1 });
analyticsSchema.index({ restaurantId: 1, timestamp: -1 });
analyticsSchema.index({ 'data.menuItemId': 1, eventType: 1, timestamp: -1 });
analyticsSchema.index({ 'data.qrCodeId': 1, timestamp: -1 });

module.exports = mongoose.model('Analytics', analyticsSchema);
