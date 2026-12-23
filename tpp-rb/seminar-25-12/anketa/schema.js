/* Анкета участника семинара ТПП РБ 25.12.2026. Единая схема для страницы и для приёмника Apps Script
   (тот же текст вставлен в backend.js скриптом sobrat-backend.py). Вопросы и коды: questions.md,
   коды совпадают с бумажной анкетой, менять их нельзя. */
const TPPS = (function () {
  'use strict';

  const COURSE = 'tpp-seminar';
  const COHORT = 'tpp-2026-12-25';
  const OTHER = 'other';

  const STEPS = [
    {title: 'О компании', fields: [
      {id: 'company', type: 'text', label: 'Компания', required: true, limit: 150, autocomplete: 'organization'},
      {id: 'sector', type: 'one', label: 'Сфера деятельности', required: true, options: {
        manufacturing: 'Производство', trade: 'Торговля', construction: 'Строительство',
        logistics: 'Транспорт и логистика', services: 'Услуги', finance: 'Финансы', it: 'IT и связь',
        public: 'Госсектор и бюджетная сфера', other: 'Другое'},
        other: {id: 'sector_other', label: 'Какая сфера', limit: 100}},
      {id: 'size', type: 'one', label: 'Сколько человек в компании', required: true, options: {
        s15: 'До 15', s50: '16–50', s250: '51–250', s1000: '251–1 000', s1000plus: 'Больше 1 000'}},
      {id: 'role', type: 'one', label: 'Ваша роль', required: true, options: {
        owner: 'Собственник', ceo: 'Генеральный директор', deputy: 'Заместитель, топ-менеджер',
        head: 'Руководитель отдела', hr: 'HR и обучение', specialist: 'Специалист', other: 'Другое'},
        other: {id: 'role_other', label: 'Какая роль', limit: 100}}
    ]},
    {title: 'Где вы сейчас', fields: [
      {id: 'ai_now', type: 'one', label: 'Как в компании используют ИИ сейчас', required: true, options: {
        none: 'Пока никак', personal: 'Отдельные сотрудники сами, по желанию',
        rules: 'Есть общие правила или подписки для команды',
        deployed: 'Уже работают внедрённые решения: боты, ассистенты, агенты'}},
      {id: 'barriers', type: 'many', label: 'Что больше всего мешает', required: true, max: 3, options: {
        skills: 'Люди не умеют ставить задачи ИИ и не видят пользы', start: 'Непонятно, с чего начать',
        security: 'Опасаемся за коммерческую тайну и данные', effect: 'Непонятно, как посчитать эффект',
        weak: 'Пробовали, результат слабый', resist: 'Сотрудники сопротивляются переменам',
        owner: 'Нет ответственного за ИИ', time: 'Нет времени разбираться', other: 'Другое'},
        other: {id: 'barriers_other', label: 'Что ещё мешает', limit: 150}},
      {id: 'tasks', type: 'many', label: 'Какие задачи хотите отдать ИИ в первую очередь', required: true, max: 3, options: {
        docs: 'Документы, договоры, письма', reports: 'Отчёты, сводки, аналитика',
        sales: 'Продажи, КП, работа с клиентами', purchase: 'Закупки и тендеры', marketing: 'Маркетинг и контент',
        hr: 'Подбор, адаптация и обучение персонала', knowledge: 'База знаний, регламенты, инструкции',
        meetings: 'Совещания: протоколы и поручения', management: 'Управленческие решения и планирование',
        other: 'Другое'},
        other: {id: 'tasks_other', label: 'Какие ещё задачи', limit: 150}},
      {id: 'pain_task', type: 'textarea', label: 'Какая задача отнимает у ваших людей больше всего времени?',
        hint: 'Одной-двумя фразами', column: 'Задача, которая отнимает больше всего времени', required: false, limit: 600,
        placeholder: 'Например: каждую неделю два менеджера вручную сводят отчёты из пяти таблиц, уходит полдня'}
    ]},
    {title: 'Кого и чему учить', fields: [
      {id: 'audience', type: 'many', label: 'Кого хотите обучить', required: true, options: {
        self: 'Себя', top: 'Заместителей и топ-менеджеров', heads: 'Руководителей отделов',
        staff: 'Специалистов и офисных сотрудников', all: 'Всю команду'}},
      {id: 'headcount', type: 'one', label: 'Сколько сотрудников готовы направить на первый уровень в 2027 году', required: true, options: {
        h3: '1–3', h10: '4–10', h25: '11–25', h50: '26–50', h50plus: 'Больше 50'}},
      {id: 'topics', type: 'many', label: 'Какие темы нужнее всего', required: true, max: 3, options: {
        thinking: 'ИИ-мышление: как ставить задачи нейросети и проверять результат',
        strategy: 'ИИ для руководителя: стратегия и дорожная карта компании на 2027 год',
        docs: 'ИИ в документах, переписке и отчётах', sales: 'ИИ в продажах и маркетинге',
        agents: 'ИИ-агенты и автоматизация процессов',
        security: 'Безопасный ИИ: коммерческая тайна, данные, закрытый контур',
        ru_models: 'Российские нейросети и работа с ними', effect: 'Как посчитать эффект от ИИ в деньгах'}}
    ]},
    {title: 'Формат и бюджет', fields: [
      {id: 'format', type: 'many', label: 'Как удобнее учиться вашим сотрудникам', required: true, max: 2, options: {
        offline: 'Очно в Уфе', online: 'Онлайн, в прямом эфире',
        mixed: 'Смешанный: часть занятий очно, часть онлайн'}},
      {id: 'schedule', type: 'many', label: 'Удобное время', required: true, options: {
        morning: 'Будни утром', day: 'Будни днём', evening: 'Будни вечером, после работы',
        weekend: 'Выходные', intensive: 'Интенсив 2–3 дня подряд'}},
      {id: 'certificate', type: 'one', label: 'Документ об обучении', required: false, options: {
        license: 'Нужно удостоверение о повышении квалификации', cert: 'Достаточно сертификата', none: 'Не важно'}},
      {id: 'budget', type: 'one', label: 'Реалистичный бюджет на обучение одного сотрудника', required: true, options: {
        b15: 'До 15 000 ₽', b30: '15 000–30 000 ₽', b50: '30 000–50 000 ₽', b80: '50 000–80 000 ₽',
        b80plus: 'Больше 80 000 ₽', depends: 'Зависит от программы и результата'}},
      {id: 'start', type: 'one', label: 'Когда удобно начать', required: false, options: {
        jan: 'Январь', feb: 'Февраль', mar: 'Март', q2: 'Апрель–июнь', later: 'Позже'}}
    ]},
    {title: 'Бронь мест', fields: [
      {id: 'programs', type: 'many', label: 'Что интересно после первого уровня', required: false, exclusive: ['only1'], options: {
        level2: 'Второй уровень: автоматизация и ИИ-агенты своими руками',
        leaders: 'Отдельная программа для собственника и первых лиц',
        implement: 'Внедрение ИИ в процессы компании, отдельный проект',
        only1: 'Пока только первый уровень'}},
      {id: 'preorder', type: 'one', label: 'Готовы забронировать места на первый уровень', required: true, options: {
        yes: 'Да, бронирую места', contract: 'Да, нужен договор и счёт на компанию',
        info: 'Пока нет, пришлите программу и даты старта', no: 'Нет'},
        seats: {id: 'preorder_seats', when: 'yes', label: 'Сколько мест бронируете', min: 1, max: 500}},
      {id: 'question', type: 'textarea', label: 'Ваш главный вопрос про ИИ в вашей компании', required: false, limit: 800,
        hint: 'Спикер ответит на самые частые вопросы в конце семинара'}
    ]},
    {title: 'Контакты', fields: [
      {id: 'name', type: 'text', label: 'Фамилия, имя', required: true, limit: 120, autocomplete: 'name'},
      {id: 'position', type: 'text', label: 'Должность', required: false, limit: 120, autocomplete: 'organization-title'},
      {id: 'phone', type: 'phone', label: 'Телефон', required: true, limit: 40, minDigits: 10,
        placeholder: '+7 900 000-00-00', autocomplete: 'tel'},
      {id: 'email', type: 'text', label: 'Электронная почта или мессенджер', required: false, limit: 120,
        placeholder: 'Почта или ник в мессенджере', autocomplete: 'email'},
      {id: 'consent', type: 'consent', required: true,
        label: 'Согласен(на), чтобы организаторы семинара связались со мной по вопросам обучения',
        column: 'Согласие на связь'}
    ]}
  ];

  const FIELDS = [];
  STEPS.forEach(function (step, index) {
    step.fields.forEach(function (field) { FIELDS.push(Object.assign({step: index}, field)); });
  });

  const SOURCES = {electronic: 'электронная', paper: 'бумажная'};
  const REFS = {'qr-paper': 'QR на бумажной анкете'};

  function has(object, key) {
    return Object.prototype.hasOwnProperty.call(object, key);
  }

  function str(value) {
    return typeof value === 'string' ? value : value === undefined || value === null ? '' : null;
  }

  function digits(text) {
    return (text.match(/\d/g) || []).length;
  }

  /* Причина, по которой поле не принимается: '' = всё хорошо. Одна функция и для страницы, и для таблицы.
     loose = бумажная анкета (вносит организатор): обязательность и лимиты выбора не проверяются, коды проверяются. */
  function problem(field, answers, loose) {
    const raw = answers[field.id];
    if (field.type === 'text' || field.type === 'textarea' || field.type === 'phone') {
      const text = str(raw);
      if (text === null) return 'type';
      if (text.length > field.limit) return 'limit';
      if (!text.trim()) return field.required && !loose ? 'required' : '';
      if (field.type === 'phone' && !loose && digits(text) < field.minDigits) return 'phone';
      return '';
    }
    if (field.type === 'consent') {
      if (raw !== true && raw !== false && raw !== undefined) return 'type';
      return field.required && !loose && raw !== true ? 'consent' : '';
    }
    if (field.type === 'one') {
      const code = str(raw);
      if (code === null) return 'type';
      if (!code) return field.required && !loose ? 'required' : '';
      if (!has(field.options, code)) return 'type';
      return '';
    }
    if (field.type === 'many') {
      const list = raw === undefined || raw === null ? [] : raw;
      if (!Array.isArray(list)) return 'type';
      for (let i = 0; i < list.length; i++) {
        if (typeof list[i] !== 'string' || !has(field.options, list[i]) || list.indexOf(list[i]) !== i) return 'type';
      }
      if (!list.length) return field.required && !loose ? 'required' : '';
      if (loose) return '';
      if (field.max && list.length > field.max) return 'max';
      if (field.exclusive && list.length > 1 && list.some(function (code) { return field.exclusive.indexOf(code) !== -1; })) return 'exclusive';
      return '';
    }
    return 'type';
  }

  function picked(field, answers) {
    const raw = answers[field.id];
    return field.type === 'many' ? (Array.isArray(raw) ? raw : []) : [raw];
  }

  function otherProblem(field, answers, loose) {
    if (!field.other || picked(field, answers).indexOf(OTHER) === -1) return '';
    const text = str(answers[field.other.id]);
    if (text === null) return 'type';
    if (text.length > field.other.limit) return 'limit';
    return !text.trim() && !loose ? 'required' : '';
  }

  function seatsValue(raw) {
    const text = typeof raw === 'number' ? String(raw) : str(raw);
    if (text === null) return NaN;
    return /^\s*\d{1,3}\s*$/.test(text) ? Number(text) : NaN;
  }

  function seatsProblem(field, answers, loose) {
    if (!field.seats || answers[field.id] !== field.seats.when) return '';
    const raw = answers[field.seats.id];
    if ((raw === undefined || raw === null || raw === '') && loose) return '';
    const n = seatsValue(raw);
    return n >= field.seats.min && n <= field.seats.max ? '' : 'range';
  }

  /* Все проблемы анкеты по порядку шагов: [{id, step, reason}]. */
  function problems(answers, loose) {
    const out = [];
    FIELDS.forEach(function (field) {
      const main = problem(field, answers, loose);
      if (main) { out.push({id: field.id, step: field.step, reason: main}); return; }
      const other = otherProblem(field, answers, loose);
      if (other) out.push({id: field.other.id, step: field.step, reason: other});
      const seats = seatsProblem(field, answers, loose);
      if (seats) out.push({id: field.seats.id, step: field.step, reason: seats});
    });
    return out;
  }

  /* Приведение к тому, что ляжет в таблицу. Бросает Error('invalid_<поле>'). */
  function normalize(input, options) {
    const loose = Boolean(options && options.paper);
    if (!input || typeof input !== 'object' || input.course_id !== COURSE || input.cohort_id !== COHORT ||
        typeof input.response_id !== 'string' || !/^[a-f0-9]{32}$/.test(input.response_id)) {
      throw new Error('invalid_response');
    }
    const source = loose ? 'paper' : 'electronic';
    if (input.source !== undefined && input.source !== source) throw new Error('invalid_source');
    const found = problems(input, loose);
    if (found.length) throw new Error('invalid_' + found[0].id);

    const ref = typeof input.ref === 'string' && /^[a-z0-9_-]{1,40}$/.test(input.ref) ? input.ref : '';
    const data = {course_id: COURSE, cohort_id: COHORT, response_id: input.response_id, source: source, ref: ref};
    FIELDS.forEach(function (field) {
      if (field.type === 'many') data[field.id] = picked(field, input).slice();
      else if (field.type === 'consent') data[field.id] = input[field.id] === true;
      else data[field.id] = (str(input[field.id]) || '').trim();
      if (field.other) {
        data[field.other.id] = picked(field, input).indexOf(OTHER) !== -1 ? (str(input[field.other.id]) || '').trim() : '';
      }
      if (field.seats) {
        const n = seatsValue(input[field.seats.id]);
        data[field.seats.id] = input[field.id] === field.seats.when && n >= field.seats.min ? n : '';
      }
    });
    return data;
  }

  /* Текст ответа по-человечески: вариант словами, «Другое: …», число мест. */
  function display(field, data) {
    if (field.type === 'consent') return data[field.id] ? 'Да' : 'Нет';
    if (field.type === 'one' || field.type === 'many') {
      return picked(field, data).filter(Boolean).map(function (code) {
        if (code === OTHER && field.other && data[field.other.id]) return 'Другое: ' + data[field.other.id];
        if (field.seats && code === field.seats.when && data[field.seats.id]) {
          return field.options[code] + ': ' + data[field.seats.id];
        }
        return field.options[code];
      }).join('; ');
    }
    return data[field.id] || '';
  }

  return {COURSE: COURSE, COHORT: COHORT, OTHER: OTHER, STEPS: STEPS, FIELDS: FIELDS, SOURCES: SOURCES, REFS: REFS,
    problem: problem, problems: problems, normalize: normalize, display: display, seatsValue: seatsValue};
})();
