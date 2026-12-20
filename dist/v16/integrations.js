;(() => {
  'use strict';
  const U = globalThis.U;
  const connectors = {
    zoom:['Zoom','video','Встречи в аккаунте организатора'],
    telemost:['Яндекс Телемост','video','Встречи с комнатой ожидания'],
    ai:['Помощник OpenAI','sparkles','Уточняющие вопросы и черновики заданий'],
    telegram:['Telegram','send','Личный чат с ботом'],
    email:['Электронная почта','mail','Письма через Resend']
  };
  const labels = {sent:'Принято сервисом',sending:'Отправляем',queued:'В очереди',retry:'Повторим позже',
    failed:'Отклонено',unknown:'Нет подтверждения'};
  function toggle(level,key,on,available) {
    if (!available && !on) return '';
    return '<button class="hod-toggle" data-conn-level="'+level+'" data-conn-key="'+key+'" role="switch" aria-label="'+
      (level==='toggle'?'Для организации · ':'Мои уведомления · ')+connectors[key][0]+'" aria-checked="'+!!on+'"><span></span></button>';
  }
  U.integrations = () => {
    const data = U.s.integrations;
    if (!data) return '';
    const {esc,icon} = U;
    const owner = U.user.role === 'owner';
    const channels = ['telegram','email'];
    const org = Object.entries(connectors).map(([key,[name,glyph,desc]])=>{
      const ready = data.ready?.[key];
      return '<div class="hod-connect-row"><i>'+icon(glyph,21)+'</i><div><strong>'+name+
        '</strong><p class="small muted">'+desc+'</p></div><div class="row"><span class="tag '+(data[key]?'green':'')+'">'+
        (data[key]?'Включено':ready?'Доступно':key==='ai'?'Базовый сценарий':channels.includes(key)?'Не настроено':'По ссылке')+
        '</span>'+(owner?toggle('toggle',key,data.enabled?.[key],ready):'')+'</div></div>';
    }).join('');
    const personal = channels.map(key=>{
      const pref = data.mine?.[key];
      const active = data[key] && pref?.label;
      return '<div class="hod-connect-row"><i>'+icon(connectors[key][1],20)+'</i><div><strong>'+connectors[key][0]+
        '</strong><p class="small muted">'+(active?esc(pref.label):data[key]?'Попросите владельца привязать ваш адрес':'Канал отключён для организации')+
        '</p></div>'+toggle('personal',key,pref?.active,active)+'</div>';
    }).join('');
    const history = (data.history || []).map(row=>
      '<div class="between"><div><div class="small muted">'+connectors[row.key][0]+' · '+esc(U.fmt(row.at))+' · попыток '+Number(row.attempts)+
      '</div>'+esc(row.text)+'</div><span class="tag '+(row.state==='sent'?'green':row.state==='failed'?'red':'amber')+'">'+
      labels[row.state]+'</span></div>').join('');
    return '<section class="glass stack hod-connect">'+
      (H.admin(U.user)?'<h2>Подключения</h2><p class="small muted">'+
        (U.s.demo?'В деморежиме открыты встречи по ссылке. Внешние сервисы и отправка сообщений отключены.':
        'Владелец подключает сервисы после настройки серверных ключей. Доступность означает, что ключи заданы. Статус отправки появится после первого запроса.')+
        '</p><div>'+org+'</div>':'')+
      '<h3>Мои уведомления</h3><p class="small muted">Все события сохраняются в ХОД. Можно дополнительно получать новые уведомления в выбранных каналах.</p>'+
      '<div>'+personal+'</div>'+
      (history?'<details><summary>Последние отправки</summary><div class="stack">'+history+
      '<p class="muted small">Сервис подтверждает приём сообщения. При временном отказе предусмотрено до трёх попыток. Если результат неизвестен, проверьте сообщения вручную.</p></div></details>':'')+
      (!U.s.demo?'<details><summary>Данные для подключения</summary><div class="stack small muted">'+
        (owner?'<span>Организация · '+esc(U.s.org.id)+'</span>':'')+
        '<span>Кабинет · '+esc(data.userId)+'</span><p>Передайте идентификатор владельцу для проверки адреса получателя. Не присылайте пароли и ключи.</p></div></details>':'')+
      '</section>';
  };

  U.meeting = (leadId,lessonId='') => {
    const lead = U.lead(leadId);
    const item = lessonId ? lead?.lessons.find(x=>x.id===lessonId) : lead;
    if (!item) return U.toast('Обновите расписание');
    const data = U.s.integrations || {};
    const canEdit = !['done','lost'].includes(lead.status) && !item.done && !item.reserve &&
      (H.admin(U.user) || (U.user.role==='teacher' && lessonId && item.teacherId===U.user.id));
    const url = /^https:\/\//i.test(item.meeting) ? U.esc(item.meeting) : '';
    const options = ['zoom','telemost'].filter(key=>data[key]).map(key =>
      '<button type="button" class="btn" data-make="'+key+'">'+U.icon('video')+'Создать в '+connectors[key][0]+'</button>').join('');
    const box = U.modal(lessonId?'Встреча на занятии':'Встреча на интервью','<div class="stack hod-connect">'+
      (lessonId?'<div class="row">'+U.icon('calendar')+U.esc(U.fmt(item.date))+' · '+Number(item.hour)+':00 мск</div>':'')+
      (url?'<a class="btn primary" href="'+url+'" target="_blank" rel="noopener noreferrer">'+U.icon('video')+'Присоединиться</a>':'')+
      (canEdit?'<form class="stack"><label>Ссылка участника<input required type="url" maxlength="1500" placeholder="https://telemost.yandex.ru/j/…" value="'+url+'"></label>'+
        '<p class="muted small">Вставьте ссылку Zoom или Яндекс Телемоста. Она появится в кабинетах участников.</p>'+
        '<button type="submit" class="btn '+(url?'':'primary')+'">'+(url?'Изменить ссылку':'Сохранить ссылку')+'</button></form>'+
        (!url&&options?'<div class="grid2">'+options+'</div>':''):
        url?'':'Встреча пока не назначена.')+'</div>');
    if (!canEdit) return;
    const form = box.querySelector('form');
    async function save(provider) {
      const buttons = [...box.querySelectorAll('.hod-connect button')];
      buttons.forEach(b=>b.disabled=true);
      try {
        await U.send({type:'integration.meeting',leadId,lessonId,provider,url:form.querySelector('input').value.trim()});
        if (box.isConnected && box.contains(form)) U.close();
        U.toast('Ссылка на встречу сохранена');
      } catch { buttons.forEach(b=>b.disabled=false); }
    }
    form.onsubmit = e=>{e.preventDefault();save('manual');};
    box.querySelectorAll('[data-make]').forEach(b=>b.onclick=()=>save(b.dataset.make));
  };
  document.addEventListener('click',async event=>{
    const b=event.target.closest('[data-conn-key]');
    if (!b) return;
    b.disabled=true;
    try {
      await U.send({type:'integration.'+b.dataset.connLevel,key:b.dataset.connKey,on:b.getAttribute('aria-checked')!=='true'});
      U.toast('Настройки сохранены');
    } catch { b.disabled=false; }
  });
})();
