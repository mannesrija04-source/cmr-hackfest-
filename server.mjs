import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, resolve } from 'node:path';

const distDir = resolve('dist');
const port = Number(process.env.PORT) || 4173;
const host = '0.0.0.0';

const mimeTypes = {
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

function sendFile(res, filePath, statusCode = 200) {
  const ext = extname(filePath).toLowerCase();
  res.writeHead(statusCode, {
    'Content-Type': mimeTypes[ext] || 'application/octet-stream',
  });
  createReadStream(filePath).pipe(res);
}

const server = createServer((req, res) => {
  const rawUrl = (req.url || '/').split('?')[0];
  const safePath = normalize(decodeURIComponent(rawUrl)).replace(/^(\.\.[/\\])+/, '');
  let targetPath = join(distDir, safePath === '/' ? 'index.html' : safePath);

  if (existsSync(targetPath) && statSync(targetPath).isDirectory()) {
    targetPath = join(targetPath, 'index.html');
  }

  if (existsSync(targetPath) && statSync(targetPath).isFile()) {
    sendFile(res, targetPath);
    return;
  }

  // SPA fallback for React Router routes (/dashboard, /crops, /login, etc.)
  const indexHtml = join(distDir, 'index.html');
  if (existsSync(indexHtml)) {
    sendFile(res, indexHtml);
    return;
  }

  res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('Build output not found. Run npm run build first.');
});

server.listen(port, host, () => {
  console.log(`AgriSmart 360 server listening on http://${host}:${port}`);
});
