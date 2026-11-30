import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { makeClayUniforms, patchClayMaterial, patchDeformOnly, Spring, makeMochiGeometry } from './clay.js';
import { createShop, EXTRAS, TANG_DAY } from './shop.js';
import { CutoutEditor } from './cutout.js';
import { Sfx } from './sfx.js';
import { TARGET } from './target.js';
import { loadModel } from './models.js';
import { store } from './store.js';
import { createHooks } from './hooks.js';

const A = 'assets/runtime/';
const BUILTIN = [
  { id: 'pom', name: '帕姆列车长', glb: 'model-tangyuan-pom-conductor-clay-1k.glb', thumb: 'thumb-tangyuan-pom-conductor-clay-tray-320.webp' },
  { id: 'queen-cry', name: '哭哭阿哈', glb: 'model-tangyuan-queen-crying-clay-1k.glb', thumb: 'thumb-tangyuan-queen-crying-clay-tray-320.webp' },
  { id: 'queen-rose', name: '玫瑰阿哈', glb: 'model-tangyuan-queen-rose-clay-1k.glb', thumb: 'thumb-tangyuan-queen-rose-clay-tray-320.webp' },
  { id: 'beret', name: '贝雷帽啊哈', glb: 'model-tangyuan-beret-girl-clay-1k.glb', thumb: 'thumb-tangyuan-beret-girl-clay-tray-320.webp' },
  { id: 'aha', name: '阿哈', glb: 'model-tangyuan-aha-veil-clay-1k.glb', thumb: 'thumb-tangyuan-aha-veil-clay-tray-320.webp' },
  { id: 'soda', name: '砂金', glb: 'model-tangyuan-soda-boy-clay-1k.glb', thumb: 'thumb-tangyuan-soda-boy-clay-tray-320.webp' },
  { id: 'starry', name: '星空啊哈', glb: 'model-tangyuan-starry-deity-clay-1k.glb', thumb: 'thumb-tangyuan-starry-deity-clay-tray-320.webp' },
];
const D = 0.7;                 // tangyuan diameter in the pot
const BS = 0.85;              // serving bowl scale
const IN_BOWL = 0.72;          // tangyuan scale inside the bowl
const ON_PLATE = 0.5;         // tangyuan scale on a spare plate
const BOWL_CAP = 4, BOWL_N = 1, PLATE_N = 3, PLATE_CAP = 2, PLATE_R = 0.53;
const MAX_POT = 7;
const SAUCE_COLOR = { strawberry: 0xd23048, choco: 0x3a1c10, matcha: 0x6f9a4a };
const STOVE_H = 0.32, POT_Y = 0.44, POT_H = 0.95, POT_R_IN = 1.29, POT_R_OUT = 1.36;
const WATER_Y = POT_Y + 0.8, FLOOR_Y = POT_Y + 0.08;
const SOUP_Y = 0.66, SOUP_R = 0.97;

const $ = (id) => document.getElementById(id);
const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const sfx = new Sfx();

// ---------------------------------------------------------------- renderer
const canvas = $('scene');
if (TARGET === 'xhs') {
  // no 3D on this device: say so instead of leaving a blank page
  const probe = document.createElement('canvas');
  if (!(probe.getContext('webgl2') || probe.getContext('webgl') || probe.getContext('experimental-webgl'))) {
    $('loading').innerHTML = '<div class="loading-heart"></div><p>这台设备暂时打不开 3D 画面</p><p class="muted">换一台手机，或更新小红书 App 后再试试</p>';
    throw new Error('WebGL unavailable');
  }
}
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
const DPR_CAP = TARGET === 'xhs' ? 1.5 : 2;
const pickDPR = () => (TARGET === 'xhs' ? Math.min(window.devicePixelRatio || 1, DPR_CAP, Math.sqrt(2e6 / Math.max(1, innerWidth * innerHeight))) : Math.min(window.devicePixelRatio || 1, DPR_CAP));
renderer.setPixelRatio(pickDPR());
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 80);
const pmrem = new THREE.PMREMGenerator(renderer);
const room = new RoomEnvironment();
if (!('environmentIntensity' in scene)) {
  // older three: no environment intensity, so dim the studio lights themselves
  room.traverse((o) => { if (o.isLight) o.intensity *= 0.55; if (o.material && o.material.isMeshBasicMaterial) o.material.color.multiplyScalar(0.55); });
}
scene.environment = pmrem.fromScene(room, 0.04).texture;
scene.environmentIntensity = 0.55;

scene.add(new THREE.HemisphereLight(0xfff4ea, 0x3a1a1d, 0.7));
const key = new THREE.DirectionalLight(0xfff0e0, 2.3);
key.position.set(3.5, 9, 5); key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
Object.assign(key.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 1, far: 25 });
key.shadow.bias = -0.0006; key.shadow.radius = 4;
scene.add(key);
const fill = new THREE.DirectionalLight(0xdfe6ff, 0.5); fill.position.set(-6, 3, -1); scene.add(fill);
const rimL = new THREE.DirectionalLight(0xffd6dc, 0.9); rimL.position.set(0, 4, -7); scene.add(rimL);
const shadowPlane = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.ShadowMaterial({ opacity: 0.2 }));
shadowPlane.rotation.x = -Math.PI / 2; shadowPlane.receiveShadow = true; scene.add(shadowPlane);

// ---------------------------------------------------------------- small VFX textures (particles only)
function spriteTex(draw, s = 128) {
  const c = document.createElement('canvas'); c.width = c.height = s;
  draw(c.getContext('2d'), s);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const softTex = spriteTex((g, s) => { const r = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.4, 'rgba(255,255,255,.45)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, s, s); });
const flameTex = spriteTex((g, s) => {
  const r = g.createRadialGradient(s / 2, s * 0.72, 2, s / 2, s * 0.6, s * 0.5);
  r.addColorStop(0, 'rgba(190,225,255,1)'); r.addColorStop(0.35, 'rgba(70,120,255,.9)'); r.addColorStop(0.7, 'rgba(255,140,60,.55)'); r.addColorStop(1, 'rgba(255,90,40,0)');
  g.fillStyle = r; g.beginPath(); g.moveTo(s / 2, 0); g.bezierCurveTo(s * 0.9, s * 0.45, s * 0.85, s, s / 2, s); g.bezierCurveTo(s * 0.15, s, s * 0.1, s * 0.45, s / 2, 0); g.fill();
});
const starTex = spriteTex((g, s) => {
  g.translate(s / 2, s / 2); g.fillStyle = '#fff6d8'; g.shadowColor = '#ffd27a'; g.shadowBlur = 14; g.beginPath();
  for (let i = 0; i < 8; i++) { const r = i % 2 ? s * 0.1 : s * 0.42; const a = i * Math.PI / 4; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
  g.fill();
});
const heartTex = spriteTex((g, s) => {
  g.translate(s / 2, s / 2 + 6); g.scale(s / 110, s / 110); g.fillStyle = '#c21d2a'; g.strokeStyle = '#fff'; g.lineWidth = 6;
  g.beginPath(); g.moveTo(0, 38); g.bezierCurveTo(-60, -2, -34, -52, 0, -22); g.bezierCurveTo(34, -52, 60, -2, 0, 38); g.fill(); g.stroke();
});

// ---------------------------------------------------------------- stove + pot
const stove = new THREE.Group(); scene.add(stove);
const phys = (o) => new THREE.MeshPhysicalMaterial(o);
const gold = phys({ color: 0xc9a86a, metalness: 1, roughness: 0.28 });
{
  const body = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.62, STOVE_H, 72), phys({ color: 0x221316, roughness: 0.45, clearcoat: 0.8, clearcoatRoughness: 0.2 }));
  body.position.y = STOVE_H / 2; body.castShadow = true; stove.add(body);
  const trim = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.025, 10, 96), gold); trim.rotation.x = Math.PI / 2; trim.position.y = STOVE_H; stove.add(trim);
  const burner = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.04, 48), phys({ color: 0x3a3436, metalness: 0.8, roughness: 0.4 }));
  burner.position.y = STOVE_H + 0.02; stove.add(burner);
  for (let i = 0; i < 4; i++) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.1, 0.07), phys({ color: 0x141012, metalness: 0.6, roughness: 0.5 }));
    const a = i * Math.PI / 2 + Math.PI / 4; p.position.set(Math.cos(a) * 1.15, STOVE_H + 0.06, Math.sin(a) * 1.15); p.rotation.y = -a; stove.add(p);
  }
}
const knob = new THREE.Group();
{
  const k = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.15, 0.12, 32), gold); k.rotation.x = Math.PI / 2; knob.add(k);
  const mark = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.17, 0.03), phys({ color: 0xa3161f })); mark.position.z = 0.07; knob.add(mark);
  knob.position.set(0, STOVE_H * 0.5, 1.6); knob.userData.knob = true; k.userData.knob = true; mark.userData.knob = true;
  stove.add(knob);
}
const pot = new THREE.Group(); pot.position.y = POT_Y; stove.add(pot);
{
  const outerPts = [[0, 0], [1.18, 0], [1.3, 0.05], [1.36, 0.18], [1.36, 0.86], [1.37, POT_H]].map(([x, y]) => new THREE.Vector2(x, y));
  const outer = new THREE.Mesh(new THREE.LatheGeometry(outerPts, 96), phys({ color: 0x8e1520, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.08, side: THREE.DoubleSide }));
  outer.castShadow = true; pot.add(outer);
  const innerPts = [[1.29, POT_H], [1.29, 0.18], [1.21, 0.08], [0, 0.08]].map(([x, y]) => new THREE.Vector2(x, y));
  pot.add(new THREE.Mesh(new THREE.LatheGeometry(innerPts, 96), phys({ color: 0xf1ebe1, roughness: 0.25, clearcoat: 1, side: THREE.DoubleSide })));
  const rim = new THREE.Mesh(new THREE.TorusGeometry(1.33, 0.045, 14, 120), gold); rim.rotation.x = Math.PI / 2; rim.position.y = POT_H; pot.add(rim);
  for (const s of [1, -1]) {
    const h = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.045, 12, 28, Math.PI), gold);
    h.position.set(s * 1.38, 0.74, 0); h.rotation.set(Math.PI / 2, 0, s > 0 ? -Math.PI / 2 : Math.PI / 2); h.castShadow = true; pot.add(h);
  }
}
// flames
const flames = [];
for (let i = 0; i < 30; i++) {
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: flameTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 }));
  const a = i / 30 * Math.PI * 2; sp.userData = { a, ph: Math.random() * 6 };
  sp.position.set(Math.cos(a) * 0.9, STOVE_H + 0.08, Math.sin(a) * 0.9); stove.add(sp); flames.push(sp);
}
const flameLight = new THREE.PointLight(0xff8a3c, 0, 3, 2); flameLight.position.set(0, STOVE_H + 0.1, 0.9); stove.add(flameLight);

// water
const ripples = Array.from({ length: 10 }, () => new THREE.Vector4(0, 0, -100, 0));
let ripIdx = 0;
function addRipple(arr, x, z, amp, t) { const r = arr === ripples ? ripples[ripIdx++ % ripples.length] : arr.list[arr.i++ % arr.list.length]; r.set(x, z, t, amp); }
const waterU = { uTime: { value: 0 }, uBoil: { value: 0 }, uFoam: { value: 0 }, uRip: { value: ripples }, uR: { value: POT_R_IN } };
const waterMat = new THREE.ShaderMaterial({
  uniforms: waterU, transparent: true, depthWrite: false,
  vertexShader: /* glsl */`
    uniform float uTime, uBoil; uniform vec4 uRip[10];
    varying vec3 vW; varying vec2 vP;
    void main(){
      vec3 p = position; vP = p.xy;
      float h = 0.0;
      h += uBoil * 0.018 * sin(p.x*7.0 + uTime*5.3) * sin(p.y*6.0 - uTime*4.1);
      h += uBoil * 0.01 * sin(length(p.xy)*14.0 - uTime*9.0);
      for(int i=0;i<10;i++){ vec4 r = uRip[i]; float age = uTime - r.z; if(age<0.0||age>3.0) continue;
        float d = length(p.xy - r.xy); h += r.w * sin(d*24.0 - age*11.0) * exp(-age*2.2) * exp(-d*2.5) * smoothstep(age*1.2+0.05, age*1.2-0.25, d); }
      h *= smoothstep(1.29, 1.1, length(p.xy));
      p.z += h;
      vec4 w = modelMatrix * vec4(p,1.0); vW = w.xyz;
      gl_Position = projectionMatrix * viewMatrix * w;
    }`,
  fragmentShader: /* glsl */`
    uniform float uTime, uBoil, uFoam, uR; varying vec3 vW; varying vec2 vP;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
    float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
      return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
    void main(){
      vec3 n = normalize(cross(dFdx(vW), dFdy(vW)));
      vec3 V = normalize(cameraPosition - vW);
      vec3 L = normalize(vec3(0.4, 1.0, 0.5));
      float spec = pow(max(dot(reflect(-L, n), V), 0.0), 60.0);
      float fres = pow(1.0 - max(dot(n, V), 0.0), 3.0);
      float r = length(vP);
      // clear water: almost no body colour, only a faint cool tint, edge fresnel and highlights
      vec3 col = mix(vec3(0.82,0.9,0.95), vec3(1.0), fres);
      float a = 0.035 + 0.03*uBoil + fres*0.22;
      // caustic-like shimmer so the surface still reads as water
      float sh = noise(vP*6.0 + vec2(uTime*0.8, uTime*0.5)) * noise(vP*9.0 - uTime*0.7);
      col += smoothstep(0.35, 0.6, sh) * 0.25; a += smoothstep(0.35, 0.6, sh) * 0.06;
      // foam: drifting froth growing in from the wall
      float fn = noise(vP*9.0 + vec2(uTime*0.6, -uTime*0.4)) * 0.6 + noise(vP*23.0 - uTime*0.9) * 0.4;
      float fo = smoothstep(0.3, 1.0, uFoam);
      float froth = smoothstep(0.62, 0.8, fn*0.9 + fo*0.45 + smoothstep(uR-0.6*fo-0.05, uR, r)*fo*0.6) * fo;
      col = mix(col, vec3(1.0), froth); a = mix(a, 0.95, froth);
      // a few boiling sparkle flecks
      float fl = step(0.985, noise(vP*40.0 + uTime*2.0)) * uBoil;
      col += spec*0.9 + fl*0.4; a += spec*0.6 + fl*0.2;
      gl_FragColor = vec4(col, clamp(a,0.0,1.0));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
});
if (TARGET === 'xhs') waterMat.extensions.derivatives = true;
const water = new THREE.Mesh(new THREE.RingGeometry(0.001, POT_R_IN, 120, 26), waterMat);
water.rotation.x = -Math.PI / 2; water.position.y = WATER_Y - POT_Y; water.renderOrder = 5; pot.add(water);

// bubbles rising + surface domes
const BUB = 90;
const bubbles = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.05, transparent: true, opacity: 0.55, clearcoat: 1 }), BUB);
bubbles.renderOrder = 4; pot.add(bubbles);
const bubState = Array.from({ length: BUB }, () => ({ live: false, x: 0, z: 0, y: 0, v: 0, s: 0 }));
const DOME = 40;
const domes = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.02, transparent: true, opacity: 0.5, clearcoat: 1, side: THREE.DoubleSide }), DOME);
domes.renderOrder = 6; pot.add(domes);
const domeState = Array.from({ length: DOME }, () => ({ live: false, x: 0, z: 0, t: 0, life: 0, s: 0 }));
// steam
const steam = [];
for (let i = 0; i < 34; i++) {
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex, transparent: true, depthWrite: false, opacity: 0 }));
  sp.userData = { t: Math.random(), x: rand(-1, 1), z: rand(-1, 1), sp: rand(0.12, 0.25) }; pot.add(sp); steam.push(sp);
}

// ---------------------------------------------------------------- the serving bowl
const bandTex = new THREE.TextureLoader().load(A + 'texture-bowl-band-crimson-gold-hearts-2048.webp');
bandTex.colorSpace = THREE.SRGBColorSpace; bandTex.wrapS = THREE.RepeatWrapping; bandTex.repeat.set(2, 1); bandTex.anisotropy = 8;
const bowlGeo = {
  foot: new THREE.CylinderGeometry(0.5, 0.52, 0.08, 48, 1, true),
  outer: new THREE.LatheGeometry([[0.5, 0.13], [0.6, 0.17], [0.78, 0.27], [0.93, 0.42], [1.02, 0.6], [1.06, 0.8], [1.07, 0.93]].map(([x, y]) => new THREE.Vector2(x, y)), 96),
  inner: new THREE.LatheGeometry([[1.045, 0.93], [1.025, 0.8], [0.975, 0.6], [0.85, 0.42], [0.62, 0.27], [0.3, 0.21], [0, 0.2]].map(([x, y]) => new THREE.Vector2(x, y)), 96),
  rim: new THREE.TorusGeometry(1.058, 0.03, 10, 120),
  soup: new THREE.RingGeometry(0.001, SOUP_R + 0.01, 72, 12),
  glow: new THREE.TorusGeometry(1.22, 0.035, 8, 96),
};
const bowlMat = {
  outer: phys({ map: bandTex, roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.05, side: THREE.DoubleSide }),
  inner: phys({ color: 0xfbf8f2, roughness: 0.12, clearcoat: 1, side: THREE.DoubleSide }),
};
const BOWLS = [];
function makeBowl(idx) {
  const b = { idx, kind: 'bowl', tangs: [], sauce: null, topping: null };
  b.group = new THREE.Group(); b.group.scale.setScalar(BS); scene.add(b.group);
  b.soupRip = { list: Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, -100, 0)), i: 0 };
  b.soupU = { uTime: { value: 0 }, uRip: { value: b.soupRip.list }, uOsm: { value: 0 } };
  const foot = new THREE.Mesh(bowlGeo.foot, gold); foot.position.y = 0.095; b.group.add(foot);
  const outer = new THREE.Mesh(bowlGeo.outer, bowlMat.outer); outer.castShadow = true; b.group.add(outer);
  const inner = new THREE.Mesh(bowlGeo.inner, bowlMat.inner); b.group.add(inner);
  const rim = new THREE.Mesh(bowlGeo.rim, gold); rim.rotation.x = Math.PI / 2; rim.position.y = 0.935; b.group.add(rim);
  const soupMat = new THREE.ShaderMaterial({
    uniforms: b.soupU, transparent: true, depthWrite: false,
    vertexShader: /* glsl */`
      uniform float uTime; uniform vec4 uRip[6]; varying vec3 vW; varying vec2 vP;
      void main(){ vec3 p = position; vP = p.xy; float h = 0.004*sin(p.x*5.0+uTime*1.3)*sin(p.y*4.0-uTime);
        for(int i=0;i<6;i++){ vec4 r=uRip[i]; float age=uTime-r.z; if(age<0.0||age>3.0) continue; float d=length(p.xy-r.xy);
          h += r.w*sin(d*26.0-age*10.0)*exp(-age*2.4)*exp(-d*2.6)*smoothstep(age*1.1+0.05, age*1.1-0.25, d); }
        p.z += h * smoothstep(1.0, 0.85, length(p.xy));
        vec4 w = modelMatrix*vec4(p,1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader: /* glsl */`
      uniform float uTime; uniform float uOsm; varying vec3 vW; varying vec2 vP;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
      void main(){ vec3 n = normalize(cross(dFdx(vW), dFdy(vW))); vec3 V = normalize(cameraPosition - vW);
        float fres = pow(1.0-max(dot(n,V),0.0), 3.0);
        float spec = pow(max(dot(reflect(-normalize(vec3(0.4,1.0,0.5)), n), V), 0.0), 80.0);
        vec3 col = mix(vec3(0.93,0.70,0.46), vec3(1.0,0.92,0.84), fres);
        // osmanthus flakes drifting on the syrup
        vec2 g = vP*13.0 + vec2(sin(uTime*0.2), cos(uTime*0.17))*0.6; vec2 id = floor(g); vec2 f = fract(g)-0.5;
        float hsh = hash(id); vec2 o = vec2(hash(id+3.1), hash(id+7.7))-0.5;
        float flake = uOsm * step(0.7, hsh) * smoothstep(0.17, 0.09, length(f - o*0.5));
        col = mix(col, vec3(0.98,0.62,0.08), flake);
        float a = 0.34 + fres*0.25 + flake*0.5;
        gl_FragColor = vec4(col + spec*0.8, clamp(a + spec*0.4, 0.0, 1.0));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  if (TARGET === 'xhs') soupMat.extensions.derivatives = true;
  const soup = new THREE.Mesh(bowlGeo.soup, soupMat);
  soup.rotation.x = -Math.PI / 2; soup.position.y = SOUP_Y; soup.renderOrder = 5; b.group.add(soup);
  // the selected bowl glows on the table
  b.glow = new THREE.Mesh(bowlGeo.glow, new THREE.MeshBasicMaterial({ color: 0xffc95a, transparent: true, opacity: 0, depthWrite: false }));
  b.glow.rotation.x = Math.PI / 2; b.glow.position.y = 0.02; b.group.add(b.glow);
  for (const m of [outer, inner, rim, soup, foot]) m.userData.bowl = b;
  BOWLS.push(b);
  return b;
}
for (let i = 0; i < BOWL_N; i++) makeBowl(i);
let activeBowl = 0;
const BOWL = BOWLS[0];

// ---------------------------------------------------------------- spare plates: keep cooked tangyuan without overcooking them
const PLATES = [];
{
  const geo = new THREE.LatheGeometry([[0, 0.012], [0.34, 0.012], [0.4, 0.026], [0.48, 0.064], [PLATE_R, 0.078], [PLATE_R - 0.012, 0.084], [0.47, 0.074], [0.39, 0.042], [0, 0.038]].map(([x, y]) => new THREE.Vector2(x, y)), 64);
  const mat = phys({ color: 0xf7f2ea, roughness: 0.15, clearcoat: 1, side: THREE.DoubleSide });
  const band = new THREE.TorusGeometry(0.45, 0.024, 8, 64), rimG = new THREE.TorusGeometry(PLATE_R - 0.004, 0.016, 6, 64);
  const red = phys({ color: 0xa3161f, roughness: 0.3, clearcoat: 1 });
  const glowG = new THREE.TorusGeometry(PLATE_R + 0.08, 0.03, 8, 64);
  for (let i = 0; i < PLATE_N; i++) {
    const h = { idx: i, kind: 'plate', tangs: [], group: new THREE.Group() };
    const body = new THREE.Mesh(geo, mat); body.receiveShadow = true; body.castShadow = true; h.group.add(body);
    const bd = new THREE.Mesh(band, red); bd.rotation.x = Math.PI / 2; bd.position.y = 0.062; bd.scale.z = 0.35; h.group.add(bd);
    const rm = new THREE.Mesh(rimG, gold); rm.rotation.x = Math.PI / 2; rm.position.y = 0.076; h.group.add(rm);
    h.glow = new THREE.Mesh(glowG, new THREE.MeshBasicMaterial({ color: 0xff5a6a, transparent: true, opacity: 0, depthWrite: false }));
    h.glow.rotation.x = Math.PI / 2; h.glow.position.y = 0.01; h.group.add(h.glow);
    for (const m of [body, bd, rm]) m.userData.plate = h;
    h.group.visible = false; scene.add(h.group); PLATES.push(h);
  }
}
const openPlates = () => PLATES.filter((h) => h.group.visible);

// ---------------------------------------------------------------- trash bin
const bin = new THREE.Group(); scene.add(bin);
const BIN_R = 0.5, BIN_H = 0.95;
const binLid = new THREE.Group();
{
  const body = new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [0.4, 0], [0.42, 0.04], [0.47, BIN_H - 0.05], [0.5, BIN_H]].map(([x, y]) => new THREE.Vector2(x, y)), 64),
    phys({ color: 0xf3ece1, roughness: 0.3, clearcoat: 1, side: THREE.DoubleSide }));
  body.castShadow = true; bin.add(body);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.466, 0.452, 0.16, 64, 1, true), phys({ color: 0xa3161f, roughness: 0.3, clearcoat: 1 }));
  band.position.y = BIN_H * 0.62; bin.add(band);
  for (const y of [BIN_H * 0.62 - 0.09, BIN_H * 0.62 + 0.09]) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.465 + (y - BIN_H * 0.62) * 0.05, 0.012, 6, 64), gold); r.rotation.x = Math.PI / 2; r.position.y = y; bin.add(r); }
  const inside = new THREE.Mesh(new THREE.CircleGeometry(0.47, 48), phys({ color: 0x3a2a2c, roughness: 0.8 })); inside.rotation.x = -Math.PI / 2; inside.position.y = BIN_H - 0.25; bin.add(inside);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.022, 8, 64), gold); rim.rotation.x = Math.PI / 2; rim.position.y = BIN_H; bin.add(rim);
  // lid hinged at the back edge
  const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.53, 0.53, 0.05, 64), phys({ color: 0xa3161f, roughness: 0.25, clearcoat: 1 }));
  lid.position.set(0, 0.025, 0.53); lid.castShadow = true; binLid.add(lid);
  const knobL = new THREE.Mesh(new THREE.SphereGeometry(0.07, 20, 12), gold); knobL.position.set(0, 0.08, 0.53); binLid.add(knobL);
  binLid.position.set(0, BIN_H, -0.53); bin.add(binLid);
  const pedal = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.05, 0.16), gold); pedal.position.set(0, 0.06, 0.48); bin.add(pedal);
  bin.traverse((o) => { if (o.isMesh) o.userData.bin = true; });
}
let binOpen = 0, binTarget = 0;

// ---------------------------------------------------------------- particles (splash, sparkles, hearts)
const DROPS = 80;
const drops = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.05, transparent: true, opacity: 0.75, clearcoat: 1 }), DROPS);
drops.frustumCulled = false; scene.add(drops);
const dropState = Array.from({ length: DROPS }, () => ({ live: false, p: new THREE.Vector3(), v: new THREE.Vector3(), s: 0, t: 0 }));
function splash(pos, n = 14, power = 1) {
  for (let k = 0; k < n; k++) {
    const d = dropState.find((q) => !q.live); if (!d) break;
    const a = Math.random() * Math.PI * 2, sp = rand(0.6, 1.6) * power;
    d.live = true; d.p.copy(pos); d.v.set(Math.cos(a) * sp, rand(1.6, 3.2) * power, Math.sin(a) * sp); d.s = rand(0.018, 0.04); d.t = 0;
  }
}
const sprites = [];
function burst(tex, pos, n, opt = {}) {
  for (let k = 0; k < n; k++) {
    const m = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, blending: opt.add ? THREE.AdditiveBlending : THREE.NormalBlending });
    const sp = new THREE.Sprite(m); sp.position.copy(pos);
    const s = opt.size || 0.12; sp.scale.setScalar(s);
    sp.userData = { v: new THREE.Vector3(rand(-0.5, 0.5), rand(0.6, 1.3), rand(-0.5, 0.5)).multiplyScalar(opt.speed || 1), t: 0, life: opt.life || 1, s };
    sp.renderOrder = 10; scene.add(sp); sprites.push(sp);
  }
}

// ---------------------------------------------------------------- tangyuan models
const defs = [];        // all defs, built-in + user
let userDefs = [];
const mochiGeo = makeMochiGeometry(D);

function loadBuiltin(def, onProgress) {
  def.ready = new Promise((res) => {
    loadModel(def, A, D, onProgress).then((r) => { Object.assign(def, r); def.kind = 'glb'; markTrayReady(def); res(def); }, () => {
      // model missing: fall back to a mochi with the tray art pressed on its face
      new THREE.TextureLoader().load(A + def.thumb, (t) => { t.colorSpace = THREE.SRGBColorSpace; setupDecalDef(def, t, '#f7f3ec'); markTrayReady(def); res(def); }, undefined, () => { setupDecalDef(def, null, '#f7f3ec'); markTrayReady(def); res(def); });
    });
  });
  return def.ready;
}
function setupDecalDef(def, tex, skin) {
  def.kind = 'decal'; def.geo = mochiGeo; def.h = mochiGeo.boundingBox.max.y; def.decal = tex; def.skin = skin;
  let aspect = 1;
  if (tex && tex.image) aspect = tex.image.width / tex.image.height;
  const maxW = D * 0.86, maxH = def.h * 0.92;
  let w = maxW, h = w / aspect; if (h > maxH) { h = maxH; w = h * aspect; }
  def.rect = new THREE.Vector4(0, def.h * 0.5, w, h);
}

class Tang {
  constructor(def) {
    this.def = def; this.u = makeClayUniforms();
    this.u.uH.value = def.h;
    let mat;
    if (def.kind === 'glb') {
      mat = new THREE.MeshPhysicalMaterial({ map: def.map, roughness: 0.6, clearcoat: 0.2, clearcoatRoughness: 0.1, sheen: 0.5, sheenColor: new THREE.Color(0xffffff), sheenRoughness: 0.45 });
      patchClayMaterial(mat, this.u, 'clay-glb');
    } else {
      mat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.6, clearcoat: 0.2, clearcoatRoughness: 0.1, sheen: 0.5, sheenColor: new THREE.Color(0xffffff), sheenRoughness: 0.45 });
      this.u.uHasDecal.value = 1; this.u.uDecal.value = def.decal; this.u.uDecalRect.value.copy(def.rect); this.u.uSkin.value.set(def.skin);
      if (!def.decal) this.u.uHasDecal.value = 1, this.u.uDecalRect.value.set(9, 9, 0.01, 0.01);
      patchClayMaterial(mat, this.u, 'clay-decal');
    }
    this.mat = mat;
    this.mesh = new THREE.Mesh(def.geo, mat); this.mesh.castShadow = true; this.mesh.userData.tang = this;
    this.group = new THREE.Group(); this.group.add(this.mesh); scene.add(this.group);
    this.state = 'fly'; this.cook = 0; this.cold = 0; this.float = 0;
    this.pos = new THREE.Vector2(); this.vel = new THREE.Vector2();
    this.press = new Spring(220, 18); this.squash = new Spring(150, 7);
    this.spin = rand(-0.4, 0.4); this.face = rand(-0.5, 0.5);
    this.flight = null; this.events = {}; this.label = null; this.slot = -1; this.grade = null;
  }
  impulse(v) { this.squash.v += v; }
  clearToppings() {
    for (const k of ['sauceMesh', 'topMesh']) if (this[k]) { this.group.remove(this[k]); this[k].geometry.dispose(); this[k].material.dispose(); this[k] = null; }
  }
  dispose() { this.clearToppings(); scene.remove(this.group); this.mat.dispose(); if (this.label) this.label.remove(); }
}

// ---------------------------------------------------------------- game state
const G = {
  heat: 0, temp: 25, foam: 0, boil: 0, heatVis: 0, mode: 'kitchen',
  pot: [], bowl: [], flying: [], leaving: [], coldCount: 0, coldCD: 0, warned: false, ready: false,
  sauce: null, topping: null, shopPaused: true, makerOpen: false,
  unlock: { day: 1, tangs: new Set(['pom', 'soda', 'aha']), extras: new Set(), foam: false },
};
let shop = null;
let hooks = null;
const HEAT_NAMES = ['开火', '小火', '大火'];

function setHeat(h) {
  G.heat = h;
  const b = $('btnFire'); b.classList.toggle('lv1', h === 1); b.classList.toggle('lv2', h === 2);
  $('fireLabel').textContent = h === 0 ? '开火' : h === 1 ? (hooks && !hooks.canBigFire() ? '小火' : '小火 · 点→大火') : '大火 · 点→小火';
  if (h > 0) sfx.whoosh();
  knob.rotation.z = -h * 1.1;
  updateTip(true);
}
function cycleHeat() {
  if (G.heat === 0) return setHeat(1);
  if (G.heat === 1) { if (hooks && !hooks.canBigFire()) { hooks.bigFireDenied(); return; } return setHeat(2); }
  setHeat(1);
}

function addCold() {
  if (G.coldCD > 0) return;
  G.coldCD = 1.2;
  G.temp = Math.max(62, G.temp - 18);
  G.foam = Math.max(0, G.foam - 0.85);
  G.coldCount++;
  G.pot.forEach((t) => { if (t.cook > 0.25) t.cold++; });
  const wp = pot.localToWorld(new THREE.Vector3(rand(-0.4, 0.4), WATER_Y - POT_Y, rand(-0.4, 0.4)));
  splash(wp, 10, 0.6); addRipple(ripples, 0, 0, 0.03, waterU.uTime.value);
  sfx.hiss(); sfx.plop();
  toast(G.pot.length ? '点了冷水 · 汤圆更 Q 弹' : '加了一勺冷水');
}

function overflow() {
  // the fire stays lit: the spill scatters the tangyuan and slows them down for a moment
  G.temp = Math.min(G.temp, 92); G.foam = 0.2; G.warned = false; G.spillT = 3;
  for (let i = 0; i < 4; i++) splash(pot.localToWorld(new THREE.Vector3(Math.cos(i * 1.6) * 1.3, POT_H, Math.sin(i * 1.6) * 1.3)), 10, 0.7);
  G.pot.forEach((t) => { t.vel.x += rand(-1.2, 1.2); t.vel.y += rand(-1.2, 1.2); t.impulse(3); });
  sfx.hiss(); toast('溢锅啦！汤圆被冲散了，要慢一会儿才熟——记得加冷水');
}

// ---------------------------------------------------------------- layout + camera
let goal = null, camCur = null;
function safeRect() {
  const W = innerWidth, H = innerHeight;
  const r = (id) => $(id).getBoundingClientRect();
  const shortL = H <= 520 && W > H, narrow = W <= 760 && !shortL;
  let x0 = 8, x1 = W - 8, y0 = Math.max(r('tip').bottom, 60) + 8, y1 = r('controls').top - 6;
  if (narrow) y0 = Math.max(y0, r('counter').bottom + 4);
  else if (shortL) { x0 = Math.max(r('controls').right, r('hud').right) + 6; x1 = r('counter').left - 6; y1 = r('tray').top + 2; y0 = Math.max(r('tip').bottom, 40) + 4; }
  else x1 = r('counter').left - 10;
  if (y1 - y0 < 120) y1 = y0 + 120;
  if (x1 - x0 < 160) x1 = x0 + 160;
  return { x0, y0, x1, y1, W, H };
}
// two ways to lay out the counter: 'tall' stacks pot / bowl+bin / plates front to back, 'wide' puts them in one row
function arrange(kind) {
  const pl = openPlates(), np = pl.length;
  if (kind === 'tall') {
    stove.position.set(0, 0, -1.7);
    BOWL.group.position.set(-0.5, 0, 1.15);
    bin.position.set(1.3, 0, 1.15);
    pl.forEach((h, i) => h.group.position.set([[], [0], [-0.62, 0.62], [-1.2, 0, 1.2]][np][i], 0, 2.5));
  } else {
    const row = [[], [0], [-0.58, 0.58], [-1.1, 0, 1.1]][np];
    stove.position.set(-2.25, 0, 0);
    pl.forEach((h, i) => h.group.position.set(-0.1, 0, row[i]));
    BOWL.group.position.set(np ? 1.48 : 0.6, 0, 0);
    bin.position.set(BOWL.group.position.x + 1.6, 0, 0.55);
  }
  scene.updateMatrixWorld(true);
  const pts = [];
  const boxPts = (c, sx, sy, sz, y0 = 0) => { for (let i = 0; i < 8; i++) pts.push(new THREE.Vector3(c.x + (i & 1 ? sx : -sx), y0 + (i & 2 ? sy : 0), c.z + (i & 4 ? sz : -sz))); };
  { const b = new THREE.Box3().setFromCenterAndSize(new THREE.Vector3(0, (POT_Y + POT_H) / 2, 0.05), new THREE.Vector3(3.2, POT_Y + POT_H + 0.15, 3.35)); b.applyMatrix4(stove.matrixWorld);
    for (let i = 0; i < 8; i++) pts.push(new THREE.Vector3(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z)); }
  boxPts(BOWL.group.position, 0.95, 0.85, 0.95);
  pl.forEach((h) => boxPts(h.group.position, PLATE_R + 0.04, 0.3, PLATE_R + 0.04));
  boxPts(bin.position, 0.56, BIN_H + 0.1, 0.56);
  return pts;
}
function fitView(pts, s, W, H) {
  const center = new THREE.Vector3(); pts.forEach((p) => center.add(p)); center.divideScalar(pts.length);
  const el = THREE.MathUtils.degToRad(40);
  const dir = new THREE.Vector3(0, Math.sin(el), Math.cos(el));
  const cx = (s.x0 + s.x1) / 2, cy = (s.y0 + s.y1) / 2, dx = cx - W / 2, dy = cy - H / 2;
  const fullW = W + 2 * Math.abs(dx), fullH = H + 2 * Math.abs(dy);
  const offX = Math.abs(dx) - dx, offY = Math.abs(dy) - dy;
  const sx = (s.x1 - s.x0) / fullW * 0.94, sy = (s.y1 - s.y0) / fullH * 0.94;
  const cam = new THREE.PerspectiveCamera(camera.fov, fullW / fullH, 0.1, 80);
  let dist = 12; const target = center.clone();
  for (let it = 0; it < 6; it++) {
    cam.position.copy(target).addScaledVector(dir, dist); cam.lookAt(target); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
    let minx = 9, maxx = -9, miny = 9, maxy = -9;
    for (const p of pts) { const q = p.clone().project(cam); minx = Math.min(minx, q.x); maxx = Math.max(maxx, q.x); miny = Math.min(miny, q.y); maxy = Math.max(maxy, q.y); }
    const need = Math.max((maxx - minx) / 2 / sx, (maxy - miny) / 2 / sy);
    const midx = (minx + maxx) / 2, midy = (miny + maxy) / 2;
    const right = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 0), up = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 1);
    const halfH = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)) * dist;
    target.addScaledVector(right, midx * halfH * cam.aspect).addScaledVector(up, midy * halfH);
    dist *= need;
  }
  return { pos: target.clone().addScaledVector(dir, dist), target, view: [fullW, fullH, offX, offY], dist };
}
function computeGoal() {
  const W = innerWidth, H = innerHeight;
  const s = safeRect();
  // whichever layout shows the kitchen bigger in the space left between the panels wins
  const tall = fitView(arrange('tall'), s, W, H);
  const wide = fitView(arrange('wide'), s, W, H);
  const pick = (H > W * 1.05 ? tall.dist <= wide.dist * 1.08 : tall.dist < wide.dist * 0.92) ? 'tall' : 'wide';
  G.layout = pick;
  if (pick === 'tall') { arrange('tall'); return tall; }
  arrange('wide'); return wide;
}
function applyCamera(dt, snap) {
  if (!goal) return;
  if (snap || !camCur) camCur = { pos: goal.pos.clone(), target: goal.target.clone(), view: goal.view.slice() };
  const k = snap ? 1 : 1 - Math.exp(-dt * 3.5);
  camCur.pos.lerp(goal.pos, k); camCur.target.lerp(goal.target, k);
  for (let i = 0; i < 4; i++) camCur.view[i] += (goal.view[i] - camCur.view[i]) * k;
  const [fw, fh, ox, oy] = camCur.view;
  camera.aspect = fw / fh; camera.setViewOffset(fw, fh, ox, oy, innerWidth, innerHeight);
  camera.position.copy(camCur.pos); camera.lookAt(camCur.target); camera.updateProjectionMatrix();
}
function onResize(snap = true) {
  if (TARGET === 'xhs') renderer.setPixelRatio(pickDPR());
  renderer.setSize(innerWidth, innerHeight, false);
  // keep G.mode-specific goal
  goal = computeGoal('kitchen');
  applyCamera(0, snap);
}
addEventListener('resize', () => onResize(true));

// ---------------------------------------------------------------- spawning, flights
const _v = new THREE.Vector3();
function screenToWorld(x, y, dist = 3.2) {
  const ndc = new THREE.Vector2(x / innerWidth * 2 - 1, -(y / innerHeight) * 2 + 1);
  const rc = new THREE.Raycaster(); rc.setFromCamera(ndc, camera);
  return rc.ray.origin.clone().addScaledVector(rc.ray.direction, dist);
}
function potWorld(x, z, y) { return pot.localToWorld(new THREE.Vector3(x, y - POT_Y, z)); }

function fly(t, from, to, dur, apex, onLand, scaleTo = 1) {
  t.state = 'fly'; t.flight = { from: from.clone(), to: to.clone(), t: 0, dur, apex, onLand, s0: t.group.scale.x, s1: scaleTo, spin: rand(4, 7) * (Math.random() < 0.5 ? -1 : 1) };
  G.flying.push(t);
}
function dropIntoPot(def, fromX, fromY) {
  if (G.mode !== 'kitchen') return;
  if (G.pot.length + G.flying.filter((f) => f.flight && f.flight.into === 'pot').length >= MAX_POT) { toast('锅里满啦，先捞几颗出来'); return; }
  sfx.unlock();
  const t = new Tang(def);
  const start = screenToWorld(fromX, fromY, camera.position.distanceTo(goal.target) * 0.55);
  t.group.position.copy(start); t.group.scale.setScalar(0.6);
  // find a free spot
  let best = null, bestD = -1;
  for (let k = 0; k < 18; k++) {
    const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * (POT_R_IN - 0.35);
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    let md = 9; for (const o of G.pot) md = Math.min(md, Math.hypot(o.pos.x - x, o.pos.y - z));
    if (md > bestD) { bestD = md; best = [x, z]; }
  }
  t.pos.set(best[0], best[1]);
  const land = potWorld(best[0], best[1], WATER_Y - 0.3);
  fly(t, start, land, 0.75, 1.4, () => {
    t.state = 'pot'; G.pot.push(t); t.float = 0.35; t.impulse(3.5);
    splash(potWorld(t.pos.x, t.pos.y, WATER_Y), 16, 0.9); addRipple(ripples, t.pos.x, -t.pos.y, 0.045, waterU.uTime.value);
    G.temp = Math.max(20, G.temp - (G.temp > 90 ? 2.5 : 0)); sfx.plop();
    if (G.temp < 85) toast('水还没烧开，汤圆会煮得很慢哦');
  }, 1);
  t.flight.into = 'pot';
  updateTip(true);
}
// ---------------------------------------------------------------- the bowl and the spare plates: where each tangyuan sits
const LAYOUT = [[[0, 0]], [[-0.27, 0], [0.27, 0]], [[-0.27, -0.15], [0.27, -0.15], [0, 0.25]], [[-0.27, -0.23], [0.27, -0.23], [-0.27, 0.23], [0.27, 0.23]]];
function holderSpot(h, k, n, bob = 0) {
  if (h.kind === 'plate') {
    const off = n < 2 ? 0 : k === 0 ? -0.18 : 0.18;
    return new THREE.Vector3(h.group.position.x + off, 0.05 + bob, h.group.position.z);
  }
  const [x, z] = LAYOUT[Math.max(0, Math.min(3, n - 1))][Math.min(k, 3)];
  return new THREE.Vector3(h.group.position.x + x, (SOUP_Y - 0.13) * BS + bob, h.group.position.z + z);
}
const capOf = (h) => (h.kind === 'plate' ? PLATE_CAP : BOWL_CAP);
const scaleIn = (h) => (h.kind === 'plate' ? ON_PLATE : IN_BOWL);
const holderName = (h) => (h.kind === 'plate' ? `备用盘${h.idx + 1}` : '碗');
function selectBowl() { /* one serving bowl: nothing to select */ }
function landIn(t, h) {
  t.state = 'bowl'; t.inBowl = true; t.impulse(4); sfx.plop();
  if (h.kind === 'bowl') {
    const k = h.tangs.indexOf(t), sp = holderSpot(h, k, h.tangs.length);
    addRipple(h.soupRip, (sp.x - h.group.position.x) / BS, -(sp.z - h.group.position.z) / BS, 0.03, h.soupU.uTime.value);
  }
  dressTang(t);
}
function putIn(t, h, dur = 0.8, apex = 1.4) {
  t.bowl = h; h.tangs.push(t);
  fly(t, t.group.position, holderSpot(h, h.tangs.length - 1, h.tangs.length), dur, apex, () => {
    landIn(t, h);
    if (h.kind === 'bowl') burst(heartTex, t.group.position.clone().add(new THREE.Vector3(0, 0.3, 0)), 2, { size: 0.1, life: 1 });
    if (h.kind === 'plate' && !G.plateHint) { G.plateHint = true; setTimeout(() => toast('备用盘上的汤圆不会再煮，点它就放进碗里'), 1500); }
    updateTip();
  }, scaleIn(h));
}
const putInBowl = putIn;
function takeFromBowl(t) {
  const h = t.bowl; if (!h) return;
  const k = h.tangs.indexOf(t); if (k >= 0) h.tangs.splice(k, 1);
  t.bowl = null;
  if (h.kind === 'bowl' && !h.tangs.length) { h.sauce = null; h.topping = null; h.soupU.uOsm.value = 0; }
}
// a cooked tangyuan goes to the bowl when a waiting guest still needs it there, otherwise onto a free spare plate
function bowlNeeds(t) {
  if (!shop) return true;
  const info = bowlInfo();
  const ws = shop.S.seats.filter((x) => x && x.state === 'wait');
  if (!ws.length) return true;
  return ws.some((x) => { const d = shop.diff(x.order, info); return !d.extra.length && d.miss.some(([id]) => id === t.def.id || id === 'any'); });
}
function routeFor(t) {
  const free = openPlates().find((h) => h.tangs.length < PLATE_CAP);
  if (BOWL.tangs.length < BOWL_CAP && (bowlNeeds(t) || !free)) return BOWL;
  return free || null;
}
function scoop(t, into) {
  if (t.cook < 0.55) { toast('还沉在锅底，没熟呢'); t.impulse(2); return; }
  const h = into && typeof into === 'object' ? into : routeFor(t);
  if (!h) { toast('碗和备用盘都满了，先端给客人，或把用不上的拖进垃圾桶'); return; }
  if (h.tangs.length >= capOf(h)) { toast(`${holderName(h)}装满啦`); return; }
  const pi = G.pot.indexOf(t); if (pi >= 0) G.pot.splice(pi, 1);
  t.grade = gradeOf(t);
  splash(t.group.position.clone(), 8, 0.5); addRipple(ripples, t.pos.x, -t.pos.y, 0.03, waterU.uTime.value);
  if (t.label) { t.label.remove(); t.label = null; }
  putIn(t, h);
  const done = t.flight.onLand;
  t.flight.onLand = () => {
    done();
    if (t.grade.label === '煮过头') { t.fade = 1; G.fadeTipUntil = simTime + 4; toast(`${t.def.name}：汤圆煮过头了，掉色了`); sfx.hiss(); }
    else toast(`${t.def.name} · ${t.grade.label}${t.grade.q ? ' · Q弹' : ''}${h.kind === 'plate' ? ` → 先放${holderName(h)}` : ''}`);
  };
  sfx.pop();
  updateTip(true);
}
// tap a tangyuan on a spare plate: it goes into the bowl
function plateToBowl(t) {
  if (BOWL.tangs.length >= BOWL_CAP) { toast('碗装满啦'); t.impulse(2); return; }
  takeFromBowl(t); t.clearToppings();
  putIn(t, BOWL, 0.6, 0.9); sfx.pop();
}
function gradeOf(t) {
  const c = t.cook; let stars, label;
  if (c < 1) { stars = 1; label = '夹生'; }
  else if (c < 1.35) { stars = 3; label = '完美'; }
  else if (c < 1.7) { stars = 2; label = '软糯'; }
  else { stars = 0; label = '煮过头'; }
  return { stars, label, q: t.cold > 0 && stars >= 2 };
}

// ---------------------------------------------------------------- pointer input: tap, press to squish, drag to carry
const ray = new THREE.Raycaster();
let active = null; // {tang, id, t0, x, y, moved}
const bowlMeshes = () => [...BOWLS, ...openPlates()].flatMap((b) => b.group.children.filter((m) => m.userData.bowl || m.userData.plate));
const restingTangs = () => [...BOWLS, ...openPlates()].flatMap((b) => b.tangs);
function pick(e) {
  const ndc = new THREE.Vector2(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const meshes = [...G.pot, ...restingTangs()].map((t) => t.mesh);
  const hits = ray.intersectObjects([...meshes, knob, water, ...bowlMeshes(), bin], true);
  // a tangyuan just under the surface still counts: the finger meant the tangyuan, not the water
  const direct = hits.find((h) => h.object.userData.tang);
  if (direct) return direct;
  // boiling tangyuan bob around: a press close to one (on screen) grabs it
  const reach = e.pointerType === 'touch' || innerWidth < 900 ? 34 : 22;
  let best = null, bd = reach;
  for (const t of [...G.pot, ...restingTangs()]) {
    if (t.state !== 'pot' && t.state !== 'bowl') continue;
    _v.copy(t.group.position); _v.y += t.def.h * t.group.scale.y * 0.5; _v.project(camera);
    const d = Math.hypot((_v.x + 1) / 2 * innerWidth - e.clientX, (1 - _v.y) / 2 * innerHeight - e.clientY);
    if (d < bd) { bd = d; best = t; }
  }
  if (best) return { object: best.mesh, point: best.group.position.clone().setY(best.group.position.y + best.def.h * best.group.scale.y * 0.6) };
  return hits[0] || null;
}
function setPressPoint(t, hitPoint) {
  const inv = new THREE.Matrix4().copy(t.mesh.matrixWorld).invert();
  const local = hitPoint.clone().applyMatrix4(inv);
  const dirLocal = ray.ray.direction.clone().transformDirection(inv).negate().normalize();
  t.u.uPress.value.copy(local); t.u.uPressN.value.copy(dirLocal);
  t.u.uRad.value = 0.15 * (t.def.h / 0.45);
}
canvas.addEventListener('pointerdown', (e) => {
  if (!G.ready || G.carry) return;
  sfx.unlock();
  const h = pick(e); if (!h) return;
  const o = h.object;
  if (o.userData.tang) {
    const t = o.userData.tang;
    if (t.state !== 'pot' && t.state !== 'bowl') return;
    if (t.bowl) selectBowl(t.bowl.idx, true);
    canvas.setPointerCapture(e.pointerId);
    setPressPoint(t, h.point);
    t.press.target = 1; sfx.squish();
    active = { tang: t, id: e.pointerId, t0: e.timeStamp, x: e.clientX, y: e.clientY, moved: 0 };
  } else if (o.userData.bowl) {
    o.userData.bowl.tangs.forEach((t) => t.impulse(1.5));
  } else if (o.userData.plate) {
    if (!o.userData.plate.tangs.length) toast('备用盘：暂时用不上的熟汤圆会自动放到这里，点盘里的汤圆就送进碗');
  } else if (o.userData.bin) {
    toast('按住汤圆拖到这里，就能扔掉');
    binTarget = 0.5; setTimeout(() => { binTarget = 0; }, 450);
  } else if (o.userData.knob || o.parent?.userData.knob) {
    cycleHeat();
  } else if (o === water) {
    const lp = pot.worldToLocal(h.point.clone());
    addRipple(ripples, lp.x, -lp.z, 0.035, waterU.uTime.value);
    G.pot.forEach((t) => { const dx = t.pos.x - lp.x, dz = t.pos.y - lp.z, d = Math.hypot(dx, dz) + 0.05; t.vel.x += dx / d * 0.9 / d; t.vel.y += dz / d * 0.9 / d; });
    sfx.blip(0.8);
  }
});
const CARRY_Y = 1.75;
const carryPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -CARRY_Y), _hit = new THREE.Vector3();
function startCarry(t) {
  t.home = t.state === 'pot' ? 'pot' : t.bowl;
  if (t.state === 'pot') { G.pot.splice(G.pot.indexOf(t), 1); if (t.label) { t.label.remove(); t.label = null; } }
  else takeFromBowl(t);
  t.state = 'carry'; G.carry = t;
  t.press.target = 0; t.squash.target = -0.18;
  t.carryTarget = t.group.position.clone(); t.carryPrev = t.group.position.clone();
  sfx.squish();
  if (!G.liftedOnce) G.liftedOnce = true;
  updateTip();
}
const xzDist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
function dropTarget(p) {
  if (xzDist(p, bin.position) < BIN_R * 1.5) return { kind: 'bin' };
  if (xzDist(p, BOWL.group.position) < 1.0) return { kind: 'bowl', b: BOWL };
  for (const h of openPlates()) if (xzDist(p, h.group.position) < PLATE_R + 0.16) return { kind: 'bowl', b: h };
  return null;
}
canvas.addEventListener('pointermove', (e) => {
  if (!active || e.pointerId !== active.id) return;
  active.moved = Math.max(active.moved, Math.hypot(e.clientX - active.x, e.clientY - active.y));
  const ndc = new THREE.Vector2(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const t = active.tang;
  if ((t.state === 'pot' || t.state === 'bowl') && active.moved > 16) startCarry(t);
  if (t.state === 'carry') {
    if (ray.ray.intersectPlane(carryPlane, _hit)) { _hit.y = CARRY_Y - t.def.h * t.group.scale.y * 0.6; t.carryTarget.copy(_hit); }
    return;
  }
  const hit = ray.intersectObject(t.mesh, false)[0];
  if (hit) setPressPoint(t, hit.point);
});
function moodPop(t) {
  t.mood = (t.mood || 0) + 1;
  _v.copy(t.group.position); _v.y += t.def.h * t.group.scale.y + 0.05; _v.project(camera);
  const el = document.createElement('div'); el.className = 'mood-pop';
  el.innerHTML = '<i>♥</i>心情 +1';
  el.style.left = ((_v.x + 1) / 2 * innerWidth) + 'px'; el.style.top = ((1 - _v.y) / 2 * innerHeight) + 'px';
  $('app').appendChild(el); setTimeout(() => el.remove(), 1200);
  burst(heartTex, t.group.position.clone().add(new THREE.Vector3(0, t.def.h * 0.5, 0)), 2, { size: 0.09, life: 0.9 });
  t.impulse(3); sfx.ding();
}
function trash(t) {
  G.carry = null; t.state = 'fly';
  binTarget = 1;
  const top = bin.position.clone(); top.y = BIN_H + 0.2;
  const from = t.group.position.clone();
  t.flight = null;
  fly(t, from, top.clone().setY(BIN_H - 0.3), 0.45, 0.25, () => {
    G.trashed = (G.trashed || 0) + 1;
    t.dispose(); sfx.plop(); setTimeout(() => { binTarget = 0; }, 250);
    toast(`${t.def.name}扔进垃圾桶了`);
    updateTip();
  }, t.group.scale.x * 0.6);
}
function returnHome(t, why) {
  G.carry = null;
  if (why) toast(why);
  if (t.home === 'pot') {
    t.state = 'fly';
    fly(t, t.group.position, potWorld(t.pos.x, t.pos.y, WATER_Y - 0.3), 0.45, 0.2, () => { t.state = 'pot'; G.pot.push(t); t.impulse(3); sfx.plop(); splash(potWorld(t.pos.x, t.pos.y, WATER_Y), 6, 0.4); }, 1);
  } else putInBowl(t, t.home, 0.4, 0.1);
}
function dropCarried(t) {
  t.squash.target = 0;
  const tgt = dropTarget(t.group.position);
  if (tgt && tgt.kind === 'bin') return trash(t);
  if (tgt && tgt.kind === 'bowl') {
    const h = tgt.b;
    if (h === t.home) return returnHome(t);
    if (t.home === 'pot' && t.cook < 0.55) return returnHome(t, '还没熟，不能捞出来');
    if (h.tangs.length >= capOf(h)) return returnHome(t, `${holderName(h)}装满啦`);
    G.carry = null;
    if (t.home === 'pot') { scoop(t, h); return; }
    putIn(t, h, 0.4, 0.1);
    toast(`${t.def.name}放进${holderName(h)}`);
    return;
  }
  returnHome(t);
}
function release(e) {
  if (!active || e.pointerId !== active.id) return;
  const t = active.tang, dt = e.timeStamp - active.t0, still = active.moved < 12;
  const tap = still && dt < (TARGET === 'xhs' ? 600 : 300);
  // mini-tool: slow devices and the simulator can stretch a tap, so pot and plate taps don't depend on duration
  const pick = TARGET === 'xhs' ? still : tap;
  t.press.target = 0;
  t.u.uRip.value = Math.max(0.6, t.press.x); t.u.uRipT.value = 0; t.u.uRipP.value.copy(t.u.uPress.value);
  sfx.pop();
  active = null;
  if (t.state === 'carry') { binTarget = 0; dropCarried(t); updateTip(); return; }
  if (t.state === 'bowl' && !tap && t.bowl && t.bowl.kind === 'bowl') burst(heartTex, t.group.position.clone().add(new THREE.Vector3(0, 0.3, 0)), 2, { size: 0.1, life: 0.9 });
  if (t.state === 'bowl' && t.bowl && t.bowl.kind === 'plate') { if (pick) plateToBowl(t); }
  else if (tap && t.state === 'bowl') moodPop(t);
  if (pick && t.state === 'pot') scoop(t);
  if (!G.squishedOnce && !tap) { G.squishedOnce = true; updateTip(true); }
}
canvas.addEventListener('pointerup', release);
canvas.addEventListener('pointercancel', release);


// ---------------------------------------------------------------- UI: tray, recipe, labels, tip, toast
function allDefs() { return [...BUILTIN, ...userDefs]; }
function renderTray() {
  const list = $('trayList'); list.innerHTML = '';
  for (const d of allDefs()) {
    const locked = !d.user && !G.unlock.tangs.has(d.id);
    const b = document.createElement('button'); b.type = 'button'; b.dataset.id = d.id;
    b.className = 'titem' + (locked ? ' locked' : '') + (d.kind ? '' : ' loading');
    b.innerHTML = `<img alt="" src="${d.user ? d.decalUrl : A + d.thumb}"><span>${d.name}</span>` + (locked ? `<em>Day ${TANG_DAY[d.id]}</em>` : '');
    b.addEventListener('click', (e) => {
      if (e.target.classList.contains('del')) return;
      if (locked) { toast(`${d.name}在 Day ${TANG_DAY[d.id]} 上架`); return; }
      if (!d.kind) { toast(`${d.name}还在揉，稍等一下`); return; }
      const r = b.getBoundingClientRect(); dropIntoPot(d, r.left + r.width / 2, r.top + 20);
    });
    if (d.user) {
      const x = document.createElement('button'); x.type = 'button'; x.className = 'del'; x.textContent = '×'; x.title = '删除';
      x.addEventListener('click', (e) => { e.stopPropagation(); removeUserDef(d.id); }); b.appendChild(x);
    }
    list.appendChild(b);
  }
  const add = document.createElement('button'); add.type = 'button'; add.className = 'titem add';
  add.innerHTML = '<b>＋</b><span>我的汤圆</span>'; add.addEventListener('click', openMaker); list.appendChild(add);
}
function markTrayReady(def) {
  document.querySelectorAll(`.titem[data-id="${def.id}"]`).forEach((el) => el.classList.remove('loading'));
  if (G.ready) updateTip();
}
// ---------------------------------------------------------------- toppings: sauce lines and sprinkles that sit on each tangyuan
function renderExtras() {
  const box = $('extras'); box.innerHTML = '<span class="extras-label">配料</span>';
  for (const x of EXTRAS) {
    const locked = !G.unlock.extras.has(x.id), on = BOWLS[activeBowl][x.kind] === x.id;
    const b = document.createElement('button'); b.type = 'button'; b.dataset.id = x.id;
    b.className = 'xitem' + (locked ? ' locked' : '') + (on ? ' on' : '');
    b.innerHTML = `<img alt="" src="${A + x.icon}"><span>${x.name}</span>` + (locked ? `<em>Day ${x.day}</em>` : '');
    b.addEventListener('click', () => toggleExtra(x));
    box.appendChild(b);
  }
}
const probeRay = new THREE.Raycaster();
const _down = new THREE.Vector3(0, -1, 0);
function surfaceAt(t, x, z) {
  const probe = t.probe || (t.probe = new THREE.Mesh(t.def.geo));
  probe.updateMatrixWorld();
  probeRay.set(new THREE.Vector3(x, t.def.h + 1, z), _down);
  const hit = probeRay.intersectObject(probe, false)[0];
  return hit ? hit.point : null;
}
function buildDrizzle(t, color) {
  const R = D * 0.44, geos = [];
  const strokes = 4;
  for (let k = 0; k < strokes; k++) {
    const z0 = (k / (strokes - 1) - 0.5) * R * 1.25, pts = [];
    for (let i = 0; i <= 30; i++) {
      const u = i / 30, x = (u - 0.5) * 2 * R, z = z0 + Math.sin(u * Math.PI * 3 + k * 1.7) * R * 0.14 + x * 0.25;
      if (x * x + z * z > R * R) continue;
      const p = surfaceAt(t, x, z); if (!p) continue;
      p.y += 0.007; pts.push(p);
    }
    if (pts.length >= 4) geos.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), pts.length * 3, 0.0125, 6, false));
  }
  if (!geos.length) return null;
  const g = mergeGeometries(geos); geos.forEach((x) => x.dispose());
  const m = patchDeformOnly(new THREE.MeshPhysicalMaterial({ color, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05 }), t.u, 'deform-sauce');
  return new THREE.Mesh(g, m);
}
function buildSprinkle(t, kind) {
  const R = D * 0.4, geos = [];
  const n = kind === 'osmanthus' ? 30 : 18;
  const base = kind === 'osmanthus' ? new THREE.IcosahedronGeometry(0.022, 0) : new THREE.ConeGeometry(0.022, 0.03, 7);
  if (kind === 'osmanthus') base.scale(1, 0.35, 0.8);
  const q = new THREE.Quaternion(), e = new THREE.Euler(), mtx = new THREE.Matrix4(), sc = new THREE.Vector3();
  for (let i = 0, tries = 0; i < n && tries < n * 4; tries++) {
    const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * R;
    const p = surfaceAt(t, Math.cos(a) * r, Math.sin(a) * r); if (!p) continue;
    p.y += kind === 'osmanthus' ? 0.004 : 0.008;
    e.set(kind === 'osmanthus' ? rand(-0.4, 0.4) : rand(-0.3, 0.3), rand(0, 6.28), rand(-0.4, 0.4)); q.setFromEuler(e);
    sc.setScalar(rand(0.75, 1.25)); mtx.compose(p, q, sc);
    const g = base.clone(); g.applyMatrix4(mtx); if (g.index) { geos.push(g.toNonIndexed()); g.dispose(); } else geos.push(g); i++;
  }
  base.dispose();
  if (!geos.length) return null;
  const g = mergeGeometries(geos); geos.forEach((x) => x.dispose()); g.computeVertexNormals();
  const color = kind === 'osmanthus' ? 0xffb21f : 0x3a1d10;
  const m = patchDeformOnly(new THREE.MeshPhysicalMaterial({ color, roughness: kind === 'osmanthus' ? 0.45 : 0.3, clearcoat: kind === 'osmanthus' ? 0.2 : 0.8, emissive: kind === 'osmanthus' ? 0xa05a00 : 0x000000, emissiveIntensity: 0.45 }), t.u, 'deform-top');
  return new THREE.Mesh(g, m);
}
function dressTang(t) {
  t.clearToppings();
  const b = t.bowl; if (!b) return;
  if (b.sauce) { t.sauceMesh = buildDrizzle(t, SAUCE_COLOR[b.sauce]); if (t.sauceMesh) t.group.add(t.sauceMesh); }
  if (b.topping) { t.topMesh = buildSprinkle(t, b.topping); if (t.topMesh) t.group.add(t.topMesh); }
}
function toggleExtra(x) {
  sfx.unlock();
  if (!G.unlock.extras.has(x.id)) { toast(`${x.name}在 Day ${x.day} 解锁`); return; }
  const b = BOWLS[activeBowl];
  if (!b.tangs.some((t) => t.state === 'bowl')) { toast('碗里还没有汤圆，先捞几颗进来再加配料'); return; }
  b[x.kind] = b[x.kind] === x.id ? null : x.id;
  b.tangs.forEach((t) => { if (t.state === 'bowl') dressTang(t); t.impulse(2.5); });
  b.soupU.uOsm.value = b.topping === 'osmanthus' ? 1 : 0;
  if (b[x.kind]) { sfx.squish(); toast(x.kind === 'sauce' ? `淋上了${x.name}` : `撒上了${x.name}`); }
  else { sfx.pop(); toast(`取消了${x.name}`); }
  renderExtras(); updateTip();
}
function clearBowl(b, how) {
  const list = b.tangs.slice(); b.tangs = [];
  for (const t of list) {
    const fi = G.flying.indexOf(t); if (fi >= 0) G.flying.splice(fi, 1);
    t.bowl = null;
    if (how === 'serve') { t.state = 'leave'; t.leaveT = 0; G.leaving.push(t); burst(starTex, t.group.position.clone().add(new THREE.Vector3(0, 0.25, 0)), 3, { size: 0.1, add: true, life: 0.9 }); }
    else { splash(t.group.position.clone(), 6, 0.4); t.dispose(); }
  }
  b.sauce = null; b.topping = null; b.soupU.uOsm.value = 0;
  renderExtras(); updateTip();
}
function dumpBowl() {
  const b = BOWLS[activeBowl];
  if (!b.tangs.length) { toast('碗是空的，不用倒'); return; }
  binTarget = 1; setTimeout(() => { binTarget = 0; }, 600);
  clearBowl(b, 'dump'); sfx.whoosh(); toast('碗里的汤圆倒进垃圾桶了');
}
function bowlInfo(b = BOWLS[activeBowl]) {
  const counts = {};
  b.tangs.forEach((t) => { counts[t.def.id] = (counts[t.def.id] || 0) + 1; });
  return { idx: b.idx, n: b.tangs.length, counts, grades: b.tangs.map((t) => t.grade), sauce: b.sauce, topping: b.topping, settled: b.tangs.every((t) => t.state === 'bowl') };
}
const bowlInfos = () => BOWLS.map((b) => bowlInfo(b));
function resetKitchen() {
  if (G.carry) { G.carry.dispose(); G.carry = null; }
  active = null;
  for (const t of [...G.pot, ...BOWLS.flatMap((b) => b.tangs), ...PLATES.flatMap((h) => h.tangs), ...G.flying, ...G.leaving]) t.dispose();
  G.pot = []; G.flying = []; G.leaving = [];
  BOWLS.forEach((b) => { b.tangs = []; b.sauce = null; b.topping = null; b.soupU.uOsm.value = 0; });
  PLATES.forEach((h) => { h.tangs = []; });
  activeBowl = 0;
  G.temp = 25; G.foam = 0; G.warned = false; G.fadeTipUntil = 0;
  setHeat(G.heat); renderExtras();
}
let toastTimer = 0;
function toast(msg) { const t = $('toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 1600); }

let lastTip = '';
function setTip(step, text, attn) {
  const k = step + text;
  if (k !== lastTip) {
    lastTip = k; $('tipStep').textContent = step; $('tipText').textContent = text;
    const tip = $('tip'); tip.classList.remove('pulse'); void tip.offsetWidth; tip.classList.add('pulse');
  }
  $('btnFire').classList.toggle('attn', attn === 'fire');
  $('btnCold').classList.toggle('attn', attn === 'cold');
  $('btnDump').classList.toggle('attn', attn === 'dump');
  $('tray').classList.toggle('attn-tray', attn === 'tray');
  $('extras').classList.toggle('attn', attn === 'extras');
  $('counter').classList.toggle('attn', attn === 'counter');
}
function updateTip() {
  if (!G.ready || !shop) return;
  const infos = bowlInfos(), info = infos[activeBowl];
  const matches = shop.refreshMatch(infos);
  G.matches = matches;
  G.binHint = false;
  if (!shop.isRunning()) return setTip('♥', '准备好就开门营业吧', null);
  const inPot = G.pot.length, inBowl = info.n;
  const plated = {}; openPlates().forEach((h) => h.tangs.forEach((t) => { plated[t.def.id] = (plated[t.def.id] || 0) + 1; }));
  const cooked = G.pot.filter((t) => t.cook >= 1 && t.cook < 1.7).length;
  const late = G.pot.some((t) => t.cook >= 1.35 && t.cook < 1.7);
  const burnt = G.pot.some((t) => t.cook >= 1.7);
  const floating = G.pot.some((t) => t.cook >= 0.55);
  const potCount = {}; [...G.pot, ...G.flying.filter((t) => t.flight && t.flight.into === 'pot')].forEach((t) => { potCount[t.def.id] = (potCount[t.def.id] || 0) + 1; });
  if (G.carry) return setTip('✋', openPlates().length ? '松手放进碗、备用盘，或扔进垃圾桶' : '拖到垃圾桶上松手就扔掉；放回碗里也可以', null);
  if (G.unlock.foam && G.foam > 0.7 && G.heat === 2) return setTip('!', '浮沫要溢出来了！快点「加冷水」，或者把火调小', 'cold');
  if (matches.length) { const m = matches[0]; return setTip('★', `碗里正好是${m.s.c.name}点的！点${m.s.c.name}的卡片端给 TA`, 'counter'); }
  if (late) return setTip('!', openPlates().length ? '有汤圆快煮过头了，赶紧点它捞出来（用不上的会放到备用盘）' : '有汤圆快煮过头了，赶紧点它捞进碗里！', null);
  if (burnt) { G.binHint = true; return setTip('!', '锅里有汤圆煮过头了——按住把它拖进垃圾桶', null); }
  if (inBowl && simTime < (G.fadeTipUntil || 0)) return setTip('!', '这颗汤圆煮过头掉色了，可以拖进垃圾桶重新煮', null);
  if (G.heat === 0 && G.temp < 92) return setTip('1', inPot ? '火关了，锅里还有汤圆——点「开火」继续煮' : '先点「开火」，把锅里的水烧开', 'fire');
  if (cooked) return setTip('3', openPlates().length ? '熟了！点亮晶晶的汤圆：客人要的进碗，暂时用不上的放备用盘' : '熟了！点浮起来、亮晶晶的汤圆，把它捞进碗里', null);
  const tg = shop.target(info);
  if (!tg) return setTip('♥', inPot ? '汤圆在锅里慢慢煮，下一位客人马上就到' : '等下一位客人上门…', null);
  const name = tg.s.c.name, d = tg.d;
  if (inBowl && tg.wrong) { G.binHint = true; return setTip('!', '碗里有客人没点的汤圆——把它拖进垃圾桶或备用盘，或点「倒掉」', 'dump'); }
  // a spare plate already holds what this guest needs
  const fromPlate = d.miss.find(([id]) => id === 'any' ? Object.keys(plated).length : plated[id]);
  if (fromPlate) { const id = fromPlate[0] === 'any' ? Object.keys(plated)[0] : fromPlate[0]; return setTip('3', `备用盘上有${shop.tangName(id)}，点它送进碗里给${name}`, null); }
  if (inBowl && !d.miss.length && (d.sauceBad || d.topBad)) {
    const o = tg.s.order;
    if (d.sauceBad) return setTip('4', o.sauce ? `${name}要${shop.extraName(o.sauce)}——点下方的配料按钮淋上` : `${name}不要酱料，再点一次酱料按钮取消`, 'extras');
    return setTip('4', o.topping ? `${name}要撒${shop.extraName(o.topping)}——点下方的配料按钮` : `${name}不要撒料，再点一次取消`, 'extras');
  }
  // what still has to go into the pot for this guest
  const need = d.miss.filter(([id, k]) => (id === 'any' ? inPot : (potCount[id] || 0)) < k);
  if (need.length) {
    const txt = need.map(([id, k]) => (id === 'any' ? `任意汤圆×${k}` : `${shop.tangName(id)}×${k - (potCount[id] || 0)}`)).join('、');
    if (G.temp < 90) return setTip('1', `水在加热… ${Math.round(G.temp)}°，${name}要${txt}，可以先下锅`, 'tray');
    return setTip('2', `${name}要${txt}——在下方托盘点它下锅`, 'tray');
  }
  if (inPot) return setTip('3', floating ? '浮起来了，再煮一会儿，头顶圆环转满就熟了' : '生汤圆先沉底，等它浮起来～ 大火更快', null);
  return setTip('2', `${name}点了${shop.orderText(tg.s.order)}`, 'tray');
}

// small tags on the bowl, the spare plates and the bin (phones only show them while dragging)
const bowlTags = [...BOWLS, ...PLATES].map(() => { const el = document.createElement('div'); el.className = 'btag'; $('labels').appendChild(el); return el; });
const binTag = document.createElement('div'); binTag.className = 'btag bin'; $('labels').appendChild(binTag);
function placeTag(el, x, y, z) {
  _v.set(x, y, z).project(camera);
  el.style.left = ((_v.x + 1) / 2 * innerWidth) + 'px'; el.style.top = ((1 - _v.y) / 2 * innerHeight) + 'px';
}
function updateTags() {
  const over = G.carry ? dropTarget(G.carry.group.position) : null;
  [...BOWLS, ...PLATES].forEach((h, i) => {
    const el = bowlTags[i];
    if (!h.group.visible) { el.style.display = 'none'; return; }
    el.style.display = '';
    const m = h.kind === 'bowl' ? (G.matches || [])[0] : null;
    el.className = 'btag' + (h.kind === 'plate' ? ' plate' : '') + (m ? ' match' : '') + (over && over.b === h ? ' hover' : '');
    const txt = h.kind === 'bowl' ? `上菜碗 · ${h.tangs.length}颗` + (m ? ` → ${m.s.c.name}` : '') : `备用盘${h.idx + 1} · ${h.tangs.length}/${PLATE_CAP}`;
    if (el.textContent !== txt) el.textContent = txt;
    if (h.kind === 'bowl') placeTag(el, h.group.position.x, 0.25, h.group.position.z + 0.88);
    else placeTag(el, h.group.position.x, 0.02, h.group.position.z + PLATE_R + 0.06);
  });
  const hov = over && over.kind === 'bin';
  binTag.className = 'btag bin' + (hov ? ' hover' : '') + (G.carry || G.binHint ? ' hint' : '');
  const bt = hov ? '松手扔掉' : '垃圾桶';
  if (binTag.textContent !== bt) binTag.textContent = bt;
  placeTag(binTag, bin.position.x, 0.3, bin.position.z + 0.5);
}

// labels over tangyuan in the pot
const labelsEl = $('labels');
function updateLabels() {
  for (const t of G.pot) {
    if (!t.label) { t.label = document.createElement('div'); t.label.className = 'tlabel'; t.label.innerHTML = '<i class="ring"></i><span></span>'; labelsEl.appendChild(t.label); }
    _v.copy(t.group.position); _v.y += t.def.h * t.group.scale.y + 0.08; _v.project(camera);
    const x = (_v.x + 1) / 2 * innerWidth, y = (1 - _v.y) / 2 * innerHeight;
    t.label.style.left = x + 'px'; t.label.style.top = y + 'px';
    const c = t.cook;
    const [cls, txt] = c < 0.55 ? ['', '沉底'] : c < 1 ? ['', '浮起'] : c < 1.35 ? ['done', '熟了!'] : c < 1.7 ? ['warn', '快捞!'] : ['over', '煮过头'];
    t.label.className = 'tlabel ' + cls;
    t.label.style.setProperty('--p', Math.min(100, c * 100).toFixed(0));
    t.label.lastChild.textContent = cls === 'done' || cls === 'warn' ? txt : (t.def.name.slice(0, 4) + '·' + txt);
  }
}

// ---------------------------------------------------------------- main loop
const clock = new THREE.Clock();
let tipTimer = 0;
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _p = new THREE.Vector3();
let simTime = 0;
let looping = true, snapReq = null;
function requestSnapshot(cb) { snapReq = cb; }
if (TARGET === 'xhs') {
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) looping = false;
    else if (!looping && !G.contextLost) { looping = true; clock.getDelta(); requestAnimationFrame(tick); }
  });
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault(); G.contextLost = true; looping = false;
    const el = $('loading'); el.classList.remove('hidden', 'fade');
    el.innerHTML = '<div class="loading-heart"></div><p>画面休息了一下</p><button type="button" class="btn red" id="ctxReload">点我恢复</button>';
    $('ctxReload').addEventListener('click', () => location.reload());
  });
}
function tick() {
  if (!looping) return;
  const realDt = Math.min(clock.getDelta(), 0.25);
  update(Math.min(realDt, 0.05), realDt);
  updateLabels(); updateTags();
  applyCamera(realDt, false);
  renderer.render(scene, camera);
  if (snapReq) { const cb = snapReq; snapReq = null; try { cb(renderer.domElement); } catch (e) { /* snapshot is optional */ } }
  if (hooks) hooks.frame(realDt);
  requestAnimationFrame(tick);
}
function update(dt, realDt) {
  simTime += dt; const time = simTime;
  waterU.uTime.value = time; BOWLS.forEach((b) => { b.soupU.uTime.value = time; });
  const live = G.shopPaused || G.makerOpen || G.rotatePaused ? 0 : 1;
  if (live) shop.update(dt);

  // heat, temperature, foam
  const heatF = [0, 1, 2][G.heat];
  if (G.heat === 0) G.temp = Math.max(25, G.temp - dt * (G.temp > 90 ? 1.2 : 2.5));
  else G.temp = Math.min(100, G.temp + dt * (G.heat === 1 ? 7 : 15));
  G.heatVis += ((G.heat === 0 ? 0.0 : G.heat === 1 ? 0.6 : 1) - G.heatVis) * (1 - Math.exp(-dt * 3));
  G.boil = smooth(80, 100, G.temp) * (0.25 + 0.75 * G.heatVis);
  if (!live) { /* paused while tasting */ }
  else if (G.unlock.foam && G.temp >= 98 && G.heat === 2 && G.pot.length) G.foam += dt * (0.05 + 0.012 * G.pot.length);
  else G.foam -= dt * (G.heat === 1 ? 0.05 : G.heat === 0 ? 0.15 : 0.02);
  G.foam = clamp(G.foam, 0, 1);
  if (G.foam > 0.7 && !G.warned && G.heat === 2) { G.warned = true; sfx.warn(); }
  if (G.foam < 0.5) G.warned = false;
  if (G.foam >= 1) overflow();
  G.coldCD = Math.max(0, G.coldCD - dt);
  waterU.uBoil.value = G.boil; waterU.uFoam.value = smooth(0.15, 1, G.foam);
  sfx.ambience(G.boil, G.heatVis);

  // flames
  flames.forEach((f) => {
    const on = G.heatVis;
    f.material.opacity = on * (0.75 + 0.25 * Math.sin(time * 18 + f.userData.ph));
    const hgt = (0.16 + 0.22 * on) * (0.85 + 0.25 * Math.sin(time * 23 + f.userData.ph * 3));
    f.scale.set(0.13 + 0.05 * on, hgt, 1); f.position.y = STOVE_H + 0.05 + hgt * 0.4;
  });
  flameLight.intensity = G.heatVis * (2.5 + Math.sin(time * 20) * 0.4);

  // bubbles
  const rate = G.boil;
  for (let i = 0; i < BUB; i++) {
    const b = bubState[i];
    if (!b.live && Math.random() < rate * dt * 6) { const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * (POT_R_IN - 0.1); Object.assign(b, { live: true, x: Math.cos(a) * r, z: Math.sin(a) * r, y: FLOOR_Y - POT_Y + 0.02, v: rand(0.5, 1.1), s: rand(0.012, 0.035) }); }
    if (b.live) { b.v += dt * 0.8; b.y += b.v * dt; b.x += Math.sin(time * 9 + i) * dt * 0.05; b.s *= 1 + dt * 0.6; if (b.y >= WATER_Y - POT_Y) { b.live = false; if (Math.random() < 0.35) spawnDome(b.x, b.z); } }
    _p.set(b.x, b.y, b.z); _s.setScalar(b.live ? b.s : 0.00001); _m.compose(_p, _q.identity(), _s); bubbles.setMatrixAt(i, _m);
  }
  bubbles.instanceMatrix.needsUpdate = true;
  if (Math.random() < rate * dt * 9) { const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * (POT_R_IN - 0.15); spawnDome(Math.cos(a) * r, Math.sin(a) * r); }
  for (let i = 0; i < DOME; i++) {
    const d = domeState[i]; let sc = 0.00001;
    if (d.live) { d.t += dt; const k = d.t / d.life; if (k >= 1) { d.live = false; addRipple(ripples, d.x, -d.z, 0.006 + d.s * 0.2, time); } else sc = d.s * Math.sin(Math.min(1, k * 1.15) * Math.PI * 0.5); }
    _p.set(d.x, WATER_Y - POT_Y - 0.004, d.z); _s.set(sc, sc * 0.8, sc); _m.compose(_p, _q.identity(), _s); domes.setMatrixAt(i, _m);
  }
  domes.instanceMatrix.needsUpdate = true;

  // steam
  steam.forEach((s) => {
    const u = s.userData; u.t += dt * u.sp;
    if (u.t > 1) { u.t = 0; const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * 1.1; u.x = Math.cos(a) * r; u.z = Math.sin(a) * r; }
    s.position.set(u.x + Math.sin(time + u.t * 5) * 0.12 * u.t, WATER_Y - POT_Y + 0.05 + u.t * 1.6, u.z);
    s.scale.setScalar(0.35 + u.t * 0.9);
    s.material.opacity = smooth(80, 100, G.temp) * (0.03 + 0.07 * G.boil) * Math.sin(u.t * Math.PI) * smooth(0.0, 0.35, u.t);
  });

  // drops
  for (let i = 0; i < DROPS; i++) {
    const d = dropState[i];
    if (d.live) { d.t += dt; d.v.y -= 9 * dt; d.p.addScaledVector(d.v, dt); if (d.t > 1.2 || d.p.y < 0) d.live = false; }
    _s.setScalar(d.live ? d.s : 0.00001); _m.compose(d.p, _q.identity(), _s); drops.setMatrixAt(i, _m);
  }
  drops.instanceMatrix.needsUpdate = true;
  for (let i = sprites.length - 1; i >= 0; i--) {
    const s = sprites[i], u = s.userData; u.t += dt;
    s.position.addScaledVector(u.v, dt); u.v.multiplyScalar(1 - dt * 1.5);
    s.material.opacity = 1 - u.t / u.life; s.scale.setScalar(u.s * (1 + u.t * 0.6));
    if (u.t >= u.life) { scene.remove(s); s.material.dispose(); sprites.splice(i, 1); }
  }

  // flights
  for (let i = G.flying.length - 1; i >= 0; i--) {
    const t = G.flying[i], f = t.flight; f.t += realDt / f.dur;
    const k = Math.min(1, f.t), e = k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
    t.group.position.lerpVectors(f.from, f.to, e); t.group.position.y += Math.sin(k * Math.PI) * f.apex;
    t.group.rotation.x = Math.sin(k * Math.PI) * 0.6; t.group.rotation.z = Math.sin(k * Math.PI * 2) * 0.3;
    t.group.rotation.y += f.spin * dt * (1 - k);
    t.group.scale.setScalar(f.s0 + (f.s1 - f.s0) * e);
    if (k >= 1) { G.flying.splice(i, 1); t.flight = null; t.group.rotation.x = t.group.rotation.z = 0; f.onLand && f.onLand(); }
  }

  // tangyuan in the pot
  const cookRate = live * (G.heat === 2 ? 1 / 7.5 : G.heat === 1 ? 1 / 12 : 1 / 40) * smooth(70, 98, G.temp) * (G.coldCD > 0 ? 0.3 : 1) * ((G.spillT || 0) > 0 ? 0.35 : 1);
  G.spillT = Math.max(0, (G.spillT || 0) - dt);
  for (const t of G.pot) {
    const before = t.cook; t.cook += cookRate * dt;
    if (before < 0.55 && t.cook >= 0.55) { t.impulse(2.5); sfx.blip(1); }
    if (before < 1 && t.cook >= 1) { sfx.ding(); burst(starTex, t.group.position.clone().add(new THREE.Vector3(0, t.def.h, 0)), 6, { size: 0.12, add: true, life: 1.1 }); updateTip(); }
    if (before < 1.7 && t.cook >= 1.7) { sfx.hiss(); t.impulse(-2); }
    t.float += ((t.cook >= 0.55 ? 1 : 0) - t.float) * (1 - Math.exp(-dt * 1.4));
    // convection + jitter
    const r = t.pos.length() + 1e-4;
    t.vel.x += (Math.random() - 0.5) * G.boil * 2.2 * dt + t.pos.x / r * G.boil * 0.25 * dt * (r < 0.6 ? 1 : -0.5);
    t.vel.y += (Math.random() - 0.5) * G.boil * 2.2 * dt + t.pos.y / r * G.boil * 0.25 * dt * (r < 0.6 ? 1 : -0.5);
    // slow swirl when floating
    t.vel.x += -t.pos.y * 0.05 * dt * t.float * (0.3 + G.boil); t.vel.y += t.pos.x * 0.05 * dt * t.float * (0.3 + G.boil);
    for (const o of G.pot) { if (o === t) continue; const dx = t.pos.x - o.pos.x, dz = t.pos.y - o.pos.y, d = Math.hypot(dx, dz); const md = D * 0.98; if (d < md && d > 1e-4) { const p = (md - d) / d * 0.5; t.pos.x += dx * p; t.pos.y += dz * p; t.vel.x += dx / d * 0.05; t.vel.y += dz / d * 0.05; } }
    t.vel.multiplyScalar(1 - dt * 1.6);
    t.pos.addScaledVector(t.vel, dt);
    const lim = POT_R_IN - D * 0.52, rr = t.pos.length();
    if (rr > lim) { t.pos.multiplyScalar(lim / rr); t.vel.multiplyScalar(-0.3); }
    const sinkY = WATER_Y - t.def.h - 0.04, floatY = WATER_Y - t.def.h * 0.55;
    const bob = Math.sin(time * (2 + G.boil * 4) + t.u.uSeed.value) * (0.006 + 0.022 * G.boil) * t.float;
    t.group.position.copy(potWorld(t.pos.x, t.pos.y, sinkY + (floatY - sinkY) * t.float + bob));
    t.group.rotation.y = t.face * 0.5 + Math.sin(time * (0.35 + G.boil * 0.4) + t.u.uSeed.value) * (0.35 + 0.5 * G.boil);
    t.group.rotation.x = Math.sin(time * 1.7 + t.u.uSeed.value) * 0.08 * G.boil;
  }
  // served tangyuan rise out of the bowl and vanish toward the guest
  for (let i = G.leaving.length - 1; i >= 0; i--) {
    const t = G.leaving[i]; t.leaveT += realDt;
    t.group.position.y += realDt * 1.6; t.group.scale.multiplyScalar(1 - realDt * 2.2);
    if (t.leaveT > 0.6) { t.dispose(); G.leaving.splice(i, 1); }
  }
  // tangyuan in the bowls float gently in the syrup and shuffle into place
  for (const b of [...BOWLS, ...openPlates()]) {
    const n = b.tangs.length;
    b.tangs.forEach((t, k) => {
      t.group.rotation.z *= 0.9;
      if (t.state !== 'bowl') return;
      const target = holderSpot(b, k, n, b.kind === 'bowl' ? Math.sin(time * 1.3 + t.u.uSeed.value) * 0.004 : 0);
      t.group.position.lerp(target, 1 - Math.exp(-dt * 10));
      t.group.rotation.y += (t.face - t.group.rotation.y) * (1 - Math.exp(-dt * 2));
      t.group.rotation.x = 0;
    });
    const hov = G.carry && G.carryOver === b;
    b.glow.material.color.setHex(0xff5a6a);
    b.glow.material.opacity += ((hov ? 1 : 0) - b.glow.material.opacity) * (1 - Math.exp(-dt * 10));
  }
  // the tangyuan being carried follows the finger, stretched like mochi
  if (G.carry) {
    const t = G.carry;
    t.carryPrev.copy(t.group.position);
    t.group.position.lerp(t.carryTarget, 1 - Math.exp(-dt * 16));
    const vx = (t.group.position.x - t.carryPrev.x) / Math.max(dt, 1e-3);
    t.group.rotation.z += (-vx * 0.06 - t.group.rotation.z) * (1 - Math.exp(-dt * 8));
    t.group.rotation.x = 0;
    const over = dropTarget(t.group.position);
    G.carryOver = over && over.kind === 'bowl' ? over.b : null;
    binTarget = over && over.kind === 'bin' ? 1 : 0.15;
  } else { G.carryOver = null; }
  if (!G.carry && G.binHint && binTarget < 0.3) binTarget = 0.1 + 0.14 * Math.max(0, Math.sin(time * 5));
  binOpen += (binTarget - binOpen) * (1 - Math.exp(-dt * 12));
  binLid.rotation.x = -binOpen * 1.15;
  // per-tangyuan shader state
  for (const t of new Set([...G.pot, ...BOWLS.flatMap((b) => b.tangs), ...PLATES.flatMap((h) => h.tangs), ...G.flying, ...(G.carry ? [G.carry] : [])])) {
    const u = t.u; u.uTime.value = time;
    u.uAmt.value = t.press.step(dt);
    u.uRipT.value += dt;
    const sq = t.squash.step(dt); u.uSquash.value.set(clamp(sq * 0.8, -0.2, 0.32), Math.sin(time * 7) * clamp(Math.abs(t.squash.v) * 0.02, 0, 0.3));
    const vis = smooth(0.25, 1.0, t.cook);
    u.uCook.value = t.inBowl ? Math.max(vis, 0.6) : vis;
    u.uOver.value = Math.max(smooth(1.5, 1.85, t.cook), (t.fade || 0) * 0.95);
    u.uGlow.value = t.state === 'pot' && t.cook >= 1 && t.cook < 1.35 ? 0.18 + 0.12 * Math.sin(time * 6) : 0;
    t.mat.roughness = 0.62 - 0.4 * u.uCook.value; t.mat.clearcoat = 0.1 + 0.9 * u.uCook.value;
  }

  tipTimer += dt; if (tipTimer > 0.25) { tipTimer = 0; updateTip(); updateMeters(); }
}
function spawnDome(x, z) { const d = domeState.find((q) => !q.live); if (!d) return; Object.assign(d, { live: true, x, z, t: 0, life: rand(0.25, 0.6), s: rand(0.03, 0.07) * (0.5 + G.boil) }); }
function updateMeters() {
  $('fireSub').textContent = `水温 ${Math.round(G.temp)}°`;
  $('coldSub').textContent = G.unlock.foam ? `浮沫 ${Math.round(G.foam * 100)}%` : '点水';
  $('btnCold').classList.toggle('hot', G.unlock.foam && G.foam > 0.7);
}

// ---------------------------------------------------------------- buttons, modals
$('btnFire').addEventListener('click', () => { sfx.unlock(); cycleHeat(); });
$('btnCold').addEventListener('click', () => { sfx.unlock(); addCold(); });
$('btnDump').addEventListener('click', () => { sfx.unlock(); dumpBowl(); });
const muteBtn = $('btnMute');
const syncMute = () => { muteBtn.textContent = sfx.muted ? '声音 关' : '声音 开'; };
muteBtn.addEventListener('click', () => { sfx.unlock(); sfx.setMuted(!sfx.muted); syncMute(); }); syncMute();

// phones play in landscape: pause while the turn-your-phone card is up, and ask for landscape when the day starts
const portraitPhone = matchMedia('(orientation: portrait) and (max-width: 600px)');
const syncRotate = () => { G.rotatePaused = false; requestAnimationFrame(() => onResize(true)); };
portraitPhone.addEventListener('change', syncRotate); syncRotate();
if (TARGET !== 'xhs') $('btnGo').addEventListener('click', () => {
  if (!matchMedia('(pointer: coarse)').matches || Math.min(screen.width, screen.height) > 600) return;
  try { const fs = document.documentElement.requestFullscreen?.(); if (fs) fs.then(() => screen.orientation?.lock?.('landscape')).catch(() => {}); } catch { /* not allowed here */ }
});

// ---- my tangyuan: upload + cutout
const editor = new CutoutEditor($('cutCanvas'));
let makerSkin = '#f7f3ec';
function openMaker() { $('maker').classList.remove('hidden'); G.makerOpen = true; }
function closeMaker() { $('maker').classList.add('hidden'); G.makerOpen = false; }
$('makerClose').addEventListener('click', closeMaker);
async function takeFile(file) {
  if (!file || !file.type.startsWith('image/')) { toast('请选一张图片'); return; }
  try {
    await editor.load(file);
    $('dropZone').classList.add('hidden'); $('cutCanvas').classList.remove('hidden');
    $('makerOk').disabled = false;
    if (editor.hadAlpha) toast('这张图已经抠好啦，直接用透明底');
  } catch { toast('图片读不出来，换一张试试'); }
}
$('fileInput').addEventListener('change', (e) => takeFile(e.target.files[0]));
const dz = $('dropZone');
dz.addEventListener('dragover', (e) => { e.preventDefault(); dz.classList.add('over'); });
dz.addEventListener('dragleave', () => dz.classList.remove('over'));
dz.addEventListener('drop', (e) => { e.preventDefault(); dz.classList.remove('over'); takeFile(e.dataTransfer.files[0]); });
$('tol').addEventListener('input', (e) => { editor.tol = +e.target.value; $('tolVal').textContent = e.target.value; });
$('tol').addEventListener('change', () => editor.recompute());
$('brushSize').addEventListener('input', (e) => { editor.brushSize = +e.target.value; });
const seg = (id, attr, fn) => $(id).querySelectorAll('button').forEach((b) => b.addEventListener('click', () => { $(id).querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b)); fn(b.dataset[attr]); }));
seg('cutMode', 'mode', (m) => { editor.mode = m; editor.recompute(); });
seg('brushMode', 'brush', (m) => { editor.brush = m; });
seg('skinSwatches', 'skin', (s) => { makerSkin = s; });
$('makerOk').addEventListener('click', async () => {
  const url = editor.export(384);
  if (!url) { toast('图里没有留下内容，调小容差试试'); return; }
  const name = ($('makerName').value || '').trim() || `我的汤圆${userDefs.length + 1}`;
  const d = { id: 'u' + Date.now(), name, decalUrl: url, skin: makerSkin, user: true };
  await buildUserDef(d);
  userDefs.push(d);
  while (userDefs.length > 6) userDefs.shift();
  saveUserDefs();
  closeMaker(); resetMaker();
  renderTray();
  toast(`「${name}」包好啦，点它下锅`);
});
function resetMaker() {
  $('dropZone').classList.remove('hidden'); $('cutCanvas').classList.add('hidden'); $('makerOk').disabled = true; $('fileInput').value = ''; $('makerName').value = '';
}
function buildUserDef(d) {
  return new Promise((res) => new THREE.TextureLoader().load(d.decalUrl, (t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; setupDecalDef(d, t, d.skin); res(d); }, undefined, () => { setupDecalDef(d, null, d.skin); res(d); }));
}
function saveUserDefs() {
  try { if (!store.set('ty-user', JSON.stringify(userDefs.map(({ id, name, decalUrl, skin }) => ({ id, name, decalUrl, skin }))))) throw new Error('full'); }
  catch { toast('浏览器存储满了，这颗汤圆刷新后不会保留'); }
}
function removeUserDef(id) {
  userDefs = userDefs.filter((d) => d.id !== id); saveUserDefs();
  renderTray();
}

// ---------------------------------------------------------------- boot
(async function boot() {
  const pctEl = $('loadPct');
  const prog = new Array(BUILTIN.length).fill(0);
  const show = () => { pctEl.textContent = Math.round(prog.reduce((a, b) => a + b, 0) / prog.length * 100) + '%'; };
  // start every model download at once; the kitchen does not wait for them
  BUILTIN.forEach((d, i) => { loadBuiltin(d, (p) => { prog[i] = p; show(); }).then(() => { prog[i] = 1; show(); }); });
  await store.ready;
  hooks = createHooks({ G, $, A, BUILTIN, allDefs, toast, sfx, store, canvas, renderer, requestSnapshot, kitchenRect: () => safeRect(), getShop: () => shop, recheckRotate: () => syncRotate(), setHeat, relayout: () => onResize(true) });
  await hooks.ready;
  sfx.muted = store.get('ty-muted') === '1'; syncMute();
  try {
    const saved = JSON.parse(store.get('ty-user') || '[]');
    for (const s of saved) { const d = { ...s, user: true }; await buildUserDef(d); userDefs.push(d); }
  } catch { /* ignore broken storage */ }

  shop = createShop({
    A, BUILTIN, allDefs, toast, sfx, bowlInfo, bowlInfos, resetKitchen, activeBowl: () => activeBowl,
    serveBowl: (i) => clearBowl(BOWLS[i], 'serve'),
    setPaused: (p) => { G.shopPaused = p; },
    setUnlock: (u) => { G.unlock = u; PLATES.forEach((h, i) => { h.group.visible = i < (u.plates || 0); }); renderTray(); renderExtras(); updateMeters(); goal = computeGoal('kitchen'); applyCamera(0, true); },
    relayout: () => requestAnimationFrame(() => { goal = computeGoal('kitchen'); }),
    onDayStart: (d) => { updateTip(); hooks.onDayStart(d); },
    beforeDay: (d, go) => hooks.beforeDay(d, go),
    onDayEnd: (r) => hooks.onDayEnd(r),
    onServed: (r) => hooks.onServe(r),
  });
  renderTray(); renderExtras();
  setHeat(0);
  G.ready = true;
  onResize(true);
  $('loading').classList.add('fade');
  setTimeout(() => $('loading').classList.add('hidden'), 600);
  shop.showTitle();
  updateTip(true);
  requestAnimationFrame(tick);
  // debug hooks for QA
  window.__ty = { shop, bowlInfo, bowlInfos, BOWLS, PLATES, BOWL, plateToBowl, routeFor, bin, selectBowl, trash, dropTarget, get activeBowl() { return activeBowl; }, toggleExtra: (id) => toggleExtra(EXTRAS.find((x) => x.id === id)), dumpBowl, allLoaded: () => BUILTIN.every((d) => d.kind), advance: (sec) => { for (let i = 0; i < sec / 0.05; i++) update(0.05, 0.05); updateTip(); updateMeters(); }, G, dropIntoPot, scoop, addCold, setHeat, defs: allDefs, camera, BUILTIN };
})();
