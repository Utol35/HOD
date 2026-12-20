;(()=>{
 function route(){const [,page,id]=location.hash.slice(1).split('/');U.go(page||'home',id||'',true)}
 async function start(){
   try{
    const [cmd,org,token]=location.hash.substring(1).split('/');
    if(cmd==='join'){history.replaceState({},'','/');await U.send({type:'join',org,token},{render:false})}
    else await U.send({type:'open',...JSON.parse(localStorage.getItem('hodSpace')||'{}'),view:sessionStorage.getItem('hodView')||''},{render:false});
    route();setInterval(()=>{ if(U.user.role==='student'||Date.now()-(U.lastPoll||0)>23000){U.lastPoll=Date.now();U.poll()} },3500);window.addEventListener('popstate',route);
   }catch(e){
    console.error(e);
    U.$('#root').innerHTML=`<section class="glass startup"><h2>ХОД</h2><p>${U.esc(e.message)}</p><a href="/" class="btn primary">Открыть обзор</a></section>`;
   }
 }
 start();
})();
