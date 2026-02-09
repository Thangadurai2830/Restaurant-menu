const mongoose = require('mongoose');

const menuAnalyticsSchema = new mongoose.Schema(
  {
    restaurantId: { type: mongoose.Schema.Types.ObjectId, ref: 'Restaurant', required: true },
    menuItemId: { type: mongoose.Schema.Types.ObjectId, ref: 'MenuItem' },
    menuId: { type: mongoose.Schema.Types.ObjectId, ref: 'Menu' },
    event: { type: String, enum: ['view', 'click', 'share', 'favorite'], required: true },
    metadata: { type: mongoose.Schema.Types.Mixed },
    sessionId: { type: String },
    device: { type: String },
    language: { type: String },
    createdAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

menuAnalyticsSchema.index({ restaurantId: 1, createdAt: -1 });
menuAnalyticsSchema.index({ menuItemId: 1, event: 1, createdAt: -1 });

module.exports = mongoose.model('MenuAnalytics', menuAnalyticsSchema);
