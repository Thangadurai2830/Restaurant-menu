const mongoose = require('mongoose');

/**
 * Opaque refresh tokens (NOT JWTs).
 * Store only SHA-256 hashes of tokens (never the raw token).
 */
const refreshTokenSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    tokenHash: { type: String, required: true, unique: true },
    issuedAt: { type: Date, default: Date.now },
    expiresAt: { type: Date, required: true },
    revokedAt: { type: Date },
    replacedByTokenHash: { type: String },
    createdByIp: { type: String },
    revokedByIp: { type: String },
  },
  { timestamps: true }
);

// TTL delete when expired (MongoDB TTL job runs ~every 60s)
refreshTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
refreshTokenSchema.index({ userId: 1, expiresAt: -1 });

module.exports = mongoose.model('RefreshToken', refreshTokenSchema);

