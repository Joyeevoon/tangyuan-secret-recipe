import * as THREE from 'three';

// Shared vertex deformation: press dent + volume bulge + release ripple + jelly squash + idle breathing.
// All values live in the tangyuan's local space (origin = bottom centre, +Y up, +Z faces the viewer).
const VERT_HEAD = /* glsl */`
uniform vec3 uPress; uniform vec3 uPressN; uniform float uAmt; uniform float uRad;
uniform float uRip; uniform float uRipT; uniform vec3 uRipP;
uniform float uTime; uniform float uSeed; uniform vec2 uSquash; uniform float uOver; uniform float uH;
varying vec3 vLocalPos; varying vec3 vLocalNrm;
`;
const VERT_DEFORM = /* glsl */`
vec3 dfP = position;
vec3 objectNormal = vec3( normal );
vLocalPos = position; vLocalNrm = normal;
{
  // overcooked: slumps and spreads
  float ov = uOver;
  dfP.y *= 1.0 - 0.16 * ov; dfP.xz *= 1.0 + 0.10 * ov;
  // jelly squash (landing / bob), x = amount, y = side wobble
  float s = uSquash.x;
  dfP.y *= 1.0 - s; dfP.xz *= 1.0 + 0.55 * s;
  dfP.x += uSquash.y * dfP.y / max(uH, 0.001) * 0.12;
  // idle breathing
  dfP *= 1.0 + 0.012 * sin(uTime * 1.7 + uSeed + dfP.x * 9.0 + dfP.y * 7.0);
  // press dent
  vec3 d = dfP - uPress;
  float R2 = uRad * uRad;
  float f = exp(-dot(d, d) / R2);
  float a = uAmt;
  float k = a * 0.62 * uRad;
  dfP -= uPressN * k * f;
  // volume pushed out around the finger + overall flattening along the press axis
  vec3 c = vec3(0.0, uH * 0.5, 0.0);
  vec3 rel = dfP - c;
  vec3 radial = rel - dot(rel, uPressN) * uPressN;
  dfP += radial * a * (0.20 + 0.14 * exp(-dot(d, d) / (4.0 * R2)) * (1.0 - f));
  dfP -= uPressN * dot(rel, uPressN) * a * 0.10;
  // keep the base on the surface it rests on
  dfP.y = max(dfP.y, min(position.y, 0.0));
  // normal follows the dent
  vec3 g = -2.0 * d / R2 * f;
  vec3 gp = g - dot(g, uPressN) * uPressN;
  objectNormal = normalize(objectNormal + k * gp * 1.4);
  // ripple after release
  vec3 dr = dfP - uRipP; float rr = length(dr);
  float w = sin(rr * 30.0 - uRipT * 17.0) * exp(-uRipT * 2.4) * exp(-rr * 3.2);
  dfP += normalize(rel + vec3(1e-4)) * uRip * 0.035 * w;
}
`;
const FRAG_HEAD = /* glsl */`
uniform float uCook; uniform float uOver; uniform float uGlow;
uniform sampler2D uDecal; uniform float uHasDecal; uniform vec4 uDecalRect; uniform vec3 uSkin;
varying vec3 vLocalPos; varying vec3 vLocalNrm;
`;
const FRAG_COLOR = /* glsl */`
#include <map_fragment>
if (uHasDecal > 0.5) {
  diffuseColor.rgb = uSkin;
  vec2 duv = (vLocalPos.xy - uDecalRect.xy) / uDecalRect.zw + 0.5;
  float inside = step(0.0, duv.x) * step(duv.x, 1.0) * step(0.0, duv.y) * step(duv.y, 1.0);
  vec4 dc = texture2D(uDecal, duv);
  float front = smoothstep(0.05, 0.45, vLocalNrm.z);
  diffuseColor.rgb = mix(diffuseColor.rgb, dc.rgb, dc.a * inside * front);
}
// raw dough is dusted with flour; overcooked turns pale and waterlogged
float raw = 1.0 - clamp(uCook, 0.0, 1.0);
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.95, 0.94, 0.91), raw * 0.30);
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.98, 0.96, 0.94), uOver * 0.38);
`;
const FRAG_RIM = /* glsl */`
{
  vec3 V = normalize(vViewPosition);
  float rim = pow(1.0 - saturate(abs(dot(V, normal))), 2.6);
  float cooked = clamp(uCook, 0.0, 1.0);
  // wet translucent rice skin: warm subsurface rim + soft inner glow
  outgoingLight += vec3(1.0, 0.92, 0.88) * rim * (0.10 + 0.32 * cooked);
  outgoingLight += diffuseColor.rgb * 0.06 * cooked;
  outgoingLight += vec3(1.0, 0.85, 0.6) * uGlow * (0.15 + rim * 0.5);
}
#include <opaque_fragment>
`;

export function makeClayUniforms(seed = Math.random() * 10) {
  return {
    uPress: { value: new THREE.Vector3(0, 0.3, 0.2) },
    uPressN: { value: new THREE.Vector3(0, 0, 1) },
    uAmt: { value: 0 },
    uRad: { value: 0.16 },
    uRip: { value: 0 },
    uRipT: { value: 10 },
    uRipP: { value: new THREE.Vector3() },
    uTime: { value: 0 },
    uSeed: { value: seed },
    uSquash: { value: new THREE.Vector2(0, 0) },
    uOver: { value: 0 },
    uH: { value: 0.45 },
    uCook: { value: 0 },
    uGlow: { value: 0 },
    uDecal: { value: null },
    uHasDecal: { value: 0 },
    uDecalRect: { value: new THREE.Vector4(0, 0.2, 0.4, 0.4) },
    uSkin: { value: new THREE.Color('#f7f3ec') },
  };
}

export function patchClayMaterial(mat, uniforms, key = 'clay') {
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = VERT_HEAD + shader.vertexShader
      .replace('#include <beginnormal_vertex>', VERT_DEFORM)
      .replace('#include <begin_vertex>', 'vec3 transformed = dfP;');
    shader.fragmentShader = FRAG_HEAD + shader.fragmentShader
      .replace('#include <map_fragment>', FRAG_COLOR)
      .replace('#include <opaque_fragment>', FRAG_RIM);
  };
  mat.customProgramCacheKey = () => key;
  return mat;
}

// Toppings sitting on a tangyuan share its deformation (dent, squash, ripple) but keep their own colour.
export function patchDeformOnly(mat, uniforms, key = 'deform') {
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = VERT_HEAD + shader.vertexShader
      .replace('#include <beginnormal_vertex>', VERT_DEFORM)
      .replace('#include <begin_vertex>', 'vec3 transformed = dfP;');
  };
  mat.customProgramCacheKey = () => key;
  return mat;
}

// Spring helper for press amount — stiffness 220, damping 18 lets it overshoot into a "puff".
export class Spring {
  constructor(k = 220, c = 18) { this.k = k; this.c = c; this.x = 0; this.v = 0; this.target = 0; }
  step(dt) {
    const a = -this.k * (this.x - this.target) - this.c * this.v;
    this.v += a * dt; this.x += this.v * dt;
    return this.x;
  }
}

// Mochi body for user-uploaded art: a soft squashed sphere with a flat seat.
export function makeMochiGeometry(D = 0.5) {
  const r = D / 2;
  const g = new THREE.SphereGeometry(r, 72, 54);
  const p = g.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    let y = v.y * 0.86;
    const seat = -r * 0.68;
    if (y < seat) { const t = (seat - y) / (r * 0.86 + seat); y = seat - (seat - y) * 0.25; v.x *= 1 + t * 0.06; v.z *= 1 + t * 0.06; }
    // a slightly fuller belly, like hand-rolled dough
    const bulge = 1 + 0.05 * Math.exp(-((y + r * 0.2) ** 2) / (r * r * 0.25));
    p.setXYZ(i, v.x * bulge, y, v.z * bulge);
  }
  g.computeBoundingBox();
  g.translate(0, -g.boundingBox.min.y, 0);
  g.computeVertexNormals();
  g.computeBoundingBox(); g.computeBoundingSphere();
  return g;
}
