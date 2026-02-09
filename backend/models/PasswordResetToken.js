const mongoose = require('mongoose');

/**
 * Password reset tokens (one-time use).
 * Store only SHA-256 hashes of tokens (never the raw token).
 */
const passwordResetTokenSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    tokenHash: { type: String, required: true, unique: true },
    expiresAt: { type: Date, required: true },
    usedAt: { type: Date },
    requestedByIp: { type: String },
    usedByIp: { type: String },
  },
  { timestamps: true }
);

passwordResetTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
passwordResetTokenSchema.index({ userId: 1, expiresAt: -1 });

module.exports = mongoose.model('PasswordResetToken', passwordResetTokenSchema);

