const http = require('http');
const fs = require('fs');
const path = require('path');
const { handleApiRequest } = require('./lib/api-handler');

const PORT = Number(process.env.PORT) || 3000;
const ROOT_DIR = __dirname;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8'
};

function serveFile(res, filePath) {
  fs.readFile(filePath, (err, content) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not Found');
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';
    res.writeHead(200, {
      'Content-Type': contentType,
      'Cache-Control':
        ext === '.html' || path.basename(filePath) === 'sw.js' ? 'no-cache' : 'public, max-age=3600'
    });
    res.end(content);
  });
}

const server = http.createServer(async (req, res) => {
  const parsedUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const pathname = parsedUrl.pathname;

  if (pathname.startsWith('/api/')) {
    return handleApiRequest(req, res, pathname);
  }

  if (pathname === '/' || pathname === '/index.html') {
    return serveFile(res, path.join(ROOT_DIR, 'index.html'));
  }
  if (pathname === '/admin' || pathname === '/admin.html') {
    return serveFile(res, path.join(ROOT_DIR, 'admin.html'));
  }

  const safePath = path.normalize(pathname).replace(/^(\.\.[/\\])+/, '');
  const fullPath = path.join(ROOT_DIR, safePath);
  const blocked =
    safePath.startsWith('lib') ||
    safePath.startsWith('api') ||
    safePath.startsWith('node_modules') ||
    safePath.endsWith('server.js') ||
    safePath.endsWith('package.json') ||
    safePath.endsWith('package-lock.json') ||
    safePath.endsWith('vercel.json');

  if (
    fullPath.startsWith(ROOT_DIR) &&
    !blocked &&
    fs.existsSync(fullPath) &&
    fs.statSync(fullPath).isFile()
  ) {
    return serveFile(res, fullPath);
  }

  return serveFile(res, path.join(ROOT_DIR, 'index.html'));
});

server.listen(PORT, () => {
  console.log(`[Anis Bahar Server] Running at http://localhost:${PORT}`);
  console.log(`- Storefront: http://localhost:${PORT}/`);
  console.log(`- Origin CMS: http://localhost:${PORT}/admin`);
  console.log(`- Content API: http://localhost:${PORT}/api/content`);
});
