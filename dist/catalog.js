(() => {
  const coaching = [
    ['football','Футбол','Демо-тренер 1','Техника мяча, игровое мышление и подготовка к просмотрам.', 'Приём и передача мяча','Позиционная игра','Подготовка к просмотру'],
    ['swimming','Плавание','Демо-тренер 2','Техника спортивного плавания, старты и повороты под контролем в бассейне.', 'Положение тела и дыхание','Старты и повороты','Контрольные заплывы'],
    ['tennis','Большой теннис','Демо-тренер 3','Работа ног, подача и тактика одиночной игры.', 'Работа ног и базовые удары','Подача и приём','Тактика матча'],
    ['athletics','Лёгкая атлетика','Демо-тренер 4','Техника бега, скоростная подготовка и планирование сезона.', 'Беговая техника','Темп и распределение усилий','Подготовка к старту'],
    ['strength','Силовая подготовка','Демо-тренер 5','Техника базовых движений и дозирование тренировочной нагрузки.', 'Техника базовых движений','Планирование нагрузки','Контрольный цикл'],
    ['volleyball','Волейбол','Демо-тренер 6','Подача, приём, взаимодействие в команде и подготовка к турнирам.', 'Подача и приём','Взаимодействие на площадке','Подготовка к турниру'],
    ['figure-skating','Фигурное катание','Демо-тренер 7','Скольжение, шаги, вращения и подготовка программы на льду.', 'Баланс и скольжение','Шаги и вращения','Подготовка программы'],
    ['basketball','Баскетбол','Демо-тренер 8','Техника с мячом, чтение игры и командная подготовка.', 'Ведение и бросок','Чтение игры','Турнирная подготовка'],
    ['chess','Шахматы','Демо-тренер 9','Расчёт вариантов, анализ партий и дебютный репертуар.', 'Тактические мотивы','Эндшпиль и анализ партий','Турнирный репертуар'],
    ['cycling','Велоспорт','Демо-тренер 10','Управление велосипедом, темп и подготовка к гонкам.', 'Управление велосипедом','Темп и групповая езда','Подготовка к гонке'],
    ['judo','Дзюдо','Демо-тренер 11','Страховка, базовая техника и подготовка к соревнованиям в зале.', 'Страховка и стойка','Техника с тренером','Подготовка к соревнованиям'],
    ['dance','Спортивные танцы','Демо-тренер 12','Ритм, координация, техника пары и соревновательная программа.', 'Ритм и координация','Техника пары','Соревновательная программа'],
  ];

  const subjects = [
    { id: 'math', name: 'Профильная математика', short: 'Математика', color: '#6048f0', aliases: ['математик', 'математич', 'профмат'] },
    { id: 'informatics', name: 'Информатика', short: 'Информатика', color: '#23aa9b', aliases: ['информатик', 'икт'] },
    { id: 'russian', name: 'Русский язык', short: 'Русский язык', color: '#f0a24b', aliases: ['русск'] },
    { id: 'physics', name: 'Физика', short: 'Физика', color: '#2588d0', aliases: ['физик'] },
    { id: 'social', name: 'Обществознание', short: 'Обществознание', color: '#8755c7', aliases: ['обществознан', 'общага'] },
    { id: 'history', name: 'История', short: 'История', color: '#c8783c', aliases: ['истори'] },
    { id: 'biology', name: 'Биология', short: 'Биология', color: '#458e65', aliases: ['биологи'] },
    { id: 'chemistry', name: 'Химия', short: 'Химия', color: '#dd6170', aliases: ['химия', 'химию', 'химии', 'химией'] },
    { id: 'english', name: 'Английский язык', short: 'Английский', color: '#4876ce', aliases: ['английск', 'иностран'] },
    { id: 'literature', name: 'Литература', short: 'Литература', color: '#9a557c', aliases: ['литератур'] },
    ...coaching.map(([id,name]) => ({id:'sport-' + id,name,short:name,color:'#2d806a',aliases:[]})),
  ];

  const universities = [
    { id: 'bauman', name: 'МГТУ им. Н. Э. Баумана', short: 'МГТУ им. Баумана', city: 'Москва', url: 'https://priem.bmstu.ru/', aliases: ['мгту', 'бауман', 'bmstu'] },
    { id: 'hse', name: 'НИУ Высшая школа экономики', short: 'НИУ ВШЭ', city: 'Москва', url: 'https://ba.hse.ru/', aliases: ['вшэ', 'вышка', 'вышку', 'вышке', 'вышки', 'высш школ эконом', 'hse'] },
    { id: 'itmo', name: 'Университет ИТМО', short: 'ИТМО', city: 'Санкт-Петербург', url: 'https://abit.itmo.ru/bachelor', aliases: ['итмо', 'itmo'] },
    { id: 'mipt', name: 'Московский физико-технический институт', short: 'МФТИ', city: 'Долгопрудный', url: 'https://pk.mipt.ru/', aliases: ['мфти', 'физтех', 'mipt'] },
    { id: 'msu', name: 'МГУ им. М. В. Ломоносова', short: 'МГУ им. Ломоносова', city: 'Москва', url: 'https://cpk.msu.ru/', aliases: ['мгу', 'ломоносов', 'msu'] },
    { id: 'sechenov', name: 'Сеченовский Университет', short: 'Сеченовский Университет', city: 'Москва', url: 'https://priem.sechenov.ru/', aliases: ['сеченов', 'сеченовк', 'первый мед', 'первого мед', 'первом мед'] },
  ];

  const hseExams = 'https://ba.hse.ru/minkrit';
  const baumanExams = 'https://priem.bmstu.ru/';

  const programs = [
    {
      id: 'bauman-cs', universityId: 'bauman', code: '09.03.04', name: 'Программная инженерия',
      subjectIds: ['math', 'informatics', 'russian'], alternateSubjectIds: [['math', 'physics', 'russian']],
      aliases: ['программ инженер', 'программирован', 'программист', 'айти', 'ит', 'it', 'разработчик'],
      sourceUrl: baumanExams, sourceLabel: 'Приёмная комиссия МГТУ',
    },
    {
      id: 'bauman-computing', universityId: 'bauman', code: '09.03.01', name: 'Информатика и вычислительная техника',
      subjectIds: ['math', 'physics', 'russian'],
      aliases: ['информатик и вычислительн техник', 'вычислительн техник', 'ивт'],
      sourceUrl: 'https://home.science.iu5.bmstu.ru/ab', sourceLabel: 'Кафедра ИУ-5 МГТУ',
    },
    {
      id: 'itmo-software', universityId: 'itmo', code: '09.03.04', name: 'Программная инженерия',
      subjectIds: ['math', 'informatics', 'russian'],
      aliases: ['программ инженер', 'программирован', 'программист', 'айти', 'ит', 'it', 'разработчик'],
      sourceUrl: 'https://abit.itmo.ru/bachelor', sourceLabel: 'Бакалавриат ИТМО',
    },
    {
      id: 'hse-software', universityId: 'hse', code: '09.03.04', name: 'Программная инженерия',
      subjectIds: ['math', 'informatics', 'russian'],
      aliases: ['программ инженер', 'программирован', 'программист', 'айти', 'ит', 'it', 'разработчик'],
      sourceUrl: hseExams, sourceLabel: 'Вступительные испытания НИУ ВШЭ',
    },
    {
      id: 'hse-computing', universityId: 'hse', code: '09.03.01', name: 'Информатика и вычислительная техника',
      subjectIds: ['math', 'informatics', 'russian'], alternateSubjectIds: [['math', 'physics', 'russian']],
      aliases: ['информатик и вычислительн техник', 'вычислительн техник', 'ивт'],
      sourceUrl: hseExams, sourceLabel: 'Вступительные испытания НИУ ВШЭ',
    },
    {
      id: 'hse-economics', universityId: 'hse', code: '38.03.01', name: 'Экономика',
      subjectIds: ['math', 'social', 'russian'],
      alternateSubjectIds: [['math', 'informatics', 'russian'], ['math', 'english', 'russian']],
      aliases: ['экономик', 'экономист', 'экономический факультет', 'эконом'],
      sourceUrl: hseExams, sourceLabel: 'Вступительные испытания НИУ ВШЭ',
    },
    {
      id: 'hse-law', universityId: 'hse', code: '40.03.01', name: 'Юриспруденция',
      subjectIds: ['social', 'history', 'russian'], alternateSubjectIds: [['social', 'english', 'russian']],
      aliases: ['юриспруденц', 'юрист', 'юридическ факультет', 'юрфак'],
      sourceUrl: hseExams, sourceLabel: 'Вступительные испытания НИУ ВШЭ',
    },
    {
      id: 'hse-psychology', universityId: 'hse', code: '37.03.01', name: 'Психология',
      subjectIds: ['biology', 'math', 'russian'],
      aliases: ['психологи', 'психолог'],
      sourceUrl: hseExams, sourceLabel: 'Вступительные испытания НИУ ВШЭ',
    },
    {
      id: 'hse-business', universityId: 'hse', code: '38.03.05', name: 'Бизнес-информатика',
      subjectIds: ['math', 'informatics', 'russian'],
      aliases: ['бизнес информатик', 'цифров продукт'],
      sourceUrl: hseExams, sourceLabel: 'Вступительные испытания НИУ ВШЭ',
    },
    {
      id: 'mipt-applied', universityId: 'mipt', code: '03.03.01', name: 'Прикладные математика и физика',
      subjectIds: ['math', 'physics', 'russian'],
      aliases: ['прикладн математик и физик', 'прикладн физик', 'физическ факультет', 'физфак', 'на физик'],
      sourceUrl: 'https://pk.mipt.ru/bachelor/exams_2026/', sourceLabel: 'Вступительные испытания МФТИ',
    },
    {
      id: 'msu-history', universityId: 'msu', code: '46.03.01', name: 'История',
      subjectIds: ['history', 'social', 'russian'], alternateSubjectIds: [['history', 'english', 'russian']],
      additionalExams: [{ subjectId: 'history', name: 'ДВИ по истории' }],
      aliases: ['истори', 'историк', 'истфак', 'историческ факультет'],
      sourceUrl: 'https://cpk.msu.ru/', sourceLabel: 'Центральная приёмная комиссия МГУ',
    },
    {
      id: 'msu-law', universityId: 'msu', code: '40.03.01', name: 'Юриспруденция',
      subjectIds: ['social', 'history', 'russian'],
      additionalExams: [{ subjectId: 'social', name: 'ДВИ по обществознанию' }],
      aliases: ['юриспруденц', 'юрист', 'юрфак', 'юридическ факультет'],
      sourceUrl: 'https://www.priem.law.msu.ru/bachelor', sourceLabel: 'Юридический факультет МГУ',
    },
    {
      id: 'sechenov-medicine', universityId: 'sechenov', code: '31.05.01', name: 'Лечебное дело',
      subjectIds: ['chemistry', 'biology', 'russian'],
      aliases: ['лечебн дело', 'лечебн делу', 'медицин', 'медик', 'врач', 'лечфак'],
      sourceUrl: 'https://priem.sechenov.ru/undergraduate/', sourceLabel: 'Приёмная комиссия Сеченовского Университета',
    },
    {
      id: 'sechenov-dental', universityId: 'sechenov', code: '31.05.03', name: 'Стоматология',
      subjectIds: ['chemistry', 'biology', 'russian'],
      aliases: ['стоматологи', 'стоматолог', 'стомфак'],
      sourceUrl: 'https://priem.sechenov.ru/undergraduate/31-05-03-stomatologiya/', sourceLabel: 'Стоматология в Сеченовском Университете',
    },
  ];

  const levels = ['Базовый', 'Средний', 'Продвинутый'];

  function topicGroup(subjectId, entries) {
    return entries.map(([suffix, name, description, hours, level]) => ({
      id: subjectId + '-' + suffix, subjectId, name, description, hours, level: levels[level],
    }));
  }

  const topics = [
    ...topicGroup('math', [
      ['algebra', 'Алгебраические выражения', 'Преобразования выражений, степени, корни и логарифмы.', 8, 0],
      ['equations', 'Уравнения и системы', 'Рациональные, иррациональные, показательные и логарифмические уравнения.', 10, 1],
      ['geometry', 'Планиметрия и стереометрия', 'Треугольники, окружности, объёмы тел и углы в пространстве.', 12, 1],
      ['probability', 'Вероятность и статистика', 'Классическая вероятность, независимые события и чтение статистических данных.', 6, 0],
      ['functions', 'Функции и производные', 'Графики функций, исследование монотонности и поиск экстремумов.', 10, 1],
      ['inequalities', 'Неравенства', 'Метод интервалов, логарифмические и показательные неравенства.', 6, 1],
      ['parameters', 'Задачи с параметром', 'Графические и алгебраические методы, условия на число решений.', 6, 2],
      ['practice', 'Тренировочные варианты', 'Работа с полным вариантом ЕГЭ, тайминг и разбор ошибок.', 6, 2],
    ]),
    ...topicGroup('informatics', [
      ['encoding', 'Системы счисления и кодирование', 'Перевод чисел между системами, объём данных и кодирование информации.', 6, 0],
      ['logic', 'Логика и таблицы истинности', 'Логические выражения, равносильность и таблицы истинности.', 7, 0],
      ['programming', 'Основы программирования', 'Переменные, условия, циклы и отладка коротких программ на Python.', 9, 1],
      ['algorithms', 'Алгоритмы и структуры данных', 'Перебор, поиск, сортировка, массивы и строки.', 10, 1],
      ['tables', 'Электронные таблицы и данные', 'Формулы, ссылки, обработка наборов данных и поиск закономерностей.', 6, 1],
      ['practice', 'Практика экзаменационных задач', 'Обработка файлов, числовые последовательности и задачи с ограничениями.', 10, 2],
    ]),
    ...topicGroup('russian', [
      ['phonetics', 'Орфоэпия и лексика', 'Ударения, паронимы, лексическая сочетаемость и фразеологизмы.', 4, 0],
      ['word-formation', 'Морфемика и словообразование', 'Строение слова, способы образования и разбор сложных случаев.', 3, 0],
      ['orthography', 'Орфография', 'Правописание корней, приставок, суффиксов и окончаний.', 5, 1],
      ['morphology', 'Морфология и нормы речи', 'Формы частей речи, грамматические ошибки и нормы управления.', 3, 1],
      ['syntax', 'Синтаксис', 'Грамматическая основа, однородные члены и виды сложных предложений.', 4, 1],
      ['punctuation', 'Пунктуация', 'Обособление, вводные конструкции и знаки в сложном предложении.', 5, 1],
      ['text', 'Анализ текста', 'Тема, позиция автора, средства связи и выразительности.', 3, 1],
      ['essay', 'Сочинение ЕГЭ', 'Комментарий к проблеме, аргументация и самопроверка по критериям.', 5, 2],
    ]),
    ...topicGroup('physics', [
      ['mechanics', 'Механика', 'Кинематика, законы Ньютона, импульс и сохранение энергии.', 13, 0],
      ['thermo', 'Термодинамика', 'Газовые законы, первый закон термодинамики и тепловые машины.', 10, 1],
      ['electricity', 'Электродинамика', 'Электрическое поле, постоянный ток, цепи и электромагнитная индукция.', 13, 1],
      ['optics', 'Волны и оптика', 'Колебания, отражение, преломление и построение изображений.', 8, 1],
      ['quantum', 'Квантовая физика', 'Фотоэффект, строение атома и основы ядерной физики.', 6, 2],
      ['practice', 'Расчётные задачи и эксперимент', 'Комбинированные задачи, графики и оценка погрешности измерений.', 8, 2],
    ]),
    ...topicGroup('social', [
      ['society', 'Человек и общество', 'Социализация, культура, познание и общественное развитие.', 8, 0],
      ['economics', 'Экономика', 'Рынки, конкуренция, налоги, инфляция и экономический рост.', 10, 1],
      ['relations', 'Социальные отношения', 'Стратификация, мобильность, семья и социальные нормы.', 8, 1],
      ['politics', 'Политика и государство', 'Политическая система, формы государства и участие граждан.', 10, 1],
      ['law', 'Право и Конституция', 'Отрасли права, правонарушения и основы конституционного строя.', 12, 2],
      ['practice', 'Аргументация и развёрнутые ответы', 'Планы, конкретные примеры и ответы по критериям ЕГЭ.', 8, 2],
    ]),
    ...topicGroup('history', [
      ['ancient', 'История России до XVI века', 'Ранняя Русь, раздробленность, Орда и объединение земель.', 8, 0],
      ['empire', 'Россия XVII–XVIII веков', 'Смутное время, реформы Петра I и Российская империя XVIII века.', 9, 1],
      ['nineteenth', 'Россия в XIX веке', 'Общественные движения, реформы и внешняя политика.', 9, 1],
      ['twentieth', 'Россия и СССР в XX веке', 'Революции, советское государство, Великая Отечественная война и распад СССР.', 13, 1],
      ['modern', 'Современная Россия', 'Преобразования с 1991 года и развитие институтов государства.', 5, 0],
      ['sources', 'Источники, карты и ДВИ', 'Работа с документами, хронология, историческая карта и практика письменного ответа.', 8, 2],
    ]),
    ...topicGroup('biology', [
      ['cell', 'Клетка и обмен веществ', 'Строение клеток, органоиды, фотосинтез и дыхание.', 10, 0],
      ['genetics', 'Генетика', 'Законы наследования, родословные и расчёт генетических скрещиваний.', 12, 2],
      ['diversity', 'Многообразие организмов', 'Растения, животные, грибы и основы систематики.', 10, 1],
      ['anatomy', 'Анатомия и физиология человека', 'Системы органов, гомеостаз, иммунитет и нервная регуляция.', 12, 1],
      ['evolution', 'Эволюция и экология', 'Отбор, видообразование, экосистемы и круговороты веществ.', 10, 1],
    ]),
    ...topicGroup('chemistry', [
      ['structure', 'Строение вещества', 'Строение атома, периодическая система и типы химических связей.', 8, 0],
      ['inorganic', 'Неорганическая химия', 'Классы соединений, свойства веществ и цепочки превращений.', 12, 1],
      ['organic', 'Органическая химия', 'Классы органических соединений, изомерия и типовые реакции.', 14, 2],
      ['reactions', 'Химические реакции', 'Скорость, равновесие, электролиз и окислительно-восстановительные процессы.', 12, 1],
      ['practice', 'Расчётные задачи', 'Молярные соотношения, растворы и расчёты по уравнениям реакций.', 10, 2],
    ]),
    ...topicGroup('english', [
      ['grammar', 'Грамматика и лексика', 'Времена, формы слова, устойчивые выражения и словообразование.', 10, 0],
      ['reading', 'Чтение', 'Основная мысль, детали текста и смысловые связи.', 6, 1],
      ['listening', 'Аудирование', 'Понимание диалогов, интервью и высказываний с разным темпом речи.', 8, 1],
      ['writing', 'Письменная часть', 'Электронное письмо и развёрнутое высказывание по данным.', 8, 2],
      ['speaking', 'Устная часть', 'Вопросы, связный монолог и сравнение иллюстраций.', 8, 2],
    ]),
    ...topicGroup('literature', [
      ['theory', 'Теория литературы', 'Роды, жанры, композиция и средства художественной выразительности.', 8, 0],
      ['classic', 'Русская литература XIX века', 'Анализ прозы, поэзии и драматургии классического периода.', 12, 1],
      ['modern', 'Литература XX века', 'Серебряный век, проза и драматургия XX века.', 10, 1],
      ['essay', 'Литературное сочинение', 'Тезис, сопоставление текстов и аргументация с опорой на произведение.', 10, 2],
    ]),
    ...coaching.flatMap(([id,name,,description,basis,practice,advanced]) => topicGroup('sport-' + id, [
      ['foundation', basis, 'Входная оценка и основные упражнения. ' + description, 4, 0],
      ['practice', practice, 'Отработка техники на занятиях с тренером по плану направления «' + name + '».', 8, 1],
      ['performance', advanced, 'Контрольный результат, разбор ошибок и индивидуальный план подготовки.', 6, 2],
    ]).map((topic, index) => ({...topic, optional:index === 2,
      prerequisites:index ? ['sport-' + id + (index === 1 ? '-foundation' : '-practice')] : []}))),
  ];

  const tutors = [
    { id: 'tutor-math', name: 'Демо-преподаватель 1', subjectIds: ['math'], experience: 9, rating: 4.9, price: 2200, initials: 'ДП', color: '#ded6ff', bio: 'Выстраивает подготовку от алгебры и геометрии до второй части ЕГЭ. Ведёт разбор пробников и журнал ошибок.', available: true },
    { id: 'tutor-informatics', name: 'Демо-преподаватель 2', subjectIds: ['informatics'], experience: 7, rating: 4.9, price: 2000, initials: 'ДП', color: '#cdeee7', bio: 'Готовит к ЕГЭ по информатике на Python. Подбирает задачи по результатам входной диагностики.', available: true },
    { id: 'tutor-russian', name: 'Демо-преподаватель 3', subjectIds: ['russian'], experience: 11, rating: 5, price: 1800, initials: 'ДП', color: '#ffe0c5', bio: 'Помогает систематизировать орфографию, пунктуацию и работу над экзаменационным сочинением.', available: true },
    { id: 'tutor-physics', name: 'Демо-преподаватель 4', subjectIds: ['physics', 'math'], experience: 8, rating: 4.8, price: 2100, initials: 'ДП', color: '#d2e8fa', bio: 'Объясняет механику, термодинамику и электродинамику через модели и расчётные задачи.', available: true },
    { id: 'tutor-history', name: 'Демо-преподаватель 5', subjectIds: ['history', 'social'], experience: 10, rating: 4.9, price: 1850, initials: 'ДП', color: '#f7dfcf', bio: 'Совмещает работу с источниками, картами и тренировку письменных ответов. Готовит к ДВИ по истории.', available: true },
    { id: 'tutor-social', name: 'Демо-преподаватель 6', subjectIds: ['social'], experience: 6, rating: 4.8, price: 1700, initials: 'ДП', color: '#ebd9f2', bio: 'Преподаёт обществознание с упором на аргументацию, экономику и правовые задачи.', available: true },
    { id: 'tutor-biology', name: 'Демо-преподаватель 7', subjectIds: ['biology'], experience: 8, rating: 4.9, price: 1950, initials: 'ДП', color: '#d8edcf', bio: 'Готовит к ЕГЭ по биологии и уделяет отдельное внимание генетике и физиологии человека.', available: true },
    { id: 'tutor-chemistry', name: 'Демо-преподаватель 8', subjectIds: ['chemistry'], experience: 12, rating: 4.9, price: 2200, initials: 'ДП', color: '#f6d8dd', bio: 'Разбирает органические реакции и расчётные задачи. Планирует повторение по темам с низким результатом.', available: true },
    { id: 'tutor-english', name: 'Демо-преподаватель 9', subjectIds: ['english'], experience: 9, rating: 4.8, price: 1900, initials: 'ДП', color: '#d6e3fc', bio: 'Тренирует устную и письменную части ЕГЭ. Даёт обратную связь по критериям экзамена.', available: true },
    { id: 'tutor-literature', name: 'Демо-преподаватель 10', subjectIds: ['literature', 'russian'], experience: 7, rating: 4.8, price: 1700, initials: 'ДП', color: '#f1d7e6', bio: 'Помогает читать произведения по программе, составлять планы текстов и писать сочинения.', available: true },
    { id: 'tutor-informatics-2', name: 'Демо-преподаватель 11', subjectIds: ['informatics', 'math'], experience: 5, rating: 4.8, price: 1600, initials: 'ДП', color: '#cdeee7', bio: 'Преподаёт алгоритмы, логику и основы программирования на Python.', available: true },
    { id: 'tutor-math-2', name: 'Демо-преподаватель 12', subjectIds: ['math'], experience: 13, rating: 4.9, price: 2400, initials: 'ДП', color: '#ded6ff', bio: 'Специализируется на задачах с параметром и олимпиадной геометрии.', available: false },
    { id: 'tutor-mentor-farm', name: 'Демо-преподаватель 13', subjectIds: ['farm-production','farm-management','farm-project'], experience: 8, rating: 4.9, price: 2100, initials: 'ДП', color: '#d8edcf', bio: 'Помогает спланировать сезон, учёт затрат и небольшой пробный проект хозяйства.', available: true },
    { id: 'tutor-mentor-bank', name: 'Демо-преподаватель 14', subjectIds: ['bank-finance','bank-specialization','bank-career'], experience: 9, rating: 4.9, price: 2400, initials: 'ДП', color: '#d6e3fc', bio: 'Разбирает финансовые и клиентские задачи и помогает подготовиться к отбору в банк.', available: true },
    { id: 'tutor-mentor-explore', name: 'Демо-преподаватель 15', subjectIds: ['explore-direction','explore-practice','explore-decision','skill-foundations','skill-practice','skill-project'], experience: 7, rating: 4.8, price: 1800, initials: 'ДП', color: '#ebd9f2', bio: 'Помогает сравнивать направления через небольшие практические задания и оценивать результат по понятным критериям.', available: true },
    { id:'tutor-mentor-design', name:'Демо-преподаватель 16', subjectIds:['design-foundations','design-practice','design-project'], experience:6, rating:4.9, price:2000, initials:'ДП', color:'#f4dfed', bio:'Помогает довести графический проект от брифа до портфолио и провести разбор композиции.', available:true },
    { id:'tutor-mentor-data', name:'Демо-преподаватель 17', subjectIds:['data-foundations','data-practice','data-project','informatics'], experience:7, rating:4.9, price:2300, initials:'ДП', color:'#d0e9e3', bio:'Преподаёт SQL и аналитику. Разбирает задачи на открытых данных и проверяет учебные проекты.', available:true },
    { id:'tutor-mentor-communication', name:'Демо-преподаватель 18', subjectIds:['communication-foundations','communication-practice','communication-project','russian'], experience:9, rating:4.8, price:1900, initials:'ДП', color:'#f6e3c8', bio:'Ведёт практику публичных выступлений, помогает структурировать презентации и готовиться к защите проектов.', available:true },
    ...coaching.map(([id,,name,bio], index) => ({
      id:'tutor-coach-' + id,name,bio,subjectIds:['sport-' + id],experience:6 + index % 7,
      rating:index % 3 ? 4.9 : 4.8,price:1800 + index % 5 * 200,
      initials:name.split(' ').map(word => word[0]).join(''),color:['#d4ebdf','#d9e9fa','#e8dff5'][index % 3],available:true,
    })),
  ];

  const statuses = [
    { id: 'new', name: 'Новая заявка', color: '#5675ce' },
    { id: 'consultation', name: 'Консультация', color: '#7555cf' },
    { id: 'proposal', name: 'Предложение', color: '#bb7530' },
    { id: 'enrolled', name: 'Обучается', color: '#218778' },
  ];

  const DEFAULT_WEEKS = 16;
  const DEFAULT_WEEKLY_HOURS = 9;
  const defaultGoal = 'Хочу поступить в Бауманку на программную инженерию';

  const students = [
    { id: 'demo-1', name: 'Демо-ученик 1', contact: '', goal: defaultGoal, status: 'consultation', programId: 'bauman-cs', weeks: 16, weeklyHours: 9, notes: '' },
    { id: 'demo-2', name: 'Демо-ученик 2', contact: '', goal: 'Хочу в МФТИ на прикладную физику', status: 'proposal', programId: 'mipt-applied', weeks: 18, weeklyHours: 9, notes: '' },
    { id: 'demo-3', name: 'Демо-ученик 3', contact: '', goal: 'Сеченовский университет, лечебное дело', status: 'new', programId: 'sechenov-medicine', weeks: 20, weeklyHours: 8, notes: '' },
    { id: 'demo-4', name: 'Демо-ученик 4', contact: '', goal: 'Поступление в ВШЭ на экономику', status: 'enrolled', programId: 'hse-economics', weeks: 16, weeklyHours: 10, notes: '' },
    { id: 'demo-5', name: 'Демо-ученик 5', contact: '', goal: 'Хочу поступить на исторический факультет МГУ', status: 'consultation', programId: 'msu-history', weeks: 20, weeklyHours: 8, notes: '' },
  ];

  function normalize(text) {
    return String(text || '').toLowerCase().replace(/ё/g, 'е').replace(/и\s*\.\s*т\s*\./g, 'ит');
  }

  function words(text) {
    return normalize(text).match(/[a-zа-я0-9]+/g) || [];
  }

  function matchesAlias(tokens, alias) {
    const parts = words(alias);
    return tokens.some((_, index) => parts.every((part, offset) => {
      const token = tokens[index + offset];
      return token && (token === part || (part.length >= 4 && token.startsWith(part)));
    }));
  }

  function matchLength(tokens, entries) {
    return entries.reduce((best, entry) => matchesAlias(tokens, entry) ? Math.max(best, entry.length) : best, 0);
  }

  function programCombinations(program) {
    return [program.subjectIds, ...(program.alternateSubjectIds || [])];
  }

  function overlap(first, second) {
    return first.filter(id => second.includes(id)).length;
  }

  function parseGoal(input) {
    const text = normalize(input);
    const tokens = words(text);
    const providedCodes = text.match(/\b\d{2}\.\d{2}\.\d{2}\b/g) || [];
    const mentionedUniversities = universities.filter(university => university.aliases.some(alias => matchesAlias(tokens, alias)));
    const examText = text.match(/(?:егэ|экзамен[ыа]?|предмет[ыа]?|сдаю|сдаем|сдавать|сдал[аи]?|выбрал[аи]?)(?:\s*[:—-])?\s*([^.!"?]*)/);
    const matchSubjects = sourceTokens => subjects.filter(subject => subject.aliases.some(alias => matchesAlias(sourceTokens, alias))).map(subject => subject.id);
    const trailingSubjects = examText ? matchSubjects(words(examText[1])) : [];
    const recognizedSubjects = trailingSubjects.length ? trailingSubjects : matchSubjects(tokens);
    const explicitSubjects = examText || recognizedSubjects.length > 1 ? recognizedSubjects : [];
    const duration = text.match(/(\d{1,2})\s*(недел[ьяию]|нед(?![а-я])|месяц[аев]*|мес(?![а-я]))/);
    const hours = text.match(/(\d{1,2}(?:[,.]\d+)?)\s*(?:ч(?:ас(?:ов|а)?)?\.?\s*)(?:в\s+недел[юьи]|\/\s*нед)/);
    const weeks = duration ? Math.min(104, Math.max(1, Number(duration[1]) * (/мес/.test(duration[2]) ? 4 : 1))) : DEFAULT_WEEKS;
    const weeklyHours = hours ? Math.min(80, Math.max(1, Number(hours[1].replace(',', '.')))) : DEFAULT_WEEKLY_HOURS;

    const candidates = programs
      .filter(program => !mentionedUniversities.length || mentionedUniversities.some(university => university.id === program.universityId))
      .map(program => {
        const codesMatch = providedCodes.includes(program.code);
        const nameMatch = matchLength(tokens, program.aliases);
        const combination = [...programCombinations(program)].sort((first, second) => overlap(second, explicitSubjects) - overlap(first, explicitSubjects))[0];
        const examMatches = overlap(combination, explicitSubjects);
        const allExamsMatch = combination.every(id => explicitSubjects.includes(id));
        return { program, combination, codesMatch, nameMatch, examMatches, allExamsMatch };
      });

    const scored = candidates
      .filter(candidate => candidate.codesMatch || candidate.nameMatch || candidate.examMatches >= 2)
      .sort((first, second) => Number(second.codesMatch) - Number(first.codesMatch)
        || second.nameMatch - first.nameMatch
        || Number(second.allExamsMatch) - Number(first.allExamsMatch)
        || second.examMatches - first.examMatches);
    const match = scored[0] || (!providedCodes.length && mentionedUniversities.length === 1 && candidates.length === 1 ? candidates[0] : null);
    const program = match?.program || null;
    const university = universities.find(item => item.id === program?.universityId) || mentionedUniversities[0] || null;
    const alternatives = (scored.length ? scored : mentionedUniversities.length ? candidates : [])
      .filter(candidate => candidate.program.id !== program?.id)
      .slice(0, 6)
      .map(candidate => candidate.program);
    let matchedBy = null;
    if (match) {
      if (match.codesMatch || match.nameMatch) matchedBy = 'program';
      else if (match.examMatches >= 2) matchedBy = 'subjects';
      else matchedBy = 'university';
    }

    return {
      programId: program?.id || null, program, university,
      subjectIds: match?.combination.slice() || explicitSubjects,
      weeks, weeklyHours, confidence: program ? (mentionedUniversities.length && matchedBy === 'program' ? 'high' : 'medium') : 'none',
      matchedBy, alternatives, explicitSubjectIds: explicitSubjects,
      mentionedUniversityIds: mentionedUniversities.map(item => item.id),
      durationSpecified: Boolean(duration), hoursSpecified: Boolean(hours),
    };
  }

  function roundHours(value) {
    return Math.round(value * 100) / 100;
  }

  function numberInRange(value, defaultValue, maximum) {
    const number = Number(value);
    return Number.isFinite(number) && number > 0 ? Math.min(number, maximum) : defaultValue;
  }

  const loadPlans = [
    {id:'phases', name:'По этапам', description:'Предметы меняют приоритет по мере подготовки.'},
    {id:'steady', name:'Равномерно', description:'Примерно одинаковое количество часов каждую неделю.', curve:[[0,1],[1,1]]},
    {id:'taper', name:'Рост и отдых', description:'Нагрузка растёт, затем снижается. Последняя неделя — без занятий.',
      curve:[[0,.53],[.2,.71],[.4,.92],[.6,1.16],[.77,1.42],[.89,.58],[1,0]]},
    {id:'early', name:'Интенсив в начале', description:'Больше занятий сначала, затем нагрузка постепенно снижается.',
      curve:[[0,1.55],[.23,1.29],[.55,.96],[.82,.65],[1,.46]]},
  ];

  function buildTrack(config = {}) {
    const program = programs.find(item => item.id === config.programId) || null;
    const university = universities.find(item => item.id === program?.universityId) || null;
    const subjectIds = [...new Set(config.subjectIds ?? program?.subjectIds ?? [])];
    const topicCatalog = config.topics ?? topics;
    const availableSubjects = [...subjects, ...(config.customSubjects || [])];
    const selectedSubjects = subjectIds.map(subjectId => availableSubjects.find(subject => subject.id === subjectId)).filter(Boolean);
    const topicById = new Map(topicCatalog.map(topic => [topic.id,topic]));
    const allowedSubjects = new Set(selectedSubjects.map(subject => subject.id));
    const selected = Array.isArray(config.topicIds)
      ? [...new Set(config.topicIds)].map(id => topicById.get(id)).filter(Boolean)
      : selectedSubjects.flatMap(subject => topicCatalog.filter(topic => topic.subjectId === subject.id && !topic.optional));
    const trackTopics = selected.filter(topic => allowedSubjects.has(topic.subjectId)).map(topic => {
      const change = config.topicOverrides?.[topic.id];
      return change ? {...topic,...(Number.isFinite(change.hours) && change.hours > 0 && change.hours <= 200 ? {hours:change.hours} : {}),
        ...(typeof change.optional === 'boolean' ? {optional:change.optional} : {})} : topic;
    });
    const trackSubjects = selectedSubjects.map(subject => {
      const subjectTopics = trackTopics.filter(topic => topic.subjectId === subject.id);
      return {
        ...subject,
        topics: subjectTopics,
        hours: roundHours(subjectTopics.reduce((sum, topic) => sum + Math.max(Number(topic.hours) || 0, 0), 0)),
        topicCount: subjectTopics.length,
      };
    });
    const weeks = Math.max(1, Math.round(numberInRange(config.weeks, DEFAULT_WEEKS, 104)));
    const weeklyHours = numberInRange(config.weeklyHours, DEFAULT_WEEKLY_HOURS, 80);
    const loadPlan = loadPlans.find(item => item.id === config.loadPlanId) || loadPlans[0];
    const totalHours = roundHours(trackSubjects.reduce((sum, subject) => sum + subject.hours, 0));
    const capacity = roundHours(weeks * weeklyHours);
    const weekly = buildWeeklySchedule(trackSubjects, weeks, loadPlan);
    const requiredWeekly = trackTopics.some(topic => topic.optional) ? buildWeeklySchedule(trackSubjects.map(subject => ({
      ...subject,hours:subject.topics.reduce((total,topic) => total + (topic.optional ? 0 : Number(topic.hours) || 0),0),
    })),weeks,loadPlan) : weekly;

    return {
      program, university, subjectIds: selectedSubjects.map(subject => subject.id), subjects: trackSubjects,
      topics: trackTopics, totalHours, totalTopics: trackTopics.length, weeks, weeklyHours, capacity, weekly, requiredWeekly, loadPlan,
      averageWeeklyHours: roundHours(totalHours / weeks), peakWeeklyHours: Math.max(...weekly.map(row => row.hours)),
      overCapacity: Math.max(0, roundHours(totalHours - capacity)),
      additionalExams: program?.additionalExams || [],
    };
  }

  function curveValue(curve, position) {
    const right = curve.findIndex(([point]) => point >= position);
    if (right === 0) return curve[0][1];
    const [start, startWeight] = curve[right - 1];
    const [end, endWeight] = curve[right];
    return startWeight + (endWeight - startWeight) * (position - start) / (end - start);
  }

  function buildWeeklySchedule(trackSubjects, weeks, loadPlan) {
    const rows = Array.from({ length: weeks }, (_, index) => ({ week: index + 1, hours: 0, subjects: {} }));
    const weightProfiles = [
      [1.08, 1.24, 1.3, 1.14, 0.9, 0.88, 0.98, 1.08],
      [0.56, 0.73, 0.94, 1.14, 1.29, 1.34, 1.16, 1.15],
      [0.66, 0.78, 0.87, 0.97, 1.07, 1.13, 1.34, 1.46],
    ];

    const commonWeights = loadPlan.curve && rows.map((_, index) =>
      weeks === 1 ? 1 : curveValue(loadPlan.curve, index / (weeks - 1))
    );
    trackSubjects.forEach((subject, subjectIndex) => {
      const profile = weightProfiles[subjectIndex % weightProfiles.length];
      const weights = commonWeights || rows.map((_, index) => profile[Math.floor(index * profile.length / weeks)]);
      const totalWeight = weights.reduce((sum, weight) => sum + weight, 0);
      let cumulativeWeight = 0;
      let allocated = 0;

      rows.forEach((row, index) => {
        cumulativeWeight += weights[index];
        const roundedTarget = roundHours(subject.hours * cumulativeWeight / totalWeight);
        const hours = roundHours(roundedTarget - allocated);
        allocated = roundedTarget;
        row.subjects[subject.id] = hours;
        row.hours = roundHours(row.hours + hours);
      });
    });
    return rows;
  }

  function recommendations(track, tutorCatalog = tutors, assigned = {}) {
    const coveredSubjectIds = new Set(Object.entries(assigned || {}).filter(([, tutorId]) => Boolean(tutorId)).map(([subjectId]) => subjectId));
    const subjectIds = (track?.subjects || []).map(subject => subject.id).filter(subjectId => !coveredSubjectIds.has(subjectId));
    const ranked = tutorCatalog.map(tutor => {
      const matches = (tutor.subjectIds || []).filter(subjectId => subjectIds.includes(subjectId));
      const score = Math.min(100, Math.round(Number(tutor.rating) * 16 + Math.min(Number(tutor.experience), 10) + matches.length * 2 + 6));
      return { tutor, subjectIds: matches, score };
    }).filter(item => item.subjectIds.length && item.tutor.available !== false)
      .sort((first, second) => second.score - first.score || first.tutor.price - second.tutor.price);

    const featured = new Map();
    subjectIds.forEach(subjectId => {
      const choice = ranked.find(item => item.subjectIds.includes(subjectId) && !featured.has(item.tutor.id));
      if (choice) featured.set(choice.tutor.id, choice);
    });
    ranked.forEach(item => {
      if (!featured.has(item.tutor.id)) featured.set(item.tutor.id, item);
    });
    return [...featured.values()];
  }

  window.Catalog = {
    subjects, universities, programs, topics, tutors, students, statuses, levels, loadPlans,
    defaults: { weeks: DEFAULT_WEEKS, weeklyHours: DEFAULT_WEEKLY_HOURS, goal: defaultGoal, programId: 'bauman-cs' },
    parseGoal, buildTrack, recommendations, programCombinations,
  };
})();
