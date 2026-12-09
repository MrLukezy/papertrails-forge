// 画面体检：读取截图的像素统计 / 对比度 / 颜色分布（无视觉模型时用于判断「是不是一片漆黑或一片灰」）
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

function decodePNG(buf) {
  let p = 8;
  let w = 0;
  let h = 0;
  let bitDepth = 8;
  let colorType = 6;
  const idat = [];
  while (p < buf.length) {
    const len = buf.readUInt32BE(p);
    const type = buf.toString('ascii', p + 4, p + 8);
    const data = buf.subarray(p + 8, p + 8 + len);
    if (type === 'IHDR') {
      w = data.readUInt32BE(0);
      h = data.readUInt32BE(4);
      bitDepth = data[8];
      colorType = data[9];
    } else if (type === 'IDAT') idat.push(data);
    else if (type === 'IEND') break;
    p += 12 + len;
  }
  const bpp = colorType === 6 ? 4 : colorType === 2 ? 3 : colorType === 0 ? 1 : 4;
  const raw = zlib.inflateSync(Buffer.concat(idat));
  const stride = w * bpp;
  const out = Buffer.alloc(h * stride);
  let prev = Buffer.alloc(stride);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)];
    const line = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    const cur = Buffer.alloc(stride);
    for (let x = 0; x < stride; x++) {
      const a = x >= bpp ? cur[x - bpp] : 0;
      const b = prev[x];
      const c = x >= bpp ? prev[x - bpp] : 0;
      let v = line[x];
      if (f === 1) v += a;
      else if (f === 2) v += b;
      else if (f === 3) v += (a + b) >> 1;
      else if (f === 4) {
        const pa = Math.abs(b - c);
        const pb = Math.abs(a - c);
        const pc = Math.abs(a + b - 2 * c);
        v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      }
      cur[x] = v & 255;
    }
    cur.copy(out, y * stride);
    prev = cur;
  }
  return { w, h, bpp, data: out };
}

function analyze(file) {
  const img = decodePNG(fs.readFileSync(file));
  const { w, h, bpp, data } = img;
  const region = (x0, y0, x1, y1) => {
    let n = 0;
    let sr = 0;
    let sg = 0;
    let sb = 0;
    const hist = new Map();
    let mn = 255;
    let mx = 0;
    for (let y = y0; y < y1; y += 2) {
      for (let x = x0; x < x1; x += 2) {
        const i = (y * w + x) * bpp;
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        sr += r;
        sg += g;
        sb += b;
        n++;
        const l = (r * 0.299 + g * 0.587 + b * 0.114) | 0;
        if (l < mn) mn = l;
        if (l > mx) mx = l;
        const key = `${r >> 4}_${g >> 4}_${b >> 4}`;
        hist.set(key, (hist.get(key) || 0) + 1);
      }
    }
    const top = [...hist.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k, v]) => `${k}:${((v / n) * 100).toFixed(0)}%`);
    return {
      mean: [Math.round(sr / n), Math.round(sg / n), Math.round(sb / n)],
      lum: [mn, mx],
      colors: hist.size,
      top,
    };
  };
  const full = region(0, 0, w, h);
  const center = region((w * 0.3) | 0, (h * 0.35) | 0, (w * 0.7) | 0, (h * 0.75) | 0);
  const bottom = region((w * 0.25) | 0, h - 46, (w * 0.75) | 0, h - 4);
  return { file: path.basename(file), size: `${w}x${h}`, full, center, bottom };
}

for (const f of process.argv.slice(2)) {
  const r = analyze(f);
  console.log(`\n${r.file} ${r.size}`);
  console.log('  full  :', JSON.stringify(r.full));
  console.log('  center:', JSON.stringify(r.center));
  console.log('  footer:', JSON.stringify(r.bottom));
}
