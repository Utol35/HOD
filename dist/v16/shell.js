;(()=>{
const paths={
 plus:'M12 5v14M5 12h14',x:'m6 6 12 12M6 18 18 6',check:'m5 12 4 4L19 6',search:'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0Zm-2 5.5 5 5',
 calendar:'M7 3v4m10-4v4M3 10h18M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2M8 14h.1m4 0h.1m4 0h.1M8 17.5h.1m4 0h.1',
 clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM12 7v5l3 2',
 user:'M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM4 21v-1a6 5 0 0 1 6-5h4q6 0 6 6',
 users:'M14 8a3.7 3.7 0 1 1-7.4 0 3.7 3.7 0 1 1 7.4 0ZM2.8 20v-1q0-4 5-4h4.5q5 0 5 4v1m0-15q5 3 0 6m1.5 4q3 1 3 5',
 book:'M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 1v14',
 chevron:'m9 6 6 6-6 6',edit:'m15 5 4 4M4 16 17 3q1-1 2 0l2 2q1 1 0 2L8 20l-5 1Z',trash:'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15m-8 4v7m4-7v7',
 grip:'M9 6h.1M9 12h.1M9 18h.1M15 6h.1M15 12h.1M15 18h.1',
 send:'M21 3 3 10l8 3 3 8ZМ11 13 21 3'.replace('М','M'),
 star:'m12 3 2.7 5.7 6.3 1-4.5 4.5 1 6.3-5.5-3-5.5 3 1-6.3L3 9.7l6.3-1Z',
 chart:'M4 4v16h17M8 16v-5m5 5V5m5 11V8',
 home:'M4 3h5q1 0 1 1v5q0 1-1 1H4q-1 0-1-1V4q0-1 1-1Zm11 0h5q1 0 1 1v5q0 1-1 1h-5q-1 0-1-1V4q0-1 1-1ZM4 14h5q1 0 1 1v5q0 1-1 1H4q-1 0-1-1v-5q0-1 1-1Zm11 0h5q1 0 1 1v5q0 1-1 1h-5q-1 0-1-1v-5q0-1 1-1Z',
 bell:'M6 9a6 6 0 1 1 12 0c0 6 3 6 3 8H3c0-2 3-2 3-8Zm4 11q2 2 4 0',file:'M5 3h9l5 5v13H5ZM14 3v6h5M9 13h6m-6 4h4',
 video:'M5 6h9q2 0 2 2v8q0 2-2 2H5q-2 0-2-2V8q0-2 2-2Zm11 4 5-3v10l-5-3',menu:'M4 6h16M4 12h16M4 18h16',
 settings:'M10 3h4l.8 2.6 2.5 1.3 2.5-.5 2 3.4-1.9 2.2v1.2l1.3 2.2-2 3.2-2.8-.6-2 1.2L14 22h-4l-.7-2.8-2-1.2-2.8.5-2-3.2L4 13v-2L2.3 9l2-3.2 2.7.6 2.2-1ZM15.3 12a3.3 3.3 0 1 1-6.6 0 3.3 3.3 0 1 1 6.6 0Z',
 copy:'M9 9h12v12H9zM15 6V3H3v12h3',shield:'m12 2 8 4v6q0 6-8 10-8-4-8-10V6Z',award:'M18 9a6 6 0 1 1-12 0 6 6 0 1 1 12 0ZM8 14l-1 8 5-3 5 3-1-8',
 sparkles:'m10 4 2 6 6 2-6 2-2 6-2-6-6-2 6-2Zm9-2v5m-2.5-2.5h5M19 17v4m-2-2h4',
 refresh:'M20 9a8.5 8.5 0 0 0-15-3L3 9m0-5v5h5m-4 6a8.5 8.5 0 0 0 15 3l2-3m0 5v-5h-5',more:'M5 12h.1m6.9 0h.1m6.9 0h.1',
 filter:'M4 8h7m4 0h5M4 16h3m4 0h9M11 6v4m-4 4v4',eye:'M2 12q10-16 20 0-10 16-20 0ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z',
 mail:'M3 5h18v14H3Zm0 1 9 7 9-7',download:'M12 3v13m-5-5 5 5 5-5M4 17v4h16v-4',
 info:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM12 11v5m0-9v.2',
 inbox:'M3 13l3-9h12l3 9v6q0 1-1 1H4q-1 0-1-1ZM3 13h5l2 3h4l2-3h5',
 cap:'M2 9l10-5 10 5-10 5Zm4 2v6q6 4 12 0v-6m4-2v7',
 trend:'m3 17 6-6 4 4 8-9M14 6h7v7',target:'M21 12a9 9 0 1 1-9-9M17 12a5 5 0 1 1-5-5m0 5 9-9m-4 0v4h4',
 layers:'m2 7 10-5 10 5-10 5Zm0 5 10 5 10-5M2 17l10 5 10-5',
};
const $=s=>document.querySelector(s),modal=$('#mainModal');
function icon(n,size=18){return `<svg width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="${n==='grip'||n==='more'?3.4:1.8}" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[n]||paths.info}"/></svg>`}
const esc=v=>String(v??'').replace(/[&<>"']/g,k=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[k]));
const fmt=d=>d?new Date(String(d).slice(0,10)+'T12:00:00').toLocaleDateString('ru',{day:'numeric',month:'short'}).replace('.',''):'';
const avatar=(name='ХОД',size=40)=>`<span aria-hidden="true" class="avatar av${[...name].reduce((n,x)=>n+x.charCodeAt(0),0)%6}" style="--size:${size}px">${esc(name.trim().split(/\s+/).slice(0,2).map(s=>s[0]).join('').toUpperCase())}</span>`;
let timer,waiting=false;
const edits=new Map();
function countEdit(e){
 if(!e.isTrusted||U.page!=='interview'||!H.admin(U.user))return;
 const input=e.target.dataset.ivField||'';
 const op=e.target.closest('[data-iv]')?.dataset.iv;
 const manual=e.type==='change'? /^(weekly|start|end|curve|preferred|manual[0-9]+)$/.test(input)&&e.target.validity?.valid :
   e.type==='drop'?e.target.closest('[data-iv-block]'):
   ['slot','clear','add','remove','update','repairApply','restore','break','unbreak','include','choice','extend','calculate'].includes(op);
 if(manual)edits.set(U.id,1+(edits.get(U.id)||0));
}
for(const kind of ['change','click','drop'])document.addEventListener(kind,countEdit,true);
const toast=(text)=>{const e=$('#toast');(modal.open?modal:document.body).append(e);e.textContent=text;e.classList.add('on');clearTimeout(timer);timer=setTimeout(()=>e.classList.remove('on'),3700)};
const U=globalThis.U={$,esc,icon,fmt,avatar,toast,page:'home',id:'',
 lead:id=>U.s?.leads.find(l=>l.id===id),programs:()=>[...H.programs,...U.s.templates.filter(t=>t.state==='published')],
 close:()=>{modal.close();$('#modalBody').innerHTML=''},
 modal(title,body,wide=false){$('#modalName').textContent=title;const panel=$('#modalBody');panel.innerHTML=body;modal.classList.toggle('wide',!!wide);if(!modal.open)modal.showModal();modal.scrollTop=0;return panel},
 async call(a){
  const res=await fetch('/api/hod',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({org:U.s?.org.id,view:U.user?.id,rev:U.rev,member:U.member,...a})});
  const data=await res.json();if(!res.ok)throw Object.assign(new Error(data.error||'Сервис временно недоступен'),{status:res.status});return data;
 },
 apply(data){for(const k of ['s','user','users','rev','sandbox','account','choices','member'])U[k]=data[k];
  localStorage.setItem('hodSpace',JSON.stringify({org:U.s.org.id,member:U.member}));
  sessionStorage.setItem('hodView',U.user.id);
 },
 async send(a,{render=true}={}){
   if(waiting){toast('Сохранение ещё не завершено');throw new Error('busy')}
   waiting=true;document.body.classList.add('saving');
   const track=U.page==='interview'&&['plan','offer'].includes(a.type);
   const count=track?edits.get(a.leadId)||0:0;
   const q=U.queueSample;
   const sample=a.type==='study.review'&&q&&q.user===U.user.id&&q.lead===a.leadId&&q.check===a.checkId&&q.at===a.attemptAt;
   try{
     const data=await U.call({...a,...(track?{manualEdits:count}:{}),...(sample?{queueMs:q.ms}:{})});
     if(track){
       const rest=(edits.get(a.leadId)||0)-count;
       if(rest>0)edits.set(a.leadId,rest);else edits.delete(a.leadId);
     }
     if(sample)U.queueSample=null;
     U.apply(data);if(render)U.render();return data
   }
   catch(err){toast(err.message);if(err.status===409){U.apply(await U.call({type:'open'}));if(U.page!=='interview')U.render()}throw err}
   finally{waiting=false;document.body.classList.remove('saving')}
 },
 async poll(){
  if(waiting||document.hidden||!U.user||modal.open||(U.page==='interview'&&U.user.role!=='student')||!['interview','home','lead','study','notifications'].includes(U.page)||document.activeElement.matches('input,textarea,select,[contenteditable]'))return;
  const page=U.page,rev=U.rev,space=U.s.org.id,user=U.user.id;try{const data=await U.call({type:'poll'});if(!data.same&&page===U.page&&rev===U.rev&&space===U.s.org.id&&user===U.user.id&&!waiting&&!modal.open&&!document.activeElement.matches('input,textarea,select')){U.apply(data);U.render()}}catch{}
 },
 go(page,id='',replace=false){
   U.close();U.page=page;U.id=id||'';document.body.classList.remove('nav-open');
   history[replace?'replaceState':'pushState']({},'',`/#/${page}${id?'/'+encodeURIComponent(id):''}`);
   U.render();window.scrollTo(0,0);
 },
};
$('#dismiss').innerHTML=icon('x');$('#dismiss').onclick=U.close;
modal.addEventListener('click',e=>{if(e.target===modal){let r=modal.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)U.close()}});
})();
