import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import {
  handleCompanionRequest,
  handleIntelligenceRequest,
} from './server/companionEngine.mjs';

function attachApiMiddlewares(server: {
  middlewares: {
    use: (
      route: string,
      fn: (
        req: { method?: string; on: (ev: string, cb: (chunk?: unknown) => void) => void },
        res: { statusCode: number; setHeader: (k: string, v: string) => void; end: (s: string) => void },
        next: () => void,
      ) => void,
    ) => void;
  };
}) {
  const attachJsonRoute = (
    route: string,
    handler: (raw: string) => Promise<{ status: number; body: Record<string, unknown> }>,
  ) => {
    server.middlewares.use(route, (req, res, next) => {
      if (req.method !== 'POST') {
        next();
        return;
      }
      let raw = '';
      req.on('data', (chunk) => {
        raw += String(chunk);
      });
      req.on('end', async () => {
        const result = await handler(raw);
        res.statusCode = result.status;
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify(result.body));
      });
    });
  };

  attachJsonRoute('/api/ai/companion', handleCompanionRequest);
  attachJsonRoute('/api/ai/intelligence', handleIntelligenceRequest);

  server.middlewares.use('/api/health', (_req, res) => {
    res.statusCode = 200;
    res.setHeader('Content-Type', 'application/json');
    res.end(
      JSON.stringify({
        ok: true,
        llmConfigured: Boolean(process.env.GEMINI_API_KEY),
      }),
    );
  });
}

function nebulaServerMiddleware(): Plugin {
  return {
    name: 'nebula-server-api',
    configureServer(server) {
      attachApiMiddlewares(server);
    },
    configurePreviewServer(server) {
      attachApiMiddlewares(server);
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), nebulaServerMiddleware()],
  build: {
    chunkSizeWarningLimit: 900,
    rollupOptions: {
      output: {
        manualChunks: {
          'three-vendor': ['three', '@react-three/fiber', '@react-three/drei'],
          'supabase-vendor': ['@supabase/supabase-js'],
          'icons-vendor': ['lucide-react'],
        },
      },
    },
  },
});
