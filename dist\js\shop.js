// The tangyuan shop: five business days, guests with orders and patience, unlocks, the guest book and day cards.
import { store } from './store.js';
const A = 'assets/runtime/';
// combo: finish the next order within 15 s of the last one (≈ one fastest cook-and-serve cycle + 3 s slack)
export const COMBO_WINDOW = 15, COMBO_STEP = 4, COMBO_CAP = 16;

// which day each tangyuan goes on sale (a new pair every two days)
export const TANG_DAY = { pom: 1, soda: 1, aha: 1, 'queen-cry': 3, 'queen-rose': 3, beret: 5, starry: 5 };

export const EXTRAS = [
  { id: 'strawberry', kind: 'sauce', name: '草莓酱', icon: 'icon-sauce-strawberry-topping-200.webp', day: 2, how: '淋出草莓色的线条' },
  { id: 'osmanthus', kind: 'topping', name: '桂花', icon: 'icon-osmanthus-jar-topping-200.webp', day: 2, how: '撒在汤圆和糖水上' },
  { id: 'choco', kind: 'sauce', name: '巧克力酱', icon: 'icon-sauce-chocolate-topping-200.webp', day: 3, how: '淋出巧克力线条' },
  { id: 'matcha', kind: 'sauce', name: '抹茶酱', icon: 'icon-sauce-matcha-topping-200.webp', day: 4, how: '淋出抹茶色的线条' },
  { id: 'chips', kind: 'topping', name: '巧克力碎', icon: 'icon-chocolate-chips-topping-200.webp', day: 4, how: '撒一把巧克力碎' },
];

const P = (n) => A + `portrait-customer-${n}-256.webp`;
export const CUSTOMERS = [
  { id: 'qiong', name: '穹', img: P('qiong'), day: 1, tang: 'pom', sauce: 'choco', top: 'chips', pat: 1,
    hello: '列车长推荐的汤圆，来一碗！', happy: '好吃！这碗我要拍照留念', angry: '饿扁了…我先去别处逛逛', wait: '还要多久呀…',
    note: '星穹列车的开拓者，什么都想尝一口' },
  { id: 'xing', name: '星', img: P('xing'), day: 1, tang: 'aha', sauce: 'strawberry', top: 'osmanthus', pat: 1,
    hello: '给我来一碗最好看的！', happy: '五星好评，下次还来', angry: '等太久啦，我去翻翻垃圾桶…', wait: '肚子在叫了…',
    note: '星穹列车的开拓者，喜欢好看的东西' },
  { id: 'danheng', name: '丹恒', img: P('danheng'), day: 1, tang: 'soda', sauce: 'matcha', top: 'osmanthus', pat: 1.25,
    hello: '一碗就好，不急。', happy: '……味道不错，谢谢。', angry: '我先回资料室了。', wait: '……',
    note: '安静的列车护卫，耐心最好' },
  { id: 'robin', name: '知更鸟', img: P('robin'), day: 2, tang: 'starry', sauce: 'strawberry', top: 'osmanthus', pat: 1,
    hello: '可以帮我做一碗甜甜的吗？♪', happy: '好像听见了幸福的旋律～', angry: '下次再来听你的汤圆歌吧…', wait: '旋律快唱完啦…',
    note: '歌声温柔的歌者，偏爱草莓酱' },
  { id: 'firefly', name: '流萤', img: P('firefly'), day: 2, tang: 'pom', sauce: 'matcha', top: 'osmanthus', pat: 1.1,
    hello: '我想尝尝……桂花的味道。', happy: '这一刻，我想好好记住。', angry: '抱歉，我得先走了…', wait: '还能再等一会儿…',
    note: '安静温柔，最爱桂花' },
  { id: 'aventurine', name: '砂金戏浪', img: P('aventurine-beach'), day: 3, tang: 'soda', sauce: 'choco', top: 'chips', pat: 0.9, gamble: true,
    hello: '押上全部筹码——来一碗！', happy: '看来今天的好运站在你这边。', angry: '这一把输了，走了走了。', wait: '筹码在等你哦～',
    note: '小费靠掷骰子：可能只给一半，也可能给 3 倍' },
  { id: 'pearl', name: '真珠', img: P('pearl'), day: 3, tang: 'queen-rose', sauce: 'strawberry', top: 'osmanthus', pat: 1,
    hello: '请为我做一碗精致的汤圆。', happy: '真是一份珍贵的甜点。', angry: '我还有约，先告辞了。', wait: '时间有些久了呢。',
    note: '优雅的贵客，喜欢玫瑰阿哈' },
  { id: 'feiying', name: '绯英', img: P('feiying'), day: 4, tang: 'beret', sauce: 'strawberry', top: 'chips', pat: 0.85,
    hello: '画了好多汤圆，想吃真的！', happy: '好吃到想马上画下来！', angry: '呜…画稿要来不及了…', wait: '截稿日在追我…',
    note: '赶稿中的画师，等不了太久' },
  { id: 'jimi', name: '叽米', img: P('jimi'), day: 4, tang: 'pom', sauce: 'matcha', top: 'chips', pat: 1, chirp: true,
    hello: '叽！（指了指菜单）', happy: '叽叽！（开心地缩回箱子）', angry: '叽……（箱子合上了）', wait: '叽？',
    note: '只会说"叽"，照着订单图标做就对了' },
  { id: 'aha', name: '啊哈', img: P('aha'), day: 5, tang: 'aha', sauce: null, top: null, pat: 0.9, chaos: true,
    hello: '好玩的汤圆，拿来～', happy: '哈哈哈哈！有趣有趣！', angry: '无聊！啊哈走了～', wait: '快点快点，好无聊～',
    note: '心血来潮，什么组合都可能点' },
  { id: 'scott', name: '斯科特', img: P('scott'), day: 0, mystery: true, pat: 1,
    hello: '嘘……我是来暗访的。店长推荐，随便配。', happy: '这家店……我会在报告里写好话的。', angry: '……（像幽灵一样消失了）', wait: '……（盯——）',
    note: '神秘客户：每天有 60% 的概率出现。点"店长推荐"：任意 2 颗以上就行，给 2.5 倍金币' },
];

export const DAYS = [
  { day: 1, title: '开张啦', sub: '星穹列车的伙伴们来捧场', customers: 4, seats: 2, gap: [15, 21], goal: 30, foam: false, plates: 0,
    rules: [['看订单', '客人卡片上写着要哪颗汤圆、要几颗'], ['下锅煮', '先开火把水烧开，再在托盘里点对应的汤圆下锅'], ['捞进碗', '浮起来、亮晶晶就熟了，点它捞进碗里'], ['端上桌', '碗里对上订单后，点客人的卡片端过去'], ['垃圾桶', '煮错、煮坏的汤圆，按住拖进垃圾桶'], ['别让人等', '卡片下面的耐心条走完，客人会生气离开']] },
  { day: 2, title: '草莓与桂花', sub: '第一次可以加配料', customers: 5, seats: 3, gap: [13, 19], goal: 60, foam: true, plates: 1,
    rules: [['淋酱', '碗里有汤圆后点「草莓酱」，每颗都会淋上酱汁线条；再点一次取消'], ['撒料', '点「桂花」，撒在汤圆和糖水上'], ['浮沫', '从今天起大火会起浮沫，满了会溢锅：汤圆被冲散、要慢一会儿才熟，记得加冷水'], ['备用盘', '多了一个备用盘（装 2 颗）：暂时用不上的熟汤圆会自动放上去，不会再煮过头；点盘里的汤圆就送进碗'], ['连击', `${COMBO_WINDOW} 秒内接连完成订单就会连击，第 2 连起每单多拿金币`]] },
  { day: 3, title: '巧克力的赌局', sub: '新汤圆和巧克力酱上新', customers: 6, seats: 3, gap: [12, 17], goal: 100, foam: true, plates: 2,
    rules: [['新汤圆', '哭哭阿哈、玫瑰阿哈上架'], ['两个备用盘', '备用盘变成两个，可以提前多煮几颗存着'], ['一碗多颗', '订单会要 2～3 颗，可以一起下锅'], ['巧克力酱', '新酱料，淋出巧克力线条'], ['砂金戏浪', '小费靠掷骰子，运气好能拿 3 倍']] },
  { day: 4, title: '抹茶午后', sub: '抹茶酱和巧克力碎', customers: 7, seats: 3, gap: [11, 16], goal: 140, foam: true, plates: 3,
    rules: [['新配料', '抹茶酱、巧克力碎解锁'], ['三个备用盘', '备用盘增加到三个'], ['混搭订单', '有人一碗点两种汤圆，看清每种各几颗'], ['叽米和绯英', '叽米只会说"叽"，照着订单图标做；绯英在赶稿，等不了太久']] },
  { day: 5, title: '啊哈的派对', sub: '最后一天，全员到齐', customers: 8, seats: 3, gap: [10, 14], goal: 190, foam: true, plates: 3,
    rules: [['新汤圆', '贝雷帽啊哈、星空啊哈上架'], ['啊哈', '点单全看心情，什么组合都可能'], ['客人更多', '节奏更快，可以同时煮好几颗'], ['最后一天', '今天达标就圆满营业啦']] },
];

const PRICE_TANG = 8, PRICE_EXTRA = 4;
const QUALITY = { 完美: 1, 软糯: 0.9, 夹生: 0.6, 煮过头: 0.5 };
const PATIENCE = [0, 100, 90, 85, 80, 75];
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const shuffle = (arr) => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

export function createShop(api) {
  const $ = (id) => document.getElementById(id);
  const KEY = 'ty-shop-v1';
  let save = { maxDay: 1, stars: {}, met: {}, served: {} };
  try { save = Object.assign(save, JSON.parse(store.get(KEY) || '{}')); } catch { /* fresh save */ }
  const persist = () => { store.set(KEY, JSON.stringify(save)); };
  const byId = Object.fromEntries(CUSTOMERS.map((c) => [c.id, c]));
  const extraById = Object.fromEntries(EXTRAS.map((x) => [x.id, x]));
  const S = { day: 1, running: false, coins: 0, served: 0, angry: 0, total: 0, queue: [], seats: [], t: 0, next: 0, idx: 0, scott: false, modals: new Set(), pickDay: Math.min(save.maxDay, 5), rosterTab: 'cust' };

  const tangsFor = (d) => api.BUILTIN.filter((b) => TANG_DAY[b.id] <= d).map((b) => b.id);
  const extrasFor = (d) => EXTRAS.filter((x) => x.day <= d);
  const defOf = (id) => api.allDefs().find((d) => d.id === id);
  const tangName = (id) => (defOf(id) || {}).name || id;
  const tangThumb = (id) => { const d = defOf(id); return d ? (d.user ? d.decalUrl : A + d.thumb) : ''; };

  // ---------------------------------------------------------------- modals
  function openM(id) { $(id).classList.remove('hidden'); const sh = $(id).querySelector('.sheet'); if (sh) sh.scrollTop = 0; S.modals.add(id); syncPause(); }
  function closeM(id) { $(id).classList.add('hidden'); S.modals.delete(id); syncPause(); }
  function syncPause() { api.setPaused(S.modals.size > 0 || !S.running); }

  // ---------------------------------------------------------------- orders
  function makeOrder(c, d, idx) {
    if (c.mystery) return { any: true, min: 2, items: {}, sauce: null, topping: null };
    const tangs = tangsFor(d);
    const sauces = extrasFor(d).filter((x) => x.kind === 'sauce').map((x) => x.id);
    const tops = extrasFor(d).filter((x) => x.kind === 'topping').map((x) => x.id);
    const r = Math.random();
    let n = d === 1 ? (r < 0.3 ? 2 : 1) : d === 2 ? (r < 0.55 ? 1 : 2) : d <= 4 ? (r < 0.3 ? 1 : r < 0.78 ? 2 : 3) : (r < 0.2 ? 1 : r < 0.65 ? 2 : 3);
    const favOk = c.tang && tangs.includes(c.tang);
    const main = c.chaos ? pick(tangs) : (favOk && Math.random() < 0.55 ? c.tang : pick(tangs));
    let items = {};
    if (d >= 4 && n >= 2 && Math.random() < 0.4) { items[main] = n - 1; items[pick(tangs.filter((x) => x !== main))] = 1; }
    else items[main] = n;
    let sauce = null, topping = null;
    if (sauces.length && Math.random() < (c.chaos ? 0.8 : d >= 3 ? 0.6 : 0.5)) sauce = c.sauce && sauces.includes(c.sauce) && Math.random() < 0.6 ? c.sauce : pick(sauces);
    if (tops.length && Math.random() < (c.chaos ? 0.7 : 0.45)) topping = c.top && tops.includes(c.top) && Math.random() < 0.6 ? c.top : pick(tops);
    // the day's first guest shows off whatever is new today
    if (idx === 0) {
      if (d === 1) { items = { pom: 1 }; sauce = null; topping = null; }
      EXTRAS.filter((x) => x.day === d).forEach((x) => { if (x.kind === 'sauce') sauce = x.id; else topping = x.id; });
      const fresh = tangs.filter((id) => TANG_DAY[id] === d && d > 1);
      if (fresh.length) items = { [pick(fresh)]: 1 };
    }
    return { items, sauce, topping };
  }
  const countOf = (o) => (o.any ? o.min : Object.values(o.items).reduce((a, b) => a + b, 0));
  function patienceFor(c, o, d) { return (PATIENCE[d] + 14 * (countOf(o) - 1) + (o.sauce ? 8 : 0) + (o.topping ? 8 : 0)) * (c.pat || 1); }
  function orderText(o) {
    if (o.any) return `店长推荐（任意 ${o.min} 颗以上）`;
    const parts = Object.entries(o.items).map(([id, n]) => `${tangName(id)}×${n}`);
    if (o.sauce) parts.push(extraById[o.sauce].name);
    if (o.topping) parts.push(extraById[o.topping].name);
    return parts.join(' + ');
  }
  function diff(o, info) {
    if (o.any) {
      const ok = info.n >= o.min;
      return { ok, miss: ok ? [] : [['any', o.min - info.n]], extra: [], sauceBad: false, topBad: false, say: ok ? '' : `店长推荐至少要 ${o.min} 颗哦` };
    }
    const have = info.counts, miss = [], extra = [];
    for (const id in o.items) { const k = o.items[id] - (have[id] || 0); if (k > 0) miss.push([id, k]); }
    for (const id in have) { const k = have[id] - (o.items[id] || 0); if (k > 0) extra.push([id, k]); }
    const sauceBad = (o.sauce || null) !== (info.sauce || null);
    const topBad = (o.topping || null) !== (info.topping || null);
    let say = '';
    if (extra.length) say = `我没点${extra.map(([id, k]) => `${tangName(id)}×${k}`).join('、')}呀`;
    else if (miss.length) say = `还差${miss.map(([id, k]) => `${tangName(id)}×${k}`).join('、')}`;
    else if (sauceBad) say = o.sauce ? `我要的是${extraById[o.sauce].name}` : '我不要淋酱哦';
    else if (topBad) say = o.topping ? `要撒${extraById[o.topping].name}` : '不用撒料哦';
    return { ok: !miss.length && !extra.length && !sauceBad && !topBad, miss, extra, sauceBad, topBad, say };
  }
  const waiting = () => S.seats.map((s, i) => (s && s.state === 'wait' ? { s, i } : null)).filter(Boolean);
  // which waiting guest this bowl is heading for
  function target(info) {
    const w = waiting().sort((a, b) => a.s.left / a.s.max - b.s.left / b.s.max);
    if (!w.length) return null;
    if (!info.n) return { ...w[0], d: diff(w[0].s.order, info) };
    let partial = null;
    for (const x of w) { const d = diff(x.s.order, info); if (d.ok) return { ...x, d, match: true }; if (!d.extra.length && !partial) partial = { ...x, d }; }
    return partial || { ...w[0], d: diff(w[0].s.order, info), wrong: true };
  }
  // which guests already have a finished bowl waiting for them
  function refreshMatch(infos) {
    const used = new Set(), out = [];
    waiting().sort((a, b) => a.s.left / a.s.max - b.s.left / b.s.max).forEach(({ s, i }) => {
      const b = infos.find((x) => x.n && x.settled && !used.has(x.idx) && diff(s.order, x).ok);
      if (b) { used.add(b.idx); out.push({ i, s, bowl: b.idx }); }
    });
    [...$('counter').children].forEach((el, i) => el.classList.toggle('match', out.some((m) => m.i === i)));
    return out;
  }

  // ---------------------------------------------------------------- day flow
  function buildQueue(d) {
    const cfg = DAYS[d - 1];
    const pool = CUSTOMERS.filter((c) => !c.mystery && c.day <= d);
    const fresh = shuffle(pool.filter((c) => c.day === d));
    const q = [];
    while (q.length < cfg.customers) {
      let c;
      if (fresh.length && (q.length === 0 || q.length === 2 || q.length >= cfg.customers - fresh.length)) c = fresh.shift();
      else {
        const opts = pool.filter((x) => q[q.length - 1] !== x && q.filter((y) => y === x).length < 2);
        c = pick(opts.length ? opts : pool);
      }
      q.push(c);
    }
    if (Math.random() < 0.6) q.splice(Math.floor(rand(2, q.length + 1)), 0, byId.scott);
    return q;
  }
  function startDay(d) {
    const cfg = DAYS[d - 1];
    Object.assign(S, { day: d, running: false, coins: 0, served: 0, angry: 0, t: 0, next: 1.5, idx: 0, combo: 0, comboT: 0, comboMax: 0, comboBonus: 0, servedIds: [] });
    S.queue = buildQueue(d); S.total = S.queue.length; S.scott = S.queue.includes(byId.scott);
    S.seats = Array.from({ length: cfg.seats }, () => null);
    api.resetKitchen();
    api.setUnlock({ day: d, tangs: new Set(tangsFor(d)), extras: new Set(extrasFor(d).map((x) => x.id)), foam: cfg.foam, plates: cfg.plates });
    renderCounter(); renderHud();
    showDayCard(d);
  }
  function openShop() { closeM('dayCard'); S.running = true; syncPause(); api.relayout(); api.onDayStart(S.day); }
  // every way into a day goes through here, so the platform build can ask for a follow first
  function requestDay(d) { if (api.beforeDay) api.beforeDay(d, () => startDay(d)); else startDay(d); }
  function endDay() {
    S.running = false; S.comboT = 0; renderCombo(); syncPause();
    const cfg = DAYS[S.day - 1], r = S.coins / cfg.goal;
    const stars = r >= 1.7 ? 3 : r >= 1.35 ? 2 : r >= 1 ? 1 : 0;
    if (stars) {
      save.stars[S.day] = Math.max(save.stars[S.day] || 0, stars);
      save.maxDay = Math.max(save.maxDay, Math.min(5, S.day + 1));
      if (S.day === 5) save.cleared = true;
    }
    persist();
    showResult(stars);
    if (api.onDayEnd) api.onDayEnd({ day: S.day, coins: S.coins, goal: cfg.goal, stars, served: S.served, angry: S.angry, total: S.total, comboMax: S.comboMax, comboBonus: S.comboBonus, scott: S.scott, guests: S.servedIds.slice() });
  }

  // ---------------------------------------------------------------- guests at the counter
  function seat(i, c) {
    const order = makeOrder(c, S.day, S.idx++);
    const max = patienceFor(c, order, S.day);
    S.seats[i] = { c, order, max, left: max, state: 'wait', t: 0, said: false, sayUntil: 0 };
    buildSeat(i); say(i, c.hello, 3.4);
    api.sfx.blip(1);
    if (c.mystery) api.toast(save.met.scott ? '斯科特又来暗访了！' : '神秘客户斯科特出现了！');
    if (!save.met[c.id]) { save.met[c.id] = true; persist(); }
  }
  function serve(i) {
    const s = S.seats[i];
    if (!s || s.state !== 'wait') return;
    const infos = api.bowlInfos();
    const filled = infos.filter((b) => b.n);
    if (!filled.length) { api.toast(`先把${s.c.name}点的汤圆煮好、捞进碗里`); bump(i); return; }
    // hand over the bowl that matches this order; otherwise the selected bowl is what gets offered
    let info = infos.find((b) => b.n && b.settled && diff(s.order, b).ok);
    if (!info) {
      const act = infos[api.activeBowl()], offer = act.n ? act : filled[0];
      if (!offer.settled) { api.toast('汤圆还在往碗里落，稍等一下'); return; }
      const d = diff(s.order, offer);
      s.left = Math.max(1, s.left - 6);
      say(i, s.c.chirp ? `叽！（${d.say}）` : d.say, 2.6); bump(i); api.sfx.warn();
      return;
    }
    let pay = info.grades.reduce((a, g) => a + PRICE_TANG * (QUALITY[g.label] ?? 1), 0);
    if (info.sauce) pay += PRICE_EXTRA;
    if (info.topping) pay += PRICE_EXTRA;
    pay *= 1 + 0.4 * (s.left / s.max);
    if (info.grades.some((g) => g.q)) pay += 2;
    let tail = '';
    if (s.c.mystery) pay *= 2.5;
    if (s.c.gamble) { const m = pick([0.5, 1, 2, 3]); pay *= m; tail = `（掷骰子 ×${m}）`; }
    pay = Math.max(1, Math.round(pay));
    // combo: another order within the window keeps the chain going
    S.combo = S.comboT > 0 ? S.combo + 1 : 1;
    S.comboT = COMBO_WINDOW;
    const bonus = S.combo > 1 ? Math.min(COMBO_STEP * (S.combo - 1), COMBO_CAP) : 0;
    pay += bonus; S.comboBonus += bonus; S.comboMax = Math.max(S.comboMax, S.combo);
    if (S.combo === 1 && !save.comboHint) { save.comboHint = true; setTimeout(() => api.toast(`${COMBO_WINDOW} 秒内再完成一单，就能连击拿额外金币！`), 1500); }
    else if (S.combo > 1) { api.sfx.fanfare(); comboFlash(); }
    S.coins += pay; S.served++; S.servedIds.push(s.c.id);
    save.served[s.c.id] = (save.served[s.c.id] || 0) + 1; persist();
    api.serveBowl(info.idx); api.sfx.ding();
    s.state = 'happy'; s.t = 0;
    const faded = info.grades.some((g) => g.label === '煮过头');
    const raw = info.grades.some((g) => g.label === '夹生');
    say(i, (faded ? '汤圆有点掉色了…不过谢谢你' : raw ? '有一点点夹生…还是谢谢你' : s.c.happy) + tail, 2.4);
    $('counter').children[i].classList.add('happy');
    coinPop(i, pay, bonus ? `连击×${S.combo} +${bonus}` : ''); renderHud();
    if (api.onServed) api.onServed({ day: S.day, guest: s.c, pay, combo: S.combo });
  }
  function update(dt) {
    if (!S.running) return;
    S.t += dt;
    if (S.comboT > 0) { S.comboT = Math.max(0, S.comboT - dt); if (!S.comboT && S.combo > 1) api.toast(`连击 ×${S.combo} 结束，下一单重新开始`); }
    renderCombo();
    const anyone = S.seats.some((s) => s && s.state === 'wait');
    if (!anyone && S.queue.length) S.next = Math.min(S.next, S.t + 2.5);
    const free = S.seats.findIndex((s) => !s);
    if (S.queue.length && free >= 0 && S.t >= S.next) {
      seat(free, S.queue.shift());
      const g = DAYS[S.day - 1].gap; S.next = S.t + rand(g[0], g[1]);
      renderHud();
    }
    S.seats.forEach((s, i) => {
      if (!s) return;
      const el = $('counter').children[i];
      if (s.state === 'wait') {
        s.left -= dt;
        const f = Math.max(0, s.left / s.max);
        el.querySelector('.patience i').style.width = (f * 100).toFixed(1) + '%';
        el.classList.toggle('warn', f < 0.5 && f >= 0.25); el.classList.toggle('danger', f < 0.25);
        if (f < 0.3 && !s.said) { s.said = true; say(i, s.c.wait, 2.2); }
        if (s.left <= 0) {
          s.state = 'angry'; s.t = 0; S.angry++;
          S.comboT = 0; S.combo = 0;
          el.classList.add('angry'); say(i, s.c.angry, 2.2); api.sfx.warn(); api.toast(`${s.c.name}等太久，生气走掉了`);
          renderHud();
        }
      } else {
        s.t += dt;
        if (s.t > 2.1) { S.seats[i] = null; buildSeat(i); }
      }
      if (s.sayUntil && S.t > s.sayUntil) { s.sayUntil = 0; const sp = el.querySelector('.speech'); if (sp) sp.classList.remove('show'); }
    });
    if (!S.queue.length && S.seats.every((s) => !s)) endDay();
  }

  // ---------------------------------------------------------------- rendering
  function renderCounter() {
    const box = $('counter'); box.innerHTML = '';
    box.dataset.n = S.seats.length;
    S.seats.forEach((_, i) => {
      const el = document.createElement('div'); el.dataset.i = i; el.setAttribute('role', 'button');
      el.addEventListener('click', () => { api.sfx.unlock(); serve(i); });
      box.appendChild(el); buildSeat(i);
    });
  }
  function buildSeat(i) {
    const el = $('counter').children[i], s = S.seats[i];
    if (!el) return;
    if (!s) { el.className = 'seat empty'; el.innerHTML = '<span class="seat-empty">空座位</span>'; return; }
    el.className = 'seat in' + (s.c.mystery ? ' mystery' : '');
    const o = s.order;
    const items = o.any
      ? `<span class="oi any"><b>店长推荐</b><small>任意 ${o.min} 颗+</small></span>`
      : Object.entries(o.items).map(([id, n]) => `<span class="oi"><img src="${tangThumb(id)}" alt=""><b>×${n}</b></span>`).join('');
    const ex = [o.sauce, o.topping].filter(Boolean).map((id) => `<span class="ox"><img src="${A + extraById[id].icon}" alt=""><i>${extraById[id].name}</i></span>`).join('');
    el.innerHTML = `<div class="cust"><img src="${s.c.img}" alt=""><span>${s.c.name}</span></div>`
      + `<div class="order"><div class="order-items">${items}</div>${ex ? `<div class="order-extras">${ex}</div>` : ''}</div>`
      + '<div class="patience"><i></i></div><div class="speech"></div><div class="serve-badge">点我上桌</div>';
  }
  function say(i, text, sec) {
    const s = S.seats[i], el = $('counter').children[i];
    if (!s || !el) return;
    const sp = el.querySelector('.speech'); if (!sp) return;
    sp.textContent = text; sp.classList.remove('show'); void sp.offsetWidth; sp.classList.add('show');
    s.sayUntil = S.t + sec;
  }
  function bump(i) { const el = $('counter').children[i]; el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); }
  function coinPop(i, pay, extra) {
    const r = $('counter').children[i].getBoundingClientRect();
    const el = document.createElement('div'); el.className = 'coin-pop';
    el.innerHTML = `<img src="${A}icon-coin-heart-topping-200.webp" alt="">+${pay}` + (extra ? `<small>${extra}</small>` : '');
    el.style.left = (r.left + r.width / 2) + 'px'; el.style.top = (r.top + r.height * 0.4) + 'px';
    $('app').appendChild(el); setTimeout(() => el.remove(), 1400);
  }
  function renderCombo() {
    const el = $('hudCombo'), on = S.running && S.comboT > 0;
    el.classList.toggle('hidden', !on);
    if (!on) return;
    const txt = `连击 ×${S.combo}`;
    if ($('hudComboN').textContent !== txt) $('hudComboN').textContent = txt;
    $('hudComboBar').style.width = (S.comboT / COMBO_WINDOW * 100).toFixed(1) + '%';
    el.classList.toggle('low', S.comboT < 4);
  }
  function comboFlash() { const el = $('hudCombo'); el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash'); }
  function renderHud() {
    const cfg = DAYS[S.day - 1];
    $('hudDay').textContent = `DAY ${S.day}`;
    $('hudCoins').textContent = S.coins; $('hudGoal').textContent = cfg.goal;
    $('hudGoalBar').style.width = Math.min(100, S.coins / cfg.goal * 100).toFixed(0) + '%';
    $('hudGoalBar').parentElement.classList.toggle('done', S.coins >= cfg.goal);
    $('hudCust').textContent = `${S.served + S.angry}/${S.total}`;
  }
  const chip = (img, name, sub, cls = '') => `<div class="dc-chip ${cls}"><img src="${img}" alt=""><b>${name}</b>${sub ? `<small>${sub}</small>` : ''}</div>`;
  function newStuff(d) {
    const cust = CUSTOMERS.filter((c) => c.day === d).map((c) => chip(c.img, c.name, c.note, 'cust'));
    const tangs = api.BUILTIN.filter((b) => TANG_DAY[b.id] === d).map((b) => chip(A + b.thumb, b.name, '新汤圆'));
    const ex = EXTRAS.filter((x) => x.day === d).map((x) => chip(A + x.icon, x.name, x.how));
    return { cust, menu: [...tangs, ...ex] };
  }
  function showDayCard(d) {
    const cfg = DAYS[d - 1], n = newStuff(d);
    $('dcNum').textContent = d; $('dcTitle').textContent = cfg.title; $('dcSub').textContent = cfg.sub;
    $('dcCust').innerHTML = n.cust.join('');
    $('dcMenu').innerHTML = n.menu.join('');
    $('dcMenuWrap').classList.toggle('hidden', !n.menu.length);
    $('dcRules').innerHTML = cfg.rules.map(([a, b]) => `<li><b>${a}</b><span>${b}</span></li>`).join('');
    $('dcGoal').textContent = cfg.goal; $('dcCount').textContent = cfg.customers;
    $('dcMystery').textContent = save.met.scott ? '斯科特今天也可能来暗访（60%）' : '听说今天可能会有一位神秘客人……';
    openM('dayCard');
  }
  function showResult(stars) {
    const cfg = DAYS[S.day - 1], last = S.day === 5;
    $('drTitle').textContent = stars ? (last ? '五天营业，圆满结束！' : `Day ${S.day} 营业成功`) : `Day ${S.day} 差一点点`;
    $('drScript').textContent = stars === 3 ? 'Sweetness Overload' : stars ? 'Sweet Day' : 'Almost There';
    $('drStars').innerHTML = '★'.repeat(stars) + '<i>' + '★'.repeat(3 - stars) + '</i>';
    $('drList').innerHTML = [
      ['今日收入', `${S.coins} / 目标 ${cfg.goal}`],
      ['满意离开', `${S.served} 位`],
      ['生气离开', `${S.angry} 位`],
      ['最高连击', S.comboMax > 1 ? `×${S.comboMax}（连击奖励 +${S.comboBonus}）` : '还没连起来'],
      ['神秘客户', S.scott ? '斯科特来暗访过' : '今天没出现'],
    ].map(([a, b]) => `<li><span>${a}</span><em>${b}</em></li>`).join('');
    const nextWrap = $('drNextWrap');
    if (stars && !last) {
      const n = newStuff(S.day + 1);
      $('drNext').innerHTML = [...n.cust, ...n.menu].join('');
      nextWrap.classList.remove('hidden');
    } else nextWrap.classList.add('hidden');
    $('drNote').textContent = stars ? (last ? '所有客人都来过了，谢谢你把汤圆铺经营得这么好！' : '') : `还差 ${cfg.goal - S.coins} 金币。小提示：先煮订单要的汤圆，熟了马上捞，快一点上桌小费更多。`;
    $('btnNext').textContent = !stars ? '返回首页' : last ? '返回首页' : `开始 Day ${S.day + 1}`;
    $('btnRetry').textContent = `再营业一次 Day ${S.day}`;
    openM('dayResult');
  }
  function showTitle() {
    S.pickDay = Math.min(save.maxDay, 5);
    renderDayList();
    openM('title');
  }
  function renderDayList() {
    $('dayList').innerHTML = DAYS.map((c) => {
      const open = c.day <= save.maxDay, st = save.stars[c.day] || 0;
      return `<button type="button" class="dayb ${open ? '' : 'locked'} ${S.pickDay === c.day ? 'on' : ''}" data-d="${c.day}">`
        + `<span class="script">Day</span><b>${c.day}</b><i>${c.title}</i><em>${open ? '★'.repeat(st) + '<u>' + '★'.repeat(3 - st) + '</u>' : '未解锁'}</em></button>`;
    }).join('');
    $('dayList').querySelectorAll('.dayb').forEach((b) => b.addEventListener('click', () => {
      const d = +b.dataset.d;
      if (d > save.maxDay) { api.toast(`先通过 Day ${d - 1} 才能解锁`); return; }
      S.pickDay = d; renderDayList();
    }));
    $('btnGo').textContent = `开始营业 · Day ${S.pickDay}`;
  }
  function renderRoster() {
    const g = $('rosterGrid');
    $('rosterTabs').querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.tab === S.rosterTab));
    if (S.rosterTab === 'cust') {
      const seen = CUSTOMERS.filter((c) => (c.mystery ? save.met.scott : c.day <= save.maxDay)).length;
      $('rosterCount').textContent = `已解锁 ${seen}/${CUSTOMERS.length}`;
      g.innerHTML = CUSTOMERS.map((c) => {
        const open = c.mystery ? !!save.met.scott : c.day <= save.maxDay;
        const fav = !c.mystery && !c.chaos ? [tangName(c.tang), c.sauce && extraById[c.sauce].name, c.top && extraById[c.top].name].filter(Boolean).join(' · ') : c.chaos ? '全看心情' : '店长推荐';
        const tag = c.mystery ? (open ? `神秘客户 · 光顾 ${save.served.scott || 0} 次` : '神秘客户 · 每天 60% 出现') : open ? `光顾 ${save.served[c.id] || 0} 次` : `Day ${c.day} 解锁`;
        return `<div class="rcard ${open ? '' : 'locked'} ${c.mystery ? 'mystery' : ''}">`
          + `<div class="rimg"><img src="${c.img}" alt="">${open ? '' : '<b>?</b>'}</div>`
          + `<div class="rname">${open ? c.name : c.mystery ? '???' : '未解锁'}</div><div class="rtag">${tag}</div>`
          + (open ? `<div class="rnote">${c.note}</div><div class="rfav">爱吃：${fav}</div>` : '') + '</div>';
      }).join('');
    } else {
      const max = save.maxDay;
      const tangs = api.BUILTIN.map((b) => ({ img: A + b.thumb, name: b.name, day: TANG_DAY[b.id], kind: '汤圆' }));
      const ex = EXTRAS.map((x) => ({ img: A + x.icon, name: x.name, day: x.day, kind: x.kind === 'sauce' ? '酱料' : '配料' }));
      $('rosterCount').textContent = `已上架 ${[...tangs, ...ex].filter((x) => x.day <= max).length}/${tangs.length + ex.length}`;
      g.innerHTML = [...tangs, ...ex].map((x) => `<div class="rcard menu ${x.day <= max ? '' : 'locked'}"><div class="rimg"><img src="${x.img}" alt="">${x.day <= max ? '' : '<b>?</b>'}</div>`
        + `<div class="rname">${x.name}</div><div class="rtag">${x.kind} · ${x.day <= max ? '已上架' : `Day ${x.day} 解锁`}</div></div>`).join('');
    }
  }
  function openRoster(tab) { if (tab) S.rosterTab = tab; renderRoster(); openM('roster'); }

  // ---------------------------------------------------------------- wiring
  $('btnGo').addEventListener('click', () => { api.sfx.unlock(); closeM('title'); requestDay(S.pickDay); });
  $('btnOpenShop').addEventListener('click', () => { api.sfx.unlock(); openShop(); });
  $('btnRetry').addEventListener('click', () => { closeM('dayResult'); requestDay(S.day); });
  $('btnNext').addEventListener('click', () => {
    closeM('dayResult');
    const passed = (save.stars[S.day] || 0) > 0 && S.coins >= DAYS[S.day - 1].goal;
    if (passed && S.day < 5) requestDay(S.day + 1); else showTitle();
  });
  $('btnRoster').addEventListener('click', () => openRoster());
  $('btnRosterT').addEventListener('click', () => openRoster());
  $('rosterClose').addEventListener('click', () => closeM('roster'));
  $('rosterTabs').querySelectorAll('button').forEach((b) => b.addEventListener('click', () => { S.rosterTab = b.dataset.tab; renderRoster(); }));
  $('btnHelp').addEventListener('click', () => openM('intro'));
  $('btnIntroOk').addEventListener('click', () => closeM('intro'));

  return {
    S, save, update, serve, target, refreshMatch, orderText, diff, startDay, requestDay, showTitle, openRoster, openM, closeM, persist, DAYS, CUSTOMERS,
    isRunning: () => S.running, tangName, extraName: (id) => extraById[id].name,
  };
}
