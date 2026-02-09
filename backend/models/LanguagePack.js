const mongoose = require('mongoose');

const languagePackSchema = new mongoose.Schema(
  {
    restaurantId: { type: mongoose.Schema.Types.ObjectId, ref: 'Restaurant', required: true },
    language: { type: String, required: true }, // en, es, fr, etc.
    translations: {
      type: Map,
      of: String, // key -> translated text
    },
    isDefault: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

languagePackSchema.index({ restaurantId: 1, language: 1 }, { unique: true });

module.exports = mongoose.model('LanguagePack', languagePackSchema);
