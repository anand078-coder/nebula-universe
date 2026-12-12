const MAX_BODY_BYTES = 2 * 1024 * 1024;

async function readBodyFallback(req) {
  if (req.body !== undefined) return req.body;
  return new Promise((resolve, reject) => {
    let raw = '';
    let aborted = false;

    req.on('data', (chunk) => {
      if (aborted) return;
      raw += chunk;
      if (Buffer.byteLength(raw, 'utf8') > MAX_BODY_BYTES) {
        aborted = true;
        reject(Object.assign(new Error('Request payload exceeds 2 MB limit.'), { status: 413 }));
        req.destroy();
      }
    });
    req.on('end', () => {
      if (!aborted) resolve(raw);
    });
    req.on('error', (err) => {
      if (!aborted) reject(err);
    });
  });
}

export function createVercelJsonHandler(handlerFn) {
  return async function vercelRouteHandler(req, res) {
    if (req.method !== 'POST') {
      res.setHeader('Allow', 'POST');
      res.status(405).json({ error: 'Method not allowed' });
      return;
    }

    try {
      const payload = await readBodyFallback(req);
      const result = await handlerFn(payload);
      res.setHeader('Cache-Control', 'no-store');
      res.status(result.status).json(result.body);
    } catch (err) {
      const status = typeof err?.status === 'number' ? err.status : 500;
      res.status(status).json({
        error: err instanceof Error ? err.message : 'Server processing error.',
      });
    }
  };
}
