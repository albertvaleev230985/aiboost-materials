/* Заявка на обучение сотрудников «Первый уровень» к семинару ТПП РБ 25.12.2026. Единая схема для страницы
   и для приёмника Apps Script (тот же текст вставлен в backend.js скриптом sobrat-backend.py).
   Тексты слово в слово с бумажной заявкой: anketa-paper/build_zayavka.py. Строки группы, цена и даты
   лежат в config.js (могут поменяться), здесь только поля и правила. */
const TPPZ = (function () {
  'use strict';

  const COURSE = 'tpp-seminar';
  const COHORT = 'tpp-2026-12-25';
  const FORM = 'zayavka';

  const STEPS = [
    {title: 'Группа', fields: [
      {id: 'offline', type: 'count', label: 'очно, в зале ТПП РБ, ул. Карла Маркса, 3',
        column: 'Очно, человек', max: 999},
      {id: 'online', type: 'count', label: 'онлайн, к той же группе в прямом эфире (филиалы, другие города)',
        column: 'Онлайн, человек', max: 999},
      {id: 'not_ready', type: 'check', lead: 'Пока не готовы?', label: 'Пришлите программу и свяжитесь со мной в январе',
        column: 'Пока не готовы: прислать программу, связаться в январе'}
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
      {id: 'task', type: 'textarea', label: 'Какую задачу хотите решить обучением в первую очередь', required: false,
        limit: 800, column: 'Какую задачу хотите решить обучением в первую очередь'},
      {id: 'consent', type: 'consent', required: true,
        label: 'Согласен(на), чтобы организаторы семинара связались со мной по вопросам обучения',
        column: 'Согласие на связь'}
    ]}
  ];

  const FIELDS = [];
  STEPS.forEach(function (step, index) {
    step.fields.forEach(function (field) { FIELDS.push(Object.assign({step: index}, field)); });
  });

  /* Правило шага «Группа»: хотя бы одно число больше 0 или галочка «Пока не готовы?». */
  const PEOPLE = {id: 'people', step: 0};
  const OFFER_LIMIT = 400;

  const SOURCES = {electronic: 'электронная', paper: 'бумажная'};
  const REFS = {'qr-paper': 'QR на бумажной заявке', 'qr-screen': 'QR на экране в зале'};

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

  function people(answers) {
    const offline = countValue(answers.offline);
    const online = countValue(answers.online);
    return (Number.isNaN(offline) ? 0 : offline) + (Number.isNaN(online) ? 0 : online);
  }

  function peopleProblem(answers, loose) {
    if (loose) return '';
    return people(answers) > 0 || answers.not_ready === true ? '' : 'people';
  }

  /* Все проблемы заявки по порядку шагов: [{id, step, reason}]. Правило «люди или не готовы» идёт после чисел. */
  function problems(answers, loose) {
    const out = [];
    FIELDS.forEach(function (field) {
      const reason = problem(field, answers, loose);
      if (reason) out.push({id: field.id, step: field.step, reason: reason});
      if (field.id === 'not_ready' && !out.some(function (p) { return p.step === PEOPLE.step; })) {
        const rule = peopleProblem(answers, loose);
        if (rule) out.push({id: PEOPLE.id, step: PEOPLE.step, reason: rule});
      }
    });
    return out;
  }

  /* Приведение к тому, что ляжет в таблицу. Бросает Error('invalid_<поле>'). */
  function normalize(input, options) {
    const loose = Boolean(options && options.paper);
    if (!input || typeof input !== 'object' || input.course_id !== COURSE || input.cohort_id !== COHORT ||
        input.form !== FORM || typeof input.response_id !== 'string' || !/^[a-f0-9]{32}$/.test(input.response_id)) {
      throw new Error('invalid_response');
    }
    const source = loose ? 'paper' : 'electronic';
    if (input.source !== undefined && input.source !== source) throw new Error('invalid_source');
    const found = problems(input, loose);
    if (found.length) throw new Error('invalid_' + found[0].id);

    const ref = typeof input.ref === 'string' && /^[a-z0-9_-]{1,40}$/.test(input.ref) ? input.ref : '';
    const offer = typeof input.offer === 'string' ? input.offer.trim().slice(0, OFFER_LIMIT) : '';
    const data = {course_id: COURSE, cohort_id: COHORT, form: FORM, response_id: input.response_id,
      source: source, ref: ref};
    FIELDS.forEach(function (field) {
      if (field.type === 'count') data[field.id] = countValue(input[field.id]);
      else if (field.type === 'check' || field.type === 'consent') data[field.id] = input[field.id] === true;
      else if (field.type === 'inn') data[field.id] = loose ? (str(input[field.id]) || '').trim() : innDigits((str(input[field.id]) || '').trim());
      else data[field.id] = (str(input[field.id]) || '').trim();
    });
    data.offer = offer;
    return data;
  }

  /* Значение для таблицы по-человечески. */
  function display(field, data) {
    if (field.type === 'count') return data[field.id];
    if (field.type === 'check' || field.type === 'consent') return data[field.id] ? 'Да' : 'Нет';
    return data[field.id] || '';
  }

  return {COURSE: COURSE, COHORT: COHORT, FORM: FORM, STEPS: STEPS, FIELDS: FIELDS, PEOPLE: PEOPLE,
    SOURCES: SOURCES, REFS: REFS, OFFER_LIMIT: OFFER_LIMIT, problem: problem, problems: problems,
    normalize: normalize, display: display, countValue: countValue, people: people};
})();
