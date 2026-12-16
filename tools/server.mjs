// 零依赖静态服务器（监听 0.0.0.0，方便内网其它机器访问）
// 用法: node tools/server.mjs [端口]
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = Number(process.argv[2] || process.env.PORT || 8806);
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.md': 'text/markdown; charset=utf-8',
};

function lan() {
  const out = [];
  for (const list of Object.values(os.networkInterfaces())) {
    for (const it of list || []) if (it.family === 'IPv4' && !it.internal) out.push(it.address);
  }
  return out;
}

const server = http.createServer((req, res) => {
  try {
    if (req.url === '/health') {
      res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('ok');
      return;
    }
    const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
    const rel = urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, '');
    // 局域网只提供游戏入口和运行时模块，跳过构建包、预览码和本地测试记录。
    if (rel !== 'index.html' && !/^(js|vendor)\/[\w.-]+\.js$/.test(rel) && !/^assets\/lantern\/[a-z-]+\.webp$/.test(rel)) {
      res.writeHead(404);
      res.end('404 not found');
      return;
    }
    const abs = path.resolve(ROOT, rel);
    if (abs !== ROOT && !abs.startsWith(ROOT + path.sep)) {
      res.writeHead(403);
      res.end('forbidden');
      return;
    }
    fs.stat(abs, (err, stat) => {
      if (err || !stat.isFile()) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('404 not found');
        return;
      }
      res.writeHead(200, {
        'Content-Type': MIME[path.extname(abs).toLowerCase()] || 'application/octet-stream',
        'Content-Length': stat.size,
        'Cache-Control': 'no-store',
      });
      if (req.method === 'HEAD') {
        res.end();
        return;
      }
      fs.createReadStream(abs).pipe(res);
    });
  } catch (e) {
    res.writeHead(500);
    res.end('server error');
  }
});

server.on('error', (e) => {
  console.error(e.code === 'EADDRINUSE' ? `端口 ${PORT} 已被占用` : e);
  process.exit(1);
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`纸片人大冒险  本机 http://127.0.0.1:${PORT}/`);
  for (const ip of lan()) console.log(`           内网 http://${ip}:${PORT}/`);
});
