import express from 'express';
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const rootDir = import.meta.dirname;
const distDir = path.resolve(rootDir, 'dist');
const indexHtmlPath = path.join(distDir, 'index.html');

if (!fs.existsSync(indexHtmlPath)) {
  console.log('dist/index.html missing — running vite build...');
  execSync('npx vite build', { cwd: rootDir, stdio: 'inherit' });
}

function resolvePort() {
  const args = process.argv.slice(2);
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg.startsWith('--port=')) {
      const val = Number(arg.slice('--port='.length));
      if (Number.isFinite(val) && val > 0) return val;
    } else if (arg === '--port' && args[i + 1]) {
      const val = Number(args[i + 1]);
      if (Number.isFinite(val) && val > 0) return val;
    }
  }
  const envPort = Number(process.env.PORT);
  return Number.isFinite(envPort) && envPort > 0 ? envPort : 3000;
}

const app = express();
app.disable('x-powered-by');

app.get(['/health', '/healthz', '/_health'], (_req, res) => {
  res.status(200).json({ status: 'ok' });
});

app.use(
  '/assets',
  express.static(path.join(distDir, 'assets'), {
    maxAge: '7d',
    immutable: false,
  })
);

app.use(
  '/src/assets',
  express.static(path.join(distDir, 'src/assets'), {
    maxAge: '7d',
  })
);

app.get(['/sw.js', '/manifest.webmanifest'], (_req, res, next) => {
  res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
  next();
});

app.use(
  express.static(distDir, {
    index: false,
    maxAge: '1h',
  })
);

app.get('*', (_req, res) => {
  if (!fs.existsSync(indexHtmlPath)) {
    res.status(503).send('Application build not found.');
    return;
  }
  res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
  res.sendFile(indexHtmlPath);
});

const port = resolvePort();
const server = app.listen(port, '0.0.0.0', () => {
  console.log(`MM BAZAAR production server listening on 0.0.0.0:${port}`);
});

for (const sig of ['SIGTERM', 'SIGINT']) {
  process.on(sig, () => {
    server.close(() => process.exit(0));
  });
}
