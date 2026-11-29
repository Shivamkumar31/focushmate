import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {due,times,check,unlockRingtone,deliver} from '../public/planner.js';
const at=Date.UTC(2026,11,5,12), item={id:'one',at,created:at-2*86400000,offsets:times.map(t=>t[0])};
for(const [minutes,label] of times)test(label,()=>{
 const now=at-minutes*60000;
 assert.equal(due(item,now-1,{}).length,0);
 const [slot]=due(item,now,{});
 assert.equal(slot.minutes,minutes);
 assert.equal(due(item,now+1000,{[slot.tag]:now}).length,0);
 assert.equal(due(item,now+300000,{}).length,0);
});
test('ignore completed reminders and pre-creation offsets',()=>{
 assert.deepEqual(due({...item,done:true},at,{}),[]);
 assert.deepEqual(due({...item,created:at-60000},at-30*60000,{}),[]);
});
test('delivery persists only after success and respects permission, pause and sound',async()=>{
 const entry={...item,title:'Interview',category:'Interview',created:Date.now()-86400000,at:Date.now()-1000};
 let raw=JSON.stringify({items:[entry],sent:{},prefs:{active:true,sound:false}});
 globalThis.localStorage={getItem:()=>raw,setItem:(k,v)=>{raw=v}};
 globalThis.window=new EventTarget();
 globalThis.location=new URL('https://example.test/planner/');
 Object.defineProperty(globalThis,'navigator',{configurable:true,value:{}});
 globalThis.Notification={permission:'denied'};
 let calls=0;
 const reg={showNotification:async(title,opts)=>{assert.equal(title,'Interview');assert.equal(opts.silent,true);calls++}};
 await check(reg);assert.equal(calls,0);
 Notification.permission='granted';
 const changePause=v=>{const d=JSON.parse(raw);d.prefs.active=v;raw=JSON.stringify(d)};
 changePause(false);await check(reg);assert.equal(calls,0);
 changePause(true);
 await assert.rejects(check({showNotification:async()=>{throw Error('retry')}}));
 assert.deepEqual(JSON.parse(raw).sent,{});
 await check(reg);await check(reg);assert.equal(calls,1);
});
test('notification click focuses existing planner or opens its scoped URL',async()=>{
 const url='https://example.test/planner/',listeners={},log=[];
 const tab={url,focus:async()=>log.push('focus'),postMessage:m=>log.push(m.type)};
 let tabs=[tab];
 const self={registration:{scope:url},clients:{matchAll:async()=>tabs,openWindow:async u=>log.push(u)},addEventListener:(k,f)=>listeners[k]=f};
 vm.runInNewContext(readFileSync(new URL('../public/sw.js',import.meta.url),'utf8'),{self});
 const click=()=>new Promise((resolve,reject)=>listeners.notificationclick({notification:{close:()=>{}},waitUntil:p=>p.then(resolve,reject)}));
 await click();tabs=[];await click();assert.deepEqual(log,['focus','dashboard',url]);
});
test('notification delivery plays a short in-app ringtone after a user gesture',async()=>{
 const previous=globalThis.AudioContext,tones=[];
 class FakeAudioContext {
  state='running';currentTime=12;destination={};
  async resume(){this.state='running'}
  createOscillator(){const oscillator={frequency:{setValueAtTime:(...args)=>tones.push(['frequency',...args])},connect(){},start(){},stop:()=>tones.push(['stop'])};return oscillator}
  createGain(){return {gain:{setValueAtTime(){},linearRampToValueAtTime(){},},connect(){}}}
 }
 globalThis.AudioContext=FakeAudioContext;
 try{
  await unlockRingtone();
  await deliver({showNotification:async()=>{}},'Silent test','Body','silent-test',false);
  assert.equal(tones.length,0);
  await deliver({showNotification:async()=>{}},'Test','Body','test',true);
  assert.equal(tones.filter(x=>x[0]==='frequency').length,6);
  assert.equal(tones.filter(x=>x[0]==='stop').length,6);
 }finally{
  if(previous===undefined)delete globalThis.AudioContext;else globalThis.AudioContext=previous;
 }
});
