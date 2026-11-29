export const categories = ['Interview','Examination','Online assessment','Application deadline','Personal task','Daily goal'];
export const times = [[1440,'1 day before'],[180,'3 hours before'],[30,'30 minutes before'],[0,'At scheduled time']];
const key = 'focusmate.planner.v1';
let ringtoneContext;
export function read() {
  const raw = localStorage.getItem(key);
  return raw ? JSON.parse(raw) : {items:[], prefs:{active:true,sound:true, offsets:[30,0]}, sent:{}};
}
// All changes, including delivery, use the same origin-wide lock in Chrome.
export async function modify(fn) {
  const work = async () => {
    const data = read();
    if (await fn(data) === false) return;
    localStorage.setItem(key,JSON.stringify(data));
    window.dispatchEvent(new Event('plannerchange'));
  };
  return navigator.locks ? navigator.locks.request(key,work) : work();
}
export function due(item, now, sent) {
  if (item.done) return [];
  return item.offsets.map(minutes => {
    const at = item.at - minutes * 60000;
    return {at, minutes, tag:[item.id,item.at,minutes].join('-')};
  }).filter(slot => !sent[slot.tag] && slot.at >= item.created && slot.at <= now && now-slot.at < 300000);
}
export function permission() {
  return globalThis.Notification?.permission || 'default';
}
export async function unlockRingtone() {
  const AudioContextType = globalThis.AudioContext || globalThis.webkitAudioContext;
  if (!AudioContextType) throw Error('In-app ringtone is unavailable in this browser.');
  if (!ringtoneContext) ringtoneContext = new AudioContextType();
  if (ringtoneContext.state !== 'running') await ringtoneContext.resume();
  if (ringtoneContext.state !== 'running') throw Error('In-app ringtone could not start. Check browser sound settings.');
}
function ringRingtone() {
  if (!ringtoneContext || ringtoneContext.state !== 'running') return;
  const now = ringtoneContext.currentTime;
  const notes = [[0,.32,880],[.46,.78,740],[.92,1.24,880],[1.9,2.22,880],[2.36,2.68,740],[2.82,3.14,880]];
  for (const [start,end,frequency] of notes) {
    const oscillator = ringtoneContext.createOscillator();
    const volume = ringtoneContext.createGain();
    const begins = now + start, ends = now + end;
    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(frequency,begins);
    volume.gain.setValueAtTime(0,begins);
    volume.gain.linearRampToValueAtTime(.3,begins+.025);
    volume.gain.setValueAtTime(.3,ends-.04);
    volume.gain.linearRampToValueAtTime(0,ends);
    oscillator.connect(volume);
    volume.connect(ringtoneContext.destination);
    oscillator.start(begins);
    oscillator.stop(ends+.02);
  }
}
export function worker() {
  if (!globalThis.isSecureContext || !navigator.serviceWorker) throw Error('Open FocusMate over HTTPS or localhost to use notifications.');
  return navigator.serviceWorker.register('./sw.js').then(async reg => {
    if (reg.active) return reg;
    const sw = reg.installing || reg.waiting;
    if (!sw) return navigator.serviceWorker.ready;
    return new Promise((ok,fail) => {
      function updated() {
        if (sw.state === 'activated') { sw.removeEventListener('statechange',updated); ok(reg); }
        if (sw.state === 'redundant') { sw.removeEventListener('statechange',updated); fail(Error('Offline setup failed. Reload and retry.')); }
      }
      sw.addEventListener('statechange',updated); updated();
    });
  });
}
// Shared delivery boundary for a future push-event adapter.
export async function deliver(reg,title,body,tag,sound,details={}) {
  const canOpenLink = details.link && details.expiresAt > Date.now();
  await reg.showNotification(title,{
    body,tag,icon:new URL('./icons/192.png',location.href).href,silent:!sound,
    vibrate:[200,100,200],requireInteraction:true,
    actions:[{action:'complete',title:'Mark done'},...(canOpenLink?[{action:'open-link',title:'Open link'}]:[])],
    data:{itemId:details.itemId,link:canOpenLink?details.link:'',expiresAt:details.expiresAt}
  });
  if (sound) ringRingtone();
}
export async function check(reg) {
  if (permission() !== 'granted') return;
  await modify(async data => {
    if (!data.prefs.active) return false;
    let changed = false;
    for (const item of data.items) for (const slot of due(item,Date.now(),data.sent)) {
      const when = new Date(item.at).toLocaleString([], {month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});
      await deliver(reg,item.title,item.category + ' · ' + when,slot.tag,data.prefs.sound,{
        itemId:item.id,link:item.link,expiresAt:item.at
      });
      data.sent[slot.tag] = Date.now();
      localStorage.setItem(key,JSON.stringify(data));
      changed = true;
    }
    return changed;
  });
}
