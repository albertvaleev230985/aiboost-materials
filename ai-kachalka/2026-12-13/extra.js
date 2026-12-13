// Таймер круга: 2:00 на человека, на 1:00 мигает (переход к сложностям), на 0:00 красный.
(() => {
  const out = document.getElementById('timerOut');
  const go = document.getElementById('timerGo');
  const reset = document.getElementById('timerReset');
  if (!out || !go || !reset) return;
  const TOTAL = 120;
  let left = TOTAL, tick = null;
  const show = () => {
    const s = Math.max(left, 0);
    out.textContent = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
    out.classList.toggle('half', left <= 60 && left > 0);
    out.classList.toggle('over', left <= 0);
  };
  const stop = () => { clearInterval(tick); tick = null; go.textContent = left < TOTAL && left > 0 ? 'Дальше' : 'Старт'; };
  go.addEventListener('click', e => {
    e.stopPropagation();
    if (tick) { stop(); return; }
    if (left <= 0) left = TOTAL;
    go.textContent = 'Пауза';
    tick = setInterval(() => {
      left -= 1;
      if (left === 60) { out.classList.remove('blink'); void out.offsetWidth; out.classList.add('blink'); }
      show();
      if (left <= 0) stop();
    }, 1000);
  });
  reset.addEventListener('click', e => { e.stopPropagation(); stop(); left = TOTAL; out.classList.remove('blink'); show(); go.textContent = 'Старт'; });
  show();
})();
