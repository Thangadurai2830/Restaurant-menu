const mongoose = require('mongoose');

const mediaSchema = new mongoose.Schema(
  {
    restaurantId: { type: mongoose.Schema.Types.ObjectId, ref: 'Restaurant', required: true },
    entityType: { type: String, enum: ['menu', 'category', 'item', 'restaurant', 'qr'], required: true },
    entityId: { type: mongoose.Schema.Types.ObjectId, required: true },
    type: { type: String, enum: ['image', 'video'], required: true },
    url: { type: String, required: true },
    publicId: { type: String }, // Cloudinary public_id
    width: { type: Number },
    height: { type: Number },
    size: { type: Number },
    format: { type: String },
    sortOrder: { type: Number, default: 0 },
  },
  { timestamps: true }
);

mediaSchema.index({ restaurantId: 1, entityType: 1, entityId: 1 });

module.exports = mongoose.model('Media', mediaSchema);
