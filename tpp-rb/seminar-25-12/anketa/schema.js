/* Заявка на обучение сотрудников «Первый уровень» к семинару ТПП РБ 25.12.2026. Единая схема для страницы
   и для приёмника Apps Script (тот же текст вставлен в backend.js скриптом sobrat-backend.py).
   Строки группы, цена и даты лежат в config.js (в вариантах ниже дат нет).
   version 2 = страница с 24.12 вечера (руководители, «Сейчас не получается», «Что отдать ИИ»). Смена подписей
   (карточка «Собственнику и руководителю», «Не успеваем к старту») версию не меняет: поля и коды те же.
   Без version = страница 24.12 дня (галочка «Пока не готовы?» и поле задачи): приёмник принимает и её,
   раскладывая в те же колонки (not_ready → причина later, задача → «Другое: …»). */
const TPPZ = (function () {
  'use strict';

  const COURSE = 'tpp-seminar';
  const COHORT = 'tpp-2026-12-25';
  const FORM = 'zayavka';
  const VERSION = 2;
  const OTHER = 'other';

  const STEPS = [
    {title: 'Группа', fields: [
      {id: 'offline', type: 'count', label: 'очно, в зале ТПП РБ, ул. Карла Маркса, 3',
        column: 'Очно, человек', max: 999},
      {id: 'online', type: 'count', label: 'онлайн, к той же группе в прямом эфире (филиалы, другие города)',
        column: 'Онлайн, человек', max: 999},
      {id: 'leaders', type: 'check', title: 'Собственнику и руководителю',
        label: 'Хочу обучиться лично, пришлите предложение для руководителей',
        column: 'Нужна группа для собственников и руководителей'},
      {id: 'not_now', type: 'many', label: 'Сейчас не получается', column: 'Сейчас не получается', options: {
        next_group: 'Не успеваем к старту, запишите в следующую группу',
        approve: 'Нужно согласовать внутри компании',
        time: 'Нужно другое время',
        price: 'Не подходит цена'},
        legacy: {later: 'Пока не готовы: прислать программу, связаться в январе'}}
    ]},
    {title: 'Компания', fields: [
      {id: 'company', type: 'text', label: 'Компания', required: true, limit: 150, autocomplete: 'organization'},
      {id: 'inn', type: 'inn', label: 'ИНН', required: false, limit: 20, inputmode: 'numeric', autocomplete: 'off'},
      {id: 'contact', type: 'text', label: 'Контактное лицо', required: true, limit: 120, autocomplete: 'name'},
      {id: 'position', type: 'text', label: 'Должность', required: false, limit: 120, autocomplete: 'organization-title'},
      {id: 'phone', type: 'phone', label: 'Телефон', required: true, limit: 40, minDigits: 10,
        placeholder: '+7 900 000-00-00', autocomplete: 'tel'},
      {id: 'email', type: 'email', label: 'Почта', required: false, limit: 120,
        placeholder: 'name@company.ru', autocomplete: 'email'},
      {id: 'invoice', type: 'check', label: 'Выставить счёт на компанию', column: 'Выставить счёт на компанию'},
      {id: 'wants', type: 'many', label: 'Что хотите отдать ИИ в первую очередь', column: 'Что хотите отдать ИИ в первую очередь',
        options: {
          docs: 'Документы и договоры', reports: 'Отчёты и аналитика', sales: 'Продажи и клиенты',
          procurement: 'Закупки и тендеры', finance: 'Бухгалтерия и финансы', hr: 'Кадры и обучение',
          marketing: 'Маркетинг', engineering: 'Инженерная документация', agents: 'ИИ-агенты', other: 'Другое'},
        other: {id: 'wants_other', label: 'Что именно', limit: 200, legacyLimit: 800}},
      {id: 'consent', type: 'consent', required: true,
        label: 'Согласен(на), чтобы организаторы семинара связались со мной по вопросам обучения',
        column: 'Согласие на связь'}
    ]}
  ];

  const FIELDS = [];
  STEPS.forEach(function (step, index) {
    step.fields.forEach(function (field) { FIELDS.push(Object.assign({step: index}, field)); });
  });
  const BY_ID = {};
  FIELDS.forEach(function (field) { BY_ID[field.id] = field; });

  /* Поля страницы без version (24.12 днём): те же, кроме руководителей, причин и «Что отдать ИИ». */
  const V1_FIELDS = ['offline', 'online', 'company', 'inn', 'contact', 'position', 'phone', 'email', 'invoice', 'consent']
    .map(function (id) { return BY_ID[id]; })
    .concat([{id: 'not_ready', type: 'check', step: 0}, {id: 'task', type: 'textarea', limit: 800, step: 1}]);

  /* Правило шага «Группа»: число больше 0, или группа для руководителей, или любая причина «Сейчас не получается». */
  const PEOPLE = {id: 'people', step: 0};
  const OFFER_LIMIT = 400;

  const SOURCES = {electronic: 'электронная', paper: 'бумажная'};
  const REFS = {'qr-paper': 'QR на бумажной заявке', 'qr-screen': 'QR на экране в зале', 'qr-program': 'QR на листе с программой',
    'programma': 'страница программы'};

  function has(object, key) {
    return Object.prototype.hasOwnProperty.call(object, key);
  }

  function str(value) {
    return typeof value === 'string' ? value : value === undefined || value === null ? '' : null;
  }

  function digits(text) {
    return (text.match(/\d/g) || []).length;
  }

  /* Число людей: пусто = 0, иначе целое 0–999. NaN = не число. */
  function countValue(raw) {
    if (raw === undefined || raw === null || raw === '') return 0;
    if (typeof raw === 'number') return Number.isInteger(raw) && raw >= 0 && raw <= 999 ? raw : NaN;
    if (typeof raw !== 'string') return NaN;
    const text = raw.trim();
    if (!text) return 0;
    return /^\d{1,3}$/.test(text) ? Number(text) : NaN;
  }

  function innDigits(text) {
    return text.replace(/[\s\u00a0]/g, '');
  }

  function picked(field, answers) {
    const raw = answers[field.id];
    return Array.isArray(raw) ? raw : [];
  }

  /* Причина, по которой поле не принимается: '' = всё хорошо. Одна функция и для страницы, и для таблицы.
     loose = бумажная заявка (вносит организатор): обязательность и форматы не проверяются, типы и лимиты проверяются. */
  function problem(field, answers, loose) {
    const raw = answers[field.id];
    if (field.type === 'count') {
      const n = countValue(raw);
      return Number.isNaN(n) || n > field.max ? 'range' : '';
    }
    if (field.type === 'check' || field.type === 'consent') {
      if (raw !== true && raw !== false && raw !== undefined) return 'type';
      return field.type === 'consent' && field.required && !loose && raw !== true ? 'consent' : '';
    }
    if (field.type === 'many') {
      if (raw !== undefined && raw !== null && !Array.isArray(raw)) return 'type';
      const list = picked(field, answers);
      for (let i = 0; i < list.length; i++) {
        if (typeof list[i] !== 'string' || !has(field.options, list[i]) || list.indexOf(list[i]) !== i) return 'type';
      }
      return '';
    }
    const text = str(raw);
    if (text === null) return 'type';
    if (text.length > field.limit) return 'limit';
    if (!text.trim()) return field.required && !loose ? 'required' : '';
    if (loose) return '';
    if (field.type === 'phone' && digits(text) < field.minDigits) return 'phone';
    if (field.type === 'inn' && !/^(\d{10}|\d{12})$/.test(innDigits(text.trim()))) return 'inn';
    if (field.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text.trim())) return 'email';
    return '';
  }

  function otherProblem(field, answers, limit) {
    if (!field.other) return '';
    const text = str(answers[field.other.id]);
    if (text === null) return 'type';
    return text.length > (limit || field.other.limit) ? 'limit' : '';
  }

  function people(answers) {
    const offline = countValue(answers.offline);
    const online = countValue(answers.online);
    return (Number.isNaN(offline) ? 0 : offline) + (Number.isNaN(online) ? 0 : online);
  }

  function peopleProblem(answers, loose) {
    if (loose) return '';
    return people(answers) > 0 || answers.leaders === true || picked(BY_ID.not_now, answers).length > 0 ? '' : 'people';
  }

  /* Все проблемы заявки по порядку шагов: [{id, step, reason}]. Правило шага «Группа» идёт после его полей. */
  function problems(answers, loose) {
    const out = [];
    FIELDS.forEach(function (field) {
      const reason = problem(field, answers, loose);
      if (reason) out.push({id: field.id, step: field.step, reason: reason});
      const other = reason ? '' : otherProblem(field, answers);
      if (other) out.push({id: field.other.id, step: field.step, reason: other});
      if (field.id === 'not_now' && !out.some(function (p) { return p.step === PEOPLE.step; })) {
        const rule = peopleProblem(answers, loose);
        if (rule) out.push({id: PEOPLE.id, step: PEOPLE.step, reason: rule});
      }
    });
    return out;
  }

  /* Проверка заявки со страницы без version: правила той страницы (люди или «Пока не готовы?»). */
  function problemsV1(answers, loose) {
    const out = [];
    V1_FIELDS.forEach(function (field) {
      const reason = problem(field, answers, loose);
      if (reason) out.push({id: field.id, step: field.step, reason: reason});
    });
    if (!out.length && !loose && !(people(answers) > 0 || answers.not_ready === true)) {
      out.push({id: PEOPLE.id, step: PEOPLE.step, reason: 'people'});
    }
    return out;
  }

  function clean(input, id) {
    return (str(input[id]) || '').trim();
  }

  /* Приведение к тому, что ляжет в таблицу. Бросает Error('invalid_<поле>'). */
  function normalize(input, options) {
    const loose = Boolean(options && options.paper);
    if (!input || typeof input !== 'object' || input.course_id !== COURSE || input.cohort_id !== COHORT ||
        input.form !== FORM || typeof input.response_id !== 'string' || !/^[a-f0-9]{32}$/.test(input.response_id) ||
        (input.version !== undefined && input.version !== VERSION)) {
      throw new Error('invalid_response');
    }
    const v1 = input.version === undefined;
    const source = loose ? 'paper' : 'electronic';
    if (input.source !== undefined && input.source !== source) throw new Error('invalid_source');
    const found = v1 ? problemsV1(input, loose) : problems(input, loose);
    if (found.length) throw new Error('invalid_' + found[0].id);

    const ref = typeof input.ref === 'string' && /^[a-z0-9_-]{1,40}$/.test(input.ref) ? input.ref : '';
    const offer = typeof input.offer === 'string' ? input.offer.trim().slice(0, OFFER_LIMIT) : '';
    const data = {course_id: COURSE, cohort_id: COHORT, form: FORM, version: v1 ? 1 : VERSION,
      response_id: input.response_id, source: source, ref: ref};
    FIELDS.forEach(function (field) {
      if (field.type === 'count') data[field.id] = countValue(input[field.id]);
      else if (field.type === 'check' || field.type === 'consent') data[field.id] = input[field.id] === true;
      else if (field.type === 'many') data[field.id] = picked(field, input).slice();
      else if (field.type === 'inn') data[field.id] = loose ? clean(input, field.id) : innDigits(clean(input, field.id));
      else data[field.id] = clean(input, field.id);
    });
    const wants = BY_ID.wants;
    data[wants.other.id] = data.wants.indexOf(OTHER) !== -1 ? clean(input, wants.other.id) : '';
    if (v1) {
      data.leaders = false;
      data.not_now = input.not_ready === true ? ['later'] : [];
      const task = clean(input, 'task');
      data.wants = task ? [OTHER] : [];
      data[wants.other.id] = task;
    }
    data.offer = offer;
    return data;
  }

  /* Значение для таблицы по-человечески. */
  function display(field, data) {
    if (field.type === 'count') return data[field.id];
    if (field.type === 'check' || field.type === 'consent') return data[field.id] ? 'Да' : 'Нет';
    if (field.type === 'many') {
      return (data[field.id] || []).map(function (code) {
        if (code === OTHER && field.other) return data[field.other.id] ? 'Другое: ' + data[field.other.id] : 'Другое';
        return field.options[code] || (field.legacy && field.legacy[code]) || code;
      }).join('; ');
    }
    return data[field.id] || '';
  }

  function codes(field, data) {
    return (data[field.id] || []).join(', ');
  }

  return {COURSE: COURSE, COHORT: COHORT, FORM: FORM, VERSION: VERSION, OTHER: OTHER, STEPS: STEPS, FIELDS: FIELDS,
    BY_ID: BY_ID, PEOPLE: PEOPLE, SOURCES: SOURCES, REFS: REFS, OFFER_LIMIT: OFFER_LIMIT, problem: problem,
    problems: problems, normalize: normalize, display: display, codes: codes, countValue: countValue, people: people};
})();
