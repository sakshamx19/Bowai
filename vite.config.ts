import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';

/**
 * Runs the Vercel functions in api/*.ts inside `npm run dev`, so local development
 * matches the deployed site (where Vercel serves them itself).
 */
function vercelApiInDev(): Plugin {
  return {
    name: 'bowai-vercel-api-dev',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const url = new URL(req.url ?? '/', 'http://localhost');
        const name = url.pathname.match(/^\/api\/([a-z]+)$/)?.[1];
        if (!name) return next();
        try {
          const mod = await server.ssrLoadModule(`/api/${name}.ts`);
          if (typeof mod.GET !== 'function' || req.method !== 'GET') {
            res.statusCode = 405;
            return res.end();
          }
          const response: Response = await mod.GET(new Request(url));
          res.statusCode = response.status;
          response.headers.forEach((value, key) => res.setHeader(key, value));
          res.end(Buffer.from(await response.arrayBuffer()));
        } catch {
          res.statusCode = 404;
          res.end();
        }
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), vercelApiInDev()],
  test: { environment: 'node' },
});
