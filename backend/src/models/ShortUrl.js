import mongoose from 'mongoose';

const shortUrlSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true, index: true },
    originalUrl: { type: String, required: true },
    createdAt: { type: Date, default: Date.now, required: true },
    expiresAt: { type: Date, required: true, index: true },
    clicks: { type: Number, default: 0, required: true },
    lastAccessedAt: { type: Date, default: null },
  },
  { versionKey: false }
);

// TTL index: MongoDB will automatically delete after expiresAt.
shortUrlSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const ShortUrl = mongoose.model('ShortUrl', shortUrlSchema);

