// Express 5 makes `req.query` a read-only getter, which breaks libraries like
// `express-mongo-sanitize` that try to reassign it. This middleware strips
// MongoDB operator keys (`$...`) and dotted keys in place instead, so it works
// on `req.query`, `req.body`, and `req.params` without reassigning references.

const FORBIDDEN_KEY = /(^\$)|(\.)/;

function sanitizeInPlace(value) {
  if (!value || typeof value !== 'object') return;

  if (Array.isArray(value)) {
    value.forEach(sanitizeInPlace);
    return;
  }

  for (const key of Object.keys(value)) {
    if (FORBIDDEN_KEY.test(key)) {
      delete value[key];
    } else {
      sanitizeInPlace(value[key]);
    }
  }
}

export function mongoSanitize(req, _res, next) {
  sanitizeInPlace(req.body);
  sanitizeInPlace(req.params);
  sanitizeInPlace(req.query);
  next();
}
