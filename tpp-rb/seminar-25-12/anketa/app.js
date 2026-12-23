'use strict';

/* Анкета участника семинара ТПП РБ 25.12.2026. Вопросы рисуются из schema.js, проверка та же, что в приёмнике.
   Успех показываем только после ответа таблицы {status:'ok'} с нашим номером анкеты. */
(function () {
  const S = TPPS;
  const DRAFT_KEY = 'neovida-tpp-seminar-2026-12-25-v1';
  const DONE_KEY = DRAFT_KEY + '-done';
  const REF_RE = /^[a-z0-9_-]{1,40}$/;
  const ID_RE = /^[a-f0-9]{32}$/;
  const MANY_HINT = {2: 'Не больше двух вариантов', 3: 'Не больше трёх вариантов'};
  const byId = id => document.getElementById(id);
  const form = byId('questionnaire');
  const host = byId('sections');
  const next = byId('next');
  const back = byId('back');
  const message = byId('form-message');
  const owner = {};
  S.FIELDS.forEach(field => {
    owner[field.id] = field;
    if (field.other) owner[field.other.id] = field;
    if (field.seats) owner[field.seats.id] = field;
  });
  const state = {step: 0, responseId: '', ref: '', busy: false, storage: true, done: false};
  let sections = [];

  function make(tag, props, children) {
    const node = document.createElement(tag);
    Object.entries(props || {}).forEach(([key, value]) => {
      if (value === undefined || value === null || value === false) return;
      if (key === 'text') node.textContent = value;
      else if (key === 'className') node.className = value;
      else node.setAttribute(key, value === true ? '' : value);
    });
    (children || []).forEach(child => child && node.append(child));
    return node;
  }

  function optionalMark(field) {
    return field.required ? null : make('span', {className: 'optional', text: ' (по желанию)'});
  }

  function control(id) {
    return form.elements.namedItem(id);
  }

  function choices(field) {
    return [...form.querySelectorAll('input[name="' + field.id + '"]')];
  }

  function textInput(id, field, spec) {
    const multiline = field.type === 'textarea';
    const input = make(multiline ? 'textarea' : 'input', {
      id: 'f-' + id, name: id, maxlength: String(spec.limit), placeholder: spec.placeholder,
      autocomplete: spec.autocomplete || 'off', rows: multiline ? '3' : null,
      type: multiline ? null : field.type === 'phone' ? 'tel' : 'text',
      inputmode: field.type === 'phone' ? 'tel' : null, 'aria-describedby': 'err-' + field.id
    });
    return input;
  }

  function renderChoiceField(field) {
    const wrap = make('div', {className: 'field', 'data-field': field.id});
    const set = make('fieldset', {'aria-describedby': 'hint-' + field.id + ' err-' + field.id});
    const legend = make('legend', {text: field.label}, [optionalMark(field)]);
    set.append(legend);
    const hintText = field.type === 'many' ? (MANY_HINT[field.max] || 'Можно несколько') : field.hint;
    if (hintText) set.append(make('p', {className: 'hint', id: 'hint-' + field.id, text: hintText}));
    const short = Object.values(field.options).every(text => text.length <= 18);
    const list = make('div', {className: 'choices' + (short ? ' compact' : '')});
    Object.entries(field.options).forEach(([code, text]) => {
      const input = make('input', {type: field.type === 'one' ? 'radio' : 'checkbox', name: field.id, value: code});
      list.append(make('label', {className: 'choice'}, [input, make('span', {text: text.replace(/(\d) (\d{3})/g, '$1\u00a0$2').replace(/ ₽/g, '\u00a0₽')})]));  // «1 000» и «000 ₽» не рвём на строки
    });
    set.append(list);
    if (field.max) set.append(make('p', {className: 'count', id: 'count-' + field.id, 'aria-live': 'polite'}));
    wrap.append(set);
    if (field.other) {
      wrap.append(make('div', {className: 'sub-field', id: 'box-' + field.other.id, hidden: true}, [
        make('label', {for: 'f-' + field.other.id, text: field.other.label}),
        textInput(field.other.id, {type: 'text', id: field.id}, {limit: field.other.limit})
      ]));
    }
    if (field.seats) {
      const seats = make('input', {id: 'f-' + field.seats.id, name: field.seats.id, type: 'text', inputmode: 'numeric',
        pattern: '[0-9]*', maxlength: '3', autocomplete: 'off', 'aria-describedby': 'err-' + field.id});
      wrap.append(make('div', {className: 'sub-field seats', id: 'box-' + field.seats.id, hidden: true}, [
        make('label', {for: 'f-' + field.seats.id, text: field.seats.label}),
        make('div', {className: 'seats-row'}, [seats, make('span', {text: 'мест'})])
      ]));
    }
    wrap.append(make('p', {className: 'field-error', id: 'err-' + field.id, hidden: true}));
    return wrap;
  }

  function renderTextField(field) {
    const wrap = make('div', {className: 'field', 'data-field': field.id});
    wrap.append(make('label', {for: 'f-' + field.id, className: 'question', text: field.label}, [optionalMark(field)]));
    if (field.hint) wrap.append(make('p', {className: 'hint', id: 'hint-' + field.id, text: field.hint}));
    const input = textInput(field.id, field, field);
    if (field.hint) input.setAttribute('aria-describedby', 'hint-' + field.id + ' err-' + field.id);
    wrap.append(input);
    if (field.type === 'textarea') wrap.append(make('p', {className: 'counter', id: 'counter-' + field.id}));
    wrap.append(make('p', {className: 'field-error', id: 'err-' + field.id, hidden: true}));
    return wrap;
  }

  function renderConsent(field) {
    const input = make('input', {type: 'checkbox', name: field.id, id: 'f-' + field.id, 'aria-describedby': 'err-' + field.id});
    return make('div', {className: 'field', 'data-field': field.id}, [
      make('label', {className: 'choice consent'}, [input, make('span', {text: field.label})]),
      make('p', {className: 'field-error', id: 'err-' + field.id, hidden: true})
    ]);
  }

  function render() {
    S.STEPS.forEach((step, index) => {
      const heading = make('h2', {id: 'step-heading-' + index, tabindex: '-1', text: step.title});
      const section = make('section', {className: 'step', 'aria-labelledby': heading.id, hidden: true}, [heading]);
      step.fields.forEach(field => {
        if (field.type === 'one' || field.type === 'many') section.append(renderChoiceField(field));
        else if (field.type === 'consent') section.append(renderConsent(field));
        else section.append(renderTextField(field));
      });
      host.append(section);
      byId('steps').append(make('li', {text: step.title}));
    });
    sections = [...host.querySelectorAll('.step')];
  }

  function answers() {
    const out = {};
    S.FIELDS.forEach(field => {
      if (field.type === 'many') out[field.id] = choices(field).filter(input => input.checked).map(input => input.value);
      else if (field.type === 'one') out[field.id] = (choices(field).find(input => input.checked) || {value: ''}).value;
      else if (field.type === 'consent') out[field.id] = control(field.id).checked;
      else out[field.id] = control(field.id).value;
      if (field.other) out[field.other.id] = control(field.other.id).value;
      if (field.seats) out[field.seats.id] = control(field.seats.id).value;
    });
    return out;
  }

  function fill(saved) {
    S.FIELDS.forEach(field => {
      const value = saved[field.id];
      if (field.type === 'one' || field.type === 'many') {
        const list = field.type === 'many' ? (Array.isArray(value) ? value : []) : [value];
        choices(field).forEach(input => { input.checked = list.includes(input.value); });
      } else if (field.type === 'consent') {
        control(field.id).checked = value === true;
      } else if (typeof value === 'string') {
        control(field.id).value = value.slice(0, field.limit);
      }
      if (field.other && typeof saved[field.other.id] === 'string') control(field.other.id).value = saved[field.other.id].slice(0, field.other.limit);
      if (field.seats && (typeof saved[field.seats.id] === 'string' || typeof saved[field.seats.id] === 'number')) {
        control(field.seats.id).value = String(saved[field.seats.id]).slice(0, 3);
      }
    });
    S.FIELDS.forEach(refresh);
  }

  /* Видимость «Другое», числа мест, лимит отметок, счётчики знаков. */
  function refresh(field) {
    if (field.type === 'one' || field.type === 'many') {
      const inputs = choices(field);
      inputs.forEach(input => input.closest('.choice').classList.toggle('is-checked', input.checked));
      const picked = inputs.filter(input => input.checked).map(input => input.value);
      if (field.other) {
        const show = picked.includes(S.OTHER);
        byId('box-' + field.other.id).hidden = !show;
        control(field.other.id).disabled = !show;
      }
      if (field.seats) {
        const show = picked.includes(field.seats.when);
        byId('box-' + field.seats.id).hidden = !show;
        control(field.seats.id).disabled = !show;
      }
      if (field.max) {
        const full = picked.length >= field.max;
        inputs.forEach(input => {
          const off = full && !input.checked;
          input.disabled = off;
          input.closest('.choice').classList.toggle('is-off', off);
        });
        byId('count-' + field.id).textContent = picked.length
          ? 'Выбрано ' + picked.length + ' из ' + field.max + (full ? '. Чтобы выбрать другой вариант, снимите одну отметку.' : '')
          : '';
      }
    } else if (field.type === 'consent') {
      control(field.id).closest('.choice').classList.toggle('is-checked', control(field.id).checked);
    } else if (field.type === 'textarea') {
      byId('counter-' + field.id).textContent = control(field.id).value.length + ' из ' + field.limit;
    }
  }

  function problemText(field, problem) {
    const sub = problem.id !== field.id;
    switch (problem.reason) {
      case 'required':
        if (sub) return 'Напишите, что именно.';
        if (field.type === 'one') return 'Выберите один вариант.';
        if (field.type === 'many') return 'Отметьте хотя бы один вариант.';
        return 'Заполните это поле.';
      case 'max': return 'Можно выбрать не больше ' + field.max + '. Снимите лишнюю отметку.';
      case 'exclusive': return '«' + field.options[field.exclusive[0]] + '» нельзя отметить вместе с другими вариантами.';
      case 'limit': return 'Слишком длинный ответ: не больше ' + (sub ? field.other.limit : field.limit) + ' знаков.';
      case 'phone': return 'Укажите телефон полностью, не меньше ' + field.minDigits + ' цифр.';
      case 'consent': return 'Отметьте согласие, без него анкету не отправить.';
      case 'range': return 'Укажите число мест от ' + field.seats.min + ' до ' + field.seats.max + '.';
      default: return 'Выберите вариант из списка.';
    }
  }

  function focusTarget(problem) {
    const field = owner[problem.id];
    if (problem.id !== field.id || (field.type !== 'one' && field.type !== 'many')) return control(problem.id);
    const inputs = choices(field);
    return inputs.find(input => input.checked && !input.disabled) || inputs.find(input => !input.disabled) || inputs[0];
  }

  function showProblem(problem) {
    const field = owner[problem.id];
    const error = byId('err-' + field.id);
    error.textContent = problemText(field, problem);
    error.hidden = false;
    error.closest('.field').classList.add('has-error');
    const target = focusTarget(problem);
    if (target && problem.id !== field.id) target.setAttribute('aria-invalid', 'true');
  }

  function clearProblem(field) {
    const error = byId('err-' + field.id);
    if (!error || error.hidden) return;
    error.hidden = true;
    error.textContent = '';
    error.closest('.field').classList.remove('has-error');
    error.closest('.field').querySelectorAll('[aria-invalid]').forEach(node => node.removeAttribute('aria-invalid'));
  }

  function focusProblem(problem) {
    const target = focusTarget(problem);
    const box = byId('err-' + owner[problem.id].id).closest('.field');
    if (target) target.focus({preventScroll: true});
    box.scrollIntoView({block: 'center'});
  }

  function alertMessage(text) {
    message.textContent = text || '';
    message.hidden = !text;
  }

  function stepProblems(index) {
    return S.problems(answers()).filter(problem => problem.step === index);
  }

  function drawStep(focus) {
    sections.forEach((section, index) => { section.hidden = index !== state.step; });
    [...byId('steps').children].forEach((item, index) => {
      item.classList.toggle('done', index < state.step);
      if (index === state.step) item.setAttribute('aria-current', 'step');
      else item.removeAttribute('aria-current');
    });
    byId('step-count').textContent = 'Шаг ' + (state.step + 1) + ' из ' + sections.length;
    byId('step-name').textContent = S.STEPS[state.step].title;
    back.hidden = state.step === 0;
    next.textContent = state.step === sections.length - 1 ? 'Отправить анкету' : 'Далее';
    if (focus) {
      byId('card').scrollIntoView({block: 'start'});
      byId('step-heading-' + state.step).focus({preventScroll: true});
    }
  }

  function goTo(step) {
    state.step = Math.min(Math.max(step, 0), sections.length - 1);
    alertMessage('');
    drawStep(true);
    save();
  }

  function save() {
    if (state.done) return;
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify({
        v: 1, answers: answers(), step: state.step, response_id: state.responseId, ref: state.ref, saved: Date.now()
      }));
      state.storage = true;
    } catch (error) {
      state.storage = false;
    }
    byId('draft-status').textContent = state.storage
      ? 'Ответы сохраняются на этом устройстве, к анкете можно вернуться позже.'
      : 'Черновик не сохраняется: не закрывайте страницу до отправки.';
  }

  function restore() {
    try {
      const done = sessionStorage.getItem(DONE_KEY);
      if (done && ID_RE.test(done)) {
        state.done = true;
        return;
      }
    } catch (error) { /* без sessionStorage просто покажем анкету */ }
    let saved = null;
    try {
      saved = JSON.parse(localStorage.getItem(DRAFT_KEY) || 'null');
    } catch (error) {
      saved = null;
    }
    if (!saved || typeof saved !== 'object' || !saved.answers || typeof saved.answers !== 'object') return;
    try {
      fill(saved.answers);
    } catch (error) {
      form.reset();
      S.FIELDS.forEach(refresh);
      return;
    }
    if (Number.isInteger(saved.step)) state.step = Math.min(Math.max(saved.step, 0), sections.length - 1);
    if (typeof saved.response_id === 'string' && ID_RE.test(saved.response_id)) state.responseId = saved.response_id;
    if (!state.ref && typeof saved.ref === 'string' && REF_RE.test(saved.ref)) state.ref = saved.ref;
    byId('reset-draft').hidden = false;
  }

  function newId() {
    return [...crypto.getRandomValues(new Uint8Array(16))].map(byte => byte.toString(16).padStart(2, '0')).join('');
  }

  function setBusy(busy) {
    state.busy = busy;
    form.inert = busy;
    next.disabled = busy;
    back.disabled = busy;
    next.textContent = busy ? 'Отправляем…' : state.step === sections.length - 1 ? 'Отправить анкету' : 'Далее';
  }

  function backup(body) {
    try {
      fetch(TPPS_ENDPOINT, {method: 'POST', mode: 'no-cors', credentials: 'omit', keepalive: body.length < 60000,
        headers: {'Content-Type': 'text/plain;charset=UTF-8'}, body: body}).catch(() => {});
    } catch (error) { /* досылка необязательна */ }
  }

  function showSuccess() {
    form.hidden = true;
    byId('progress').hidden = true;
    byId('success').hidden = false;
    byId('card').scrollIntoView({block: 'start'});
    byId('success-heading').focus({preventScroll: true});
  }

  function finish(responseId) {
    state.done = true;
    try { localStorage.removeItem(DRAFT_KEY); } catch (error) { /* черновик уйдёт сам */ }
    try { sessionStorage.setItem(DONE_KEY, responseId); } catch (error) { /* перезагрузка покажет пустую анкету */ }
    showSuccess();
  }

  function stopAtProblems(found, fromSubmit) {
    S.FIELDS.forEach(clearProblem);
    state.step = found[0].step;
    drawStep(false);
    found.filter(problem => problem.step === state.step).forEach(showProblem);
    focusProblem(found[0]);
    save();
    if (fromSubmit && found[0].step !== sections.length - 1) {
      alertMessage('Не хватает ответа на шаге ' + (found[0].step + 1) + ' «' + S.STEPS[found[0].step].title +
        '». Мы вернули вас к нему, ответы на других шагах сохранены.');
    }
  }

  async function submit() {
    const found = S.problems(answers());
    if (found.length) {
      stopAtProblems(found, true);
      return;
    }
    if (typeof TPPS_ENDPOINT !== 'string' || !/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(TPPS_ENDPOINT)) {
      alertMessage('Приём анкет ещё не подключён. Ответы сохранены на этом устройстве.');
      return;
    }
    if (!state.responseId) state.responseId = newId();
    save();
    let payload;
    try {
      payload = S.normalize(Object.assign(answers(), {course_id: S.COURSE, cohort_id: S.COHORT,
        response_id: state.responseId, source: 'electronic', ref: state.ref}));
    } catch (error) {
      alertMessage('Анкету не удалось подготовить к отправке. Обновите страницу: ответы сохранены на этом устройстве.');
      return;
    }
    const body = JSON.stringify(payload);
    alertMessage('');
    setBusy(true);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 30000);
    let outcome = 'network';
    let result = null;
    try {
      const response = await fetch(TPPS_ENDPOINT, {method: 'POST', credentials: 'omit', signal: controller.signal,
        headers: {'Content-Type': 'text/plain;charset=UTF-8'}, body: body});
      if (response.ok) {
        result = await response.json();
        if (result && result.status === 'ok' && result.service === S.COURSE && result.response_id === payload.response_id) outcome = 'ok';
        else if (result && result.status === 'error') outcome = 'refused';
      }
    } catch (error) {
      outcome = 'network';
    } finally {
      clearTimeout(timer);
    }
    setBusy(false);
    if (outcome === 'ok') {
      finish(payload.response_id);
      return;
    }
    if (outcome === 'refused') {
      const match = /^invalid_(.+)$/.exec(String(result.error || ''));
      if (match && owner[match[1]]) {
        const field = owner[match[1]];
        const reason = S.problem(field, answers()) || 'type';
        stopAtProblems([{id: match[1], step: field.step, reason: reason}], true);
        return;
      }
      alertMessage('Таблица не приняла анкету. Ответы сохранены на этом устройстве. Попробуйте отправить ещё раз через минуту, а если не получится, заполните бумажную анкету у организаторов.');
      return;
    }
    /* Ответ не прочитан: досылаем вслепую (повтор номера не создаст вторую строку), но успех не показываем. */
    backup(body);
    alertMessage('Не получилось подтвердить отправку: похоже, пропала связь. Ответы сохранены на этом устройстве. Проверьте интернет и нажмите «Отправить анкету» ещё раз.');
  }

  function onChange(event) {
    const input = event.target;
    const field = owner[input.name];
    if (!field) return;
    if (field.type === 'many' && field.exclusive && input.checked) {
      const exclusive = field.exclusive.includes(input.value);
      choices(field).forEach(other => {
        if (other !== input && (exclusive || field.exclusive.includes(other.value))) other.checked = false;
      });
    }
    refresh(field);
    clearProblem(field);
    if (!message.hidden && !state.busy) alertMessage('');
    save();
  }

  function boot() {
    render();
    const ref = new URLSearchParams(location.search).get('src');
    if (ref && REF_RE.test(ref)) state.ref = ref;
    S.FIELDS.forEach(refresh);
    restore();
    drawStep(false);
    save();
    form.hidden = false;
    if (state.done) showSuccess();

    form.addEventListener('change', onChange);
    form.addEventListener('input', onChange);
    form.addEventListener('submit', event => {
      event.preventDefault();
      if (state.busy) return;
      if (state.step === sections.length - 1) {
        submit();
        return;
      }
      const found = stepProblems(state.step);
      if (found.length) {
        stopAtProblems(found, false);
        return;
      }
      goTo(state.step + 1);
    });
    back.addEventListener('click', () => {
      if (!state.busy && state.step > 0) goTo(state.step - 1);
    });
    byId('reset-draft').addEventListener('click', () => {
      if (state.busy || !confirm('Стереть ответы и начать анкету заново?')) return;
      form.reset();
      state.responseId = '';
      S.FIELDS.forEach(field => { refresh(field); clearProblem(field); });
      byId('reset-draft').hidden = true;
      goTo(0);
    });
    window.addEventListener('beforeunload', event => {
      if (state.busy || (!state.storage && !state.done)) event.preventDefault();
    });
  }

  try {
    boot();
  } catch (error) {
    form.hidden = true;
    byId('boot-error').hidden = false;
  }
})();
