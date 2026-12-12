import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

function candlexHomeRewritePlugin(): Plugin {
  const rewriteHome = (req: { url?: string }, _res: unknown, next: () => void) => {
    if (req.url) {
      const [pathname, search] = req.url.split('?');
      if (pathname === '/home' || pathname === '/home/') {
        req.url = `/home/index.html${search ? `?${search}` : ''}`;
      }
    }
    next();
  };

  return {
    name: 'candlex-home-rewrite',
    configureServer(server) {
      server.middlewares.use(rewriteHome);
    },
    configurePreviewServer(server) {
      server.middlewares.use(rewriteHome);
    },
  };
}

function candlexRuntimeConfigPlugin(apiBaseUrl: string, wsUrl: string): Plugin {
  return {
    name: 'candlex-runtime-config',
    generateBundle() {
      const normalizedApi = apiBaseUrl.trim().replace(/\/+$/, '');
      const normalizedWs = wsUrl.trim().replace(/\/+$/, '');
      const payload = `window.__CANDLEX_CONFIG__ = ${JSON.stringify({
        apiBaseUrl: normalizedApi,
        wsUrl: normalizedWs,
      })};\n`;
      this.emitFile({
        type: 'asset',
        fileName: 'home/runtime-config.js',
        source: payload,
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const apiBaseUrl = env.VITE_API_BASE_URL ?? process.env.VITE_API_BASE_URL ?? '';
  const wsUrl = env.VITE_WS_URL ?? process.env.VITE_WS_URL ?? '';

  return {
    plugins: [
      candlexHomeRewritePlugin(),
      react(),
      tailwindcss(),
      candlexRuntimeConfigPlugin(apiBaseUrl, wsUrl),
    ],
    server: {
      port: 5173,
      proxy: {
        '/api': {
          target: 'http://127.0.0.1:4000',
          changeOrigin: true,
        },
        '/ws': {
          target: 'ws://127.0.0.1:4000',
          ws: true,
          changeOrigin: true,
        },
      },
    },
  };
});
