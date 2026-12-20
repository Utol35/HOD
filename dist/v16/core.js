;(function(){
  const H=globalThis.H={
    id:()=>crypto.randomUUID(),
    today:()=>new Date(Date.now()+10800000).toISOString().slice(0,10),
    date:(iso,n=0)=>new Date(Date.parse(String(iso).slice(0,10)) + n*86400000).toISOString().slice(0,10),
    weekday:d=>(new Date(String(d).slice(0,10)).getUTCDay()+6)%7,
    admin:u=>['owner','admin'].includes(u?.role),
    assert:(ok,msg='Действие недоступно')=>{if(!ok)throw Object.assign(new Error(msg),{safe:true})},
    status:{new:'Новая заявка',booked:'Запись на интервью',interview:'Интервью',offer:'Предложение',deal:'Сделка',learning:'Обучение',done:'Завершено',lost:'Отказ'},
    roles:{owner:'Владелец',admin:'Администратор',teacher:'Преподаватель',student:'Ученик'},
    time:(d=Date.now())=>new Date(+new Date(d)+10800000).toISOString().slice(0,16),
    sum:(arr,k)=>arr.reduce((n,x)=>n+(Number(x[k])||0),0)
  };
})();
