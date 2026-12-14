/* Страница «Ваша система агентов» Руслана Коновалова (14.12.2026): копирование инструкции и панель «где мы».
   Копирование: буфер обмена, затем execCommand, затем видимое поле с выделенным текстом (на телефоне без HTTPS-буфера). */
'use strict';
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';

const RB = document.getElementById('runbook');
const HW = document.getElementById('homework');
const srcOf = btn => (btn.dataset.copy === 'hw' && HW ? HW : RB);
const FB = document.getElementById('rb-fallback');
const FBBOX = document.getElementById('rb-fallback-box');

function flash(btn, text) {
  if (!btn.dataset.o) btn.dataset.o = btn.innerHTML;
  btn.textContent = text; btn.classList.add('ok');
  clearTimeout(btn._t);
  btn._t = setTimeout(() => { btn.innerHTML = btn.dataset.o; btn.classList.remove('ok'); }, 2200);
}
function execCopy(t) {
  const a = document.createElement('textarea');
  a.value = t; a.setAttribute('readonly', ''); a.style.position = 'fixed'; a.style.top = '0'; a.style.left = '0'; a.style.opacity = '0';
  document.body.appendChild(a); a.focus(); a.select(); a.setSelectionRange(0, t.length);
  let ok = false; try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
  a.remove(); return ok;
}
function manual(btn) {
  FBBOX.hidden = false; FB.value = srcOf(btn).textContent;
  const y = FBBOX.getBoundingClientRect().top + window.scrollY - document.getElementById('bar').offsetHeight - 12;
  window.scrollTo(0, Math.max(0, y));
  FB.focus(); FB.select(); FB.setSelectionRange(0, FB.value.length); FB.scrollTop = 0;
  flash(btn, 'Выделил текст ниже');
}
function copyRunbook(btn) {
  const t = srcOf(btn).textContent;
  const done = () => flash(btn, btn.classList.contains('bar-lib') ? 'Готово' : 'Скопировано: вставьте агенту');
  const slow = () => { if (execCopy(t)) done(); else manual(btn); };
  if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(t).then(done, slow); else slow();
}
document.querySelectorAll('[data-copy="runbook"],[data-copy="hw"]').forEach(b => b.addEventListener('click', () => copyRunbook(b)));
document.getElementById('rb-select').addEventListener('click', () => { FB.focus(); FB.select(); FB.setSelectionRange(0, FB.value.length); FB.scrollTop = 0; });

// ---------- панель «где мы»
const bar = document.getElementById('bar'), now = document.getElementById('now');
const secs = [...document.querySelectorAll('main section.st')];
const chips = [...document.querySelectorAll('.rt')];
const route = document.querySelector('.route');
const names = {}; chips.forEach(c => names[c.dataset.n] = c.title);
let cur = null;
function centerIn(box, el) { box.scrollLeft = el.offsetLeft - box.offsetLeft - (box.clientWidth - el.offsetWidth) / 2; }
function setBarH() { document.documentElement.style.setProperty('--barh', bar.offsetHeight + 'px'); }
function spy() {
  const line = bar.offsetHeight + 60; let s = null;
  for (const x of secs) { if (x.getBoundingClientRect().top <= line) s = x; }
  const n = s ? (s.dataset.n || s.id) : null;
  if (n === cur) return; cur = n;
  chips.forEach(c => { c.classList.toggle('on', c.dataset.n === n); c.classList.toggle('done', n !== null && (isNaN(+n) || +c.dataset.n < +n)); });
  const nowBox = document.querySelector('.bar-now');
  if (n) {
    const col = getComputedStyle(s).getPropertyValue('--c').trim();
    bar.style.setProperty('--c', col); nowBox.style.setProperty('--c', col);
    now.textContent = names[n] ? `Шаг ${n} из ${chips.length} · ${names[n]}` : (s.dataset.label || '');
    const on = chips.find(c => c.dataset.n === n); if (on) centerIn(route, on);
  } else { bar.style.removeProperty('--c'); nowBox.style.removeProperty('--c'); now.textContent = bar.dataset.start; }
}
window.addEventListener('scroll', () => requestAnimationFrame(spy), { passive: true });
window.addEventListener('resize', () => { setBarH(); spy(); });
setBarH(); spy();

// ---------- переходы по ссылкам внутри страницы: мгновенно и с учётом панели
function goTo(el) {
  const y = () => el.getBoundingClientRect().top + window.scrollY - bar.offsetHeight - 8;
  window.scrollTo(0, Math.max(0, Math.round(y())));
  requestAnimationFrame(() => window.scrollTo(0, Math.max(0, Math.round(y()))));
  const band = el.querySelector('.st-band') || el; band.classList.remove('flash'); void band.offsetWidth; band.classList.add('flash');
}
document.addEventListener('click', ev => {
  const a = ev.target.closest('a[href^="#"]'); if (!a) return;
  const id = decodeURIComponent(a.getAttribute('href').slice(1)); const el = id && document.getElementById(id); if (!el) return;
  ev.preventDefault(); history.replaceState(null, '', '#' + id); goTo(el);
});
if (location.hash) { const el = document.getElementById(decodeURIComponent(location.hash.slice(1))); if (el) setTimeout(() => goTo(el), 60); }
