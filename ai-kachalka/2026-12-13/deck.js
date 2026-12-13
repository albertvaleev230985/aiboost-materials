'use strict';
/* Движок деки ИИ Качалки: стрелки, кликер, свайп, обзор (O), заметки (N), полный экран (F),
   ссылки вида #5 и #5.2 (слайд 5, шаг 2). Пошаговое появление: элементы с data-step="1", "2"…
   Слайд с data-step-mode="highlight" не прячет шаги, а подсвечивает текущий (карта, станции). */
const slides = [...document.querySelectorAll('.slide')];
const byId = id => document.getElementById(id);
let current = 0, step = 0;

const stepsOf = slide => Math.max(0, ...[...slide.querySelectorAll('[data-step]')].map(el => Number(el.dataset.step) || 0));
function paintSteps(slide, value) {
  const highlight = slide.dataset.stepMode === 'highlight';
  slide.querySelectorAll('[data-step]').forEach(el => {
    const n = Number(el.dataset.step) || 0;
    if (highlight) el.setAttribute('aria-current', String(n === value));
    else el.classList.toggle('is-hidden', n > value);
  });
}
function go(index, s = 0) {
  current = Math.max(0, Math.min(slides.length - 1, Number.isFinite(index) ? index : 0));
  const slide = slides[current];
  step = Math.max(0, Math.min(stepsOf(slide), s));
  slides.forEach((el, i) => {
    const on = i === current;
    el.classList.toggle('active', on);
    el.setAttribute('aria-hidden', String(!on));
    if (on) el.removeAttribute('inert'); else el.setAttribute('inert', '');
  });
  paintSteps(slide, step);
  byId('counter').value = `${current + 1} / ${slides.length}`;
  byId('progress').style.width = `${(current + 1) / slides.length * 100}%`;
  byId('notes').textContent = slide.querySelector('template.speaker-note')?.content.textContent.trim() || 'Заметок к этому слайду нет.';
  history.replaceState(null, '', '#' + (current + 1) + (step ? '.' + step : ''));
  byId('prev').disabled = current === 0 && step === 0;
  byId('next').disabled = current === slides.length - 1 && step === stepsOf(slide);
}
function move(delta) {
  const last = stepsOf(slides[current]);
  if (last && step + delta >= 0 && step + delta <= last) { go(current, step + delta); return; }
  const target = current + delta;
  if (target < 0 || target >= slides.length) return;
  go(target, delta < 0 ? stepsOf(slides[target]) : 0);
}
function restore() {
  const m = /^#(\d+)(?:\.(\d+))?$/.exec(location.hash);
  go(m ? Number(m[1]) - 1 : 0, m && m[2] ? Number(m[2]) : 0);
}
function scale() {
  document.documentElement.style.setProperty('--toolbar-height', `${byId('toolbar').offsetHeight}px`);
  const vp = byId('viewport');
  byId('stage').style.transform = `scale(${Math.min(vp.clientWidth / 1600, vp.clientHeight / 900)})`;
}
function toggleDialog(id) { const d = byId(id); if (d.open) d.close(); else d.showModal(); }

byId('prev').onclick = () => move(-1);
byId('next').onclick = () => move(1);
byId('menu').onclick = () => toggleDialog('overview');
byId('noteBtn').onclick = () => toggleDialog('notesDialog');
document.querySelectorAll('[data-close]').forEach(b => { b.onclick = () => b.closest('dialog').close(); });
slides.forEach((slide, i) => {
  const b = document.createElement('button'), n = document.createElement('b');
  n.textContent = String(i + 1).padStart(2, '0');
  b.append(n, document.createTextNode(slide.dataset.title || `Слайд ${i + 1}`));
  b.onclick = () => { go(i); byId('overview').close(); };
  byId('overviewGrid').append(b);
  // клик по пустому месту слайда с шагами = следующий шаг
  if (stepsOf(slide)) slide.querySelector('main')?.addEventListener('click', e => {
    if (!e.target.closest('a,button') && !window.getSelection()?.toString()) move(1);
  });
});
byId('full').onclick = async () => {
  try { if (document.fullscreenElement) await document.exitFullscreen(); else await document.documentElement.requestFullscreen(); }
  catch { byId('full').textContent = 'Полный экран недоступен'; }
};
document.addEventListener('fullscreenchange', () => { byId('full').textContent = document.fullscreenElement ? 'Выйти из полного экрана' : 'На весь экран'; scale(); });
document.addEventListener('keydown', e => {
  if (document.querySelector('dialog[open]') || e.altKey || e.ctrlKey || e.metaKey || e.target.closest('input,textarea,select,[contenteditable]')) return;
  if (e.key === ' ' && e.target.closest('button,a')) return;
  const k = e.key.toLowerCase();
  if (['arrowright', 'pagedown', ' '].includes(k)) { e.preventDefault(); move(1); }
  else if (['arrowleft', 'pageup'].includes(k)) { e.preventDefault(); move(-1); }
  else if (k === 'home') { e.preventDefault(); go(0); }
  else if (k === 'end') { e.preventDefault(); go(slides.length - 1); }
  else if (k === 'o') byId('menu').click();
  else if (k === 'n') byId('noteBtn').click();
  else if (k === 'f') byId('full').click();
});
window.addEventListener('hashchange', restore);
window.addEventListener('resize', scale);
new ResizeObserver(scale).observe(byId('toolbar'));
let touch = null;
const vp = byId('viewport');
vp.addEventListener('touchstart', e => { const t = e.changedTouches[0]; touch = e.touches.length === 1 && !e.target.closest('a,button') ? [t.clientX, t.clientY] : null; }, {passive: true});
vp.addEventListener('touchend', e => { if (!touch) return; const t = e.changedTouches[0], dx = t.clientX - touch[0], dy = t.clientY - touch[1]; if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) move(dx < 0 ? 1 : -1); touch = null; }, {passive: true});
vp.addEventListener('touchcancel', () => { touch = null; }, {passive: true});
scale(); restore();
