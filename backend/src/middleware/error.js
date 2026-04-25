export function notFound(req, res) {
  res.status(404).json({ message: 'Not found' });
}

export function errorHandler(err, req, res, next) {
  const status = typeof err?.status === 'number' ? err.status : 500;
  const message =
    status >= 500 ? 'Internal server error' : err?.message || 'Request failed';

  if (process.env.NODE_ENV !== 'production') {
    // Keep dev ergonomics without leaking internals in prod.
    return res.status(status).json({ message, details: err?.message, stack: err?.stack });
  }

  return res.status(status).json({ message });
}

