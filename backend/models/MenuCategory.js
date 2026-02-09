const mongoose = require('mongoose');

const translationSubSchema = new mongoose.Schema(
  {
    name: { type: String },
    description: { type: String },
  },
  { _id: false }
);

const menuCategorySchema = new mongoose.Schema(
  {
    restaurantId: { type: mongoose.Schema.Types.ObjectId, ref: 'Restaurant', required: true },
    menuId: { type: mongoose.Schema.Types.ObjectId, ref: 'Menu', required: true },
    name: { type: String, required: true },
    description: { type: String },
    order: { type: Number, default: 0 },
    sortOrder: { type: Number, default: 0 }, // backward compat
    translations: {
      en: { type: translationSubSchema },
      es: { type: translationSubSchema },
      fr: { type: translationSubSchema },
      de: { type: translationSubSchema },
      zh: { type: translationSubSchema },
      ar: { type: translationSubSchema },
    },
    image: { type: String },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

menuCategorySchema.index({ menuId: 1, order: 1 });
menuCategorySchema.index({ menuId: 1, sortOrder: 1 });
menuCategorySchema.index({ restaurantId: 1 });

module.exports = mongoose.model('MenuCategory', menuCategorySchema);
