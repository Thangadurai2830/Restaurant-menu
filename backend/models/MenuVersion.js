const mongoose = require('mongoose');

const menuVersionSchema = new mongoose.Schema(
  {
    menuId: { type: mongoose.Schema.Types.ObjectId, ref: 'Menu', required: true },
    version: { type: Number, required: true },
    snapshot: { type: mongoose.Schema.Types.Mixed }, // full menu JSON at this version
    changeNote: { type: String },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

menuVersionSchema.index({ menuId: 1, version: -1 });

module.exports = mongoose.model('MenuVersion', menuVersionSchema);
