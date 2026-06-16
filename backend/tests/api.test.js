import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';

let mongo;
let app;
let ShortUrl;

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();

  // Env must be set before importing modules that read process.env at load time.
  process.env.NODE_ENV = 'test';
  process.env.MONGO_URI = mongo.getUri();
  process.env.BASE_URL = 'http://localhost:5001';
  process.env.CORS_ORIGINS = 'http://localhost:5173';
  process.env.SHORT_CODE_LENGTH = '7';
  process.env.DEFAULT_EXPIRY_MINUTES = '10080';
  process.env.MIN_EXPIRY_MINUTES = '5';
  process.env.MAX_EXPIRY_MINUTES = '60';
  process.env.MAX_LINKS = '5';

  const appModule = await import('../src/app.js');
  app = appModule.createApp();

  const modelModule = await import('../src/models/ShortUrl.js');
  ShortUrl = modelModule.ShortUrl;

  await mongoose.connect(process.env.MONGO_URI);
  await ShortUrl.createIndexes();
});

afterEach(async () => {
  if (ShortUrl) await ShortUrl.deleteMany({});
});

afterAll(async () => {
  await mongoose.disconnect();
  if (mongo) await mongo.stop();
});

describe('GET /health', () => {
  it('returns ok', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ok: true });
  });
});

describe('POST /api/shorten', () => {
  it('creates a short URL for a valid input', async () => {
    const res = await request(app)
      .post('/api/shorten')
      .send({ originalUrl: 'https://example.com/some/long/path' });

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ originalUrl: 'https://example.com/some/long/path' });
    expect(res.body.code).toHaveLength(7);
    expect(res.body.shortUrl).toBe(`http://localhost:5001/${res.body.code}`);
    expect(new Date(res.body.expiresAt).getTime()).toBeGreaterThan(Date.now());
  });

  it('honors a customCode', async () => {
    const res = await request(app)
      .post('/api/shorten')
      .send({ originalUrl: 'https://example.com', customCode: 'my-code' });

    expect(res.status).toBe(201);
    expect(res.body.code).toBe('my-code');
  });

  it('rejects a URL without a protocol', async () => {
    const res = await request(app).post('/api/shorten').send({ originalUrl: 'example.com' });
    expect(res.status).toBe(400);
  });

  it('rejects an empty payload', async () => {
    const res = await request(app).post('/api/shorten').send({});
    expect(res.status).toBe(400);
  });

  it('returns 409 when the customCode already exists', async () => {
    const payload = { originalUrl: 'https://example.com', customCode: 'dupe-code' };
    const first = await request(app).post('/api/shorten').send(payload);
    expect(first.status).toBe(201);

    const second = await request(app).post('/api/shorten').send(payload);
    expect(second.status).toBe(409);
  });

  it('clamps expiry to the configured maximum', async () => {
    // MAX_EXPIRY_MINUTES = 60 in this test env.
    const res = await request(app)
      .post('/api/shorten')
      .send({ originalUrl: 'https://example.com', expiryMinutes: 10_000 });

    expect(res.status).toBe(201);
    const diffMinutes = (new Date(res.body.expiresAt).getTime() - Date.now()) / 60000;
    expect(diffMinutes).toBeLessThanOrEqual(61);
    expect(diffMinutes).toBeGreaterThan(55);
  });
});

describe('GET /:code (redirect)', () => {
  it('redirects (302) and increments clicks', async () => {
    const created = await request(app)
      .post('/api/shorten')
      .send({ originalUrl: 'https://example.com/destination', customCode: 'go-here' });
    expect(created.status).toBe(201);

    const redirect = await request(app).get('/go-here');
    expect(redirect.status).toBe(302);
    expect(redirect.headers.location).toBe('https://example.com/destination');

    const meta = await request(app).get('/api/shorten/go-here');
    expect(meta.status).toBe(200);
    expect(meta.body.clicks).toBe(1);
    expect(meta.body.lastAccessedAt).not.toBeNull();
  });

  it('returns 404 for an unknown code', async () => {
    const res = await request(app).get('/does-not-exist');
    expect(res.status).toBe(404);
  });

  it('returns 404 for an expired link', async () => {
    await ShortUrl.create({
      code: 'expired',
      originalUrl: 'https://example.com',
      expiresAt: new Date(Date.now() - 60_000),
    });

    const res = await request(app).get('/expired');
    expect(res.status).toBe(404);
  });
});

describe('capacity eviction (MAX_LINKS)', () => {
  const create = (customCode) =>
    request(app).post('/api/shorten').send({ originalUrl: 'https://example.com', customCode });

  it('caps the collection at MAX_LINKS and evicts the least-used link', async () => {
    // MAX_LINKS = 5 in this test env. Fill to capacity.
    for (let i = 1; i <= 5; i += 1) {
      const res = await create(`keep-${i}`);
      expect(res.status).toBe(201);
    }
    expect(await ShortUrl.countDocuments()).toBe(5);

    // Give every link except `keep-3` some clicks so `keep-3` is the least used.
    for (const code of ['keep-1', 'keep-2', 'keep-4', 'keep-5']) {
      await request(app).get(`/${code}`);
    }

    // Creating a 6th link must evict the least-used one (keep-3), staying at 5.
    const sixth = await create('keep-6');
    expect(sixth.status).toBe(201);

    expect(await ShortUrl.countDocuments()).toBe(5);
    expect(await ShortUrl.findOne({ code: 'keep-3' })).toBeNull();
    expect(await ShortUrl.findOne({ code: 'keep-6' })).not.toBeNull();
    expect(await ShortUrl.findOne({ code: 'keep-1' })).not.toBeNull();
  });
});

describe('GET /api/shorten/:code (metadata)', () => {
  it('returns metadata for an existing code', async () => {
    await request(app)
      .post('/api/shorten')
      .send({ originalUrl: 'https://example.com', customCode: 'meta-code' });

    const res = await request(app).get('/api/shorten/meta-code');
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ code: 'meta-code', clicks: 0 });
  });

  it('returns 404 for a missing code', async () => {
    const res = await request(app).get('/api/shorten/nope');
    expect(res.status).toBe(404);
  });
});
