'use strict';

const ENDPOINT = 'https://script.google.com/macros/s/AKfycbwM_4Df7-tmf6uVmo3-IThIp5_OxS7nP-xEGH-pyGfNoTD94W1Hap6p27sJIU-pRMF1/exec';
const COURSE = 'prime-intake';
const COHORT = 'prime-2026-12';
const STORAGE_KEY = 'neovida-prime-intake-2026-12-v1';

/* ---------- Вопросы ---------- */

const DEPARTMENTS = [
  ['Департамент продаж', 65], ['Департамент строительства', 22], ['Финансовый департамент', 24],
  ['Департамент ОПБ', 18], ['Департамент технический', 15], ['Департамент маркетинга', 15],
  ['Департамент правовой', 12], ['Департамент продукта', 7], ['Департамент МТО', 7],
  ['Информационные технологии', 6], ['Помощники генерального директора', 3],
  ['Департамент по работе с персоналом', 3], ['СВК', 2], ['Служба развития загородной недвижимости', 1],
  ['Управляющая компания', '']
];
const READINESS = ['Сами просят', 'Готовы', 'Нейтрально', 'Сомневаются', 'Пока не знаю'];
// Шаг «Продажи» появляется только у тех, кто выбрал этот департамент.
const SALES_DEPT = 'Департамент продаж';

const ROLES = {
  company: {
    title: 'За компанию в целом',
    fills: 'Одна анкета на всю компанию. Заполняют Алина и Розалия вместе, приоритеты сверяют с Антоном Игоревичем.',
    asks: 'цели и приоритеты, структура компании, что уже сделано по ИИ, как организовать обучение.',
    minutes: 'около 20 минут',
    steps: [
      {name: 'Кто заполняет', title: 'Кто заполняет анкету', intro: 'Ответы за компанию лучше собрать вместе: приоритеты согласовать с собственником, а структуру и цифры уточнить у руководителей.',
        fields: [
          {key: 'name', type: 'text', label: 'Ваше имя и фамилия'},
          {key: 'position', type: 'text', label: 'Должность'},
          {key: 'contact', type: 'text', label: 'Телефон или Telegram для связи'},
          {key: 'coauthors', type: 'textarea', rows: 2, optional: true, label: 'Кто ещё участвовал в ответах', hint: 'Например: приоритеты согласовали с Антоном Игоревичем, по ИТ ответил Максим.'}
        ]},
      {name: 'Цели', title: 'Ради чего запускаем программу', intro: 'От ответов на этом шаге зависит, с чего начнём и что будем считать результатом.',
        fields: [
          {key: 'goal', type: 'textarea', label: 'Что должно стать иначе в работе компании', hint: 'Своими словами, два-три предложения.'},
          {key: 'priorities', type: 'multi', other: true, label: 'Что важнее всего сейчас', hint: 'Отметьте всё, что относится к первой очереди.', options: [
            'Продажи и колл-центр: больше сделок из тех же заявок',
            'Знания компании в одном месте, а не в личных аккаунтах сотрудников',
            'Контроль задач, сроков и поручений по всем департаментам',
            'Протоколы совещаний и исполнение поручений',
            'Рабочие чаты: ни один вопрос не остаётся без ответа',
            'Проектная документация: проверка разделов и спецификаций',
            'Закупки и тендеры: от спецификации до коммерческих предложений',
            'Стройка: контроль на объектах (камеры, КПП, техника)',
            'Маркетинг: тексты, визуалы, презентации',
            'Юристы: договоры, протоколы разногласий, претензии',
            'Финансы и управленческий учёт',
            'Персонал: подбор, адаптация, обучение новичков',
            'Обучение всех сотрудников работе с ИИ']},
          {key: 'first', type: 'textarea', rows: 2, label: 'Если выбрать одно, с чего бы вы начали', hint: 'И почему именно с этого.'},
          {key: 'success', type: 'textarea', label: 'Как через три месяца поймём, что получилось', hint: 'Что увидит собственник: в цифрах, в отчётах, в работе людей.'},
          {key: 'concerns', type: 'textarea', rows: 2, optional: true, label: 'Чего точно не хотите или чего опасаетесь'}
        ]},
      {name: 'Структура', title: 'Как устроена компания', intro: 'Названия и численность мы взяли из вашего дашборда анкеты от 1 декабря. Поправьте, если что-то не так, и допишите руководителей.',
        fields: [
          {key: 'total_staff', type: 'number', min: 1, max: 5000, label: 'Сколько всего сотрудников в компании', hint: 'Вместе со стройкой и теми, кто не работает за компьютером.'},
          {key: 'departments', type: 'departments', label: 'Департаменты'},
          {key: 'structure_note', type: 'textarea', rows: 2, optional: true, label: 'Что ещё важно про структуру', hint: 'Другие юрлица группы, проекты, офисы продаж, кто кому подчиняется.'}
        ]},
      {name: 'Что уже есть', title: 'Что уже сделано', intro: 'Не начинаем с нуля: опираемся на то, что у вас уже работает.',
        fields: [
          {key: 'past_training', type: 'textarea', label: 'Какие обучения по ИИ уже проходили', hint: 'Кто вёл, когда, для кого. Что осталось после: материалы, ассистенты, чаты.'},
          {key: 'gpts', type: 'textarea', label: 'Какие ассистенты GPTs созданы в компании и кто ими пользуется', hint: 'Название, для чего, сколько человек пользуется. Важно: 11 декабря OpenAI отключает такие ассистенты, их нужно перенести заранее. Если не знаете, так и напишите.'},
          {key: 'own_solutions', type: 'textarea', label: 'Какие решения на ИИ уже работают в компании', hint: 'Например: протоколы с контролем сроков, сводки по сотрудникам, запись встреч продаж, отчёты для руководителя. Кто сделал и кто пользуется.'},
          {key: 'vendors', type: 'textarea', rows: 2, optional: true, label: 'Подрядчики по ИИ, CRM и автоматизации сейчас', hint: 'Кто и что делает. Стоимость по желанию.'},
          {key: 'who_pays', type: 'multi', label: 'Кто сейчас оплачивает подписки на ИИ', options: ['Компания, части сотрудников', 'Сотрудники сами', 'Никто, пользуются бесплатными версиями', 'Не знаем']},
          {key: 'pay_ready', type: 'radio', label: 'Готова ли компания оплачивать рабочий доступ к ИИ', options: ['Да, всем, кто работает за компьютером', 'Да, ключевым сотрудникам', 'Обсуждаем', 'Пока нет']}
        ]},
      {name: 'Как работаем', title: 'Как живёт компания каждый день', intro: 'Здесь обычно и прячутся самые быстрые выигрыши.',
        fields: [
          {key: 'meetings', type: 'textarea', label: 'Какие совещания проходят регулярно', hint: 'Как часто, сколько участников, кто ведёт протокол. Например: строительное по средам, 20 человек, протокол ведёт помощник.'},
          {key: 'orders', type: 'textarea', label: 'Куда уходят поручения после совещаний и как контролируются сроки'},
          {key: 'chats', type: 'textarea', label: 'Рабочие чаты: где, примерно сколько, где чаще теряются ответы', hint: 'WhatsApp, Telegram, MAX, почта.'},
          {key: 'reports', type: 'textarea', label: 'Какие отчёты получает собственник сейчас и какие хотел бы получать'},
          {key: 'losses', type: 'textarea', label: 'Где компания теряет больше всего времени или денег', hint: 'Два-три самых болезненных места.'}
        ]},
      {name: 'Данные и обучение', title: 'Данные и организация обучения', intro: 'Последний шаг. Перед отправкой можно проверить все ответы.',
        fields: [
          {key: 'data_closed', type: 'multi', other: true, label: 'Какие данные нельзя отдавать во внешние нейросети', options: [
            'Персональные данные покупателей', 'Данные сотрудников', 'Финансы и управленческий учёт', 'Договоры и юридические документы',
            'Проектная документация', 'Цены, остатки, планы продаж', 'Пока не определено']},
          {key: 'data_rules', type: 'radio', label: 'Есть ли в компании правила работы с ИИ и данными', options: ['Есть документ', 'Есть устные договорённости', 'В работе', 'Нет']},
          {key: 'venue', type: 'multi', label: 'Где удобнее учиться', options: [
            'Ваша переговорная на Коммунистической (10–15 человек)',
            'Учебный класс neovida на Верхнеторговой площади (ChatGPT и Gemini работают без VPN)',
            'Рядом с рабочим местом отдела', 'Онлайн']},
          {key: 'days', type: 'multi', label: 'Удобные дни для занятий', options: ['Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница']},
          {key: 'time', type: 'radio', label: 'Удобное время', options: ['Утро, 9:00–12:00', 'День, 12:00–15:00', 'После обеда, 15:00–18:00', 'Любое дневное']},
          {key: 'laptops', type: 'radio', label: 'Есть ли у сотрудников рабочие ноутбуки для занятий', options: ['У всех, кто будет учиться', 'У части', 'Нет, будут со своими']},
          {key: 'coordinator', type: 'text', label: 'Кто координирует программу со стороны компании', hint: 'Имя и контакт.'},
          {key: 'comment', type: 'textarea', rows: 2, optional: true, label: 'Что ещё нам важно знать'}
        ]}
    ]
  },
  head: {
    title: 'Руководитель департамента или отдела',
    fills: 'Каждый директор департамента и руководитель отдела, за своё подразделение. В продажах: директор по продажам и каждый РОП за свою группу.',
    asks: 'задачи отдела, на что уходит время, программы и данные, кто в отделе сильнее всех с ИИ. У продаж отдельный шаг про заявки, звонки и сделки.',
    minutes: 'около 15 минут, продажам около 25',
    steps: [
      {name: 'О вас', title: 'О вас и вашем отделе', intro: 'Каждый руководитель заполняет за своё подразделение. Если подразделений несколько, после отправки нажмите «Заполнить ещё одну анкету». Отвечать можно голосом: микрофон на клавиатуре телефона.',
        fields: [
          {key: 'name', type: 'text', label: 'Ваше имя и фамилия'},
          {key: 'department', type: 'select', other: true, label: 'Департамент или отдел', hint: 'РОПы и руководители групп выбирают свой департамент, например «Департамент продаж».', options: DEPARTMENTS.map(d => d[0])},
          {key: 'position', type: 'text', label: 'Должность'},
          {key: 'staff', type: 'number', min: 1, max: 500, label: 'Сколько человек в вашем отделе или группе'},
          {key: 'field_staff', type: 'number', min: 0, max: 500, label: 'Из них работают на объектах или в разъездах', hint: 'Если таких нет, поставьте 0.'},
          {key: 'contact', type: 'text', optional: true, label: 'Телефон или Telegram'}
        ]},
      {name: 'Работа отдела', title: 'Чем живёт отдел', intro: 'Чем конкретнее задачи, тем точнее будет план для вашего отдела.',
        fields: [
          {key: 'result', type: 'textarea', rows: 2, label: 'За какой результат отвечает отдел'},
          {key: 'tasks', type: 'tasks', label: 'Задачи, которые повторяются каждую неделю'},
          {key: 'time_eaters', type: 'multi', other: true, label: 'Что съедает больше всего времени в отделе', options: [
            'Переписка и письма', 'Отчёты и сводки для руководства', 'Таблицы и расчёты', 'Проверка документов на ошибки',
            'Договоры и документы по шаблону', 'Согласования и подписи', 'Совещания и протоколы', 'Поиск информации в старых файлах и чатах',
            'Ответы клиентам, подрядчикам, коллегам', 'Презентации и визуалы', 'Контроль сроков и поручений', 'Обучение новичков',
            'Перенос данных из одной программы в другую']}
        ]},
      {name: 'Продажи', when: 'sales', title: 'Продажи: путь клиента от заявки до сделки', intro: 'Программу планируем начинать с продаж, поэтому здесь вопросов больше. Директор отвечает за весь департамент, РОП за свою группу. Цифры можно примерно.',
        fields: [
          {key: 'sales_structure', type: 'textarea', label: 'Как устроены продажи: группы, люди, кто чем занимается', hint: 'Например: колл-центр принимает заявки, четыре группы менеджеров ведут сделки, отдельно ипотека и работа с агентствами. РОП пишет про свою группу.'},
          {key: 'lead_sources', type: 'multi', other: true, label: 'Откуда приходят заявки', options: [
            'Сайт и формы заявок', 'Входящие звонки', 'Мессенджеры и соцсети', 'Площадки: ЦИАН, Авито, Домклик и другие',
            'Агентства недвижимости и партнёры', 'Клиент сам пришёл в офис продаж', 'Повторные покупки и рекомендации']},
          {key: 'funnel', type: 'textarea', rows: 2, optional: true, label: 'Цифры за обычный месяц, если готовы поделиться', hint: 'Сколько заявок, сколько встреч и показов, сколько сделок, сколько в среднем проходит от заявки до сделки. Можно примерно.'},
          {key: 'lead_losses', type: 'multi', other: true, label: 'Где чаще всего теряются клиенты', options: [
            'Заявку обрабатывают не сразу', 'Не дозвонились или не перезвонили', 'Заявки вечером и в выходные ждут до утра',
            'Клиент ушёл подумать и пропал', 'Не договорились на встрече или показе', 'Долго готовим подбор квартир и расчёты',
            'Срывается ипотека или одобрение банка', 'Сделка застревает на документах', 'В CRM не видно, где клиент и что с ним', 'Пока не знаем точно']},
          {key: 'call_control', type: 'textarea', label: 'Как сейчас проверяете звонки и встречи менеджеров', hint: 'Кто слушает, по каким чек-листам, какую часть звонков проверяете, что потом происходит с результатами.'},
          {key: 'sales_services', type: 'textarea', label: 'Какие сервисы и подрядчики работают на продажи и чего в них не хватает', hint: 'CRM, телефония, анализ звонков, путь лида, сквозная аналитика, чат-боты. Что делает каждый. Стоимость по желанию.'},
          {key: 'meeting_app', type: 'radio', label: 'Приложение от ИТ, которое записывает встречу с клиентом на петличку и переносит текст в CRM', options: ['Пользуемся', 'Пробовали, пока решаем', 'Не пробовали', 'Не знаю о таком']},
          {key: 'scripts', type: 'radio', label: 'Есть ли у менеджеров скрипты и стандарты разговора', options: ['Есть, ими пользуются', 'Есть, но пользуются не все', 'Пишем сейчас', 'Нет']},
          {key: 'manual_work', type: 'multi', other: true, label: 'Что менеджеры делают вручную и на что уходит время', options: [
            'Заполняют CRM после звонка или встречи', 'Подбирают квартиры под запрос клиента', 'Считают ипотеку, рассрочку, платежи',
            'Готовят предложения и презентации клиенту', 'Отвечают в мессенджерах', 'Напоминают о себе и перезванивают',
            'Готовят отчёты для РОПа и директора', 'Собирают документы по сделке']},
          {key: 'ai_help', type: 'multi', other: true, label: 'Где менеджеру больше всего пригодилась бы помощь ИИ', options: [
            'Подготовка к звонку или встрече', 'Подсказка во время разговора', 'Ответы на возражения', 'Сообщение клиенту после встречи',
            'Ответ на заявку ночью и в выходные', 'Обзвон старой базы', 'Разбор своих звонков и ошибок', 'Обучение новичков']}
        ]},
      {name: 'Документы и данные', title: 'Документы, системы, данные', intro: 'Чтобы понять, на чём отдел работает и что можно доверить ИИ.',
        fields: [
          {key: 'systems', type: 'multi', other: true, label: 'В каких программах работает отдел', options: [
            'Jira', '1С', 'amoCRM', 'Excel или Google Таблицы', 'Почта', 'WhatsApp', 'Telegram', 'ChatGPT',
            'Алиса или GigaChat', 'Программы для проектирования (AutoCAD, Revit и другие)']},
          {key: 'documents', type: 'textarea', label: 'Какие документы отдел создаёт или проверяет', hint: 'Например: договоры, сметы, спецификации, акты КС-2, протоколы, презентации, расчёты для клиентов.'},
          {key: 'storage', type: 'textarea', rows: 2, label: 'Где хранятся документы и знания отдела', hint: 'Общая папка, Jira, у каждого на компьютере, в чатах, в личном ChatGPT.'},
          {key: 'closed_data', type: 'textarea', rows: 2, label: 'Что из данных отдела нельзя отдавать во внешние нейросети'}
        ]},
      {name: 'Люди и ИИ', title: 'Люди и ИИ в отделе', intro: 'Это поможет понять, на кого в отделе опереться.',
        fields: [
          {key: 'ai_level', type: 'radio', label: 'Как отдел работает с ИИ сейчас', options: [
            'Почти никто не пользуется', 'Несколько человек, для простых задач', 'Большинство пользуется регулярно', 'Есть свои ассистенты и наработки']},
          {key: 'champions', type: 'textarea', rows: 2, optional: true, label: 'Кто в отделе сильнее всех работает с ИИ', hint: 'Имена. Эти люди могут стать опорой для коллег.'},
          {key: 'gpts', type: 'textarea', rows: 2, optional: true, label: 'Какими ассистентами GPTs пользуется отдел', hint: 'Название и для чего. 11 декабря OpenAI отключает такие ассистенты.'},
          {key: 'barriers', type: 'multi', other: true, label: 'Что мешает отделу работать с ИИ', options: [
            'Нет рабочего доступа', 'Неясно, какие данные можно загружать', 'Нет времени разбираться', 'Непонятно, какие задачи можно отдать',
            'Результат приходится долго проверять', 'Мешают VPN и блокировки', 'Сотрудники не видят смысла', 'Ничего не мешает']},
          {key: 'learn_first', type: 'radio', label: 'Кого учить в первую очередь', options: ['Весь отдел', 'Руководителей групп', 'Конкретных людей']},
          {key: 'learn_first_names', type: 'textarea', rows: 2, optional: true, label: 'Если конкретных людей, то кого', hint: 'Имена или должности.'}
        ]},
      {name: 'Ожидания', title: 'Что должно измениться', intro: 'Последний шаг. Перед отправкой можно проверить все ответы.',
        fields: [
          {key: 'one_task', type: 'textarea', label: 'Какую одну задачу снять с отдела, чтобы выигрыш был самым большим'},
          {key: 'impossible', type: 'textarea', optional: true, label: 'Какая задача кажется невозможной или слишком большой, но изменила бы работу отдела', hint: 'Пишите смело, даже если не верите, что это реально.'},
          {key: 'three_months', type: 'textarea', label: 'Что должно измениться через три месяца'},
          {key: 'meeting', type: 'radio', label: 'Готовы ли встретиться лично на 40–60 минут, чтобы разобрать задачи отдела', options: ['Да, в декабре', 'Да, после январских праздников', 'Лучше онлайн']},
          {key: 'meeting_time', type: 'text', optional: true, label: 'Удобные дни и время для встречи'},
          {key: 'comment', type: 'textarea', rows: 2, optional: true, label: 'Что ещё нам важно знать'}
        ]}
    ]
  },
  it: {
    title: 'ИТ',
    fills: 'Тот, кто отвечает за серверы, CRM, телефонию и доступы. Достаточно одной анкеты на ИТ.',
    asks: 'системы компании, серверы и локальная модель, безопасность данных, что ИТ готов взять на себя.',
    minutes: 'около 15 минут',
    steps: [
      {name: 'О вас', title: 'О вас', intro: 'Без ИТ внедрение не работает. Ваши ответы определят, где и как всё будет устроено.',
        fields: [
          {key: 'name', type: 'text', label: 'Ваше имя и фамилия'},
          {key: 'position', type: 'text', label: 'Должность'},
          {key: 'contact', type: 'text', label: 'Телефон или Telegram'}
        ]},
      {name: 'Системы', title: 'Системы компании', intro: 'Где живут задачи, документы, клиенты и звонки.',
        fields: [
          {key: 'jira', type: 'textarea', rows: 2, label: 'Jira: где развёрнута (облако или свой сервер), есть ли доступ по API'},
          {key: 'onec', type: 'textarea', rows: 2, label: '1С: какие конфигурации, кто сопровождает'},
          {key: 'crm', type: 'textarea', rows: 2, label: 'CRM: какая, кто сопровождает, есть ли API'},
          {key: 'telephony', type: 'textarea', rows: 2, label: 'Телефония и запись звонков: какая, где хранятся записи'},
          {key: 'files', type: 'textarea', rows: 2, label: 'Где хранятся документы компании', hint: 'Сетевые папки, облако, Яндекс, Google, у сотрудников на компьютерах.'},
          {key: 'messengers', type: 'textarea', rows: 2, optional: true, label: 'Рабочие мессенджеры и рабочие номера'}
        ]},
      {name: 'Серверы и ИИ', title: 'Серверы и ИИ', intro: 'Что уже есть и на что можно опереться.',
        fields: [
          {key: 'servers', type: 'textarea', label: 'Какие серверы есть: свои или арендованные, где находятся'},
          {key: 'local_model', type: 'textarea', label: 'Локальная модель: какая, на каком оборудовании, какие задачи решает, сколько пользователей выдержит'},
          {key: 'ai_done', type: 'textarea', label: 'Что уже сделано на ИИ силами ИТ', hint: 'Например, приложение для записи встреч продаж: на каком оно этапе.'},
          {key: 'cameras', type: 'textarea', rows: 2, optional: true, label: 'Видеонаблюдение на объектах: какая система, есть ли доступ к записям'}
        ]},
      {name: 'Безопасность', title: 'Безопасность и роль ИТ', intro: 'Последний шаг. Перед отправкой можно проверить все ответы.',
        fields: [
          {key: 'security', type: 'textarea', label: 'Какие требования к безопасности и данным обязательно учесть'},
          {key: 'vpn', type: 'textarea', rows: 2, label: 'Как сотрудники сейчас получают доступ к ChatGPT и другим зарубежным сервисам', hint: 'Корпоративный VPN, личные, без VPN.'},
          {key: 'incidents', type: 'textarea', rows: 2, optional: true, label: 'Были ли блокировки аккаунтов, утечки, другие случаи'},
          {key: 'it_role', type: 'textarea', label: 'Что ИТ готов взять на себя в программе', hint: 'Серверы, доступы, интеграции, поддержка сотрудников.'},
          {key: 'risks', type: 'textarea', label: 'Какие риски видите и что важно учесть с самого начала'}
        ]}
    ]
  }
};

/* ---------- Состояние ---------- */

const $ = id => document.getElementById(id);
const emptyDepartments = () => DEPARTMENTS.map(([name, total]) => ({name, head: '', total: String(total), office: '', readiness: '', note: ''}));
const EMPTY_DEPARTMENT = () => ({name: '', head: '', total: '', office: '', readiness: '', note: ''});
const EMPTY_TASK = () => ({title: '', who: '', time: '', pain: ''});

function emptyAnswers(role) {
  const answers = {};
  for (const step of ROLES[role].steps) {
    for (const f of step.fields) {
      if (f.type === 'multi') { answers[f.key] = []; if (f.other) answers[f.key + '_other'] = ''; }
      else if (f.type === 'departments') answers[f.key] = emptyDepartments();
      else if (f.type === 'tasks') answers[f.key] = [EMPTY_TASK()];
      else { answers[f.key] = ''; if (f.other) answers[f.key + '_other'] = ''; }
    }
  }
  return answers;
}

let state = {role: '', step: 0, furthest: 0, answers: {company: emptyAnswers('company'), head: emptyAnswers('head'), it: emptyAnswers('it')}, pending: null, receipt: null};
let busy = false;
let draftAvailable = true;
const endpointReady = ENDPOINT.startsWith('https://script.google.com/macros/s/');

function role() { return ROLES[state.role]; }
function answers() { return state.answers[state.role]; }
function isSales() { return state.role === 'head' && answers().department === SALES_DEPT; }
function steps() { return role().steps.filter(s => s.when !== 'sales' || isSales()); }

/* ---------- Отрисовка ---------- */

function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
}

function labelHTML(f, id) {
  const opt = f.optional ? ' <span class="optional">по желанию</span>' : '';
  return `<label class="label" for="${id}">${esc(f.label)}${opt}</label>`;
}
function hintHTML(f, id) { return f.hint ? `<p class="hint" id="${id}-hint">${esc(f.hint)}</p>` : ''; }

function controlHTML(f) {
  const a = answers();
  const id = 'f-' + f.key;
  const req = f.optional ? '' : ' required';
  const desc = f.hint ? ` aria-describedby="${id}-hint"` : '';
  if (f.type === 'text') return `<div class="field">${labelHTML(f, id)}${hintHTML(f, id)}<input id="${id}" data-key="${f.key}" type="text" maxlength="300" value="${esc(a[f.key])}"${req}${desc}></div>`;
  if (f.type === 'number') return `<div class="field">${labelHTML(f, id)}${hintHTML(f, id)}<input id="${id}" data-key="${f.key}" type="number" inputmode="numeric" min="${f.min}" max="${f.max}" step="1" value="${esc(a[f.key])}"${req}${desc}></div>`;
  if (f.type === 'textarea') return `<div class="field">${labelHTML(f, id)}${hintHTML(f, id)}<textarea id="${id}" data-key="${f.key}" rows="${f.rows || 3}" maxlength="4000"${req}${desc}>${esc(a[f.key])}</textarea></div>`;
  if (f.type === 'select') {
    const opts = f.options.map(o => `<option value="${esc(o)}"${a[f.key] === o ? ' selected' : ''}>${esc(o)}</option>`).join('');
    const otherSel = a[f.key] === 'Другое' ? ' selected' : '';
    const other = f.other ? `<div class="other-wrap"${a[f.key] === 'Другое' ? '' : ' hidden'}><input id="${id}-other" data-key="${f.key}_other" type="text" maxlength="300" placeholder="Впишите название" value="${esc(a[f.key + '_other'])}"></div>` : '';
    return `<div class="field">${labelHTML(f, id)}${hintHTML(f, id)}<select id="${id}" data-key="${f.key}"${req}${desc}><option value="">Выберите</option>${opts}${f.other ? `<option value="Другое"${otherSel}>Другой, впишу сам</option>` : ''}</select>${other}</div>`;
  }
  if (f.type === 'radio' || f.type === 'multi') {
    const multi = f.type === 'multi';
    const list = f.options.slice();
    if (f.other) list.push('Другое');
    const items = list.map((o, i) => {
      const checked = multi ? a[f.key].includes(o) : a[f.key] === o;
      return `<label class="choice${checked ? ' checked' : ''}"><input type="${multi ? 'checkbox' : 'radio'}" name="${id}" data-key="${f.key}" data-choice="${esc(o)}" value="${esc(o)}"${checked ? ' checked' : ''}><span class="mark" aria-hidden="true"></span><span>${esc(o)}</span></label>`;
    }).join('');
    const otherOn = multi ? a[f.key].includes('Другое') : a[f.key] === 'Другое';
    const other = f.other ? `<div class="other-wrap"${otherOn ? '' : ' hidden'}><input id="${id}-other" data-key="${f.key}_other" type="text" maxlength="300" placeholder="Что именно" value="${esc(a[f.key + '_other'])}"></div>` : '';
    return `<fieldset class="field" id="${id}" data-group="${f.key}"${desc}><legend class="label">${esc(f.label)}${f.optional ? ' <span class="optional">по желанию</span>' : ''}${multi ? ' <span class="optional">можно несколько</span>' : ''}</legend>${hintHTML(f, id)}<div class="choices${list.length > 6 ? ' two' : ''}">${items}</div>${other}</fieldset>`;
  }
  if (f.type === 'departments') return departmentsHTML(f);
  if (f.type === 'tasks') return tasksHTML(f);
  return '';
}

const plusIcon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';
const trashIcon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7M14 10v7"/></svg>';

function subInput(listKey, index, key, label, value, opts = {}) {
  const id = `${listKey}-${index}-${key}`;
  const req = opts.optional ? '' : ' required';
  const opt = opts.optional ? ' <span class="optional">по желанию</span>' : '';
  let control;
  if (opts.select) {
    control = `<select id="${id}" data-list="${listKey}" data-index="${index}" data-sub="${key}"${req}><option value="">Выберите</option>${opts.select.map(o => `<option${value === o ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select>`;
  } else if (opts.number) {
    control = `<input id="${id}" data-list="${listKey}" data-index="${index}" data-sub="${key}" type="number" inputmode="numeric" min="${opts.min ?? 1}" max="500" step="1" value="${esc(value)}"${req}>`;
  } else if (opts.rows) {
    control = `<textarea id="${id}" data-list="${listKey}" data-index="${index}" data-sub="${key}" rows="${opts.rows}" maxlength="2000"${req}>${esc(value)}</textarea>`;
  } else {
    control = `<input id="${id}" data-list="${listKey}" data-index="${index}" data-sub="${key}" type="text" maxlength="300" value="${esc(value)}"${req}>`;
  }
  return `<div class="field small"><label class="label" for="${id}">${label}${opt}</label>${control}</div>`;
}

function departmentsHTML(f) {
  const list = answers()[f.key];
  const cards = list.map((d, i) => `<article class="card">
    <div class="card-head"><h3>${esc(d.name || 'Новый департамент')}</h3>${list.length > 1 ? `<button type="button" class="remove" data-remove="${f.key}" data-index="${i}" aria-label="Убрать департамент ${i + 1}">${trashIcon}</button>` : ''}</div>
    <div class="grid two">${subInput(f.key, i, 'name', 'Название', d.name)}${subInput(f.key, i, 'head', 'Руководитель, имя и фамилия', d.head)}</div>
    <div class="grid three">${subInput(f.key, i, 'total', 'Сотрудников всего', d.total, {number: true})}${subInput(f.key, i, 'office', 'В офисе за компьютером', d.office, {number: true, min: 0, optional: true})}${subInput(f.key, i, 'readiness', 'Готовность отдела к ИИ', d.readiness, {select: READINESS})}</div>
    ${subInput(f.key, i, 'note', 'Комментарий', d.note, {optional: true})}
  </article>`).join('');
  const add = list.length < 30 ? `<button type="button" class="add" data-add="${f.key}">${plusIcon}Добавить департамент или отдел</button>` : '';
  const total = list.reduce((s, d) => s + (Number(d.total) || 0), 0);
  return `<div class="list" data-listbox="${f.key}">${cards}${add}<div class="total"><span>В департаментах указано</span><strong id="deptTotal">${total} чел.</strong></div></div>`;
}

function tasksHTML(f) {
  const list = answers()[f.key];
  const cards = list.map((t, i) => `<article class="card">
    <div class="card-head"><h3>Задача ${i + 1}</h3>${list.length > 1 ? `<button type="button" class="remove" data-remove="${f.key}" data-index="${i}" aria-label="Убрать задачу ${i + 1}">${trashIcon}</button>` : ''}</div>
    ${subInput(f.key, i, 'title', 'Какая задача', t.title)}
    <div class="grid two">${subInput(f.key, i, 'who', 'Кто делает', t.who)}${subInput(f.key, i, 'time', 'Сколько времени в неделю', t.time)}</div>
    ${subInput(f.key, i, 'pain', 'Где теряется время или бывают ошибки', t.pain, {rows: 2})}
  </article>`).join('');
  const add = list.length < 5 ? `<button type="button" class="add" data-add="${f.key}">${plusIcon}Добавить задачу</button>` : '';
  return `<div class="list" data-listbox="${f.key}"><p class="hint list-hint">Добавьте от одной до пяти задач. Например: «сводка продаж для собственника», «проверка договора с подрядчиком», «протокол строительного совещания».</p>${cards}${add}</div>`;
}

function rolePickerHTML() {
  return `<p class="eyebrow">Начнём</p><h2 id="stepTitle" tabindex="-1">Кто заполняет анкету?</h2>
  <p class="section-intro">Анкета одна на три роли, выберите свою. <strong>Если вы руководите департаментом или отделом, ваша роль вторая.</strong> Черновик сохраняется на устройстве: можно прерваться и вернуться по этой же ссылке.</p>
  <div class="roles">${Object.entries(ROLES).map(([key, r], i) => `<button type="button" class="role${state.role === key ? ' active' : ''}" data-role="${key}">
    <span class="role-title"><span class="role-num">${i + 1}</span>${esc(r.title)}</span>
    <span class="role-line"><b>Кто заполняет.</b> ${esc(r.fills)}</span>
    <span class="role-line"><b>Что спросим:</b> ${esc(r.asks)}</span>
    <span class="role-time">${esc(r.minutes)}</span></button>`).join('')}</div>
  <div class="voice-tip"><strong>Можно голосом.</strong> На телефоне нажмите микрофон на клавиатуре и надиктуйте ответ, так быстрее.</div>`;
}

function render(moveFocus = false) {
  const nav = $('stepNav');
  if (!state.role) {
    $('fields').innerHTML = rolePickerHTML();
    $('stepCount').textContent = 'Выбор роли';
    $('progress').style.width = '4%';
    $('backBtn').hidden = true;
    $('nextBtn').hidden = true;
    nav.innerHTML = '';
    $('roleBadge').hidden = true;
  } else {
    const st = steps()[state.step];
    $('fields').innerHTML = `<p class="eyebrow">${esc(role().title)} · ${esc(st.name)}</p><h2 id="stepTitle" tabindex="-1">${esc(st.title)}</h2><p class="section-intro">${esc(st.intro)}</p>` +
      st.fields.map(controlHTML).join('') + (state.step === steps().length - 1 ? '<details class="review" id="review"><summary>Проверить все ответы перед отправкой</summary><div class="review-content" id="reviewContent"></div></details>' : '');
    $('backBtn').hidden = false;
    $('nextBtn').hidden = false;
    renderChrome();
    $('roleBadge').hidden = false;
    $('roleBadgeText').textContent = role().title;
    if (state.step === steps().length - 1) renderReview();
  }
  document.body.classList.toggle('role-chosen', Boolean(state.role));
  $('formError').hidden = true;
  if (moveFocus) {
    $('stepTitle').focus({preventScroll: true});
    $('questionnaire').scrollIntoView({behavior: 'auto', block: 'start'});
  }
}

// Счётчик, полоса, кнопка и список шагов: число шагов меняется, когда руководитель выбирает или убирает департамент продаж.
function renderChrome() {
  const total = steps().length;
  $('stepCount').textContent = `Шаг ${state.step + 1} из ${total}`;
  $('progress').style.width = `${(state.step + 1) / total * 100}%`;
  $('nextBtn').innerHTML = state.step === total - 1 ? 'Отправить анкету <span aria-hidden="true">↗</span>' : 'Продолжить <span aria-hidden="true">→</span>';
  const nav = $('stepNav');
  nav.innerHTML = steps().map((s, i) => `<button type="button" class="step-link${i < state.step ? ' passed' : ''}" data-step="${i}"${i > state.furthest ? ' disabled' : ''}${i === state.step ? ' aria-current="step"' : ''}><span class="step-number">${i + 1}</span>${esc(s.name)}</button>`).join('');
  // На телефоне шаги идут лентой: прокручиваем её к текущему шагу, чтобы он был виден.
  const current = nav.querySelector('[aria-current]');
  if (current && nav.scrollWidth > nav.clientWidth) nav.scrollLeft += current.getBoundingClientRect().left - nav.getBoundingClientRect().left - 12;
}

/* ---------- Значения и проверка ---------- */

function valueText(f, a) {
  const v = a[f.key];
  if (f.type === 'multi') {
    const parts = v.filter(x => x !== 'Другое');
    if (v.includes('Другое')) parts.push('Другое: ' + (a[f.key + '_other'] || '').trim());
    return parts.join('; ');
  }
  if (f.type === 'select' && v === 'Другое') return 'Другое: ' + (a[f.key + '_other'] || '').trim();
  if (f.type === 'departments') return v.map(d => `${d.name}: ${d.head}, ${d.total} чел.${d.office !== '' ? `, в офисе ${d.office}` : ''}, готовность: ${d.readiness}${d.note.trim() ? `. ${d.note.trim()}` : ''}`).join('\n');
  if (f.type === 'tasks') return v.map((t, i) => `${i + 1}. ${t.title}. Кто: ${t.who}. Время: ${t.time}. Где теряется: ${t.pain}`).join('\n');
  return String(v ?? '').trim();
}

function invalidField(f) {
  const a = answers();
  const v = a[f.key];
  if (f.type === 'departments') {
    for (let i = 0; i < v.length; i++) {
      const d = v[i];
      for (const k of ['name', 'head', 'total', 'readiness']) if (!String(d[k]).trim()) return {id: `${f.key}-${i}-${k}`, msg: 'Заполните отмеченное поле департамента.'};
      const total = Number(d.total);
      if (!Number.isInteger(total) || total < 1 || total > 500) return {id: `${f.key}-${i}-total`, msg: 'Численность: целое число от 1 до 500.'};
      if (String(d.office).trim() !== '') {
        const office = Number(d.office);
        if (!Number.isInteger(office) || office < 0 || office > total) return {id: `${f.key}-${i}-office`, msg: 'В офисе не может быть больше, чем всего в департаменте.'};
      }
    }
    return null;
  }
  if (f.type === 'tasks') {
    for (let i = 0; i < v.length; i++) for (const k of ['title', 'who', 'time', 'pain']) if (!String(v[i][k]).trim()) return {id: `${f.key}-${i}-${k}`, msg: 'Опишите задачу: что, кто делает, сколько времени, где теряется.'};
    return null;
  }
  if (f.type === 'multi') {
    if (!f.optional && !v.length) return {id: 'f-' + f.key, msg: 'Отметьте хотя бы один вариант.'};
    if (v.includes('Другое') && !String(a[f.key + '_other']).trim()) return {id: `f-${f.key}-other`, msg: 'Уточните, что значит «Другое».'};
    return null;
  }
  if (f.type === 'select' && v === 'Другое' && !String(a[f.key + '_other']).trim()) return {id: `f-${f.key}-other`, msg: 'Впишите название.'};
  if (f.type === 'number') {
    if (f.optional && String(v).trim() === '') return null;
    const n = Number(v);
    if (String(v).trim() === '' || !Number.isInteger(n) || n < f.min || n > f.max) return {id: 'f-' + f.key, msg: `Укажите целое число от ${f.min} до ${f.max}.`};
    if (f.key === 'field_staff' && n > Number(a.staff)) return {id: 'f-' + f.key, msg: 'В разъездах не может быть больше, чем всего в отделе.'};
    return null;
  }
  if (!f.optional && !String(v ?? '').trim()) return {id: 'f-' + f.key, msg: f.type === 'radio' || f.type === 'select' ? 'Выберите вариант.' : 'Заполните отмеченное поле, чтобы продолжить.'};
  return null;
}

function validateStep(index) {
  for (const f of steps()[index].fields) {
    const bad = invalidField(f);
    if (bad) return bad;
  }
  return null;
}

function showInvalid(bad) {
  const el = $(bad.id);
  if (el) {
    el.setAttribute('aria-invalid', 'true');
    if (el.tagName === 'FIELDSET') { const first = el.querySelector('input'); if (first) first.focus(); el.scrollIntoView({block: 'center'}); }
    else el.focus();
  }
  showError(bad.msg);
}

function showError(message) { $('formError').textContent = message; $('formError').hidden = false; }

function validateAll() {
  for (let i = 0; i < steps().length; i++) {
    const bad = validateStep(i);
    if (bad) {
      state.step = i;
      state.furthest = Math.max(state.furthest, i);
      render(true);
      showInvalid(bad);
      persist();
      return false;
    }
  }
  return true;
}

/* ---------- Черновик ---------- */

function persist() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    draftAvailable = true;
    $('draftStatus').textContent = state.receipt ? 'Получение подтверждено' : 'Черновик сохранён на устройстве';
    $('storageWarning').hidden = true;
  } catch (error) {
    draftAvailable = false;
    $('draftStatus').textContent = 'Черновик только в этой вкладке';
    $('storageWarning').textContent = 'Браузер не разрешает сохранять черновик. Не закрывайте вкладку или скачайте ответы перед закрытием.';
    $('storageWarning').hidden = false;
  }
}

function sanitizeAnswers(roleKey, saved) {
  const base = emptyAnswers(roleKey);
  if (!saved || typeof saved !== 'object') return base;
  for (const key of Object.keys(base)) {
    const b = base[key];
    const s = saved[key];
    if (Array.isArray(b)) {
      if (!Array.isArray(s)) continue;
      if (key === 'departments' || key === 'tasks') {
        const tpl = key === 'departments' ? EMPTY_DEPARTMENT : EMPTY_TASK;
        const items = s.slice(0, key === 'departments' ? 30 : 5).map(item => {
          const r = tpl();
          for (const k of Object.keys(r)) if (item && ['string', 'number'].includes(typeof item[k])) r[k] = String(item[k]);
          return r;
        });
        if (items.length) base[key] = items;
      } else {
        base[key] = s.filter(x => typeof x === 'string').slice(0, 30);
      }
    } else if (typeof s === 'string') base[key] = s;
  }
  return base;
}

function restore() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    if (!saved || typeof saved !== 'object') return;
    for (const r of Object.keys(ROLES)) state.answers[r] = sanitizeAnswers(r, saved.answers && saved.answers[r]);
    state.role = ROLES[saved.role] ? saved.role : '';
    if (state.role) {
      const max = steps().length - 1;
      state.step = Number.isInteger(saved.step) ? Math.min(max, Math.max(0, saved.step)) : 0;
      state.furthest = Number.isInteger(saved.furthest) ? Math.min(max, Math.max(state.step, saved.furthest)) : state.step;
    }
    if (saved.pending && /^[a-f0-9]{32}$/.test(saved.pending.response_id || '')) state.pending = saved.pending;
    if (saved.receipt && /^[a-f0-9]{32}$/.test(saved.receipt.response_id || '') && ROLES[saved.receipt.role]) state.receipt = saved.receipt;
  } catch (error) { /* Нечитаемый черновик не должен мешать заполнить анкету заново. */ }
}

/* ---------- Просмотр и скачивание ---------- */

function reviewSections() {
  const a = answers();
  return steps().map(st => [st.title, st.fields.map(f => [f.label, valueText(f, a)])]);
}

function renderReview() {
  const box = $('reviewContent');
  if (!box) return;
  box.innerHTML = reviewSections().map(([title, rows]) => `<h3>${esc(title)}</h3><dl>${rows.filter(([, v]) => String(v).trim()).map(([l, v]) => `<dt>${esc(l)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>`).join('');
}

function downloadAnswers() {
  if (!state.role) return;
  const head = ['Prime Development × neovida', 'Анкета для старта программы по ИИ', `Роль: ${role().title}`,
    state.receipt ? `Получение подтверждено. Номер анкеты ${state.receipt.response_id}` : 'Черновик анкеты', ''];
  const body = reviewSections().flatMap(([t, rows]) => [t.toUpperCase(), ...rows.map(([l, v]) => `${l}\n${v || 'Не заполнено'}\n`), '']);
  const url = URL.createObjectURL(new Blob(['﻿' + head.concat(body).join('\n')], {type: 'text/plain;charset=utf-8'}));
  const link = document.createElement('a');
  link.href = url;
  link.download = `Анкета Prime, ${role().title}.txt`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/* ---------- Отправка ---------- */

function makeId() { return [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join(''); }

async function request(url, options = {}) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 35000);
  try {
    const response = await fetch(url, {...options, signal: controller.signal, redirect: 'follow'});
    if (!response.ok) throw new Error('network_error');
    return await response.json();
  } finally { clearTimeout(timeout); }
}

function buildPayload() {
  const a = answers();
  const out = {course_id: COURSE, cohort_id: COHORT, role: state.role, answers: {}};
  for (const st of steps()) for (const f of st.fields) {
    if (f.type === 'departments') out.departments = a[f.key].map(d => ({name: d.name.trim(), head: d.head.trim(), total: Number(d.total), office: d.office === '' ? null : Number(d.office), readiness: d.readiness, note: d.note.trim()}));
    else if (f.type === 'tasks') out.tasks = a[f.key].map(t => ({title: t.title.trim(), who: t.who.trim(), time: t.time.trim(), pain: t.pain.trim()}));
    else out.answers[f.key] = valueText(f, a);
  }
  return out;
}

function showSuccess() {
  $('questionnaire').hidden = true;
  $('success').hidden = false;
  $('receiptId').textContent = state.receipt.response_id;
  $('progress').style.width = '100%';
  $('stepCount').textContent = 'Анкета получена';
  $('draftStatus').textContent = 'Получение подтверждено';
  $('stepNav').hidden = true;
  const name = (state.answers[state.receipt.role].name || '').trim().split(/\s+/)[0];
  $('successTitle').textContent = name ? `${name}, спасибо!` : 'Спасибо!';
  $('successTitle').focus({preventScroll: true});
  $('success').scrollIntoView({block: 'start', behavior: 'auto'});
}

async function submit() {
  if (busy || !validateAll()) return;
  if (!endpointReady) { showError('Подключение к таблице ещё не настроено. Ответы сохранены в черновике.'); return; }
  busy = true;
  const payload = buildPayload();
  const previous = state.pending ? {...state.pending} : null;
  if (previous) delete previous.response_id;
  state.pending = {...payload, response_id: previous && JSON.stringify(previous) === JSON.stringify(payload) ? state.pending.response_id : makeId()};
  persist();
  $('questionnaire').classList.add('sending');
  $('questionnaire').inert = true;
  $('nextBtn').disabled = true;
  $('nextBtn').textContent = 'Сохраняем ответы…';
  $('formError').hidden = true;
  let result;
  try {
    result = await request(ENDPOINT, {method: 'POST', headers: {'Content-Type': 'text/plain;charset=utf-8'}, body: JSON.stringify(state.pending)});
    if (result.status !== 'ok' || result.service !== COURSE || result.response_id !== state.pending.response_id) throw new Error(result.error || 'not_confirmed');
    state.receipt = {response_id: state.pending.response_id, role: state.role};
  } catch (error) {
    // Запись могла пройти, даже если ответ на POST потерялся: спрашиваем таблицу.
    if (!result || result.status !== 'error') {
      try {
        const status = await request(`${ENDPOINT}?course_id=${COURSE}&action=status&role=${state.role}&response_id=${state.pending.response_id}`);
        if (status.status === 'ok' && status.saved === true && status.response_id === state.pending.response_id) state.receipt = {response_id: state.pending.response_id, role: state.role};
      } catch (statusError) { /* Оставляем тот же номер для безопасного повтора. */ }
    }
    if (!state.receipt) {
      const message = result?.error === 'response_conflict' ? 'Номер анкеты уже связан с другой версией ответов. Скачайте ответы и напишите Альберту.' :
        result?.error === 'answer_too_long' ? 'Анкета получилась слишком объёмной. Сократите самые длинные ответы и отправьте снова.' :
        'Получение пока не подтверждено. Ответы остались в черновике. Проверьте интернет и нажмите «Отправить анкету» ещё раз.';
      showError(message);
    }
  } finally {
    busy = false;
    $('questionnaire').classList.remove('sending');
    $('questionnaire').inert = false;
    $('nextBtn').disabled = false;
    $('nextBtn').innerHTML = 'Отправить анкету <span aria-hidden="true">↗</span>';
    if (state.receipt) { state.pending = null; persist(); showSuccess(); }
  }
}

/* ---------- События ---------- */

function updateDeptTotal() {
  const el = $('deptTotal');
  if (!el) return;
  el.textContent = `${answers().departments.reduce((s, d) => s + (Number(d.total) || 0), 0)} чел.`;
}

function onValue(event) {
  if (busy || !state.role) return;
  const t = event.target;
  const a = answers();
  t.removeAttribute('aria-invalid');
  t.closest('fieldset')?.removeAttribute('aria-invalid');
  $('formError').hidden = true;
  if (t.dataset.list) {
    a[t.dataset.list][Number(t.dataset.index)][t.dataset.sub] = t.value;
    if (t.dataset.sub === 'name') { const h = t.closest('.card')?.querySelector('h3'); if (h) h.textContent = t.value || 'Новый департамент'; }
    if (t.dataset.list === 'departments') updateDeptTotal();
  } else if (t.dataset.choice !== undefined) {
    const key = t.dataset.key;
    if (t.type === 'checkbox') {
      const set = new Set(a[key]);
      if (t.checked) set.add(t.dataset.choice); else set.delete(t.dataset.choice);
      const f = steps()[state.step].fields.find(x => x.key === key);
      const order = f.options.concat(f.other ? ['Другое'] : []);
      a[key] = order.filter(o => set.has(o));
    } else a[key] = t.dataset.choice;
    const box = t.closest('fieldset');
    box.querySelectorAll('.choice').forEach(c => c.classList.toggle('checked', c.querySelector('input').checked));
    const other = box.querySelector('.other-wrap');
    if (other) {
      const on = t.type === 'checkbox' ? a[key].includes('Другое') : a[key] === 'Другое';
      other.hidden = !on;
      if (on && t.dataset.choice === 'Другое') other.querySelector('input').focus();
    }
  } else if (t.dataset.key) {
    const wasSales = isSales();
    a[t.dataset.key] = t.value;
    if (isSales() !== wasSales) {
      // Шаг «Продажи» появился или исчез: дальше идём по шагам заново, чтобы ничего не проскочить.
      state.furthest = state.step;
      renderChrome();
    }
    if (t.tagName === 'SELECT') {
      const other = t.parentElement.querySelector('.other-wrap');
      if (other) { other.hidden = t.value !== 'Другое'; if (t.value === 'Другое') other.querySelector('input').focus(); }
    }
  }
  persist();
  renderReview();
}

$('fields').addEventListener('input', onValue);
$('fields').addEventListener('change', event => { if (event.target.tagName === 'SELECT' || event.target.dataset.choice !== undefined) onValue(event); });

$('fields').addEventListener('click', event => {
  if (busy) return;
  const button = event.target.closest('button');
  if (!button) return;
  if (button.dataset.role) {
    state.role = button.dataset.role;
    state.step = 0;
    state.furthest = 0;
    render(true);
    persist();
    return;
  }
  const a = answers();
  if (button.dataset.add) {
    const key = button.dataset.add;
    const limit = key === 'departments' ? 30 : 5;
    if (a[key].length < limit) {
      a[key].push(key === 'departments' ? EMPTY_DEPARTMENT() : EMPTY_TASK());
      render();
      persist();
      $(`${key}-${a[key].length - 1}-${key === 'departments' ? 'name' : 'title'}`)?.focus();
    }
  } else if (button.dataset.remove) {
    const key = button.dataset.remove;
    if (a[key].length > 1) {
      a[key].splice(Number(button.dataset.index), 1);
      render();
      persist();
      document.querySelector(`[data-add="${key}"]`)?.focus();
    }
  }
});

$('stepNav').addEventListener('click', event => {
  const target = event.target.closest('[data-step]');
  if (!target || target.disabled || busy) return;
  const dest = Number(target.dataset.step);
  if (dest > state.step) { const bad = validateStep(state.step); if (bad) { showInvalid(bad); return; } }
  state.step = dest;
  render(true);
  persist();
});

$('backBtn').addEventListener('click', () => {
  if (busy) return;
  if (state.step > 0) state.step--;
  else state.role = '';
  render(true);
  persist();
});

$('changeRole').addEventListener('click', () => { if (busy) return; state.role = ''; render(true); persist(); });

$('questionnaire').addEventListener('submit', event => {
  event.preventDefault();
  if (busy || !state.role) return;
  const bad = validateStep(state.step);
  if (bad) { showInvalid(bad); return; }
  if (state.step === steps().length - 1) { submit(); return; }
  state.step++;
  state.furthest = Math.max(state.furthest, state.step);
  render(true);
  persist();
});

$('downloadSide').addEventListener('click', downloadAnswers);
$('downloadSuccess').addEventListener('click', downloadAnswers);
$('newAnswer').addEventListener('click', () => {
  // Новая анкета на том же устройстве: например, следующий руководитель.
  const r = state.receipt ? state.receipt.role : state.role;
  state.answers[r] = emptyAnswers(r);
  state.receipt = null;
  state.pending = null;
  state.role = '';
  state.step = 0;
  state.furthest = 0;
  $('success').hidden = true;
  $('questionnaire').hidden = false;
  $('stepNav').hidden = false;
  render(true);
  persist();
});
window.addEventListener('beforeunload', event => { if (busy || (!draftAvailable && !state.receipt)) { event.preventDefault(); event.returnValue = ''; } });

restore();
render();
persist();
if (state.receipt) showSuccess();
if (['localhost', '127.0.0.1'].includes(location.hostname) || location.protocol === 'file:') $('previewNotice').hidden = false;
