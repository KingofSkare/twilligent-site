const el = id=>document.getElementById(id);
const fmt = n=>Number(n||0).toLocaleString('nb-NO');
const date = iso=>new Date(iso+'T12:00:00Z');
const label = iso=>iso.split('-').reverse().join('.');
const weekdays = ['søn','mån','tys','ons','tor','fre','lau'];
function node(tag,text) {
  const n=document.createElement(tag);
  if(text!=null)n.textContent=text;
  return n;
}
function metrics(id,r) {
  const data=[['Sidevisingar',(r.home||0)+(r.game||0)],['Starta rundar',r.starts],['Fullførte rundar',r.finishes],['Delte resultat',r.shared]];
  el(id).replaceChildren(...data.map(([name,value])=>{
    const n=node('div',name);
    n.append(node('strong',fmt(value)));return n;
  }));
}
function render(data){
  const {day,days,total,active,now}=data;
  el('live').textContent=fmt(active)+(active===1?' aktiv sidevising':' aktive sidevisingar');
  metrics('today',days.find(r=>r.day===day)||{});metrics('all',total);
  el('since').textContent=total.since?'Totalt sidan '+label(total.since):'Totalt';
  const week=Array.from({length:7},(_,i)=>{
    const iso=new Date(+date(day)-(6-i)*86400000).toISOString().slice(0,10);
    return days.find(r=>r.day===iso)||{day:iso,home:0,game:0};
  });
  const max=Math.max(1,...week.map(r=>r.home+r.game));
  el('chart').replaceChildren(...week.map(r=>{
    const item=node('div'),bar=node('div');bar.className='bar';
    item.title=label(r.day)+' · Framside '+fmt(r.home)+' · Spelside '+fmt(r.game);
    for(const value of [r.game,r.home]){
      const fill=node('i');fill.style.height=(100*value/max)+'%';bar.append(fill);
    }
    item.append(node('b',fmt(r.home+r.game)),bar,node('div',weekdays[date(r.day).getUTCDay()]));
    return item;
  }));
  document.querySelector('tbody').replaceChildren(...days.slice(0,7).map(r=>{
    const row=node('tr');row.append(node('td',label(r.day)));
    for(const value of [r.home,r.game,r.starts,r.finishes,r.shared])row.append(node('td',fmt(value)));
    return row;
  }));
  el('report').hidden=false;
  el('status').textContent='Oppdatert '+new Date(now).toLocaleTimeString('nb-NO',{timeZone:'Europe/Oslo',hourCycle:'h23',hour:'2-digit',minute:'2-digit',second:'2-digit'})+' · Oppdaterer kvart minutt';
}
let sequence=0;
async function update(){
  const seq=++sequence;
  const key=location.hash.slice(1);
  if(!/^[0-9a-f]{40}$/.test(key)){
    el('report').hidden=true;el('status').textContent='Opne den fullstendige leselenkja for å sjå aktivitet.';return;
  }
  el('reload').disabled=true;
  try{
    const response=await fetch('https://benjamin-rex-topp-10.ingejohan.chatgpt.site/api/activity',{method:'POST',cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',body:JSON.stringify({key}),signal:AbortSignal.timeout(10500)});
    if(seq!==sequence)return;
    if(!response.ok)throw new Error(response.status===403?'Lenkja gir ikkje tilgang.':'Fekk ikkje henta aktivitet.');
    const data=await response.json(); if(seq===sequence)render(data);
  }catch(e){if(seq===sequence)el('status').textContent=e.message;}
  finally{el('reload').disabled=false;}
}
window.addEventListener('hashchange',()=>{el('report').hidden=true;update()});
el('reload').onclick=update;
setInterval(()=>{if(!document.hidden)update()},60000);
update();
