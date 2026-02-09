const mongoose = require('mongoose');

const menuSchema = new mongoose.Schema(
  {
    restaurantId: { type: mongoose.Schema.Types.ObjectId, ref: 'Restaurant', required: true },
    name: { type: String, required: true },
    description: { type: String },
    type: { type: String, enum: ['main', 'breakfast', 'bar', 'seasonal', 'other'], default: 'main' },
    status: { type: String, enum: ['active', 'draft', 'scheduled'], default: 'active' },
    version: { type: Number, default: 1 },
    categories: [{ type: mongoose.Schema.Types.ObjectId, ref: 'MenuCategory' }],
    schedule: {
      startDate: { type: Date },
      endDate: { type: Date },
      daysOfWeek: [{ type: Number }], // 0-6 Sunday-Saturday
      timeSlots: [{ start: { type: String }, end: { type: String } }],
    },
    isDefault: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

menuSchema.index({ restaurantId: 1 });
menuSchema.index({ restaurantId: 1, status: 1 });
menuSchema.index({ restaurantId: 1, isDefault: 1 });

module.exports = mongoose.model('Menu', menuSchema);
