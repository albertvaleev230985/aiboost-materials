/* Страница «Запись встречи» ИИ Качалки 13.12.2026. Основа: движок шпаргалки (handout.js), плюс переходы по видео. */
'use strict';
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';

// ---------- копирование
function copyText(t, btn, okText) {
  const manual = () => { const o = btn.innerHTML; btn.textContent = 'Выделите текст и скопируйте вручную'; setTimeout(() => { btn.innerHTML = o; }, 3000); };
  const done = () => { const o = btn.innerHTML; btn.classList.add('ok'); if (okText) btn.textContent = okText; setTimeout(() => { btn.classList.remove('ok'); if (okText) btn.innerHTML = o; }, 1600); };
  if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(t).then(done, () => fallback(t, done, manual)); else fallback(t, done, manual);
}
function fallback(t, done, manual = () => {}) {
  const a = document.createElement('textarea'); a.value = t; a.style.position = 'fixed'; a.style.opacity = '0'; document.body.appendChild(a); a.select();
  let ok = false; try { ok = document.execCommand('copy'); } catch (e) { ok = false; } a.remove();
  if (ok) done(); else manual();
}
document.querySelectorAll('.pr .cp').forEach(b => b.onclick = () => copyText(b.closest('.pr').querySelector('pre').textContent, b, 'Скопировано'));

// ---------- где мы сейчас: панель-маршрут
const bar = document.getElementById('bar'), now = document.getElementById('now');
const word = bar.dataset.word || 'Шаг';
const secs = [...document.querySelectorAll('main section.st[data-n]')];
const chips = [...document.querySelectorAll('.rt')];
const names = {}; chips.forEach(c => names[c.dataset.n] = c.title);
let cur = null;
const route = document.querySelector('.route');
function centerIn(box, el) { box.scrollLeft = el.offsetLeft - box.offsetLeft - (box.clientWidth - el.offsetWidth) / 2; }
function setBarH() { document.documentElement.style.setProperty('--barh', bar.offsetHeight + 'px'); }
function spy() {
  const line = bar.offsetHeight + 60; let s = null;
  for (const x of secs) { if (x.getBoundingClientRect().top <= line) s = x; }
  const n = s ? s.dataset.n : null;
  if (n === cur) return; cur = n;
  chips.forEach(c => { c.classList.toggle('on', c.dataset.n === n); c.classList.toggle('done', n !== null && +c.dataset.n < +n); });
  if (n) {
    const col = getComputedStyle(s).getPropertyValue('--c').trim();
    bar.style.setProperty('--c', col); document.querySelector('.bar-now').style.setProperty('--c', col);
    now.textContent = `${word} ${n} из ${secs.length} · ${names[n]}`;
    const on = chips.find(c => c.dataset.n === n); if (on) centerIn(route, on);
  } else { bar.style.removeProperty('--c'); document.querySelector('.bar-now').style.removeProperty('--c'); now.textContent = bar.dataset.start; }
}
window.addEventListener('scroll', () => requestAnimationFrame(spy), { passive: true });
window.addEventListener('resize', () => { setBarH(); spy(); });
setBarH(); spy();

// ---------- вернуться после перехода
const pill = document.getElementById('backpill'), backto = document.getElementById('backto');
let backY = null, pillTimer = null;
function hereLabel() { return cur ? `${word.toLowerCase()} ${cur} · ${names[cur].split(':')[0]}` : 'к началу'; }
function rememberHere() {
  backY = window.scrollY; backto.textContent = hereLabel(); pill.hidden = false;
  clearTimeout(pillTimer); pillTimer = setTimeout(() => { pill.hidden = true; }, 20000);
}
function jump(y) { window.scrollTo(0, Math.max(0, Math.round(y))); }
function goTo(el, flash = true) {
  const target = () => el.getBoundingClientRect().top + window.scrollY - bar.offsetHeight - 8;
  jump(target()); requestAnimationFrame(() => { if (Math.abs(el.getBoundingClientRect().top - bar.offsetHeight - 8) > 4) jump(target()); });
  if (!flash) return;
  const band = el.querySelector('.st-band') || el; band.classList.remove('flash'); void band.offsetWidth; band.classList.add('flash');
}
document.addEventListener('click', ev => {
  const a = ev.target.closest('a[href^="#"]'); if (!a) return;
  const id = decodeURIComponent(a.getAttribute('href').slice(1)); const el = id && document.getElementById(id); if (!el) return;
  ev.preventDefault(); rememberHere(); goTo(el);
});
pill.onclick = () => { const yb = backY; if (yb !== null) { jump(yb); requestAnimationFrame(() => jump(yb)); } pill.hidden = true; backY = null; };

// ---------- видео: «смотреть с этого места»
const vid = document.getElementById('vid'), player = document.getElementById('player');
function seek(t) {
  const go = () => { try { vid.currentTime = t; } catch (e) {} const p = vid.play(); if (p) p.catch(() => {}); };
  if (vid.readyState >= 1) go();
  else { vid.addEventListener('loadedmetadata', go, { once: true }); const p = vid.play(); if (p) p.catch(() => {}); }
}
document.querySelectorAll('.tc').forEach(b => b.onclick = () => {
  const inChapters = !!b.closest('.chl');
  const r = player.getBoundingClientRect();
  const visible = r.top >= bar.offsetHeight && r.bottom <= window.innerHeight;
  if (!inChapters || !visible) { if (!b.closest('.chap')) rememberHere(); goTo(player, false); }
  seek(+b.dataset.t);
});
const chapBtns = [...document.querySelectorAll('.chl .tc')];
let lastMark = -1;
vid.addEventListener('timeupdate', () => {
  const t = vid.currentTime; let k = -1;
  chapBtns.forEach((b, i) => { if (+b.dataset.t <= t + 0.5) k = i; });
  if (k === lastMark) return; lastMark = k;
  chapBtns.forEach((b, i) => b.classList.toggle('now', i === k));
});

// ---------- ссылка с #якорем
function openHash() {
  let id; try { id = decodeURIComponent(location.hash.slice(1)); } catch (e) { return; }
  const el = id && document.getElementById(id); if (!el) return;
  setTimeout(() => goTo(el), 40);
}
window.addEventListener('hashchange', openHash);
openHash();
