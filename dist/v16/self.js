;(() => {
  'use strict';
  const {H,U}=globalThis;
  const {esc,fmt,icon}=U;
  const total=(l,start)=>l.selfStudy?.find(w=>w.start===start)?.hours||0;
  const dateTime=iso=>new Date(iso).toLocaleString('ru-RU',{timeZone:'Europe/Moscow',dateStyle:'medium',timeStyle:'short'});
  const period=w=>fmt(w.start)+' – '+fmt(w.end);
  const pending=(l,start)=>l.selfCases?.find(r=>r.start===start&&!r.resolvedAt);
  const action=(l,start,kind,title,primary=false,symbol='')=>
    '<button type="button" class="btn sm'+(primary?' primary':'')+'" data-self="'+kind+'" data-route="'+esc(l.id)+'" data-week="'+esc(start)+'">'+
    (symbol?icon(symbol):'')+esc(title)+'</button>';
  const decision=r=>r.resolvedAt?
    '<p><b>'+(r.confirm?'Расхождение подтверждено':'Оставлено без изменений')+'</b></p>'+
    '<p>'+esc(r.comment)+'</p><small class="muted">'+esc(r.reviewer)+' · '+dateTime(r.resolvedAt)+'</small>':
    '<span class="tag amber">На рассмотрении</span>';

  // The week ledger stays private to the student and school administration.
  U.selfWeek=(c,w)=>{
    const l=c.l, count=total(l,w.start);
    const complete=count>=w.self;
    const buttons=complete?['<span class="tag green">Выполнено</span>']:[];
    if (c.student || c.admin) {
      if(c.active && (U.s.demo || w.start<=H.today())) {
        if(c.student && !complete)buttons.push(action(l,w.start,'add','Добавить часы',true,'plus'));
        if(count)buttons.push(action(l,w.start,'correct','Исправить часы',false,'edit'));
      } else if(l.certificate && count) {
        if(pending(l,w.start))buttons.push(c.admin?
          action(l,w.start,'resolve','Проверить запрос',true):
          '<span class="tag amber">Запрос у администратора</span>');
        else if(c.student) buttons.push(action(l,w.start,'request','Сообщить об ошибке'));
      }
      if(l.selfLog?.some(r=>r.start===w.start)||l.selfCases?.some(r=>r.start===w.start))
        buttons.push(action(l,w.start,'history','История часов',false,'clock'));
    }
    return '<div class="row" data-hour-week="'+esc(w.start)+'">'+buttons.join('')+'</div>';
  };
  U.selfAdmin=l=>{
    if(!H.admin(U.user)||!l.selfCases?.length)return '';
    const open=l.selfCases.filter(r=>!r.resolvedAt);
    const list=open.map(r=>'<div class="between"><span>С '+fmt(r.start)+' · '+r.before+' → '+r.after+' ч</span>'+
      action(l,r.start,'resolve','Проверить запрос',true)+'</div>').join('');
    return '<section class="glass stack"><div class="between"><h3>Проверка часов после выпуска</h3>'+
      action(l,'','history','История часов',false,'clock')+'</div>'+(list||'<p>Все обращения рассмотрены.</p>')+'</section>';
  };
  function history(l,start) {
    const list=[...(l.selfLog||[]),...(l.selfCases||[])]
      .filter(r=>!start||r.start===start).reverse().map(r=>{
        const name=r.certificateId?'Запрос после выпуска':r.after<r.before?'Исправление':'Добавление';
        return '<article class="st-week-task"><b>'+name+' · '+r.before+' → '+r.after+' ч</b>'+
          '<p class="muted small">Неделя с '+fmt(r.start)+' · '+esc(r.actor)+' · '+dateTime(r.at)+'</p>'+
          (r.reason?'<p>'+esc(r.reason)+'</p>':'')+(r.certificateId?decision(r):'')+'</article>';
      }).join('');
    U.modal('История часов','<div class="stack st-form">'+list+'</div>');
  }
  function dialog(l,w,kind) {
    const before=total(l,w.start);
    const add=kind==='add',request=kind==='request',review=kind==='resolve';
    const item=review?pending(l,w.start):null;
    if(review&&!item)return;
    const title=add?'Добавить часы':request?'Запросить проверку':review?'Проверка после выпуска':'Исправить часы';
    const label=add?'Записать часы':request?'Отправить запрос':review?'Сохранить решение':'Сохранить исправление';
    const type=add?'study.selfAdd':request?'study.selfRequest':review?'study.selfResolve':'study.selfCorrect';
    const min=add?1:0, max=add?w.self-before:before-1;
    const body=review?
      '<p><strong>'+esc(item.actor)+'</strong> · '+item.before+' → '+item.after+' ч</p><p>'+esc(item.reason)+'</p>'+
      '<label>Решение<select name="decision" required><option value="">Выберите решение</option><option value="yes">Подтвердить расхождение</option><option value="no">Оставить без изменений</option></select></label>'+
      '<label>Ответ ученику и дальнейшие действия<textarea name="comment" maxlength="900" rows="3" required></textarea></label>':
      '<label>'+(add?'Сколько часов добавить':'Верный итог за неделю, ч')+
      '<input type="number" name="hours" inputmode="numeric" min="'+min+'" max="'+max+'" step="1" required value="'+(add?1:max)+'"></label>'+
      '<output class="st-attention" aria-live="polite"></output>'+
      (add?'':'<label>Причина исправления<textarea name="reason" maxlength="600" rows="2" placeholder="Например, записал один час дважды" required></textarea></label>');
    const note=request||review?'Решение сохранится в истории. Учебные часы и выданный сертификат останутся без изменений.':
      add?'Указывайте только новые часы самостоятельной работы. Занятия и резерв учитываются отдельно.':
      'Изменится только самостоятельная работа за эту неделю. До выпуска потребуется восполнить недостающие часы.';
    const box=U.modal(title,'<form class="stack st-form"><div><strong>'+period(w)+' · самостоятельно</strong>'+
      '<p class="muted small">Учтено '+before+' из '+w.self+' ч</p></div>'+body+
      '<p class="muted small">'+note+'</p><div class="row"><button type="submit" class="btn primary">'+label+'</button></div></form>');
    const form=box.querySelector('form'),save=form.querySelector('[type=submit]');
    if(!review) {
      const input=form.elements.hours, output=form.querySelector('output');
      const recalc=()=>{
        const value=input.valueAsNumber;
        const next=add?before+value:value;
        output.textContent=input.validity.valid?
          (request?'К проверке':'Итог недели')+' · '+before+' → '+next+' ч из '+w.self+' · останется '+(w.self-next)+' ч':
          'Укажите целое число от '+min+' до '+max;
      };
      input.addEventListener('input',recalc);
      recalc();
    }
    // A retried submission of this dialog must reuse its operation ID.
    const operationId=H.id();
    form.addEventListener('submit',async ev=>{
      ev.preventDefault();
      if(save.disabled)return;
      const data=new FormData(form);
      const args=review?{caseId:item.id,confirm:data.get('decision')==='yes',comment:data.get('comment')}:
        {start:w.start,hours:Number(data.get('hours')),operationId,before,reason:data.get('reason')};
      save.disabled=true;
      try {
        await U.send({type,leadId:l.id,...args});
        if(!form.isConnected)return;
        U.close();
        const row=Array.from(document.querySelectorAll('[data-hour-week]')).find(e=>e.dataset.hourWeek===w.start);
        const details=row?.closest('details');
        if(details){details.open=true;row.scrollIntoView({block:'nearest'});}
        U.toast(review?'Решение отправлено ученику':request?'Запрос у администратора':'За неделю учтено '+total(U.lead(l.id),w.start)+' ч');
      } catch {save.disabled=false;}
    });
  }
  document.addEventListener('click',ev=>{
    const btn=ev.target.closest('[data-self]');
    if(!btn)return;
    const {route,week,self}=btn.dataset;
    const l=U.lead(route);
    if(!l)return;
    if(self==='history')return history(l,week);
    const w=l.weeks?.find(x=>x.start===week);
    if(w)dialog(l,w,self);
  });
})();
