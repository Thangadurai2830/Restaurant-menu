const mongoose = require('mongoose');
const crypto = require('crypto');

const apiKeySchema = new mongoose.Schema(
  {
    restaurantId: { type: mongoose.Schema.Types.ObjectId, ref: 'Restaurant', required: true },
    name: { type: String, required: true },
    keyHash: { type: String, required: true }, // hashed key, never store plain
    keyPrefix: { type: String, required: true }, // first 8 chars for identification
    permissions: [{ type: String }],
    expiresAt: { type: Date },
    lastUsedAt: { type: Date },
    isActive: { type: Boolean, default: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

apiKeySchema.statics.generateKey = function () {
  const raw = `rk_${crypto.randomBytes(24).toString('hex')}`;
  const hash = crypto.createHash('sha256').update(raw).digest('hex');
  const prefix = raw.substring(0, 12);
  return { raw, hash, prefix };
};

apiKeySchema.methods.verifyKey = function (plainKey) {
  const hash = crypto.createHash('sha256').update(plainKey).digest('hex');
  return this.keyHash === hash;
};

apiKeySchema.index({ restaurantId: 1 });
apiKeySchema.index({ keyPrefix: 1 });

module.exports = mongoose.model('ApiKey', apiKeySchema);
