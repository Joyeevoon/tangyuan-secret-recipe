// Basic in-browser cutout: flood-fill the background from the image border, feather the edge,
// plus erase / restore brushes. Already-transparent images are kept as they are.
export class CutoutEditor {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { willReadFrequently: true });
    this.src = null;      // ImageData of original
    this.mask = null;     // Uint8 alpha 0..255
    this.mode = 'auto';
    this.tol = 32;
    this.brush = 'none';
    this.brushSize = 22;
    this.hadAlpha = false;
    this._bindBrush();
  }
  async load(file) {
    const url = URL.createObjectURL(file);
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    const max = 720, s = Math.min(1, max / Math.max(img.width, img.height));
    const w = Math.max(8, Math.round(img.width * s)), h = Math.max(8, Math.round(img.height * s));
    this.canvas.width = w; this.canvas.height = h;
    this.ctx.clearRect(0, 0, w, h);
    this.ctx.drawImage(img, 0, 0, w, h);
    URL.revokeObjectURL(url);
    this.src = this.ctx.getImageData(0, 0, w, h);
    // detect an existing transparent background on the border
    const d = this.src.data; let clear = 0, n = 0;
    const chk = (x, y) => { n++; if (d[(y * w + x) * 4 + 3] < 200) clear++; };
    for (let x = 0; x < w; x += 2) { chk(x, 0); chk(x, h - 1); }
    for (let y = 0; y < h; y += 2) { chk(0, y); chk(w - 1, y); }
    this.hadAlpha = clear / n > 0.3;
    this.recompute();
  }
  recompute() {
    if (!this.src) return;
    const { width: w, height: h, data: d } = this.src;
    const m = new Uint8ClampedArray(w * h);
    if (this.hadAlpha || this.mode === 'keep') {
      for (let i = 0; i < w * h; i++) m[i] = this.mode === 'keep' && !this.hadAlpha ? 255 : d[i * 4 + 3];
    } else {
      // background colour = median of border pixels
      const rs = [], gs = [], bs = [];
      const push = (x, y) => { const k = (y * w + x) * 4; rs.push(d[k]); gs.push(d[k + 1]); bs.push(d[k + 2]); };
      for (let x = 0; x < w; x++) { push(x, 0); push(x, h - 1); }
      for (let y = 0; y < h; y++) { push(0, y); push(w - 1, y); }
      const med = (a) => a.sort((p, q) => p - q)[a.length >> 1];
      const br = med(rs), bgc = med(gs), bb = med(bs);
      const T = this.tol * this.tol * 3;
      const T2 = (this.tol * 0.45) ** 2 * 3;
      const bgMask = new Uint8Array(w * h);
      const q = new Int32Array(w * h); let qh = 0, qt = 0;
      const near = (k) => { const dr = d[k] - br, dg = d[k + 1] - bgc, db = d[k + 2] - bb; return dr * dr + dg * dg + db * db <= T || d[k + 3] < 30; };
      const seed = (x, y) => { const i = y * w + x; if (!bgMask[i] && near(i * 4)) { bgMask[i] = 1; q[qt++] = i; } };
      for (let x = 0; x < w; x++) { seed(x, 0); seed(x, h - 1); }
      for (let y = 0; y < h; y++) { seed(0, y); seed(w - 1, y); }
      while (qh < qt) {
        const i = q[qh++], x = i % w, y = (i / w) | 0, k = i * 4;
        const nb = [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, y > 0 ? i - w : -1, y < h - 1 ? i + w : -1];
        for (const j of nb) {
          if (j < 0 || bgMask[j]) continue;
          const kj = j * 4;
          // grow over pixels close to the background colour, or very close to the neighbour we came from (soft gradients)
          const dr = d[kj] - d[k], dg = d[kj + 1] - d[k + 1], db = d[kj + 2] - d[k + 2];
          if (near(kj) || (dr * dr + dg * dg + db * db < T2 && near(k))) { bgMask[j] = 1; q[qt++] = j; }
        }
      }
      for (let i = 0; i < w * h; i++) m[i] = bgMask[i] ? 0 : d[i * 4 + 3];
      // 1px feather
      const out = new Uint8ClampedArray(m);
      for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
        const i = y * w + x; if (!m[i]) continue;
        const s = m[i - 1] + m[i + 1] + m[i - w] + m[i + w];
        if (s < 1020) out[i] = Math.min(m[i], (m[i] * 2 + s) / 6);
      }
      m.set(out);
    }
    this.mask = m;
    this.draw();
  }
  draw() {
    const { width: w, height: h, data: d } = this.src;
    const out = this.ctx.createImageData(w, h);
    for (let i = 0; i < w * h; i++) {
      out.data[i * 4] = d[i * 4]; out.data[i * 4 + 1] = d[i * 4 + 1]; out.data[i * 4 + 2] = d[i * 4 + 2];
      out.data[i * 4 + 3] = this.mask[i];
    }
    this.ctx.putImageData(out, 0, 0);
  }
  _bindBrush() {
    let down = false;
    const paint = (e) => {
      if (!this.src || this.brush === 'none') return;
      const r = this.canvas.getBoundingClientRect();
      const x = (e.clientX - r.left) * this.canvas.width / r.width;
      const y = (e.clientY - r.top) * this.canvas.height / r.height;
      const rad = this.brushSize * this.canvas.width / r.width / 2;
      const { width: w, height: h, data: d } = this.src;
      for (let yy = Math.max(0, (y - rad) | 0); yy < Math.min(h, y + rad); yy++)
        for (let xx = Math.max(0, (x - rad) | 0); xx < Math.min(w, x + rad); xx++) {
          const dd = (xx - x) ** 2 + (yy - y) ** 2; if (dd > rad * rad) continue;
          const i = yy * w + xx;
          this.mask[i] = this.brush === 'erase' ? 0 : d[i * 4 + 3];
        }
      this.draw();
    };
    this.canvas.addEventListener('pointerdown', (e) => { down = true; this.canvas.setPointerCapture(e.pointerId); paint(e); });
    this.canvas.addEventListener('pointermove', (e) => { if (down) paint(e); });
    const up = () => { down = false; };
    this.canvas.addEventListener('pointerup', up); this.canvas.addEventListener('pointercancel', up);
  }
  // trimmed square-ish export for the tangyuan face
  export(size = 384) {
    const { width: w, height: h } = this.src;
    let x0 = w, y0 = h, x1 = 0, y1 = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (this.mask[y * w + x] > 24) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 <= x0 || y1 <= y0) return null;
    const bw = x1 - x0 + 1, bh = y1 - y0 + 1, s = Math.min(size / bw, size / bh);
    const c = document.createElement('canvas'); c.width = Math.round(bw * s); c.height = Math.round(bh * s);
    c.getContext('2d').drawImage(this.canvas, x0, y0, bw, bh, 0, 0, c.width, c.height);
    let url = c.toDataURL('image/webp', 0.86);
    if (!url.startsWith('data:image/webp')) url = c.toDataURL('image/png');
    return url;
  }
}
