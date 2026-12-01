// Mini-tool build: no GLB and no fetch. Each tangyuan is a packaged script (quantised geometry) plus a webp texture.
import * as THREE from 'three';

function loadScript(src) {
  return new Promise((res, rej) => {
    const s = document.createElement('script');
    s.src = src; s.async = true;
    s.onload = () => res(); s.onerror = () => rej(new Error('script ' + src));
    document.head.appendChild(s);
  });
}
function decode(b64, Type) {
  const bin = atob(b64), u8 = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
  return new Type(u8.buffer);
}
export function loadModel(def, base, D, onProgress) {
  const id = def.id;
  return loadScript('./models/model-' + id + '.js').then(() => {
    const r = window.TY_MODELS && window.TY_MODELS[id];
    if (!r) throw new Error('model data missing: ' + id);
    const qp = decode(r.p, Uint16Array), qn = decode(r.n, Int8Array), qu = decode(r.u, Uint16Array);
    const idx = decode(r.x, r.w === 2 ? Uint16Array : Uint32Array);
    const pos = new Float32Array(r.v * 3), nor = new Float32Array(r.v * 3), uv = new Float32Array(r.v * 2);
    const bb = r.bb, ub = r.ub;
    for (let i = 0; i < r.v; i++) {
      for (let k = 0; k < 3; k++) {
        pos[i * 3 + k] = bb[k] + (qp[i * 3 + k] / 65535) * (bb[k + 3] - bb[k]);
        nor[i * 3 + k] = Math.max(-1, qn[i * 3 + k] / 127);
      }
      for (let k = 0; k < 2; k++) uv[i * 2 + k] = ub[k] + (qu[i * 2 + k] / 65535) * (ub[k + 2] - ub[k]);
    }
    delete window.TY_MODELS[id];
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    // same normalisation as the GLB path: centred, sitting on y = 0, D wide
    g.computeBoundingBox();
    const b = g.boundingBox, c = new THREE.Vector3(); b.getCenter(c);
    g.translate(-c.x, -b.min.y, -c.z);
    const s = D / Math.max(b.max.x - b.min.x, b.max.z - b.min.z);
    g.scale(s, s, s);
    g.computeBoundingBox(); g.computeBoundingSphere();
    if (onProgress) onProgress(0.6);
    return new Promise((res) => {
      new THREE.TextureLoader().load('./' + r.t, (tex) => {
        tex.flipY = false; tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
        res({ geo: g, map: tex, h: g.boundingBox.max.y });
      }, undefined, () => res({ geo: g, map: null, h: g.boundingBox.max.y }));
    });
  });
}
