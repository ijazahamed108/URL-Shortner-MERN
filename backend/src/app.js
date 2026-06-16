import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import hpp from 'hpp';
import compression from 'compression';
import morgan from 'morgan';
import { env } from './config/env.js';
import shortenRoutes from './routes/shorten.js';
import { notFound, errorHandler } from './middleware/error.js';
import { mongoSanitize } from './middleware/sanitize.js';

export function createApp() {
  const app = express();

  if (env.TRUST_PROXY) app.set('trust proxy', 1);

  app.disable('x-powered-by');

  app.use(helmet());
  app.use(
    cors({
      origin: env.CORS_ORIGINS,
      methods: ['GET', 'POST'],
      allowedHeaders: ['Content-Type'],
    })
  );

  app.use(express.json({ limit: '20kb' }));
  app.use(mongoSanitize);
  app.use(hpp());
  app.use(compression());

  app.use(
    rateLimit({
      windowMs: env.RATE_LIMIT_WINDOW_MS,
      max: env.RATE_LIMIT_MAX,
      standardHeaders: true,
      legacyHeaders: false,
    })
  );

  if (env.NODE_ENV !== 'test') app.use(morgan('tiny'));

  app.get('/health', (req, res) => res.json({ ok: true }));

  app.use('/api/shorten', shortenRoutes);

  // Redirect handler (public)
  app.get('/:code', async (req, res, next) => {
    try {
      const { code } = req.params;
      const { ShortUrl } = await import('./models/ShortUrl.js');
      const doc = await ShortUrl.findOneAndUpdate(
        { code, expiresAt: { $gt: new Date() } },
        { $inc: { clicks: 1 }, $set: { lastAccessedAt: new Date() } },
        { returnDocument: 'before' }
      ).lean();
      if (!doc) return res.status(404).json({ message: 'Short URL not found' });
      return res.redirect(302, doc.originalUrl);
    } catch (err) {
      next(err);
    }
  });

  app.use(notFound);
  app.use(errorHandler);

  return app;
}

