const mongoose = require('mongoose');

const translationSchema = new mongoose.Schema(
  {
    restaurantId: { type: mongoose.Schema.Types.ObjectId, ref: 'Restaurant', required: true },
    language: { type: String, required: true },
    entityType: { type: String, enum: ['menu', 'category', 'item'], required: true },
    entityId: { type: mongoose.Schema.Types.ObjectId, required: true },
    field: { type: String, required: true }, // name, description
    value: { type: String, required: true },
  },
  { timestamps: true }
);

translationSchema.index({ restaurantId: 1, language: 1, entityType: 1, entityId: 1, field: 1 }, { unique: true });

module.exports = mongoose.model('Translation', translationSchema);
