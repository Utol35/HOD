;(() => {
  'use strict';
  H.offersAction = (s,u,a,l) => {
    H.assert(l && l.id === a.leadId, 'Заявка недоступна');
    const admin = H.admin(u);
    const teacher = u.role === 'teacher' && (l.leadTeacher === u.id || l.lessons.some(x => x.teacherId === u.id));
    const student = u.role === 'student' && l.id === u.id;
    const now = new Date().toISOString();
    const clean = (value, limit) => {
      H.assert(typeof value === 'string' && value.trim() && value.length <= limit, 'Проверьте название и обоснование');
      return value.trim();
    };
    if (a.type === 'offer.create') {
      H.assert(admin || teacher, 'Предложение создаёт администратор или назначенный преподаватель');
      H.assert(['offer','deal','learning','done'].includes(l.status),'Сначала завершите интервью');
      let data;
      if (a.source === 'auto') {
        data = H.recommend(s,l).find(x => x.kind === a.kind && x.name === a.name);
        H.assert(data, 'Рекомендация устарела. Проверьте текущий план.');
      } else {
        H.assert(['module','course','track'].includes(a.kind), 'Укажите тип программы');
        H.assert(Number.isInteger(a.hours) && a.hours > 0 && a.hours <= 3000, 'Укажите от 1 до 3000 часов');
        data = {kind:a.kind, name:clean(a.name,140), reason:clean(a.reason,800), hours:a.hours};
      }
      H.assert(!s.offers.some(o => o.leadId === l.id && o.name.toLowerCase() === data.name.toLowerCase() && !o.declinedAt),
        'Такое предложение уже есть');
      s.offers.push({...data, id:H.id(), leadId:l.id, author:u.name, created:now, source:a.source === 'auto' ? 'auto' : 'manual'});
      H.notify(s,l.id,'Вам предложили «' + data.name + '»',l.id);
      if (teacher) H.notify(s,'admin','Новое предложение для ученика ' + l.name,l.id);
      return;
    }
    H.assert(admin || student, 'Нет доступа к ответам ученика');
    const item = s.offers.find(o => o.id === a.offerId && o.leadId === l.id);
    H.assert(item && !item.dealAt && !item.declinedAt,'Предложение закрыто или недоступно');
    if (a.type === 'offer.deal') {
      H.assert(admin && item.acceptedAt,'Сделку подтверждает администратор после согласия ученика');
      item.dealAt = now;
      item.closedBy = u.name;
      H.notify(s,l.id,'Сделка по программе «' + item.name + '» подтверждена',l.id);
      return;
    }
    H.assert(!item.acceptedAt && ['offer.accept','offer.decline'].includes(a.type),'Ответ уже сохранён или действие недоступно');
    item[a.type === 'offer.accept' ? 'acceptedAt' : 'declinedAt'] = now;
    item.answeredBy = u.name;
    H.notify(s,student ? 'admin' : l.id, (student ? l.name + ' · ' : '') + item.name + (item.acceptedAt ? ' · предложение принято' : ' · отказ'),l.id);
  };
})();
