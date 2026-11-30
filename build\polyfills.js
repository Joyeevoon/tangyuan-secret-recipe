// Small local fallbacks for APIs newer than Chrome 61 that the bundle uses, plus the flex-gap behaviour check.
(function () {
  function def(o, k, v) { if (!o[k]) Object.defineProperty(o, k, { value: v, configurable: true, writable: true }); }
  def(Array.prototype, 'flat', function (d) {
    const depth = d === undefined ? 1 : Number(d) || 0, out = [];
    (function walk(a, n) { for (let i = 0; i < a.length; i++) { if (Array.isArray(a[i]) && n > 0) walk(a[i], n - 1); else if (i in a) out.push(a[i]); } })(this, depth);
    return out;
  });
  def(Array.prototype, 'flatMap', function (fn, t) { return Array.prototype.map.call(this, fn, t).flat(1); });
  def(Object, 'fromEntries', function (it) { const o = {}; for (const e of it) o[e[0]] = e[1]; return o; });
  if (typeof globalThis === 'undefined') window.globalThis = window;
  def(Promise.prototype, 'finally', function (f) { return this.then((v) => Promise.resolve(f()).then(() => v), (e) => Promise.resolve(f()).then(() => { throw e; })); });
  // MediaQueryList change listeners on engines that only have addListener
  if (window.MediaQueryList && !MediaQueryList.prototype.addEventListener && MediaQueryList.prototype.addListener) {
    MediaQueryList.prototype.addEventListener = function (type, fn) { if (type === 'change') this.addListener(fn); };
  }
  // never leave the player on an endless loading screen
  setTimeout(function () {
    const el = document.getElementById('loading');
    if (!el || el.classList.contains('hidden') || el.classList.contains('fade') || (window.__ty && window.__ty.G && window.__ty.G.ready)) return;
    const p = document.createElement('p'); p.innerHTML = '加载有点慢…';
    const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'btn red'; btn.textContent = '点我重试';
    btn.addEventListener('click', function () { location.reload(); });
    el.appendChild(p); el.appendChild(btn);
  }, 15000);
  // flex gap: measure the real layout, not the property syntax
  function supportsFlexGap() {
    const flex = document.createElement('div');
    flex.style.position = 'absolute'; flex.style.visibility = 'hidden'; flex.style.display = 'flex'; flex.style.flexDirection = 'column'; flex.style.rowGap = '1px';
    flex.appendChild(document.createElement('div')); flex.appendChild(document.createElement('div'));
    document.body.appendChild(flex);
    const ok = flex.scrollHeight === 1; flex.parentNode.removeChild(flex); return ok;
  }
  const mark = () => { if (supportsFlexGap()) document.documentElement.classList.add('supports-flex-gap'); };
  if (document.body) mark(); else document.addEventListener('DOMContentLoaded', mark);
})();
