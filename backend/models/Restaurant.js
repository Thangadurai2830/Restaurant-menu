const mongoose = require('mongoose');

const restaurantSchema = new mongoose.Schema(
  {
    ownerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    restaurantName: { type: String, required: true },
    slug: { type: String, unique: true, lowercase: true },
    contact: {
      phone: { type: String },
      email: { type: String },
      address: {
        street: { type: String },
        city: { type: String },
        state: { type: String },
        country: { type: String },
        postalCode: { type: String },
      },
    },
    branding: {
      logo: { type: String },
      colors: {
        primary: { type: String },
        secondary: { type: String },
        accent: { type: String },
      },
      font: { type: String },
    },
    subscription: {
      plan: { type: String, default: 'free' },
      status: { type: String, enum: ['active', 'cancelled', 'expired', 'trial'], default: 'active' },
      expiresAt: { type: Date },
    },
    settings: {
      languages: [{ type: String }], // ['en', 'es', 'fr']
      defaultLanguage: { type: String, default: 'en' },
      currency: { type: String, default: 'USD' },
      taxSettings: {
        enabled: { type: Boolean, default: false },
        rate: { type: Number, default: 0 },
        inclusive: { type: Boolean, default: false },
      },
    },
    timezone: { type: String, default: 'UTC' },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

// Backward compatibility: virtual "name" from restaurantName
restaurantSchema.virtual('name').get(function () {
  return this.restaurantName;
});
restaurantSchema.virtual('defaultLanguage').get(function () {
  return this.settings?.defaultLanguage || this.settings?.languages?.[0] || 'en';
});
restaurantSchema.set('toJSON', { virtuals: true });
restaurantSchema.set('toObject', { virtuals: true });

// `slug` already creates an index via `unique: true`; avoid duplicate index warnings
restaurantSchema.index({ ownerId: 1 });

module.exports = mongoose.model('Restaurant', restaurantSchema);
