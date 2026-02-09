const mongoose = require('mongoose');

const variantSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    priceDelta: { type: Number, default: 0 },
  },
  { _id: false }
);

const modifierOptionSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    price: { type: Number, default: 0 },
  },
  { _id: false }
);

const modifierSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    options: [modifierOptionSchema],
    required: { type: Boolean, default: false },
    maxChoices: { type: Number },
  },
  { _id: false }
);

const menuItemSchema = new mongoose.Schema(
  {
    restaurantId: { type: mongoose.Schema.Types.ObjectId, ref: 'Restaurant', required: true },
    menuId: { type: mongoose.Schema.Types.ObjectId, ref: 'Menu', required: true },
    categoryId: { type: mongoose.Schema.Types.ObjectId, ref: 'MenuCategory', required: true },
    name: { type: String, required: true },
    description: { type: String },
    price: { type: Number, required: true },
    currency: { type: String, default: 'USD' },
    variants: [variantSchema],
    dietaryInfo: [{ type: String }], // ['vegetarian', 'gluten-free', 'vegan', ...]
    dietaryTags: [{ type: String }], // backward compat
    allergens: [{ type: String }],
    images: [{ type: String }],
    video: { type: String },
    popularityScore: { type: Number, default: 0 },
    translations: {
      type: Map,
      of: new mongoose.Schema({
        name: String,
        description: String,
      }, { _id: false }),
    },
    modifiers: [modifierSchema],
    calories: { type: Number },
    sortOrder: { type: Number, default: 0 },
    isAvailable: { type: Boolean, default: true },
    isFeatured: { type: Boolean, default: false },
  },
  { timestamps: true }
);

menuItemSchema.index({ menuId: 1, categoryId: 1 });
menuItemSchema.index({ menuId: 1, isAvailable: 1 });
menuItemSchema.index({ restaurantId: 1 });
menuItemSchema.index({ restaurantId: 1, popularityScore: -1 });

module.exports = mongoose.model('MenuItem', menuItemSchema);
