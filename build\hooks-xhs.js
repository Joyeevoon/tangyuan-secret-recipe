// Mini-tool build: follow the author (Day 2+ gate), share each day to Xiaohongshu, leaderboard,
// equipment shop (the big fire costs coins), synthesised background music.
import { buildVersion, withTimeout } from './store-xhs.js';
const TIMEOUT = { status: 2500, follow: 20000, rank: 4000, temp: 2500, post: 8000 };
const LATE = { late: true };

const A = 'assets/runtime/';
const AVATAR = A + 'avatar-author-pudding-200.webp';
const AUTHOR = '布丁爱吃布丁';
const BIG_FIRE_PRICE = 100;
const XKEY = 'ty-xhs-v1';
const TAGS = [
  { id: '615c516306ae0200010f0bdc', name: '崩坏星穹铁道' },
  { id: '6ad99fcf023b000000000001', name: '崩铁小工具必吃榜' },
  { id: '5c10c47402e26b0001477b26', name: '阿哈' },
  { id: '670755a655373900016a92e0', name: '布丁爱吃布丁' },
  { id: '6a7d9e7c023a000000000001', name: 'netastudio' },
];
const PERIODS = [['day', '今日'], ['week', '本周'], ['month', '本月'], ['all', '总榜']];

function h(tag, cls, html) { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function loadImg(src) { return new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; }); }

export function createHooks(api) {
  const { $, store, toast, sfx } = api;
  const mt = () => window.xhs && window.xhs.miniTool;
  const has = (fn) => { const m = mt(); return !!m && typeof m[fn] === 'function'; };
  const shop = () => api.getShop();
  let ver = 0;
  let st = { wallet: 0, bigFire: false, best: {} };
  try { st = Object.assign(st, JSON.parse(store.get(XKEY) || '{}')); } catch (e) { /* fresh */ }
  const save = () => store.set(XKEY, JSON.stringify(st));
  let followStatus = -1, followPending = false, canFollow = false, rankOn = false, skipOnce = false;
  let snaps = [], lastResult = null, sharing = false;
  const rankCache = {};
  let rankPeriod = 'day';

  // ------------------------------------------------------------ UI
  function buildUI() {
    if ($('xFollow')) return;
    // a small author pill in the top bar
    const pill = h('button', 'follow-pill hidden', `<img src="${AVATAR}" alt=""><span>关注</span>`);
    pill.type = 'button'; pill.id = 'xFollow';
    pill.addEventListener('click', () => { sfx.unlock(); doFollow(); });
    document.querySelector('.top-actions').insertBefore(pill, document.querySelector('.top-actions').firstChild);
    // front page: author card + leaderboard / shop / wallet
    const lead = document.querySelector('#title .lead');
    const card = h('div', 'author-card', `<img class="author-av" src="${AVATAR}" alt=""><div class="author-meta"><small>作者</small><b>${AUTHOR}</b></div>`);
    lead.parentNode.insertBefore(card, lead.nextSibling);
    // the front page carries no follow button: hide the top-bar pill while it is open
    const title = $('title');
    const syncHome = () => document.body.classList.toggle('x-home', !title.classList.contains('hidden'));
    syncHome(); new MutationObserver(syncHome).observe(title, { attributes: true, attributeFilter: ['class'] });
    const row = h('div', 'x-title-row', `<button type="button" class="x-tile x-rank-entry" id="xRankBtn"><img src="${A}icon-trophy-leaderboard-200.webp" alt=""><span>排行榜</span></button><button type="button" class="x-tile" id="xShopBtn"><img src="${A}icon-big-fire-stove-shop-200.webp" alt=""><span>装备店</span></button><div class="x-wallet"><img src="${A}icon-coin-heart-topping-200.webp" alt=""><b id="xWallet">0</b><small>金库</small></div>`);
    const days = $('dayList'); days.parentNode.insertBefore(row, days.nextSibling);
    // result screen: share + earnings + entries
    const acts = document.querySelector('#dayResult .sheet-actions');
    const foot = h('div', 'x-foot'); acts.parentNode.insertBefore(foot, acts); foot.appendChild(acts);
    const res = h('div', 'x-result', `<button type="button" class="x-share" id="xShare"><img src="${A}icon-camera-share-200.webp" alt=""><span id="xShareText">分享今日营业到小红书</span></button><div class="x-result-row"><span class="x-earn" id="xEarn"></span><button type="button" class="x-mini x-rank-entry" id="xRankBtn2">排行榜</button><button type="button" class="x-mini" id="xShopBtn2">装备店</button></div>`);
    foot.insertBefore(res, acts);
    // modals
    const app = $('app');
    app.appendChild(h('section', 'modal hidden', `<div class="sheet x-rank"><div class="sheet-head"><span class="label-black">营业排行榜</span><span class="script">Leaderboard</span><button id="xRankClose" class="x" type="button" aria-label="关闭">×</button></div><div class="seg x-rank-tabs" id="xRankTabs">${PERIODS.map(([k, n]) => `<button type="button" data-p="${k}">${n}</button>`).join('')}</div><div class="x-my" id="xMy"></div><ol class="x-list" id="xList"></ol><p class="x-rule">排行分数 = 五天各自最好的一次营业额相加，重玩某一天刷新纪录也会计入。</p></div>`)).id = 'xRank';
    app.appendChild(h('section', 'modal hidden', `<div class="sheet x-shop"><div class="sheet-head"><span class="label-black">装备店</span><span class="script">Upgrades</span><button id="xShopClose" class="x" type="button" aria-label="关闭">×</button></div><div class="x-shop-wallet"><img src="${A}icon-coin-heart-topping-200.webp" alt=""><span>金库</span><b id="xShopWallet">0</b></div><div class="x-item"><img src="${A}icon-big-fire-stove-shop-200.webp" alt=""><div class="x-item-meta"><b>大火灶</b><p>解锁大火：汤圆熟得快一倍，但大火会起浮沫，记得加冷水。</p><small>每天营业赚到的金币都会存进金库</small></div><button type="button" class="btn red" id="xBuyFire">${BIG_FIRE_PRICE} 金币</button></div></div>`)).id = 'xShop';

    // the day card asks for a follow before Day 2+ opens; the home screen never asks
    const dayGate = h('div', 'x-day-gate hidden', `<img src="${AVATAR}" alt=""><div class="x-day-gate-meta"><b>关注作者后开门营业</b><small>Day 2 起需要关注布丁爱吃布丁，关注一次就能一直玩</small><button type="button" class="x-day-follow" id="xDayFollow">关注作者</button><button type="button" class="x-link hidden" id="xDaySkip">暂时无法确认，先开门营业</button></div>`);
    dayGate.id = 'xDayGate';
    const openBtn = $('btnOpenShop');
    // right under the day's title, so on a short phone it is the first thing you see
    const firstBlock = document.querySelector('#dayCard .dc-block');
    firstBlock.parentNode.insertBefore(dayGate, firstBlock);
    $('xDayFollow').addEventListener('click', () => { sfx.unlock(); followThenOpen(); });
    $('xDaySkip').addEventListener('click', () => { skipOnce = true; openBtn.click(); });
    $('dayCard').addEventListener('click', (e) => {
      const hit = e.target && e.target.closest ? e.target.closest('#btnOpenShop') : null;
      if (!hit || !needsFollow()) return;
      e.stopPropagation(); e.preventDefault();
      sfx.unlock(); followThenOpen();
    }, true);
    [$('xRankBtn'), $('xRankBtn2')].forEach((b) => b.addEventListener('click', () => { sfx.unlock(); openRank(); }));
    [$('xShopBtn'), $('xShopBtn2')].forEach((b) => b.addEventListener('click', () => { sfx.unlock(); openShop(); }));
    $('xRankClose').addEventListener('click', () => shop().closeM('xRank'));
    $('xShopClose').addEventListener('click', () => shop().closeM('xShop'));
    $('xRankTabs').querySelectorAll('button').forEach((b) => b.addEventListener('click', () => { rankPeriod = b.dataset.p; renderRank(); }));
    $('xBuyFire').addEventListener('click', buyFire);
    $('xShare').addEventListener('click', share);
    renderWallet(); renderFollow();
  }
  function renderWallet() {
    $('xWallet').textContent = st.wallet; $('xShopWallet').textContent = st.wallet;
    const b = $('xBuyFire');
    if (st.bigFire) { b.textContent = '已拥有'; b.disabled = true; }
    else { b.disabled = st.wallet < BIG_FIRE_PRICE; b.textContent = st.wallet < BIG_FIRE_PRICE ? `还差 ${BIG_FIRE_PRICE - st.wallet} 金币` : `${BIG_FIRE_PRICE} 金币购买`; }
  }

  // ------------------------------------------------------------ follow the author (client 9.51+)
  function renderFollow() {
    const ok = followStatus === 1 || followStatus === 2;
    const pill = $('xFollow');
    pill.classList.toggle('hidden', !canFollow);
    pill.classList.toggle('on', ok); pill.lastChild.textContent = ok ? (followStatus === 2 ? '作者' : '已关注') : '关注';
    renderDayGate();
  }
  async function refreshFollow() {
    if (!canFollow) return followStatus;
    const r = await withTimeout(() => mt().getFollowStatus(), TIMEOUT.status, null);
    followStatus = r && typeof r.follow_status === 'number' ? r.follow_status : -1;
    renderFollow(); return followStatus;
  }
  async function doFollow() {
    if (!canFollow) { toast('请在小红书 App 中打开，就能关注作者'); return followStatus; }
    if (followPending) return followStatus;
    if (followStatus === 1 || followStatus === 2) return followStatus;
    followPending = true; renderFollow();
    try {
      const r = await new Promise((res, rej) => {
        let done = false; const t = setTimeout(() => { if (!done) { done = true; res(LATE); } }, TIMEOUT.follow);
        try { Promise.resolve(mt().followAuthor()).then((v) => { if (!done) { done = true; clearTimeout(t); res(v); } }, (e) => { if (!done) { done = true; clearTimeout(t); rej(e); } }); } catch (e) { done = true; clearTimeout(t); rej(e); }
      });
      if (r === LATE) { toast('关注窗口没有响应，可以再点一次'); return -1; }
      followStatus = r && typeof r.follow_status === 'number' ? r.follow_status : -1;
      if (followStatus === 1) toast('关注成功，谢谢你！Day 2～5 已解锁');
      else if (followStatus === -1) toast('关注没有成功，稍后再试一次');
    } catch (err) {
      if (err && err.errCode === 15404) toast('今天的关注提醒次数用完了，明天再来');
      else if (err && err.errCode !== 20002 && err.errCode !== 10003) toast('关注没有成功，稍后再试一次');
    } finally { followPending = false; renderFollow(); }
    return followStatus;
  }
  // Day 2 and later need the follow: asked for on the day card, never over the home screen
  const needsFollow = () => canFollow && !!shop() && shop().S.day >= 2 && followStatus !== 1 && followStatus !== 2 && !skipOnce;
  function renderDayGate() {
    const gate = $('xDayGate'); if (!gate) return;
    const need = needsFollow();
    gate.classList.toggle('hidden', !need);
    $('xDaySkip').classList.toggle('hidden', followStatus !== -1);
    $('btnOpenShop').textContent = need ? '关注后开门营业' : '开门营业';
  }
  async function followThenOpen() {
    const s = await doFollow();
    renderDayGate();
    if (s === 1 || s === 2) $('btnOpenShop').click();
  }
  function beforeDay(day, go) {
    skipOnce = false;
    go();                                   // the day card opens straight away
    renderDayGate();
    if (day >= 2 && canFollow) refreshFollow().then(renderDayGate);
  }

  // ------------------------------------------------------------ equipment shop
  function openShop() { renderWallet(); shop().openM('xShop'); }
  function buyFire() {
    if (st.bigFire || st.wallet < BIG_FIRE_PRICE) return;
    st.wallet -= BIG_FIRE_PRICE; st.bigFire = true; save();
    renderWallet(); api.setHeat(api.G.heat);
    sfx.ding(); toast('买到大火灶啦！点火力按钮就能切换大火');
  }

  // ------------------------------------------------------------ leaderboard (client 9.51+, beta)
  const totalBest = () => Object.keys(st.best).reduce((a, k) => a + (st.best[k] || 0), 0);
  function setRankOn(on) { rankOn = on; document.querySelectorAll('.x-rank-entry').forEach((e) => e.classList.toggle('hidden', !on)); }
  async function submitScore() {
    if (!rankOn) return;
    const score = totalBest(); if (score <= 0) return;
    try { const r = await withTimeout(() => mt().submitScore({ board: 1, score }).catch((e) => ({ err: e })), TIMEOUT.rank, null); if (r && r.err && r.err.errCode === 1005) setRankOn(false); else Object.keys(rankCache).forEach((k) => delete rankCache[k]); }
    catch (e) { /* optional */ }
  }
  async function fetchRank(period) {
    const c = rankCache[period];
    if (c && Date.now() - c.at < 45000) return c;
    for (const wait of [0, 500, 1000, 2000, 4000]) {
      if (wait) await sleep(wait);
      try {
        const call = (fn) => withTimeout(() => mt()[fn]({ board: 1, period }).then((v) => ({ v }), (e) => ({ e })), TIMEOUT.rank, { e: { errMsg: 'timeout' } });
        const a = await call('getRankList'); if (a.e) throw a.e;
        const bq = await call('getMyRank'); if (bq.e) throw bq.e;
        const list = a.v, my = bq.v;
        const r = { at: Date.now(), list: (list && list.data) || [], my: my || {} };
        rankCache[period] = r; return r;
      } catch (e) {
        if (e && e.errCode === 2002) continue;            // board warming up: back off, don't show it as empty
        if (e && e.errCode === 1005) setRankOn(false);
        throw e;
      }
    }
    throw new Error('rank not ready');
  }
  function openRank() { shop().openM('xRank'); renderRank(); }
  async function renderRank() {
    $('xRankTabs').querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.p === rankPeriod));
    const list = $('xList'), my = $('xMy');
    list.innerHTML = '<li class="x-empty">排行榜加载中…</li>';
    my.innerHTML = `<span>我的排行分</span><b>${totalBest()}</b><em>…</em>`;
    const period = rankPeriod;
    try {
      const r = await fetchRank(period);
      if (period !== rankPeriod) return;
      const m = r.my || {};
      const place = m.status === 'EXACT' ? `第 ${m.rank} 名` : m.status === 'OVER_LIMIT' ? '500 名以外' : '还没上榜';
      my.innerHTML = `<span>我的排行分</span><b>${totalBest()}</b><em>${place}</em>`;
      list.innerHTML = r.list.length ? r.list.map((x) => `<li class="r${x.rank <= 3 ? x.rank : ''}"><i>${x.rank}</i><span>${String(x.nickname || '小红薯').replace(/[<>&]/g, '')}</span><b>${x.score}</b></li>`).join('') : '<li class="x-empty">还没有人上榜，快来当第一名！</li>';
    } catch (e) {
      if (period !== rankPeriod) return;
      list.innerHTML = `<li class="x-empty">${rankOn ? '排行榜暂时打不开，稍后再试' : '当前版本暂不支持排行榜'}</li>`;
      my.innerHTML = `<span>我的排行分</span><b>${totalBest()}</b><em></em>`;
    }
  }

  // ------------------------------------------------------------ photos of the day + share to Xiaohongshu
  function onDayStart() { snaps = []; }
  function onServe(r) {
    if (snaps.length >= 6) snaps.shift();
    api.requestSnapshot((gl) => {
      // only the kitchen between the panels, not the empty canvas behind the UI
      const k = api.kitchenRect(), sc = gl.width / window.innerWidth;
      const sx = Math.max(0, k.x0 * sc), sy = Math.max(0, k.y0 * sc), sw = Math.min(gl.width - sx, (k.x1 - k.x0) * sc), sh = Math.min(gl.height - sy, (k.y1 - k.y0) * sc);
      const w = 720, hgt = Math.round(w * sh / sw);
      const c = document.createElement('canvas'); c.width = w; c.height = hgt;
      const g = c.getContext('2d');
      // the 3D canvas is transparent: paint the shop's cream and crimson behind it first
      const bg = g.createRadialGradient(w * 0.7, hgt * 0.4, 10, w * 0.7, hgt * 0.4, w); bg.addColorStop(0, '#fbf9f5'); bg.addColorStop(1, '#e4dcd0');
      g.fillStyle = bg; g.fillRect(0, 0, w, hgt);
      g.fillStyle = '#9a1520'; heartPath(g, w * 0.08, hgt * 0.05, w * 0.42); g.fill();
      g.drawImage(gl, sx, sy, sw, sh, 0, 0, w, hgt);
      snaps.push({ url: c.toDataURL('image/jpeg', 0.84), w, h: hgt, guest: r.guest.name, pay: r.pay, combo: r.combo });
    });
  }
  function onDayEnd(r) {
    lastResult = r;
    st.wallet += r.coins;
    st.best[r.day] = Math.max(st.best[r.day] || 0, r.coins);
    save(); renderWallet();
    $('xEarn').innerHTML = `金库 <b>+${r.coins}</b>（共 ${st.wallet}）`;
    $('xShare').disabled = false; $('xShareText').textContent = '分享今日营业到小红书';
    submitScore();
  }
  function roundRect(g, x, y, w, hh, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + hh, r); g.arcTo(x + w, y + hh, x, y + hh, r); g.arcTo(x, y + hh, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function heartPath(g, cx, cy, s) { g.beginPath(); g.moveTo(cx, cy + s * 0.9); g.bezierCurveTo(cx - s * 1.6, cy - s * 0.1, cx - s * 0.9, cy - s * 1.4, cx, cy - s * 0.6); g.bezierCurveTo(cx + s * 0.9, cy - s * 1.4, cx + s * 1.6, cy - s * 0.1, cx, cy + s * 0.9); g.closePath(); }
  function paintFrame(g, W, H) {
    const bg = g.createLinearGradient(0, 0, W, H); bg.addColorStop(0, '#b51c26'); bg.addColorStop(1, '#5a0a10');
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    g.globalAlpha = 0.12; g.fillStyle = '#fff'; heartPath(g, W * 0.82, H * 0.16, 260); g.fill(); g.globalAlpha = 1;
    g.fillStyle = '#fff'; g.font = '86px Pinyon, serif'; g.textAlign = 'left'; g.fillText('Secret Recipe', 64, 140);
    g.font = 'bold 34px "Songti SC", "Noto Serif SC", serif'; g.fillStyle = '#f6e7d2'; g.fillText('心 动 汤 圆 铺', 70, 196);
  }
  async function composeCard(r) {
    const W = 1080, H = 1440, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
    try { if (document.fonts && document.fonts.load) await document.fonts.load('86px Pinyon'); } catch (e) { /* system font */ }
    paintFrame(g, W, H);
    g.fillStyle = '#1a1214'; g.fillRect(82, 262, 916, 1080);
    g.fillStyle = '#fbf9f5'; g.fillRect(70, 250, 916, 1080);
    g.strokeStyle = '#1a1214'; g.lineWidth = 3; g.strokeRect(70, 250, 916, 1080);
    const cfg = shop().DAYS[r.day - 1];
    g.fillStyle = '#1a1214'; g.fillRect(118, 300, 210, 54); g.fillStyle = '#fff'; g.font = '30px "Songti SC", serif'; g.fillText('营 业 日 记', 140, 338);
    g.fillStyle = '#6d0d14'; g.font = '70px Pinyon, serif'; g.fillText('Day', 118, 460); g.font = 'bold 120px "Songti SC", serif'; g.fillText(String(r.day), 250, 470);
    g.fillStyle = '#1a1214'; g.font = 'bold 52px "Songti SC", serif'; g.fillText(cfg.title, 370, 420); g.font = '30px "Songti SC", serif'; g.fillStyle = '#6e6260'; g.fillText(cfg.sub, 372, 466);
    g.font = '86px serif'; g.fillStyle = '#a3161f'; g.fillText('★'.repeat(r.stars), 118, 590); g.fillStyle = '#e2d9cc'; g.fillText('★'.repeat(3 - r.stars), 118 + 92 * r.stars, 590);
    const rows = [['今日收入', `${r.coins} 金币`], ['满意客人', `${r.served} 位`], ['最高连击', r.comboMax > 1 ? `×${r.comboMax}` : '—'], ['神秘客户', r.scott ? '斯科特来暗访过' : '今天没出现']];
    g.font = '36px "Songti SC", serif';
    rows.forEach(([a, b], i) => { const y = 670 + i * 66; g.fillStyle = '#4d4245'; g.textAlign = 'left'; g.fillText(a, 118, y); g.fillStyle = '#a3161f'; g.textAlign = 'right'; g.fillText(b, 938, y); g.strokeStyle = '#e2d9cc'; g.setLineDash([8, 8]); g.beginPath(); g.moveTo(118, y + 22); g.lineTo(938, y + 22); g.stroke(); g.setLineDash([]); });
    g.textAlign = 'left';
    // the guests who came today
    const ids = []; r.guests.forEach((id) => { if (ids.indexOf(id) < 0) ids.push(id); });
    const people = ids.map((id) => shop().CUSTOMERS.find((x) => x.id === id)).filter(Boolean).slice(0, 8);
    g.fillStyle = '#1a1214'; g.fillRect(118, 960, 210, 50); g.fillStyle = '#fff'; g.font = '28px "Songti SC", serif'; g.fillText('今天的客人', 140, 995);
    const imgs = await Promise.all(people.map((p) => loadImg(p.img)));
    const size = 172, gap = 16, per = Math.min(4, people.length || 1);
    people.forEach((p, i) => {
      const col = i % per, rowi = Math.floor(i / per), x = 118 + col * (size + gap + 22), y = 1030 + rowi * (size + 50);
      g.fillStyle = '#fdecee'; roundRect(g, x, y, size, size, 22); g.fill();
      if (imgs[i]) g.drawImage(imgs[i], x + 6, y + 6, size - 12, size - 12);
      g.fillStyle = '#1a1214'; g.font = '26px "Songti SC", serif'; g.textAlign = 'center'; g.fillText(p.name, x + size / 2, y + size + 34); g.textAlign = 'left';
    });
    const av = await loadImg(AVATAR);
    if (av) { g.save(); g.beginPath(); g.arc(118, 1390, 30, 0, Math.PI * 2); g.clip(); g.drawImage(av, 88, 1360, 60, 60); g.restore(); }
    g.fillStyle = '#f6e7d2'; g.font = '28px "Songti SC", serif'; g.fillText(`作者 ${AUTHOR} · 小红书小工具「心动汤圆铺」`, 162, 1400);
    return c.toDataURL('image/jpeg', 0.88);
  }
  async function composeSnap(s, i, day) {
    const W = 1080, H = 1440, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
    paintFrame(g, W, H);
    const pw = 960, ph = Math.round(pw * s.h / s.w), x = 60, y = 290;
    g.fillStyle = '#fff'; g.fillRect(x - 24, y - 24, pw + 48, ph + 170);
    const img = await loadImg(s.url); if (img) g.drawImage(img, x, y, pw, ph);
    g.fillStyle = '#1a1214'; g.font = 'bold 44px "Songti SC", serif'; g.fillText(`第 ${i + 1} 碗 · ${s.guest}`, x, y + ph + 74);
    g.fillStyle = '#a3161f'; g.font = '36px "Songti SC", serif'; g.fillText(`+${s.pay} 金币${s.combo > 1 ? ` · 连击 ×${s.combo}` : ''}`, x, y + ph + 124);
    g.fillStyle = '#f6e7d2'; g.font = '32px "Songti SC", serif'; g.fillText(`DAY ${day} 营业中`, x, H - 90);
    return c.toDataURL('image/jpeg', 0.86);
  }
  async function share() {
    if (sharing || !lastResult) return;
    const m = mt();
    if (!m || typeof m.postNote !== 'function') { toast('请在小红书 App 里打开小工具再分享'); return; }
    sharing = true; $('xShare').disabled = true; $('xShareText').textContent = '正在冲洗照片…';
    try {
      const r = lastResult;
      const pages = [await composeCard(r)];
      const pick = snaps.slice(-4);
      for (let i = 0; i < pick.length; i++) pages.push(await composeSnap(pick[i], snaps.length - pick.length + i, r.day));
      const urls = [];
      let tempOk = typeof m.writeTempFile === 'function';
      for (const u of pages) {
        if (tempOk) { const t = await withTimeout(() => m.writeTempFile({ data: u }), TIMEOUT.temp, null); if (t && t.filePath) { urls.push(t.filePath); continue; } tempOk = false; }
        urls.push(u);
      }
      const cfg = shop().DAYS[r.day - 1];
      const title = `心动汤圆铺 Day${r.day} 营业日记`.slice(0, 20);
      const content = `今天在「心动汤圆铺」营业 Day ${r.day}「${cfg.title}」：收入 ${r.coins} 金币，招待了 ${r.served} 位客人${r.scott ? '，神秘客户斯科特也来暗访了' : ''}${r.comboMax > 1 ? `，最高连击 ×${r.comboMax}` : ''}！${'★'.repeat(r.stars)}\n汤圆煮得软糯又 Q 弹，快来一起开店～`;
      const base = { title, content: content.slice(0, 1000), mediaInfo: { image_resources: urls.map((u) => ({ url: u })) } };
      const post = (o) => new Promise((res, rej) => {
        let done = false; const t = setTimeout(() => { if (!done) { done = true; res(LATE); } }, TIMEOUT.post);
        try { Promise.resolve(m.postNote(o)).then((v) => { if (!done) { done = true; clearTimeout(t); res(v); } }, (e) => { if (!done) { done = true; clearTimeout(t); rej(e); } }); } catch (e) { done = true; clearTimeout(t); rej(e); }
      });
      let r2;
      try {
        r2 = await post(Object.assign({}, base, { tags: TAGS.map((t) => t.id).join(','), componentMounted: true }));
      } catch (e) {
        // if the extra topic fields are refused, send only the documented fields with the topics written into the text
        if (e && (e.errCode === 10001 || /param|参数/i.test(String(e.errMsg || '')) || e instanceof TypeError)) {
          r2 = await post(Object.assign({}, base, { content: (content + '\n' + TAGS.map((t) => '#' + t.name).join(' ')).slice(0, 1000) }));
        } else throw e;
      }
      // the call only settles once the note is published, so a long wait is normal: just give the button back
      if (r2 === LATE) { $('xShareText').textContent = '分享今日营业到小红书'; return; }
      $('xShareText').textContent = '已打开发布页';
    } catch (e) {
      $('xShareText').textContent = '分享今日营业到小红书';
      toast('没有发出去，可以再试一次');
    } finally { sharing = false; $('xShare').disabled = false; }
  }

  // ------------------------------------------------------------ background music: pentatonic tune made in WebAudio (no audio files)
  let bgm = 0;
  function startBgm() {
    const ctx = sfx.ctx; if (!ctx || bgm) return;
    const out = ctx.createGain(); out.gain.value = 0.3; out.connect(sfx.master);
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2800; lp.connect(out);
    const mtof = (n) => 440 * Math.pow(2, (n - 69) / 12);
    const chords = [[48, 55, 64], [45, 52, 60], [41, 48, 57], [43, 50, 59]];
    const _ = 0;
    const tune = [76, _, 79, _, 81, 79, 76, _, 72, _, 76, _, 74, 72, 69, _, 69, _, 72, _, 74, _, 72, 69, 67, _, 69, 72, 74, _, _, _,
      76, 79, 81, _, 84, _, 81, 79, 76, _, 74, 72, 69, _, 72, _, 74, _, 76, _, 79, _, 76, 74, 72, _, _, _, _, _, _, _];
    const eighth = 60 / 92 / 2;
    let step = 0, next = ctx.currentTime + 0.15;
    function voice(t, freq, type, peak, decay, dest) {
      const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.value = freq;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
      o.connect(g); g.connect(dest); o.start(t); o.stop(t + decay + 0.05);
    }
    function pad(t, notes, dur) {
      notes.forEach((n) => {
        const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.value = mtof(n + 12);
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.018, t + 0.5); g.gain.setValueAtTime(0.018, t + dur - 0.4); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(g); g.connect(lp); o.start(t); o.stop(t + dur + 0.05);
      });
    }
    function wood(t) {
      if (!sfx.noise) return;
      const s = ctx.createBufferSource(); s.buffer = sfx.noise;
      const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 2200; f.Q.value = 6;
      const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.05, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
      s.connect(f); f.connect(g); g.connect(lp); s.start(t, Math.random()); s.stop(t + 0.08);
    }
    function schedule() {
      if (document.hidden) { next = ctx.currentTime + 0.15; return; }
      while (next < ctx.currentTime + 0.4) {
        const bar = Math.floor(step / 8), inBar = step % 8, chord = chords[bar % 4];
        if (inBar === 0) { pad(next, chord, eighth * 8); voice(next, mtof(chord[0] - 12), 'sine', 0.05, 0.5, lp); }
        if (inBar === 4) voice(next, mtof(chord[0] - 12), 'sine', 0.035, 0.4, lp);
        if (inBar === 2 || inBar === 6) wood(next);
        const n = tune[step % tune.length];
        if (n) { voice(next, mtof(n), 'triangle', 0.07, 0.9, lp); voice(next, mtof(n) * 2, 'sine', 0.018, 0.5, lp); }
        next += eighth; step = (step + 1) % 64;
      }
    }
    bgm = setInterval(schedule, 120);
    document.addEventListener('visibilitychange', () => {
      try { if (document.hidden) ctx.suspend(); else ctx.resume(); } catch (e) { /* ignore */ }
    });
  }
  function frame() { if (!bgm && sfx.ctx) startBgm(); }

  const ready = withTimeout(() => (async () => {
    ver = await buildVersion();
    canFollow = ver >= 9510 && has('followAuthor') && has('getFollowStatus');
    buildUI();
    setRankOn(ver >= 9510 && has('submitScore') && has('getRankList') && has('getMyRank'));
    if (canFollow) refreshFollow();
  })(), 2500, null).then(() => { if (!$('xFollow')) { buildUI(); setRankOn(false); } });

  return {
    ready, beforeDay, onDayEnd, onServe, onDayStart, frame,
    canBigFire: () => !!st.bigFire,
    bigFireDenied() { toast(`大火要先在装备店用 ${BIG_FIRE_PRICE} 金币买大火灶`); document.querySelectorAll('#xShopBtn, #xShopBtn2').forEach((b) => b.classList.add('attn')); },
    allowPortrait: () => true,
  };
}
