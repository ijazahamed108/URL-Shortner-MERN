import express from 'express';
import { nanoid } from 'nanoid';
import isURL from 'validator/lib/isURL.js';
import { z } from 'zod';
import { env } from '../config/env.js';
import { ShortUrl } from '../models/ShortUrl.js';

const router = express.Router();

const createSchema = z.object({
  originalUrl: z.string().min(1),
  expiryMinutes: z.number().int().optional(),
  customCode: z
    .string()
    .trim()
    .min(4)
    .max(32)
    .regex(/^[a-zA-Z0-9_-]+$/)
    .optional(),
});

function computeExpiryDate(expiryMinutes) {
  const min = env.MIN_EXPIRY_MINUTES;
  const max = env.MAX_EXPIRY_MINUTES;
  const requested = expiryMinutes ?? env.DEFAULT_EXPIRY_MINUTES;
  const clamped = Math.min(Math.max(requested, min), max);
  return new Date(Date.now() + clamped * 60 * 1000);
}

// Capacity-based eviction: keep at most MAX_LINKS documents. Before inserting a
// new link, drop the least-used existing links (lowest `clicks`, oldest first)
// so that after the insert the collection holds at most MAX_LINKS documents.
async function evictLeastUsedIfNeeded() {
  const max = env.MAX_LINKS;
  const count = await ShortUrl.countDocuments();
  if (count < max) return;

  const overflow = count - max + 1; // make room for the incoming link
  const victims = await ShortUrl.find()
    .sort({ clicks: 1, createdAt: 1 })
    .limit(overflow)
    .select('_id')
    .lean();

  if (victims.length > 0) {
    await ShortUrl.deleteMany({ _id: { $in: victims.map((v) => v._id) } });
  }
}

router.post('/', async (req, res, next) => {
  try {
    const parsed = createSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: 'Invalid payload', issues: parsed.error.issues });
    }

    const { originalUrl, expiryMinutes, customCode } = parsed.data;

    if (!isURL(originalUrl, { require_protocol: true })) {
      return res.status(400).json({ message: 'originalUrl must be a valid URL with http/https' });
    }

    const code = customCode ?? nanoid(env.SHORT_CODE_LENGTH);
    const expiresAt = computeExpiryDate(expiryMinutes);

    await evictLeastUsedIfNeeded();

    const doc = await ShortUrl.create({
      code,
      originalUrl,
      expiresAt,
    });

    return res.status(201).json({
      code: doc.code,
      originalUrl: doc.originalUrl,
      shortUrl: `${env.BASE_URL.replace(/\/$/, '')}/${doc.code}`,
      expiresAt: doc.expiresAt,
    });
  } catch (err) {
    // Duplicate key when customCode or generated code collides.
    if (err?.code === 11000) {
      err.status = 409;
      err.message = 'Short code already exists. Try a different customCode.';
    }
    next(err);
  }
});

router.get('/:code', async (req, res) => {
  const { code } = req.params;
  const doc = await ShortUrl.findOne({ code, expiresAt: { $gt: new Date() } }).lean();
  if (!doc) return res.status(404).json({ message: 'Short URL not found' });
  return res.json({
    code: doc.code,
    originalUrl: doc.originalUrl,
    shortUrl: `${env.BASE_URL.replace(/\/$/, '')}/${doc.code}`,
    clicks: doc.clicks,
    createdAt: doc.createdAt,
    expiresAt: doc.expiresAt,
    lastAccessedAt: doc.lastAccessedAt,
  });
});

export default router;

