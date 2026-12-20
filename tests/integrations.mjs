import assert from 'node:assert/strict';
import {database} from '../scripts/db-dev.mjs';
import '../dist/v16/core.js';
import '../worker/integrations16.js';

// Use the same SQLite statements as the Worker. All provider traffic is mocked.
const DB = database();
await DB.prepare("INSERT INTO hod_member VALUES('account:test','org','owner')").run();
const {H} = globalThis;
const env = {DB,HOD_ORG_ID:'org',ZOOM_ACCOUNT_ID:'account',ZOOM_CLIENT_ID:'client',ZOOM_CLIENT_SECRET:'zoom-secret',
  ZOOM_HOST_ID:'host',TELEMOST_OAUTH_TOKEN:'telemost-secret',OPENAI_API_KEY:'ai-secret',
  TELEGRAM_BOT_TOKEN:'tg-secret',RESEND_API_KEY:'mail-secret',HOD_MAIL_FROM:'teacher@example.test',
  HOD_RECIPIENTS_JSON:JSON.stringify({owner:{email:'person@example.test',telegram:'456789012'}})};
const owner = {id:'owner',role:'owner'};
const teacher = {id:'teacher',role:'teacher'};
const student = {id:'lead',role:'student'};
const s = {org:{id:'org'},demo:false,notifications:[]};
const l = {id:'lead',when:'2040-01-02T09:00',lessons:[{id:'one',teacherId:'teacher',date:'2040-01-03',hour:12}]};
H.notify = (s,to,text,leadId) => s.notifications.push({id:H.id(),at:new Date().toISOString(),to,text,leadId});
const post = (u,a) => H.integrationAction(s,u,a,l,env);
const request = (provider,lessonId='',url='')=>({type:'integration.meeting',lessonId,provider,url});
const calls = [];
let mock = () => {throw Error('No network')};
const realFetch = globalThis.fetch;
globalThis.fetch = async (url,options)=>{calls.push({url,options});return mock(url,options);};

try {
  // Validate role gates, personal destinations and organization binding.
  const toggle = key=>({type:'integration.toggle',key,on:true});
  await assert.rejects(post(teacher,toggle('ai')));
  await assert.rejects(H.integrationAction({...s,demo:true},owner,toggle('ai'),l,env));
  await assert.rejects(H.integrationAction({...s,org:{id:'other'}},owner,toggle('ai'),l,env));
  assert.deepEqual(H.aiEnv(s,env),{});
  for (const key of Object.keys(H.integrations(env))) await post(owner,toggle(key));
  for (const key of ['telegram','email']) {
    const action = {type:'integration.personal',key,on:true};
    await assert.rejects(post(teacher,action));
    await post(owner,action);
  }
  const view = JSON.stringify(await H.integrationView(s,owner,env));
  for (const secret of ['-secret','person@example.test','456789012']) assert.ok(!view.includes(secret));
  assert.equal((await H.integrationView(s,student,env)).mine.email.label,'');
  assert.equal((await H.integrationView({...s,demo:true},owner,env)).zoom,false);
  assert.deepEqual(H.aiEnv({...s,org:{id:'other'}},env),{});

  // Only manual participant links are permitted without credentials.
  const zoom = 'https://us02web.zoom.us/j/123?pwd=pass';
  const telemost = 'https://telemost.yandex.ru/j/12345';
  for (const url of ['javascript:alert(1)','https://zoom.us.evil.test/j/123','http://zoom.us/j/123',
    'https://bad@example.test','https://zoom.us/s/123?zak=admin','https://zoom.us/j/1?zak=admin',
    'https://user@telemost.yandex.ru/j/111','https://zoom.us/redirect?url=javascript:1'])
    assert.equal(H.meetingURL(url),'');
  await assert.rejects(post(student,request('manual','one',zoom)));
  await assert.rejects(post(teacher,request('manual','',zoom)));
  await assert.rejects(post({...teacher,id:'other'},request('manual','one',zoom)));
  await assert.rejects(post(owner,request('zoom','missing')));
  await post(teacher,request('manual','one',zoom));
  assert.equal(l.lessons[0].meeting,zoom);
  assert.equal(calls.length,0);
  l.lessons[0].meeting='';

  // Atomic claim across concurrent requests and replay after a failed organization save.
  mock = async (url,options)=>{
    if (url === 'https://zoom.us/oauth/token') return Response.json({access_token:'bearer'});
    if (url === 'https://api.zoom.us/v2/users/host/meetings') {
      assert.equal(JSON.parse(options.body).start_time,'2040-01-02T06:00:00.000Z');
      return Response.json({join_url:zoom,start_url:'never-expose-me'});
    }
    throw Error();
  };
  await Promise.allSettled([post(owner,request('zoom')),post(owner,request('zoom'))]);
  assert.equal(l.meeting,zoom);
  assert.equal(calls.length,2);
  delete l.meeting;
  await post(owner,request('zoom'));
  assert.equal(calls.length,2);
  assert.equal(l.meeting,zoom);
  mock = () => Response.json({join_url:telemost});
  await post(teacher,request('telemost','one'));
  assert.equal(l.lessons[0].meeting,telemost);
  assert.equal(calls.length,3);
  l.lessons[0].hour++;
  l.lessons[0].meeting='';
  mock = () => {throw Error('timeout')};
  await assert.rejects(post(owner,request('telemost','one')));
  await assert.rejects(post(owner,request('telemost','one')));
  assert.equal(calls.length,4);
  await post(owner,request('manual','one',telemost));

  // Preserve safe fallbacks and minimize input to the optional model.
  assert.equal(await H.ai({},'test',{}),'');
  assert.equal(await H.ai(H.aiEnv(s,env),'test',{}),'');
  mock = () => Response.json({status:'completed',output:[{type:'message',content:[{type:'output_text',text:'Готово'}]}]});
  assert.equal(await H.ai(H.aiEnv(s,env),'test',{email:'private@example.test',goal:'Цель, телефон +7 987 555 00 11'}),'Готово');
  assert.ok(!calls.at(-1).options.body.includes('private@'));
  assert.ok(!calls.at(-1).options.body.includes('987'));
  assert.equal(JSON.parse(calls.at(-1).options.body).store,false);

  // A burst of POST requests does not duplicate fanout. Telegram's ambiguous
  // timeouts do not replay. Email retries retain the same idempotency key.
  calls.length=0;
  s.notifications=[];
  H.notify(s,'admin','Уточните время встречи','lead');
  mock = url => {
    if (url.includes('telegram.org')) throw Error('timeout');
    return Response.json({error:'later'},{status:503});
  };
  await H.deliver({...s,demo:true},env);
  await H.deliver({...s,org:{id:'other'}},env);
  assert.equal(calls.length,0);
  await Promise.all([H.deliver(s,env),H.deliver(s,env)]);
  assert.equal(calls.length,2);
  let history = (await H.integrationView(s,owner,env)).history;
  assert.equal(history.find(x=>x.key==='telegram').state,'unknown');
  assert.equal(history.find(x=>x.key==='email').state,'retry');
  const originalKey = calls.find(x=>x.url.includes('resend.com')).options.headers['Idempotency-Key'];
  await DB.prepare("UPDATE hod_delivery SET updated=0 WHERE state='retry'").run();
  mock = () => Response.json({id:'accepted'});
  await H.deliver(s,env);
  await H.deliver(s,env);
  assert.equal(calls.length,3);
  assert.equal(calls.at(-1).options.headers['Idempotency-Key'],originalKey);
  history = (await H.integrationView(s,owner,env)).history;
  assert.equal(history.find(x=>x.key==='email').state,'sent');
  assert.equal(history.find(x=>x.key==='email').attempts,2);
  await post(owner,{type:'integration.personal',key:'email',on:false});
  H.notify(s,'admin','Новое уведомление','lead');
  mock = () => Response.json({ok:true});
  await H.deliver(s,env);
  assert.equal(calls.length,4);
  assert.ok(calls.at(-1).url.includes('telegram.org'));
  await DB.prepare('DELETE FROM hod_member').run();
  H.notify(s,'admin','После отзыва доступа','lead');
  await H.deliver(s,env);
  assert.equal(calls.length,4);
  console.log('Integrations OK · SQLite, mocked HTTP, permissions, meeting recovery, delivery retries and deduplication');
} finally {
  globalThis.fetch=realFetch;
  DB.close();
}
