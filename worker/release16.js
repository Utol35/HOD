// One optimistic transaction persists a change, immutable prior state, and any new membership.
;(() => {
 const {assert}=H, now=()=>new Date().toISOString();
 const clean=(x,n=120)=>typeof x==='string'?x.trim().slice(0,n):'';
 const event=(s,u,type,l,detail='')=>s.events.push({at:now(),type,leadId:l?.id||'',actor:u.name,actorId:u.id,detail});
 const readable=(s,u,l)=>H.admin(u)||(u.role==='student'&&u.id===l.id)||(u.role==='teacher'&&(l.leadTeacher===u.id||l.lessons.some(q=>q.teacherId===u.id)));
 H.notify=(s,to,text,leadId='')=>s.notifications.unshift({id:H.id(),to,text,leadId,at:now()});
 H.newLead=(a)=>({id:H.id(),name:clean(a.name),contact:clean(a.contact,200),source:clean(a.source),created:now(),status:'new',goal:clean(a.goal,1200),programId:H.programs.find(p=>p.id===a.programId)?.id||'',interests:'',parents:'',meeting:'',messages:[],plan:null,lessons:[],weeks:[],reports:[],feedback:[],checks:[],skills:[],requests:[],certificate:null,reason:''});
 H.empty=(name,owner,demo)=>({
   org:{name,id:H.id(),logo:''},demo,teachers:[],leads:[],events:[],offers:[],notifications:[],templates:[],invites:[],read:{},
   staff:[{id:'owner',name:owner,role:'owner'},...(demo?[{id:'admin',name:'Анна Волкова',role:'admin'}]:[])]
 });
 function person(s,id){
    const teacher=s.teachers.find(t=>t.id===id),lead=s.leads.find(l=>l.id===id);
    return s.staff.find(u=>u.id===id&&!u.disabled)||(teacher?{id,name:teacher.name,role:'teacher'}:lead?{id,name:lead.name,role:'student'}:null);
 }
 function family(s,id){
    const byId=new Map(s.leads.map(l=>[l.id,l]));
    const first=x=>{while(byId.get(x)?.previousId)x=byId.get(x).previousId;return x};
    return s.leads.filter(l=>first(l.id)===first(id)).map(l=>l.id);
 }
 function reminders(s){
   const start=H.time(),end=H.time(Date.now()+86400000),seen=new Set(s.notifications.map(n=>n.key));
   const emit=(to,text,id,key)=>{if(!seen.has(key+to)){H.notify(s,to,text,id);s.notifications[0].key=key+to;seen.add(key+to)}};
   for(const l of s.leads){
     if(l.status==='booked'&&l.when>=start&&l.when<=end)for(const to of ['admin',l.id])emit(to,'Интервью · '+l.name+' · '+l.when.replace('T',' '),l.id,l.id+l.when);
     if(l.status!=='learning')continue;
     for(const q of l.lessons){
       const slot=q.date+'T'+String(q.hour).padStart(2,'0')+':00';
       if(!q.done&&!q.reserve&&q.teacherId&&slot>=start&&slot<=end)
         for(const to of [l.id,q.teacherId])emit(to,'Занятие · '+l.name+' · '+slot.replace('T',' '),l.id,q.id+slot);
     }
     for(const c of l.checks)if(['assigned','revise'].includes(c.status)&&c.deadline>=H.today()&&c.deadline<=end.slice(0,10))emit(l.id,'Срок сдачи работы · '+c.deadline,l.id,c.id+c.deadline);
   }
 }
 async function command(s,u,a,env){
    const type=a.type,l=s.leads.find(i=>i.id===a.leadId),before=l?.status;
    assert(!a.leadId||(l&&readable(s,u,l)),'Нет доступа к этому маршруту');
    const result={};let detail='';
    if(type==='read'){
      s.read[u.id]=now();
    } else if(type.startsWith('integration.'))await H.integrationAction(s,u,a,l,env);
    else if(type.startsWith('template.'))Object.assign(result,await H.templatesAction(s,u,a,l));
    else if(type.startsWith('schedule.'))await H.scheduleAction(s,u,a,l);
    else if(type.startsWith('offer.'))await H.offersAction(s,u,a,l);
    else if(type.startsWith('study.'))Object.assign(result,await H.studyAction(s,u,a,l,H.aiEnv(s,env)));
    else if(['chat','goal','plan','offer'].includes(type))await H.interviewAction(s,u,a,l,H.aiEnv(s,env));
    else {
      assert(H.admin(u),'Действие доступно администратору');
      if(type==='new'){
        const next=H.newLead(a);
        if(s.templates.some(t=>t.id===a.programId&&t.state==='published'))next.programId=a.programId;
        assert(next.name.length>1,'Укажите имя ученика');
        if(a.previousId){
          const prev=s.leads.find(i=>i.id===a.previousId);
          assert(prev?.status==='done','Предыдущий маршрут ещё не завершён');
          Object.assign(next,{previousId:prev.id,name:prev.name,contact:prev.contact,skills:structuredClone(prev.skills)});
        }
        s.leads.unshift(next);event(s,u,type,next,next.source);return {id:next.id};
      }else if(type==='org'){
        assert(u.role==='owner'&&clean(a.name),'Настройки доступны владельцу');
        assert(!a.logo||(/^data:image\/(png|webp|jpeg);base64,[a-zA-Z0-9+/=]+$/.test(a.logo)&&a.logo.length<32000),'Загрузите логотип PNG, WebP или JPG');
        s.org.name=clean(a.name);s.org.logo=a.logo||'';
      }else if(type==='staff'){
        assert(u.role==='owner'&&clean(a.name),'Добавлять администраторов может владелец');
        const p={id:H.id(),role:'admin',name:clean(a.name)};s.staff.push(p);result.id=p.id;
      }else if(type==='teacher'){
        const teacher=a.id?s.teachers.find(t=>t.id===a.id):{id:H.id(),since:H.today()};
        const programs=H.programs.filter(p=>a.programs?.includes(p.id)).map(p=>p.id);
        const years=y=>Number.isInteger(y)&&y>=0&&y<=80;
        assert(teacher&&clean(a.name)&&programs.length&&years(a.experience),'Проверьте имя, направления и стаж');
        assert(Array.isArray(a.slots)&&a.slots.length<=168&&a.slots.every(q=>/^[0-6]-([0-9]|1[0-9]|2[0-3])$/.test(q)),'Проверьте график');
        const subjects={};
        for(const k of programs){const y=a.subjects?.[k]??a.experience;assert(years(y)&&y<=a.experience,'Стаж по предмету превышает общий');subjects[k]=y}
        if(a.id)for(const l of s.leads)for(const q of l.lessons){
          if(q.teacherId!==teacher.id||q.done||q.reserve||l.status==='lost')continue;
          assert(programs.includes(l.plan.topics.find(t=>t.id===q.topicId)?.programId)&&a.slots.includes(H.weekday(q.date)+'-'+q.hour),'Сначала перенесите занятие '+q.date+' в '+q.hour+':00');
        }
        Object.assign(teacher,{name:clean(a.name),experience:a.experience,programs,subjects,slots:[...new Set(a.slots)]});
        if(!a.id)s.teachers.push(teacher);
        result.id=teacher.id;
      }else if(type==='invite'||type==='revoke'){
        const p=person(s,a.id);
        assert(p&&p.id!=='admin'&&p.role!=='owner'&&(p.role!=='admin'||u.role==='owner'),'Проверьте роль приглашения');
        s.invites=s.invites.filter(i=>i.id!==p.id&&i.until>Date.now());
        if(type==='invite'){
          const token=hex(crypto.getRandomValues(new Uint8Array(32)));
          s.invites.push({id:p.id,hash:await tokenHash(token),until:Date.now()+86400000});
          result.token=token;
        }else{
          result.revoke=p.role==='student'?family(s,p.id):[p.id];
          s.invites=s.invites.filter(i=>!result.revoke.includes(i.id));
          for(const id of result.revoke)if(s.channels)delete s.channels[id];
        }
        detail=p.name;
      }else{
        const from={booked:['new','booked'],interview:['new','booked','offer'],deal:['offer'],learning:['deal'],lost:['new','booked','interview','offer','deal']};
        assert(l&&Object.hasOwn(from,type)&&from[type].includes(before),'Проверьте текущий статус заявки');
        if(type==='booked'){
          assert(/^\d{4}-\d\d-\d\dT(?:[01]\d|2[0-3]):[0-5]\d$/.test(a.when)&&a.when>=H.time()&&H.validDate(a.when.slice(0,10)),'Укажите будущее время интервью');
          l.when=a.when;detail=a.when;
        }
        if(type==='interview'){
          if(!l.messages.length)l.messages.push({role:'system',text:'Какой результат вы хотите получить и где будете его применять?',at:now()});
          if(before==='offer'){l.lessons=[];l.weeks=[];l.leadTeacher='';l.step=0}
        }
        if(type==='lost'){assert(clean(a.reason),'Укажите причину отказа');detail=l.reason=clean(a.reason,500);l.lessons=[];l.leadTeacher=''}
        if(type==='learning'){
          assert(l.lessons.some(x=>!x.reserve)&&!l.lessons.some(x=>!x.reserve&&!x.teacherId)&&l.leadTeacher,'Закройте свободные часы и назначьте ведущего преподавателя');
          for(const id of new Set(l.lessons.map(q=>q.teacherId).filter(Boolean)))H.notify(s,id,'Новый маршрут · '+l.name,l.id);
        }
        l.status=type;H.notify(s,l.id,H.status[type]+' · '+(l.plan?.name||l.name),l.id);
      }
    }
    if(result.duplicate)return result;
    event(s,u,type,l,detail);
    // Optional UX measurements. Older clients leave the fields absent.
    const entry=s.events.at(-1);
    if ((type==='plan'||type==='offer')&&Number.isSafeInteger(a.manualEdits)&&a.manualEdits>=0&&a.manualEdits<=10000) {
      let count=a.manualEdits;
      if(type==='offer') {
        for(let i=s.events.length-2;i>=0;i--){
          const e=s.events[i];
          if(e.leadId!==l.id)continue;
          if(e.type==='interview')break;
          if(e.type==='plan')count+=e.manualEdits||0;
        }
      }
      entry.manualEdits=count;
    }
    if(type==='study.review'&&Number.isSafeInteger(a.queueMs)&&a.queueMs>=0&&a.queueMs<=3600000)entry.queueMs=a.queueMs;
    if(l&&l.status!==before&&l.status!==type)event(s,u,l.status,l);
    return result;
 }
 H.command=command;
 H.reminders=reminders;
 H.person=person;
 H.family=family;
 H.readable=readable;
})();

async function hodZip(s) {
  const input = new Response(JSON.stringify(s)).body;
  const out = await new Response(input.pipeThrough(new CompressionStream('gzip'))).arrayBuffer();
  H.assert(out.byteLength<1800000,'Лимит объёма организации. Экспортируйте данные и обратитесь к владельцу.');
  return out;
}
async function hodUnzip(buf) {
  return new Response(new Response(new Uint8Array(buf)).body.pipeThrough(new DecompressionStream('gzip'))).json();
}
async function hodView(s,u,env){
  const admin=H.admin(u),student=u.role==='student';
  const leads=s.leads.filter(l=>H.readable(s,u,l)).map(l=>{
    if(admin)return l;
    const {contact,source,reason,previousId,...copy}=l;
    if(student)delete copy.coordination;
    if(!student){
      delete copy.selfLog;delete copy.selfCases;
      delete copy.parents;delete copy.interests;delete copy.messages;delete copy.meeting;
      if(l.leadTeacher!==u.id)copy.checks=l.checks.map(c=>c.teacherId===u.id?c:{...c,attempts:[]});
      copy.coordination=l.coordination?.filter(note=>l.leadTeacher===u.id||note.recipient===u.id);
      copy.feedback=l.feedback.filter(f=>f.teacherId===u.id);
      copy.lessons=l.lessons.map(x=>x.teacherId===u.id?x:{...x,meeting:''});
    }
    copy.reports=l.reports.map(r=>!student&&r.teacherId===u.id?r:({...r,privateNote:undefined}));
    return copy;
  });
  const ids=new Set(leads.map(l=>l.id));
  const teachers=s.teachers.filter(t=>!student||leads.some(l=>l.leadTeacher===t.id||l.lessons.some(q=>q.teacherId===t.id))).map(t=>student?{...t,slots:[]}:t);
  return {
    org:s.org,demo:s.demo,leads,teachers,staff:admin?s.staff:[],
    events:admin?s.events:[],offers:s.offers.filter(o=>ids.has(o.leadId)),
    templates:s.templates.filter(t=>admin||t.state==='published'||t.authorId===u.id),
    notifications:s.notifications.filter(n=>n.to===u.id||admin&&n.to==='admin').map(n=>({...n,read:n.at<=(s.read[u.id]||'')})),
    integrations:await H.integrationView(s,u,env)
  };
}
async function hodApi(request,url,env){
  if(request.method!=='POST'||!sameOrigin(request,url)||request.headers.get('Content-Type')?.split(';')[0]!=='application/json')return json({error:'Доступ закрыт'},403);
  const {payload:a,status}=await readJson(request);
  if(status||!isObject(a)||typeof a.type!=='string'||a.type.length>60)return json({error:'Неверный запрос'},400);
  const db=env.DB;
  try {
    const {assert}=H;
    const account=request.headers.get('oai-authenticated-user-id');
    const browser=await browserSession(request,db)||await createBrowserSession(db);
    const principal=account?'account:'+await tokenHash(account):'browser:'+browser.hash;
    const resultHeaders={'Set-Cookie':browserCookie(browser.token)};
    const memberships=(await db.prepare('SELECT org,user_id FROM hod_member WHERE principal=?').bind(principal).all()).results;
    const list=()=>db.prepare('SELECT m.org,m.user_id,o.rev,o.name FROM hod_member m JOIN hod_org o ON o.id=m.org WHERE principal=?').bind(principal).all();
    let selected=memberships.find(m=>m.org===a.org&&(!a.member||a.member===m.user_id))||memberships[0];
    const isNew=(!selected&&a.type==='open')||a.type==='createOrg'||a.type==='openDemo';
    const joining=a.type==='join'&&typeof a.token==='string'&&a.token.length===64;
    if(isNew){
      const demo=a.type!=='createOrg';
      assert(demo||account,'Для рабочей организации войдите через ChatGPT');
      assert(demo||[a.name,a.owner].every(x=>typeof x==='string'&&x.trim()&&x.length<=100),'Укажите название организации и ваше имя');
      assert(memberships.length<50,'Достигнут лимит организаций');
      const org=demo?H.demo():H.empty(a.name.trim(),a.owner.trim(),false);
      selected={org:org.org.id,user_id:demo?'admin':'owner'};
      await db.batch([
        db.prepare('INSERT INTO hod_org VALUES(?,1,?,?,?)').bind(selected.org,await hodZip(org),new Date().toISOString(),org.org.name),
        db.prepare('INSERT INTO hod_member VALUES(?,?,?)').bind(principal,selected.org,selected.user_id)
      ]);
    }
    if(!selected&&!joining)return json({error:'Сессия истекла. Обновите страницу.'},401,resultHeaders);
    const orgId=joining?a.org:selected.org;
    if(!joining&&!isNew&&a.org&&selected.org!==a.org&&a.type!=='open')return json({error:'Доступ отозван'},403);
    const row=await db.prepare('SELECT rev,body,updated FROM hod_org WHERE id=?').bind(orgId).first();
    assert(row,'Организация не найдена');
    if(a.type==='poll'&&row.rev===a.rev&&Date.now()-Date.parse(row.updated)<60000)return json({same:true},200,resultHeaders);
    const s=await hodUnzip(row.body);
    let rev=row.rev,extra={},grant='',changed=false;
    if(joining){
      const hash=await tokenHash(a.token);
      const invite=s.invites.find(i=>i.hash===hash&&i.until>Date.now());
      assert(invite,'Приглашение уже использовано или истекло. Запросите новую ссылку.');
      s.invites=s.invites.filter(i=>i!==invite);grant=invite.id;
      selected={org:orgId,user_id:grant};changed=true;
    }
    const base=H.person(s,selected.user_id);
    assert(base,'Доступ отозван');
    const sandbox=s.demo&&base.id==='admin';
    const users=sandbox?[...s.staff,...s.teachers.map(t=>H.person(s,t.id)),...s.leads.map(l=>H.person(s,l.id))]:
      base.role==='student'?H.family(s,base.id).map(id=>H.person(s,id)):[base];
    const u=users.find(q=>q.id===a.view)||base;
    if(joining)s.events.push({at:new Date().toISOString(),type:'join',actor:u.name,actorId:u.id,leadId:u.role==='student'?u.id:'',detail:''});
    else if(!['open','openDemo','createOrg','poll'].includes(a.type)){
      // A family opening the invite must not race an interviewer typing in another tab.
      let fresh=a.rev===row.rev;
      if(!fresh && ['chat','plan','goal','offer'].includes(a.type) && Number.isInteger(a.rev) && a.rev>0 && a.rev<row.rev){
        const conflict=await db.prepare("SELECT 1 FROM hod_revision WHERE org=? AND rev>=? AND action NOT IN ('join','read','poll','open','invite') LIMIT 1").bind(orgId,a.rev).first();
        fresh=!conflict;
      }
      if(!fresh||!a.org||a.org!==orgId||a.member!==base.id||a.view!==u.id)return json({error:'Данные изменились в другом окне. Обновите страницу и повторите действие.'},409);
      extra=await H.command(s,u,a,env);
      changed=a.type!=='study.draft'&&!extra.duplicate;
    }
    const count=s.notifications.length;
    if(!joining&&a.type!=='study.draft')H.reminders(s);
    if(changed||count!==s.notifications.length){
      const at=new Date().toISOString();
      const statements=[
        db.prepare('INSERT INTO hod_revision SELECT id,rev,?,?,?,body FROM hod_org WHERE id=? AND rev=?').bind(u.id,a.type,at,orgId,rev),
        db.prepare('UPDATE hod_org SET rev=rev+1, body=?,updated=?,name=? WHERE id=? AND rev=?').bind(await hodZip(s),at,s.org.name,orgId,rev)
      ];
      // A revision's unique key is also the transaction's compare-and-swap guard.
      if(grant||extra.revoke){
        statements[0]=db.prepare('INSERT INTO hod_revision VALUES (?,?,?,?,?,?)').bind(orgId,rev,u.id,a.type,at,new Uint8Array(row.body));
        if(grant)statements.push(db.prepare('INSERT OR IGNORE INTO hod_member VALUES(?,?,?)').bind(principal,orgId,grant));
        if(extra.revoke)for(const id of extra.revoke)statements.push(db.prepare('DELETE FROM hod_member WHERE org=? AND user_id=?').bind(orgId,id));
      }
      const [,updated]=await db.batch(statements);
      if(updated.meta.changes!==1)return json({error:'Изменения уже внесены. Обновите страницу.'},409);
      rev++;
    }
    if(!s.demo)await H.deliver(s,env).catch(()=>console.warn('delivery postponed'));
    const choices=(await list()).results;
    if(a.type==='poll'&&rev===a.rev)return json({same:true},200,resultHeaders);
    const views=await hodView(s,u,env);
    return json({...extra,s:views,rev,user:u,users,member:base.id,sandbox,account:!!account,choices},200,resultHeaders);
  }catch(e){
    if(e.safe)return json({error:e.message},400);
    if(/UNIQUE constraint failed: hod_revision/.test(e.message))return json({error:'Данные обновились. Повторите действие.'},409);
    console.error('hod',a.type,e.name,e.message?.slice(0,160));
    return json({error:'Не удалось выполнить действие. Проверьте соединение и обновите страницу.'},500);
  }
}
