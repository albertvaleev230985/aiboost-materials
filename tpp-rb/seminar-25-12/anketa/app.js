'use strict';

/* Заявка на обучение сотрудников «Первый уровень», семинар ТПП РБ 25.12.2026. Поля рисуются из schema.js,
   проверка та же, что в приёмнике. Строки группы и цена из config.js.
   На широком экране одна страница, на телефоне два шага. Успех только после ответа таблицы {status:'ok'} с нашим номером.
   Отправка с version 2: карточка «Собственнику и руководителю», причины «Сейчас не получается», «Что хотите отдать ИИ». */
(function () {
  const S = TPPZ;
  const G = typeof TPPZ_GROUP === 'object' && TPPZ_GROUP ? TPPZ_GROUP : null;
  const DRAFT_KEY = 'neovida-tpp-zayavka-2026-12-25-v1';
  const DONE_KEY = DRAFT_KEY + '-done';
  const REF_RE = /^[a-z0-9_-]{1,40}$/;
  const ID_RE = /^[a-f0-9]{32}$/;
  const WIDE = window.matchMedia('(min-width: 900px)');
  const STEP_COUNT = S.STEPS.length;
  const PAYMENT = 'Договор и счёт пришлём на почту, место в группе закрепляется после оплаты или гарантийного письма.';
  const SUCCESS = {
    go: ['Спасибо! Заявка принята.', PAYMENT],
    goLeaders: ['Спасибо! Заявка принята.', PAYMENT + ' Предложение для руководителей пришлём отдельно.'],
    leaders: ['Спасибо! Заявка принята.', 'Пришлём предложение для собственников и руководителей.'],
    later: ['Спасибо! Ответ записали.', 'Свяжемся с вами в январе.']
  };
  /* Экран после отправки: люди (и руководители), только руководители (с причинами или без), только причины. */
  const branchOf = data => S.people(data) > 0 ? (data.leaders === true ? 'goLeaders' : 'go')
    : data.leaders === true ? 'leaders' : 'later';
  const byId = id => document.getElementById(id);
  const form = byId('zayavka');
  const next = byId('next');
  const back = byId('back');
  const message = byId('form-message');
  const owner = {};
  S.FIELDS.forEach(field => {
    owner[field.id] = field;
    if (field.other) owner[field.other.id] = field;
  });
  owner[S.PEOPLE.id] = {id: S.PEOPLE.id, step: S.PEOPLE.step, type: 'rule'};
  const state = {step: 0, single: WIDE.matches, responseId: '', ref: '', busy: false, storage: true, done: false};
  const sections = [byId('step-0'), byId('step-1')];

  /* «55 000 ₽», «5 февраля», «8 занятий», «Маркса, 3», «с 5», «в зале» не рвём на строки. */
  function nb(text) {
    return String(text).replace(/(\d) (?=[\d\u0400-\u04ff₽])/g, '$1\u00a0').replace(/ ₽/g, '\u00a0₽').replace(/, (\d)/g, ',\u00a0$1')
      .replace(/(^|[\s\u00a0(])([а-яё]) /gi, '$1$2\u00a0').replace(/ул\. Карла Маркса/g, 'ул.\u00a0Карла\u00a0Маркса').replace(/ТПП РБ/g, 'ТПП\u00a0РБ')
      .replace(/([а-яё]) (\d{4})(?!\d)/gi, '$1\u00a0$2');
  }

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

  function control(id) {
    return form.elements.namedItem(id);
  }

  function errorBox(id) {
    return make('p', {className: 'field-error', id: 'err-' + id, hidden: true});
  }

  function renderGroup() {
    if (!G || typeof G.when !== 'string' || typeof G.price !== 'string') throw new Error('group_not_configured');
    byId('g-when').textContent = nb(G.when);
    byId('g-rhythm').textContent = nb(G.rhythm || '');
    byId('g-price').textContent = nb(G.price);
    byId('g-unit').textContent = G.priceUnit || '';
    byId('g-bulk').textContent = nb(G.bulk || '');
    byId('g-bulk').hidden = !G.bulk;
  }

  function renderCount(field) {
    const comma = field.label.indexOf(', ');
    const label = make('label', {for: 'f-' + field.id}, comma > 0
      ? [make('b', {text: field.label.slice(0, comma)}), document.createTextNode(nb(field.label.slice(comma)))]
      : [document.createTextNode(nb(field.label))]);
    const input = make('input', {id: 'f-' + field.id, name: field.id, type: 'text', inputmode: 'numeric', pattern: '[0-9]*',
      maxlength: '3', autocomplete: 'off', placeholder: '0', 'aria-describedby': 'err-' + field.id + ' err-people'});
    return make('div', {className: 'count-row', 'data-field': field.id}, [
      label, make('div', {className: 'count-box'}, [input, make('span', {text: 'человек'})]), errorBox(field.id)
    ]);
  }

  function renderCheck(field, extraClass) {
    const input = make('input', {type: 'checkbox', name: field.id, id: 'f-' + field.id, 'aria-describedby': 'err-' + field.id});
    const text = make('span', {className: field.title ? 'card-text' : null}, field.lead
      ? [make('b', {text: field.lead}), document.createTextNode(' ' + nb(field.label))]
      : [document.createTextNode(nb(field.label))]);
    if (field.required) text.append(make('span', {className: 'req', 'aria-hidden': 'true', text: ' *'}));
    return make('div', {className: 'field ' + (extraClass || ''), 'data-field': field.id}, [
      make('label', {className: 'choice'}, field.title
        ? [make('span', {className: 'card-title', text: nb(field.title)}), input, text] : [input, text]),
      errorBox(field.id)
    ]);
  }

  function renderText(field) {
    const multiline = field.type === 'textarea';
    const label = make('label', {for: 'f-' + field.id, className: 'question', text: field.label});
    if (field.required) label.append(make('span', {className: 'req', 'aria-hidden': 'true', text: ' *'}));
    if (multiline) label.append(make('span', {className: 'optional', text: ' (по желанию)'}));
    const input = make(multiline ? 'textarea' : 'input', {
      id: 'f-' + field.id, name: field.id, maxlength: String(field.limit), placeholder: field.placeholder,
      autocomplete: field.autocomplete || 'off', rows: multiline ? '3' : null,
      type: multiline ? null : field.type === 'phone' ? 'tel' : field.type === 'email' ? 'email' : 'text',
      inputmode: field.type === 'phone' ? 'tel' : field.type === 'email' ? 'email' : field.inputmode,
      required: field.required ? true : null, 'aria-required': field.required ? 'true' : null,
      'aria-describedby': 'err-' + field.id
    });
    const wrap = make('div', {className: 'field' + (multiline ? ' wide' : ''), 'data-field': field.id}, [label, input]);
    if (multiline) wrap.append(make('p', {className: 'counter', id: 'counter-' + field.id}));
    wrap.append(errorBox(field.id));
    return wrap;
  }

  function renderMany(field, extraClass) {
    const list = make('div', {className: 'choices'});
    Object.entries(field.options).forEach(([code, label]) => {
      const input = make('input', {type: 'checkbox', name: field.id, value: code, 'aria-describedby': 'err-' + field.id});
      /* Вариант с длинным словом («документация», «Бухгалтерия») на телефоне занимает всю строку, слово не рвётся. */
      const long = Math.max(...label.split(/\s+/).map(word => word.length)) >= 11;
      list.append(make('label', {className: 'choice' + (long ? ' long' : '')}, [input, make('span', {text: nb(label)})]));
    });
    const legend = make('legend', {text: field.label});
    if (!field.required && field.id === 'wants') legend.append(make('span', {className: 'optional', text: ' (по желанию)'}));
    const set = make('fieldset', {className: 'field many ' + (extraClass || ''), 'data-field': field.id}, [legend, list]);
    if (field.other) {
      set.append(make('div', {className: 'sub-field', id: 'box-' + field.other.id, hidden: true}, [
        make('label', {for: 'f-' + field.other.id, text: field.other.label}),
        make('input', {id: 'f-' + field.other.id, name: field.other.id, type: 'text', maxlength: String(field.other.limit),
          autocomplete: 'off', 'aria-describedby': 'err-' + field.id})
      ]));
    }
    set.append(errorBox(field.id));
    return set;
  }

  function render() {
    renderGroup();
    const counts = byId('counts');
    const company = byId('company-fields');
    S.FIELDS.forEach(field => {
      if (field.type === 'count') counts.append(renderCount(field));
      else if (field.id === 'leaders') byId('leaders-box').append(renderCheck(field, 'leaders-field'));
      else if (field.id === 'not_now') byId('not-now-box').append(renderMany(field, 'reasons'));
      else if (field.type === 'many') company.append(renderMany(field, 'wide wants'));
      else if (field.type === 'check' || field.type === 'consent') company.append(renderCheck(field, 'wide check-field'));
      else company.append(renderText(field));
    });
  }

  function boxes(field) {
    return [...form.querySelectorAll('input[name="' + field.id + '"]')];
  }

  function answers() {
    const out = {};
    S.FIELDS.forEach(field => {
      if (field.type === 'check' || field.type === 'consent') out[field.id] = control(field.id).checked;
      else if (field.type === 'many') out[field.id] = boxes(field).filter(input => input.checked).map(input => input.value);
      else out[field.id] = control(field.id).value;
      if (field.other) out[field.other.id] = control(field.other.id).value;
    });
    return out;
  }

  function fill(saved) {
    S.FIELDS.forEach(field => {
      const value = saved[field.id];
      if (field.type === 'check' || field.type === 'consent') control(field.id).checked = value === true;
      else if (field.type === 'many') boxes(field).forEach(input => { input.checked = Array.isArray(value) && value.includes(input.value); });
      else if (field.type === 'count' && (typeof value === 'string' || typeof value === 'number')) control(field.id).value = String(value).slice(0, 3);
      else if (typeof value === 'string') control(field.id).value = value.slice(0, field.limit);
      if (field.other && typeof saved[field.other.id] === 'string') control(field.other.id).value = saved[field.other.id].slice(0, field.other.limit);
    });
    S.FIELDS.forEach(refresh);
  }

  function refresh(field) {
    if (field.type === 'check' || field.type === 'consent') {
      control(field.id).closest('.choice').classList.toggle('is-checked', control(field.id).checked);
    } else if (field.type === 'many') {
      boxes(field).forEach(input => input.closest('.choice').classList.toggle('is-checked', input.checked));
      if (field.other) {
        const show = boxes(field).some(input => input.value === S.OTHER && input.checked);
        byId('box-' + field.other.id).hidden = !show;
        control(field.other.id).disabled = !show;
      }
    }
  }

  /* Ошибка поля «Другое» показывается в рамке своего вопроса. */
  function errId(id) {
    const field = owner[id];
    return field && field.other && field.other.id === id ? field.id : id;
  }

  function problemText(problem) {
    const field = owner[problem.id];
    const sub = field.other && field.other.id === problem.id;
    switch (problem.reason) {
      case 'people': return 'Впишите число сотрудников или отметьте «Хочу обучиться лично». Если сейчас не получается, отметьте причину ниже.';
      case 'range': return 'Впишите целое число от 0 до ' + field.max + '.';
      case 'required': return 'Заполните это поле.';
      case 'phone': return 'Укажите телефон полностью, не меньше ' + field.minDigits + ' цифр.';
      case 'inn': return 'ИНН из 10 цифр у компании или из 12 цифр у ИП. Если не помните, оставьте поле пустым.';
      case 'email': return 'Проверьте почту, например name@company.ru. Можно оставить поле пустым.';
      case 'consent': return 'Отметьте согласие, без него заявку не отправить.';
      case 'limit': return 'Слишком длинный ответ: не больше ' + (sub ? field.other.limit : field.limit) + ' знаков.';
      default: return field.type === 'many' && !sub ? 'Выберите варианты из списка.' : 'Проверьте это поле.';
    }
  }

  function targets(problem) {
    if (problem.id === S.PEOPLE.id) return [control('offline'), control('online')];
    const field = owner[problem.id];
    if (field && field.type === 'many' && field.id === problem.id) return boxes(field).slice(0, 1);
    return [control(problem.id)];
  }

  function frame(error) {
    return error.closest('.count-row') || error.closest('.field');
  }

  function showProblem(problem) {
    const error = byId('err-' + errId(problem.id));
    error.textContent = problemText(problem);
    error.hidden = false;
    frame(error).classList.add('has-error');
    targets(problem).forEach(node => node && node.setAttribute('aria-invalid', 'true'));
  }

  function clearProblem(id) {
    const error = byId('err-' + errId(id));
    if (!error || error.hidden) return;
    error.hidden = true;
    error.textContent = '';
    frame(error).classList.remove('has-error');
    frame(error).querySelectorAll('[aria-invalid]').forEach(node => node.removeAttribute('aria-invalid'));
    targets({id: id}).forEach(node => node && node.removeAttribute('aria-invalid'));
  }

  function clearAll() {
    Object.keys(owner).forEach(clearProblem);
  }

  function focusProblem(problem) {
    const target = targets(problem)[0];
    const box = frame(byId('err-' + errId(problem.id)));
    if (target) target.focus({preventScroll: true});
    box.scrollIntoView({block: 'center'});
  }

  function alertMessage(text) {
    message.textContent = text || '';
    message.hidden = !text;
  }

  function buttonText() {
    if (state.busy) return 'Отправляем…';
    return state.single || state.step === STEP_COUNT - 1 ? 'Отправить заявку' : 'Далее';
  }

  function draw(focus) {
    document.body.classList.toggle('single', state.single);
    byId('progress').hidden = state.single || state.done;
    sections.forEach((section, index) => { section.hidden = !state.single && index !== state.step; });
    [...byId('steps').children].forEach((item, index) => {
      item.classList.toggle('done', index < state.step);
      if (index === state.step) item.setAttribute('aria-current', 'step');
      else item.removeAttribute('aria-current');
    });
    byId('step-count').textContent = 'Шаг ' + (state.step + 1) + ' из ' + STEP_COUNT;
    byId('step-name').textContent = S.STEPS[state.step].title;
    back.hidden = state.single || state.step === 0;
    next.textContent = buttonText();
    if (focus) {
      byId('card').scrollIntoView({block: 'start'});
      byId('step-heading-' + state.step).focus({preventScroll: true});
    }
  }

  function goTo(step) {
    state.step = Math.min(Math.max(step, 0), STEP_COUNT - 1);
    alertMessage('');
    draw(true);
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
      ? 'Заполненное сохраняется на этом устройстве, к заявке можно вернуться позже.'
      : 'Черновик не сохраняется: не закрывайте страницу до отправки.';
  }

  function restore() {
    try {
      const done = JSON.parse(sessionStorage.getItem(DONE_KEY) || 'null');
      if (done && ID_RE.test(done.id) && SUCCESS[done.branch]) {
        state.done = done.branch;
        return;
      }
    } catch (error) { /* без sessionStorage просто покажем заявку */ }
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
    if (Number.isInteger(saved.step)) state.step = Math.min(Math.max(saved.step, 0), STEP_COUNT - 1);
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
    next.textContent = buttonText();
  }

  function backup(body) {
    try {
      fetch(TPPS_ENDPOINT, {method: 'POST', mode: 'no-cors', credentials: 'omit', keepalive: body.length < 60000,
        headers: {'Content-Type': 'text/plain;charset=UTF-8'}, body: body}).catch(() => {});
    } catch (error) { /* досылка необязательна */ }
  }

  function showSuccess(branch) {
    const [title, text] = SUCCESS[branch] || SUCCESS.go;
    form.hidden = true;
    byId('progress').hidden = true;
    byId('foot').hidden = true;
    byId('success-heading').textContent = nb(title);
    byId('success-text').textContent = nb(text);
    byId('success').hidden = false;
    byId('card').scrollIntoView({block: 'start'});
    byId('success-heading').focus({preventScroll: true});
  }

  function finish(responseId, branch) {
    state.done = branch;
    try { localStorage.removeItem(DRAFT_KEY); } catch (error) { /* черновик уйдёт сам */ }
    try { sessionStorage.setItem(DONE_KEY, JSON.stringify({id: responseId, branch: branch})); } catch (error) { /* перезагрузка покажет пустую заявку */ }
    showSuccess(branch);
  }

  /* Показ ошибок: на широком экране все сразу, на телефоне шаг первой ошибки. */
  function stopAtProblems(found, fromSubmit) {
    clearAll();
    const first = found[0];
    if (state.single) {
      found.forEach(showProblem);
    } else {
      const moved = first.step !== state.step;
      state.step = first.step;
      draw(false);
      found.filter(problem => problem.step === state.step).forEach(showProblem);
      if (fromSubmit && moved) {
        alertMessage('Не хватает ответа на шаге ' + (first.step + 1) + ' «' + S.STEPS[first.step].title +
          '». Мы вернули вас к нему, остальное заполненное сохранено.');
      }
    }
    focusProblem(first);
    save();
  }

  function offerText() {
    return [G.when, [G.price, G.priceUnit].filter(Boolean).join(' ')].filter(Boolean).join('; ').replace(/\u00a0/g, ' ');
  }

  async function submit() {
    const found = S.problems(answers());
    if (found.length) {
      stopAtProblems(found, true);
      return;
    }
    if (typeof TPPS_ENDPOINT !== 'string' || !/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(TPPS_ENDPOINT)) {
      alertMessage('Приём заявок ещё не подключён. Заполненное сохранено на этом устройстве.');
      return;
    }
    if (!state.responseId) state.responseId = newId();
    save();
    let payload;
    try {
      payload = S.normalize(Object.assign(answers(), {course_id: S.COURSE, cohort_id: S.COHORT, form: S.FORM,
        version: S.VERSION, response_id: state.responseId, source: 'electronic', ref: state.ref, offer: offerText()}));
    } catch (error) {
      alertMessage('Заявку не удалось подготовить к отправке. Обновите страницу: заполненное сохранено на этом устройстве.');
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
        if (result && result.status === 'ok' && result.service === S.COURSE && result.form === S.FORM &&
            result.response_id === payload.response_id) outcome = 'ok';
        else if (result && result.status === 'error') outcome = 'refused';
      }
    } catch (error) {
      outcome = 'network';
    } finally {
      clearTimeout(timer);
    }
    setBusy(false);
    if (outcome === 'ok') {
      finish(payload.response_id, branchOf(payload));
      return;
    }
    if (outcome === 'refused') {
      const match = /^invalid_(.+)$/.exec(String(result.error || ''));
      if (match && owner[match[1]]) {
        const field = owner[match[1]];
        const reason = field.type === 'rule' ? 'people' : S.problem(field, answers()) || 'type';
        stopAtProblems([{id: match[1], step: field.step, reason: reason}], true);
        return;
      }
      alertMessage('Таблица не приняла заявку. Заполненное сохранено на этом устройстве. Попробуйте отправить ещё раз через минуту, а если не получится, заполните бумажную заявку у организаторов.');
      return;
    }
    /* Ответ не прочитан: досылаем вслепую (повтор номера не создаст вторую строку), но успех не показываем. */
    backup(body);
    alertMessage('Не получилось подтвердить отправку: похоже, пропала связь. Заполненное сохранено на этом устройстве. Проверьте интернет и нажмите «Отправить заявку» ещё раз.');
  }

  function onChange(event) {
    const field = owner[event.target.name];
    if (!field) return;
    refresh(field);
    clearProblem(field.id);
    if (field.type === 'count' || field.id === 'leaders' || field.id === 'not_now') {
      if (!S.problems(answers()).some(problem => problem.id === S.PEOPLE.id)) clearProblem(S.PEOPLE.id);
    }
    if (!message.hidden && !state.busy) alertMessage('');
    save();
  }

  function onWidth() {
    if (state.single === WIDE.matches) return;
    state.single = WIDE.matches;
    if (!state.done) draw(false);
  }

  function boot() {
    render();
    const ref = new URLSearchParams(location.search).get('src');
    if (ref && REF_RE.test(ref)) state.ref = ref;
    S.FIELDS.forEach(refresh);
    restore();
    draw(false);
    save();
    form.hidden = false;
    if (state.done) showSuccess(state.done);

    form.addEventListener('change', onChange);
    form.addEventListener('input', onChange);
    form.addEventListener('submit', event => {
      event.preventDefault();
      if (state.busy) return;
      if (state.single || state.step === STEP_COUNT - 1) {
        submit();
        return;
      }
      const found = S.problems(answers()).filter(problem => problem.step === state.step);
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
      if (state.busy || !confirm('Стереть заполненное и начать заявку заново?')) return;
      form.reset();
      state.responseId = '';
      S.FIELDS.forEach(refresh);
      clearAll();
      byId('reset-draft').hidden = true;
      goTo(0);
    });
    if (WIDE.addEventListener) WIDE.addEventListener('change', onWidth);
    else if (WIDE.addListener) WIDE.addListener(onWidth);
    window.addEventListener('beforeunload', event => {
      if (state.busy || (!state.storage && !state.done)) event.preventDefault();
    });
  }

  try {
    boot();
  } catch (error) {
    form.hidden = true;
    byId('progress').hidden = true;
    byId('boot-error').hidden = false;
  }
})();
