// Build the Xiaohongshu mini-tool package of 心动汤圆铺.
// usage: node build-xhs.mjs <projectDir> <outDir> <nodeModulesDir> <modelsDir>
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const [,, PROJ, OUT, NM, MODELS] = process.argv;
const require = createRequire(path.join(NM, 'x.js'));
const esbuild = require('esbuild');
const T = path.join(NM, 'three162');
const BUILD = path.join(PROJ, 'build');

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });

// ---------------------------------------------------------------- JS: one classic ES2017 script
const swap = { target: 'target-xhs.js', models: 'models-xhs.js', store: 'store-xhs.js', hooks: 'hooks-xhs.js' };
await esbuild.build({
  entryPoints: [path.join(BUILD, 'entry-xhs.js')],
  bundle: true, format: 'iife', target: ['chrome61', 'es2017'], minify: true, legalComments: 'none', charset: 'utf8',
  outfile: path.join(OUT, 'app.js'),
  plugins: [{
    name: 'xhs',
    setup(b) {
      b.onResolve({ filter: /^three$/ }, () => ({ path: path.join(T, 'build/three.module.js') }));
      b.onResolve({ filter: /^three\/addons\// }, (a) => ({ path: path.join(T, 'examples/jsm', a.path.slice('three/addons/'.length)) }));
      b.onResolve({ filter: /^\.\/(target|models|store|hooks)\.js$/ }, (a) => (a.importer.includes(`${path.sep}js${path.sep}`) ? { path: path.join(BUILD, swap[a.path.slice(2, -3)]) } : undefined));
      // fold the build target so Neta-only branches leave the bundle entirely
      b.onLoad({ filter: /[\\/]js[\\/][^\\/]+\.js$/ }, (a) => {
        let c = fs.readFileSync(a.path, 'utf8');
        c = c.replace(/^import \{ TARGET \} from '\.\/target\.js';\r?\n/m, '').replace(/\bTARGET\b/g, "'xhs'");
        return { contents: c, loader: 'js' };
      });
    },
  }],
});

// ---------------------------------------------------------------- CSS: Chrome 61 baseline + enhancements
function transformCss(src) {
  let s = src.replace(/url\("\.\.\/assets\//g, 'url("./assets/');
  // logical shorthand -> physical sides
  s = s.replace(/(^|[;{\s])inset:\s*([^;}]+?)\s*;/g, (m, pre, v) => {
    const p = v.trim().split(/\s+/);
    const [t, r, bt, l] = p.length === 1 ? [p[0], p[0], p[0], p[0]] : p.length === 2 ? [p[0], p[1], p[0], p[1]] : p.length === 3 ? [p[0], p[1], p[2], p[1]] : p;
    return `${pre}top: ${t}; right: ${r}; bottom: ${bt}; left: ${l};`;
  });
  // dynamic viewport units: plain vh first
  s = s.replace(/([a-z-]+):\s*([^;{}]*\b\d+(?:\.\d+)?[ds]vh[^;{}]*);/g, (m, prop, v) => `${prop}: ${v.replace(/(\d+(?:\.\d+)?)[ds]vh/g, '$1vh')}; ${prop}: ${v};`);
  // safe areas: simulator variables first, real env() on devices, 0 on engines without env()
  s = s.replace(/env\((safe-area-inset-(?:top|right|bottom|left))\)/g, 'var(--$1, env($1, 0px))');
  // grid gaps: Chrome 61 only reads the grid- prefixed names
  s = s.replace(/(^|[;{\s])(row-gap|column-gap|gap):\s*([^;}]+);/g, (m, pre, prop, v) => `${pre}grid-${prop}: ${v}; ${prop}: ${v};`);
  return s;
}
// Flex gap needs a behaviour check; generate margin fallbacks for every flex container that uses gap.
function flexGapFallbacks(src) {
  const out = [];
  const known = {};   // selector -> {display, dir, wrap}
  const re = /(@media[^{]+)\{|([^{}@]+)\{([^{}]*)\}|\}/g;
  const scope = [];
  let m;
  const rules = [];
  while ((m = re.exec(src))) {
    if (m[1]) { scope.push(m[1].trim()); continue; }
    if (m[0] === '}') { scope.pop(); continue; }
    const sels = m[2].split(',').map((x) => x.trim()).filter(Boolean), body = m[3];
    const get = (p) => { const r = new RegExp(`(?:^|[;\\s])${p}:\\s*([^;]+)`); const x = body.match(r); return x ? x[1].trim() : null; };
    const d = { display: get('display'), dir: get('flex-direction'), wrap: get('flex-wrap'), gap: get('gap'), rowGap: get('row-gap'), colGap: get('column-gap') };
    rules.push({ sels, d, media: scope[scope.length - 1] || null });
    if (!scope.length) for (const sel of sels) known[sel] = Object.assign(known[sel] || {}, Object.fromEntries(Object.entries({ display: d.display, dir: d.dir, wrap: d.wrap }).filter(([, v]) => v)));
  }
  for (const r of rules) {
    if (!r.d.gap && !r.d.rowGap && !r.d.colGap) continue;
    for (const sel of r.sels) {
      const k = Object.assign({}, known[sel] || {}, Object.fromEntries(Object.entries({ display: r.d.display, dir: r.d.dir, wrap: r.d.wrap }).filter(([, v]) => v)));
      if (!/flex/.test(k.display || '')) continue;
      const parts = (r.d.gap || '').split(/\s+/).filter(Boolean);
      const rowG = r.d.rowGap || parts[0] || '0', colG = r.d.colGap || parts[1] || parts[0] || '0';
      const pre = `html:not(.supports-flex-gap) ${sel}`;
      let css;
      if (/wrap/.test(k.wrap || '') && !/nowrap/.test(k.wrap || '')) css = `${pre} > * { margin-right: ${colG}; margin-bottom: ${rowG}; }`;
      else if (/column/.test(k.dir || '')) css = `${pre} > * + * { margin-top: ${rowG}; margin-left: 0; }`;
      else css = `${pre} > * + * { margin-left: ${colG}; margin-top: 0; }`;
      out.push(r.media ? `${r.media} { ${css} }` : css);
    }
  }
  return out.join('\n');
}
const styleSrc = fs.readFileSync(path.join(PROJ, 'css/style.css'), 'utf8');
fs.writeFileSync(path.join(OUT, 'style.css'), transformCss(styleSrc));
const xhsCss = [fs.readFileSync(path.join(BUILD, 'compat-static.css'), 'utf8'), '/* flex gap fallbacks (generated) */', flexGapFallbacks(styleSrc), fs.readFileSync(path.join(BUILD, 'xhs-ui.css'), 'utf8')].join('\n');
fs.writeFileSync(path.join(OUT, 'xhs.css'), transformCss(xhsCss));

// ---------------------------------------------------------------- HTML
let html = fs.readFileSync(path.join(PROJ, 'index.html'), 'utf8');
html = html.replace(/<script type="importmap">[\s\S]*?<\/script>\s*/, '');
html = html.replace(/<script type="module" src="js\/main\.js"><\/script>/, '<script defer src="./app.js"></script>');
html = html.replace('<link rel="stylesheet" href="css/style.css" />', '<link rel="stylesheet" href="./style.css" />\n<link rel="stylesheet" href="./xhs.css" />');
html = html.replace('href="assets/runtime/', 'href="./assets/runtime/');
html = html.replace(/<meta name="viewport"[^>]*>/, '<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover" />');
html = html.replace('<!doctype html>', '<!DOCTYPE html>').replace('<meta charset="utf-8" />', '<meta charset="UTF-8" />');
fs.writeFileSync(path.join(OUT, 'index.html'), html);

// ---------------------------------------------------------------- assets (images and fonts only; no GLB / audio / video)
const copy = (from, to) => { fs.mkdirSync(path.dirname(to), { recursive: true }); fs.copyFileSync(from, to); };
for (const f of fs.readdirSync(path.join(PROJ, 'assets/runtime'))) if (/\.(webp|png|jpe?g)$/i.test(f)) copy(path.join(PROJ, 'assets/runtime', f), path.join(OUT, 'assets/runtime', f));
for (const f of fs.readdirSync(path.join(PROJ, 'assets/fonts'))) if (/\.woff2?$/i.test(f)) copy(path.join(PROJ, 'assets/fonts', f), path.join(OUT, 'assets/fonts', f));
for (const f of fs.readdirSync(path.join(MODELS, 'models'))) copy(path.join(MODELS, 'models', f), path.join(OUT, 'models', f));
for (const f of fs.readdirSync(path.join(MODELS, 'assets/models'))) copy(path.join(MODELS, 'assets/models', f), path.join(OUT, 'assets/models', f));

// ---------------------------------------------------------------- self-checks
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
const files = walk(OUT).map((f) => path.relative(OUT, f).split(path.sep).join('/'));
const allowed = /\.(html|css|js|png|jpe?g|gif|webp|svg|woff2?|json)$/i;
const bad = files.filter((f) => !allowed.test(f));
const app = fs.readFileSync(path.join(OUT, 'app.js'), 'utf8');
const checks = {
  'fetch(': /\bfetch\(/, XMLHttpRequest: /XMLHttpRequest/, 'new Function': /new Function\(/, 'eval(': /\beval\(/, WebAssembly: /WebAssembly\./,
  'new Worker(': /new Worker\(/, requestFullscreen: /requestFullscreen/, 'window.open(': /window\.open\(/, 'localStorage-only': /^$/,
  'import(': /\bimport\(/, 'export ': /(^|[;}])export\s/, 'navigator.clipboard': /navigator\.clipboard/, geolocation: /navigator\.geolocation/,
  'optional chaining': /\?\.[A-Za-z_$(]/, 'nullish ??': /\?\?/, 'class fields #': /#[A-Za-z_$][\w$]*\s*(=|;|in\b)/, BigInt: /\b\d+n\b/,
  'lookbehind (?<': /\(\?<[=!]/, 'named group (?<': /\(\?<[A-Za-z]/, replaceAll: /\.replaceAll\(/, '.at(': /\.at\(-?\d/, structuredClone: /structuredClone/, 'Object.hasOwn': /Object\.hasOwn\(/,
};
const hits = Object.fromEntries(Object.entries(checks).map(([k, r]) => [k, (app.match(new RegExp(r.source, r.flags + 'g')) || []).length]));
const htmlChecks = { inlineScript: /<script(?![^>]*\bsrc=)[^>]*>/.test(html), moduleScript: /type="module"/.test(html), inlineHandlers: /\son[a-z]+="/i.test(html), externalRefs: /(src|href)="https?:/i.test(html), base: /<base\b/i.test(html), iframe: /<iframe|<object/i.test(html) };
const sizes = Object.fromEntries(['app.js', 'style.css', 'xhs.css', 'index.html'].map((f) => [f, +(fs.statSync(path.join(OUT, f)).size / 1024).toFixed(1)]));
console.log(JSON.stringify({ files: files.length, notAllowed: bad, scan: hits, html: htmlChecks, sizesKB: sizes }, null, 1));
