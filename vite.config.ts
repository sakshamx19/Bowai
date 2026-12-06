import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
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

/**
 * Writes dist/sw.js from src/sw.js with the list of files to keep on the phone (the page,
 * its hashed JS and CSS, icons, manifest) and a version that changes whenever any of them does.
 */
function serviceWorker(): Plugin {
  return {
    name: 'bowai-service-worker',
    apply: 'build',
    enforce: 'post',
    generateBundle(_options, bundle) {
      const hash = createHash('sha256');
      const files: string[] = [];
      for (const [fileName, item] of Object.entries(bundle).sort(([a], [b]) => a.localeCompare(b))) {
        if (fileName.endsWith('.map')) continue;
        files.push(fileName === 'index.html' ? '/' : `/${fileName}`);
        hash.update(fileName).update(item.type === 'chunk' ? item.code : item.source);
      }
      for (const fileName of readdirSync('public').sort()) {
        if (fileName.startsWith('.')) continue;
        files.push(`/${fileName}`);
        hash.update(fileName).update(readFileSync(`public/${fileName}`));
      }
      const source = readFileSync('src/sw.js', 'utf8');
      hash.update(source);
      this.emitFile({
        type: 'asset',
        fileName: 'sw.js',
        source: source
          .replace('__PRECACHE__', JSON.stringify(files))
          .replace('__VERSION__', hash.digest('hex').slice(0, 12)),
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), vercelApiInDev(), serviceWorker()],
  test: { environment: 'node' },
});
