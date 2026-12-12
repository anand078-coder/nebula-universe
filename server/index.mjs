import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  handleCompanionRequest,
  handleIntelligenceRequest,
} from './companionEngine.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST_DIR = path.resolve(__dirname, '..', 'dist');
const SERVE_STATIC =
  process.env.SERVE_STATIC !== 'false' &&
  fs.existsSync(path.join(DIST_DIR, 'index.html'));

const PORT = Number(process.env.PORT || process.env.NEBULA_API_PORT || 8787);
const HOST = process.env.HOST || (SERVE_STATIC ? '0.0.0.0' : '127.0.0.1');
const MAX_BODY_BYTES = 2 * 1024 * 1024; // 2 MB

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

function applySecurityHeaders(res) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-Frame-Options', 'DENY');
}

function sendJson(res, status, payload) {
  applySecurityHeaders(res);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(JSON.stringify(payload));
}

function readJsonBody(req) {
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

function serveStaticFile(reqPath, res) {
  const cleanUrl = decodeURIComponent(reqPath.split('?')[0]);
  const relative = cleanUrl === '/' ? 'index.html' : cleanUrl.replace(/^\/+/, '');
  const candidate = path.resolve(DIST_DIR, relative);

  // Prevent directory traversal outside dist/
  if (!candidate.startsWith(DIST_DIR)) {
    sendJson(res, 403, { error: 'Forbidden' });
    return;
  }

  let filePath = candidate;
  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    // SPA history fallback for navigation routes; 404 for missing asset files
    if (path.extname(relative)) {
      sendJson(res, 404, { error: 'Asset not found' });
      return;
    }
    filePath = path.join(DIST_DIR, 'index.html');
  }

  const ext = path.extname(filePath).toLowerCase();
  const mime = MIME_TYPES[ext] || 'application/octet-stream';
  const isHashedAsset = filePath.includes(`${path.sep}assets${path.sep}`);

  applySecurityHeaders(res);
  res.writeHead(200, {
    'Content-Type': mime,
    'Cache-Control': isHashedAsset
      ? 'public, max-age=31536000, immutable'
      : 'no-cache',
  });
  fs.createReadStream(filePath).pipe(res);
}

const server = http.createServer(async (req, res) => {
  const urlPath = (req.url || '/').split('?')[0];

  if (req.method === 'GET' && urlPath === '/api/health') {
    sendJson(res, 200, {
      ok: true,
      llmConfigured: Boolean(process.env.GEMINI_API_KEY),
      staticServing: SERVE_STATIC,
    });
    return;
  }

  if (
    req.method === 'POST' &&
    (urlPath === '/api/ai/companion' || urlPath === '/api/ai/intelligence')
  ) {
    try {
      const raw = await readJsonBody(req);
      const result =
        urlPath === '/api/ai/intelligence'
          ? await handleIntelligenceRequest(raw)
          : await handleCompanionRequest(raw);
      sendJson(res, result.status, result.body);
    } catch (err) {
      const status = typeof err?.status === 'number' ? err.status : 500;
      sendJson(res, status, {
        error: err instanceof Error ? err.message : 'Server processing error.',
      });
    }
    return;
  }

  if (SERVE_STATIC && (req.method === 'GET' || req.method === 'HEAD')) {
    try {
      serveStaticFile(req.url || '/', res);
    } catch {
      sendJson(res, 500, { error: 'Failed to serve application bundle.' });
    }
    return;
  }

  sendJson(res, 404, { error: 'Not found' });
});

server.listen(PORT, HOST, () => {
  console.log(
    `NEBULA server listening on http://${HOST}:${PORT} (static=${SERVE_STATIC}, gemini=${Boolean(process.env.GEMINI_API_KEY)})`,
  );
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    server.close(() => process.exit(0));
  });
}
