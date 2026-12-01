// Pack the Meshy GLB tangyuan into mini-tool friendly files:
//   models/model-<id>.js   geometry (quantised, base64) registered on window.TY_MODELS
//   assets/models/tex-<id>.webp   base colour texture
// No GLB, no fetch at runtime: the page adds a <script> per model and builds a BufferGeometry.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { weld, simplify } from '@gltf-transform/functions';
import { MeshoptSimplifier } from 'meshoptimizer';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const [,, srcDir, outDir, targetTris = '6000', texSize = '768'] = process.argv;
// RUNTIME=1: srcDir is assets/runtime and the game's own intact ~10k-tri models are packed as they are.
// (The old SLOPPY path welded vertices across texture seams and scrambled every face and hat; don't use it.)
const RUNTIME = { pom: 'pom-conductor', 'queen-cry': 'queen-crying', 'queen-rose': 'queen-rose', beret: 'beret-girl', aha: 'aha-veil', soda: 'soda-boy', starry: 'starry-deity' };
const MODELS = { pom: '帕姆列车长', 'queen-cry': '哭哭女王', 'queen-rose': '玫瑰女王', beret: '贝雷帽少女', aha: '阿哈', soda: '汽水少年', starry: '星空神明' };
await MeshoptSimplifier.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
fs.mkdirSync(path.join(outDir, 'models'), { recursive: true });
fs.mkdirSync(path.join(outDir, 'assets/models'), { recursive: true });
const report = [];
for (const [id, name] of Object.entries(MODELS)) {
  const file = process.env.RUNTIME ? `model-tangyuan-${RUNTIME[id]}-clay-1k.glb` : `3D汤圆·${name}.glb`;
  const doc = await io.read(path.join(srcDir, file));
  if (!process.env.RUNTIME) await doc.transform(weld());
  const prim0 = doc.getRoot().listMeshes()[0].listPrimitives()[0];
  const tris0 = prim0.getIndices().getCount() / 3;
  if (process.env.RUNTIME) {
    // keep the mesh exactly as the web version renders it
  } else if (process.env.SLOPPY) {
    // seams split Meshy meshes into many islands; a sloppy pass ignores topology to reach the triangle budget
    const pr = doc.getRoot().listMeshes()[0].listPrimitives()[0];
    const ia = pr.getIndices(), pa = pr.getAttribute('POSITION');
    const src = new Uint32Array(ia.getArray()), ps = new Float32Array(pa.getArray());
    const [dst] = MeshoptSimplifier.simplifySloppy(src, ps, 3, null, +targetTris * 3, +(process.env.SLOPPY_ERR || 1));
    // compact the vertices still in use
    const used = new Map(); const order = [];
    for (const v of dst) if (!used.has(v)) { used.set(v, order.length); order.push(v); }
    for (const sem of pr.listSemantics()) {
      const acc = pr.getAttribute(sem), es = acc.getElementSize(), arr = acc.getArray(), out = new arr.constructor(order.length * es);
      order.forEach((v, k) => { for (let j = 0; j < es; j++) out[k * es + j] = arr[v * es + j]; });
      acc.setArray(out);
    }
    ia.setArray(new Uint32Array(Array.from(dst, (v) => used.get(v))));
  } else {
    await doc.transform(simplify({ simplifier: MeshoptSimplifier, ratio: Math.min(1, +targetTris / tris0), error: +(process.env.SIMPLIFY_ERR || 0.05) }));
  }
  const node = doc.getRoot().listNodes().find((n) => n.getMesh());
  const m = node.getWorldMatrix();
  const prim = node.getMesh().listPrimitives()[0];
  const P = prim.getAttribute('POSITION'), N = prim.getAttribute('NORMAL'), U = prim.getAttribute('TEXCOORD_0'), I = prim.getIndices();
  const nv = P.getCount(), ni = I.getCount();
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = new Float32Array(nv * 2);
  const t = [0, 0, 0];
  for (let i = 0; i < nv; i++) {
    P.getElement(i, t);
    const x = m[0] * t[0] + m[4] * t[1] + m[8] * t[2] + m[12], y = m[1] * t[0] + m[5] * t[1] + m[9] * t[2] + m[13], z = m[2] * t[0] + m[6] * t[1] + m[10] * t[2] + m[14];
    pos.set([x, y, z], i * 3);
    N.getElement(i, t);
    let a = m[0] * t[0] + m[4] * t[1] + m[8] * t[2], b = m[1] * t[0] + m[5] * t[1] + m[9] * t[2], c = m[2] * t[0] + m[6] * t[1] + m[10] * t[2];
    const l = Math.hypot(a, b, c) || 1; nor.set([a / l, b / l, c / l], i * 3);
    U.getElement(i, t); uv.set([t[0], t[1]], i * 2);
  }
  const bb = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
  for (let i = 0; i < nv; i++) for (let k = 0; k < 3; k++) { bb[k] = Math.min(bb[k], pos[i * 3 + k]); bb[k + 3] = Math.max(bb[k + 3], pos[i * 3 + k]); }
  const ub = [Infinity, Infinity, -Infinity, -Infinity];
  for (let i = 0; i < nv; i++) for (let k = 0; k < 2; k++) { ub[k] = Math.min(ub[k], uv[i * 2 + k]); ub[k + 2] = Math.max(ub[k + 2], uv[i * 2 + k]); }
  const qp = new Uint16Array(nv * 3), qn = new Int8Array(nv * 3), qu = new Uint16Array(nv * 2);
  for (let i = 0; i < nv; i++) {
    for (let k = 0; k < 3; k++) qp[i * 3 + k] = Math.round((pos[i * 3 + k] - bb[k]) / ((bb[k + 3] - bb[k]) || 1) * 65535);
    for (let k = 0; k < 3; k++) qn[i * 3 + k] = Math.round(nor[i * 3 + k] * 127);
    for (let k = 0; k < 2; k++) qu[i * 2 + k] = Math.round((uv[i * 2 + k] - ub[k]) / ((ub[k + 2] - ub[k]) || 1) * 65535);
  }
  const idx = nv < 65536 ? new Uint16Array(ni) : new Uint32Array(ni);
  for (let i = 0; i < ni; i++) idx[i] = I.getScalar(i);
  const b64 = (a) => Buffer.from(a.buffer, a.byteOffset, a.byteLength).toString('base64');
  const r6 = (x) => +x.toFixed(6);
  const rec = { v: nv, i: ni, w: idx.BYTES_PER_ELEMENT, bb: bb.map(r6), ub: ub.map(r6), p: b64(qp), n: b64(qn), u: b64(qu), x: b64(idx), t: `assets/models/tex-${id}.webp` };
  fs.writeFileSync(path.join(outDir, `models/model-${id}.js`), `(window.TY_MODELS = window.TY_MODELS || {})[${JSON.stringify(id)}] = ${JSON.stringify(rec)};\n`);
  // texture
  const tex = prim.getMaterial().getBaseColorTexture();
  const tmp = `/tmp/tex-${id}.${tex.getMimeType().split('/')[1]}`;
  fs.writeFileSync(tmp, Buffer.from(tex.getImage()));
  execFileSync('magick', [tmp, '-resize', `${texSize}x${texSize}`, '-quality', '84', path.join(outDir, `assets/models/tex-${id}.webp`)]);
  const big = Math.max(...['p', 'n', 'u', 'x'].map((k) => Buffer.from(rec[k], 'base64').length));
  report.push({ id, trisBefore: tris0, tris: ni / 3, verts: nv, jsKB: +(fs.statSync(path.join(outDir, `models/model-${id}.js`)).size / 1024).toFixed(1), largestBase64DecodedKB: +(big / 1024).toFixed(1), texKB: +(fs.statSync(path.join(outDir, `assets/models/tex-${id}.webp`)).size / 1024).toFixed(1) });
}
console.log(JSON.stringify(report, null, 1));
