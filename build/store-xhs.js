// Mini-tool build: progress lives in the platform storage (client 9.46+), with browser storage as the fallback,
// and is mirrored to cloud storage (9.51+, beta) so it follows the account to another phone.
const KEYS = ['ty-shop-v1', 'ty-user', 'ty-muted', 'ty-xhs-v1', 'ty-sync-at'];
const SYNC = ['ty-shop-v1', 'ty-xhs-v1'];
const mem = {};
let useApi = false, cloud = false, cloudId = '', cloudTimer = 0;
const mt = () => window.xhs && window.xhs.miniTool;
// Platform calls can stay pending on clients that don't know them: never let one hold up the game.
export function withTimeout(call, ms, fallback) {
  return new Promise((res) => {
    let done = false;
    const finish = (v) => { if (!done) { done = true; clearTimeout(t); res(v); } };
    const t = setTimeout(() => finish(fallback), ms);
    try { Promise.resolve(call()).then(finish, () => finish(fallback)); } catch (e) { finish(fallback); }
  });
}
let booted = false;
export async function buildVersion() {
  const read = (o) => Number(o && o.miniToolEnv && o.miniToolEnv.buildVersion) || 0;
  const x = window.xhs;
  const v = read(x && x.launchOptions);
  if (v) return Math.floor(v / 1000);
  const m = mt();
  if (!m || typeof m.getLaunchOptions !== 'function') return 0;
  return Math.floor(read(await withTimeout(() => m.getLaunchOptions(), 1200, null)) / 1000);
}
function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
function lsSet(k, v) { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } }
async function init() {
  const ver = await buildVersion();
  const m = mt();
  useApi = ver >= 9460 && !!m && typeof m.getStorage === 'function' && typeof m.setStorage === 'function';
  const got = await Promise.all(KEYS.map((k) => (useApi ? withTimeout(() => m.getStorage({ key: k }), 1500, null) : Promise.resolve(null))));
  KEYS.forEach((k, i) => {
    let v = null;
    try { const r = got[i]; v = r && r.data != null ? JSON.parse(r.data) : null; } catch (e) { v = null; }
    if (v == null) v = lsGet(k);                    // older client, or first run after an upgrade
    if (v != null) { mem[k] = String(v); if (useApi) persist(k); }
  });
  // cloud copy: pick whichever save is newer
  if (ver >= 9510 && m && typeof m.queryCloudStorage === 'function') {
    const page = await withTimeout(() => m.queryCloudStorage({ collection: 'save', limit: 1 }), 2000, null);
    if (page && !booted) {
      const rec = page.items && page.items[0];
      cloud = true;
      if (rec) {
        cloudId = rec.id;
        const c = rec.content || {};
        if ((Number(c.at) || 0) > (Number(mem['ty-sync-at']) || 0)) for (const k of SYNC) if (typeof c[k] === 'string') mem[k] = c[k];
      }
    }   // no answer / 1006 not authorised: stay local
  }
}
function persist(k) {
  const m = mt();
  if (useApi) { try { const p = m.setStorage({ key: k, data: JSON.stringify(mem[k]) }); if (p && p.catch) p.catch(() => lsSet(k, mem[k])); } catch (e) { lsSet(k, mem[k]); } }
  else lsSet(k, mem[k]);
}
function pushCloud() {
  const m = mt();
  if (!cloud || !m) return;
  const content = { at: Number(mem['ty-sync-at']) || Date.now() };
  for (const k of SYNC) if (mem[k] != null) content[k] = mem[k];
  const done = (r) => { const it = r && r.data && r.data[0]; if (it && it.id) cloudId = it.id; };
  try {
    const p = cloudId ? m.updateCloudStorage({ collection: 'save', items: [{ id: cloudId, content }] }) : m.addCloudStorage({ collection: 'save', items: [{ content }] });
    if (p && p.then) p.then(done, () => {});
  } catch (e) { /* cloud is optional */ }
}
export const store = {
  ready: withTimeout(() => init(), 3500, null).then(() => { booted = true; }),
  get(k) { return mem[k] != null ? mem[k] : null; },
  set(k, v) {
    mem[k] = String(v); persist(k);
    if (SYNC.indexOf(k) >= 0) {
      mem['ty-sync-at'] = String(Date.now()); persist('ty-sync-at');
      clearTimeout(cloudTimer); cloudTimer = setTimeout(pushCloud, 2500);
    }
    return true;
  },
};
