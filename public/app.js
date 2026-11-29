import {React,ReactDOM} from './vendor/react.js';
import {categories,times,read,modify,permission,worker,check,deliver,unlockRingtone} from './planner.js';
const h=React.createElement, {useState,useEffect,useRef}=React;
const paths={
 grid:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
 gear:'M5 6h16 M3 18h16 M9 3v6 M15 15v6',
 bell:'M4 17h16l-2-3V9a6 6 0 0 0-12 0v5z M10 20a2 2 0 0 0 4 0',
 plus:'M12 5v14 M5 12h14',calendar:'M3 5h18v16H3z M3 10h18 M7 3v4 M17 3v4',
 tick:'m5 12 5 5 9-10',clock:'M12 3a9 9 0 1 0 .01 0 M12 7v6l4 2',
 left:'m14 6-6 6 6 6',right:'m9 6 6 6-6 6',close:'m6 6 12 12 M18 6 6 18',
 case:'M3 7h18v13H3z M8 7V4h8v3 M3 12q9 6 18 0',book:'M3 4h7l2 2 2-2h7v15h-7l-2 2-2-2H3z M12 6v15',
 code:'m8 7-5 5 5 5 M16 7l5 5-5 5 M14 5l-4 14',flag:'M5 21V3q4-2 8 1t7-1v10q-4 3-8 0t-7 0',
 task:'M4 4h16v16H4z m4 8 3 3 5-6',goal:'M12 3a9 9 0 1 0 .01 0 M12 7a5 5 0 1 0 .01 0 M12 12h.1',
};
const symbols=['case','book','code','flag','task','goal'];
function icon(name){return h('svg',{width:19,height:19,viewBox:'0 0 24 24',fill:'none',stroke:'currentColor',strokeWidth:1.65,strokeLinecap:'round',strokeLinejoin:'round','aria-hidden':true},h('path',{d:paths[name]}))}
function btn(label,fn,cls='',symbol='',props={}){return h('button',{type:'button',onClick:fn,className:cls,...props},symbol&&icon(symbol),label)}
const fmt=(v,opts)=>new Date(v).toLocaleDateString(undefined,opts);
const dayKey=d=>new Date(d).toDateString();
function localValue(at){const d=new Date(at);return new Date(at-d.getTimezoneOffset()*60000).toISOString().slice(0,16)}
function Editor({item,save,remove,close}){
 const ref=useRef(null),[offsets,set]=useState(item.offsets);
 useEffect(()=>{const el=ref.current;el.showModal();return ()=>el.close()},[]);
 return h('dialog',{ref,onCancel:close},h('form',{onSubmit:e=>{
  e.preventDefault();const f=new FormData(e.currentTarget),title=f.get('title').trim(),at=new Date(f.get('at')).getTime();
  const rawLink=f.get('link').trim();let link='';
  if(rawLink){try{const parsed=new URL(rawLink);if(!['http:','https:'].includes(parsed.protocol))throw Error();link=parsed.href}catch{e.currentTarget.querySelector('output').textContent='Enter a valid http or https link.';return}}
  if(!title||!offsets.length||!Number.isFinite(at)||at<=Date.now()){e.currentTarget.querySelector('output').textContent='Enter a title, choose a future time and select at least one alert.';return}
  save({...item,title,at,category:f.get('category'),offsets,link});
 }},h('div',{className:'spread'},h('h2',null,item.id?'Edit reminder':'New reminder'),btn('',close,'square','close',{'aria-label':'Close editor'})),
 h('label',null,'Title',h('input',{name:'title',required:true,maxLength:120,autoFocus:true,defaultValue:item.title,placeholder:'e.g. TCS NQT examination'})),
 h('label',null,'Category',h('select',{name:'category',defaultValue:item.category},categories.map(c=>h('option',{key:c},c)))),
 h('label',null,'Date and time',h('input',{name:'at',type:'datetime-local',required:true,defaultValue:localValue(item.at)})),
 h('label',null,'Important link (optional)',h('input',{name:'link',type:'url',maxLength:2000,defaultValue:item.link||'',placeholder:'https://example.com/apply'}),h('small',null,'Available until this reminder’s date and time.')),
 h('fieldset',null,h('legend',null,'Notify me'),times.map(([m,label])=>h('label',{key:m,className:'choice'},h('input',{type:'checkbox',checked:offsets.includes(m),onChange:()=>set(offsets.includes(m)?offsets.filter(v=>v!==m):[...offsets,m])}),label))),
 h('output',{role:'alert'}),h('footer',null,item.id&&btn('Delete reminder',()=>remove(item.id),'danger'),h('button',{className:'primary'},'Save reminder'))));
}
function App(){
 const [data,setData]=useState(read),[page,setPage]=useState('Dashboard'),[perm,setPerm]=useState(permission),[msg,say]=useState(''),[edit,setEdit]=useState(null),[filter,setFilter]=useState('Upcoming'),[week,setWeek]=useState(0),[day,setDay]=useState(''),[clock,tick]=useState(Date.now);
 const registration=useRef(null);
 const report=e=>say(e.message||String(e));
 function prepareRingtone(){
  try{return unlockRingtone().then(()=>true,e=>{report(e);return false})}
  catch(e){report(e);return Promise.resolve(false)}
 }
 useEffect(()=>{
  function sync(){try{setData(read());setPerm(permission())}catch(e){report(e)}}
  async function poll(){sync();tick(Date.now());try{if(registration.current)await check(registration.current)}catch(e){report(e)}}
  const wake=()=>{if(!document.hidden)poll()};
  function complete(id){modify(s=>{const item=s.items.find(x=>x.id===id);if(!item)return false;item.done=true}).catch(report)}
  const jump=e=>{if(e.data?.type==='dashboard'){setPage('Dashboard');setDay('');setFilter('Upcoming')}else if(e.data?.type==='complete'&&e.data.itemId)complete(e.data.itemId)};
  const completeId=new URLSearchParams(location.search).get('complete');
  if(completeId){complete(completeId);const url=new URL(location.href);url.searchParams.delete('complete');history.replaceState(null,'',url.pathname+url.search+url.hash)}
  try{worker().then(r=>{registration.current=r;poll()}).catch(report)}catch(e){report(e)}
  const timer=setInterval(poll,15000);
  window.addEventListener('plannerchange',sync);window.addEventListener('storage',sync);window.addEventListener('focus',poll);
  document.addEventListener('visibilitychange',wake);navigator.serviceWorker?.addEventListener('message',jump);
  return ()=>{clearInterval(timer);window.removeEventListener('plannerchange',sync);window.removeEventListener('storage',sync);window.removeEventListener('focus',poll);document.removeEventListener('visibilitychange',wake);navigator.serviceWorker?.removeEventListener('message',jump)};
 },[]);
 const prefs=data.prefs, items=data.items;
 const setPref=(k,v)=>modify(s=>{s.prefs[k]=v}).catch(report);
 const status=({granted:'Enabled',denied:'Blocked',default:'Not enabled'})[perm];
 async function enable(){
  try{
   if(!globalThis.isSecureContext||!('Notification' in window))throw Error('Notifications require a supported browser on HTTPS or localhost.');
   if(permission()==='denied')throw Error('Open Chrome site settings and change Notifications to Allow.');
   const soundReady=prepareRingtone();
   const permissionRequest=permission()==='granted'?Promise.resolve('granted'):Notification.requestPermission();
   const [ringtoneReady,p]=await Promise.all([soundReady,permissionRequest]);setPerm(p);
   if(p==='granted'){await setPref('active',true);say(ringtoneReady?'Notifications enabled. Scheduled alerts will ring while FocusMate is open.':'Notifications enabled. In-app ringtone could not start; device notification sound remains available.')}
   else say(p==='denied'?'Permission blocked. Change Notifications to Allow in Chrome site settings.':'Permission was dismissed. You can enable notifications later.');
  }catch(e){report(e)}
 }
 async function test(){try{
  if(permission()!=='granted')throw Error('Enable notifications before sending a test.');
  if(!prefs.active)throw Error('Turn on reminder delivery in Settings first.');
  const ringtoneReady=await prepareRingtone();
  await deliver(await worker(),'FocusMate test','Your reminders will appear here.','focusmate-test',prefs.sound);
  say(ringtoneReady&&prefs.sound?'Test notification sent; the ringtone should play while FocusMate is open.':'Test notification sent to your device.');
 }catch(e){report(e)}}
 function create(category=categories[0]){setEdit({title:'',category,at:Date.now()+3600000,offsets:[...prefs.offsets],link:''})}
 async function save(item){try{await modify(s=>{if(item.id){const i=s.items.findIndex(x=>x.id===item.id);if(i<0)throw Error('This reminder was removed in another tab.');s.items[i]={...s.items[i],...item}}else s.items.push({...item,id:crypto.randomUUID(),created:Date.now(),done:false})});setEdit(null);say('Reminder saved.')}catch(e){report(e)}}
 async function remove(id){try{await modify(s=>{s.items=s.items.filter(x=>x.id!==id);for(const tag of Object.keys(s.sent))if(tag.startsWith(id+'-'))delete s.sent[tag]});setEdit(null);say('Reminder deleted.')}catch(e){report(e)}}
 const today=new Date(clock), monday=new Date(today);monday.setDate(today.getDate()-(today.getDay()+6)%7+7*week);
 const days=Array.from({length:7},(_,i)=>{const d=new Date(monday);d.setDate(d.getDate()+i);return d});
 const sorted=items.slice().sort((a,b)=>a.at-b.at),pending=sorted.filter(x=>!x.done),next=pending.find(x=>x.at>=clock);
 const shown=sorted.filter(x=>(filter==='Completed'?x.done:!x.done)&&(!day||dayKey(x.at)===day));
 function controls(){return h('div',{className:'actions'},btn('Enable Notifications',enable,'primary','bell'),btn('Test notification',test,'outline'))}
 function panel(cls,...children){return h('section',{className:'panel '+cls},...children)}
 const notifications=panel('notify',h('div',{className:'spread'},h('span',{className:'iconbox'},icon('bell')),h('span',{className:'pill'},status)),h('h2',null,'Notifications'),h('p',null,'Get an alert when a reminder is due.'),controls());
 const agenda=panel('agenda',h('div',{className:'spread'},h('h2',null,'My agenda'),day&&btn('Clear date',()=>setDay(''),'link')),h('div',{className:'tabs'},['Upcoming','Completed'].map(t=>btn(t+'  '+(t==='Completed'?items.length-pending.length:pending.length),()=>setFilter(t),filter===t?'selected':'','',{key:t}))),
 day&&h('p',null,day),shown.length?shown.map(x=>h('div',{className:'row',key:x.id},btn('',()=>modify(s=>{const v=s.items.find(i=>i.id===x.id);if(v)v.done=!v.done}).catch(report),'round',x.done?'tick':'',{'aria-label':x.done?'Reopen '+x.title:'Complete '+x.title}),h('div',{className:'item'},h('button',{className:'itemtitle',onClick:()=>setEdit(x)},h('strong',null,x.title),h('small',null,x.category+' · '+new Date(x.at).toLocaleString())),x.link&&(x.at>clock?h('a',{className:'application-link',href:x.link,target:'_blank',rel:'noopener noreferrer'},'Open important link'):h('small',{className:'expired-link'},'Important link expired')),),!x.done&&x.at<clock&&h(React.Fragment,null,h('small',null,'Overdue'),btn('Delete',()=>remove(x.id),'danger','',{'aria-label':'Delete overdue reminder '+x.title})))):h('div',{className:'empty'},h('span',{className:'emptyicon'},icon('calendar')),h('strong',null,day?'No reminders for this day':filter==='Completed'?'No completed reminders yet':'Your agenda is clear'),h('p',null,filter==='Completed'?'Check off a reminder to see it here.':'Add a reminder to start planning.')));
 const calendar=panel('calendar',h('div',{className:'spread'},h('h2',null,'Week view'),h('div',null,btn('',()=>{setWeek(week-1);setDay('')},'square','left',{'aria-label':'Previous week'}),btn('',()=>{setWeek(week+1);setDay('')},'square','right',{'aria-label':'Next week'}))),h('p',null,fmt(monday,{month:'long',year:'numeric'})),h('div',{className:'week'},days.map(d=>btn(h(React.Fragment,null,h('small',null,fmt(d,{weekday:'narrow'})),h('b',null,d.getDate()),h('i',{className:items.some(x=>dayKey(x.at)===dayKey(d))?'has':''})),()=>setDay(day===dayKey(d)?'':dayKey(d)),day===dayKey(d)?'picked':dayKey(d)===dayKey(today)?'today':'','',{key:+d,'aria-label':dayKey(d),'aria-pressed':day===dayKey(d)}))));
 const quick=panel('quick',h('h2',null,'Quick add'),h('div',{className:'tiles'},categories.map((c,i)=>btn(c,()=>create(c),'tile t'+i,symbols[i],{key:c}))));
 const settings=panel('settings',h('h2',null,'Reminder preferences'),h('label',{className:'switch'},'Deliver scheduled reminders',h('input',{type:'checkbox',checked:prefs.active,onChange:e=>setPref('active',e.target.checked)})),h('label',{className:'switch'},'Allow notification sound',h('input',{type:'checkbox',checked:prefs.sound,onChange:e=>setPref('sound',e.target.checked)})),h('p',null,'Your device controls ringtone volume, notification settings, and Do Not Disturb.'),h('fieldset',null,h('legend',null,'Default alerts for new reminders'),times.map(([m,label])=>h('label',{key:m,className:'choice'},h('input',{type:'checkbox',checked:prefs.offsets.includes(m),onChange:()=>{const a=prefs.offsets.includes(m)?prefs.offsets.filter(n=>n!==m):[...prefs.offsets,m];if(a.length)setPref('offsets',a);else say('Keep at least one default alert.')}}),label))));
 return h(React.Fragment,null,h('header',null,h('div',{className:'bar'},h('a',{className:'brand',href:'./'},h('img',{src:'./icons/192.png',alt:''}),'FocusMate'),h('nav',null,['Dashboard','Settings'].map((p,i)=>btn(p,()=>setPage(p),page===p?'current':'',i?'gear':'grid',{key:p}))))),
 h('div',{className:'wrap'},h('div',{className:'spread heading'},h('div',null,h('p',{className:'date'},icon('calendar'),fmt(today,{weekday:'long',month:'long',day:'numeric'})),h('h1',null,page==='Dashboard'?'My dashboard':'Settings')),page==='Dashboard'&&btn('New reminder',()=>create(),'primary','plus')),
 page==='Dashboard'?h(React.Fragment,null,h('section',{className:'hero'},h('div',{className:'orbit','aria-hidden':true},h('i'),h('i'),h('i')),h('div',{className:'herotext'},h('span',{className:'eyebrow'},icon('clock'),'UP NEXT'),h('h2',null,next?next.title:'A clear schedule.'),h('p',null,next?next.category+' · '+new Date(next.at).toLocaleString():'Your next scheduled reminder will appear here.'))),h('div',{className:'columns'},h('div',null,agenda,quick),h('aside',null,calendar,notifications))):h('div',{className:'columns'},settings,h('aside',null,notifications)),
 h('p',{className:'note'},icon('clock'),'Keep FocusMate open for timed alerts. Closing the browser or suspending the app can prevent delivery.')),
 msg&&h('div',{role:'status',className:'toast'},msg,btn('',()=>say(''),'square','close',{'aria-label':'Dismiss message'})),
 edit&&h(Editor,{item:edit,save,remove,close:()=>setEdit(null)}));
}
ReactDOM.createRoot(document.querySelector('#root')).render(h(App));
