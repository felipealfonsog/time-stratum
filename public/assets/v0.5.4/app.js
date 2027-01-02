import {validateNistDiagnostic} from './nist-diagnostic.js';
import {webSources,webMeasure,customEndpoint,customMeasure} from './web-time.js';
import {createWakeController} from './wake.js';
import {measure,clockNow,choose,timeParts,secondPosition,copyrightYear} from './clock.js';
const $=id=>document.getElementById(id);
const defaults={server:document.querySelector('meta[name=static-preview]')?'exact':'nist',fallback:true,interval:'60',zone:'local',format:'24',digits:'3',showDate:true,dateFormat:'long',display:'both',theme:'dark',movement:'tick',numerals:'quarters',markers:'lines',hands:'classic',clockSize:'normal',showSeconds:true,showDiagnostics:true,tickSound:false,volume:'25',keepAwake:true,wakeFullscreen:true,face:'custom',digitalStyle:'mono',customUrl:'',customField:'unixtime_ms',customFormat:'ms'};
const preview=!!document.querySelector('meta[name=static-preview]');
let prefs={...defaults};
try {prefs={...defaults,...JSON.parse(localStorage.getItem('time-stratum-v2')||'{}')};}catch{}
try{if(!localStorage.getItem('time-stratum-0.5-migrated')){prefs.keepAwake=true;prefs.display='both';prefs.showDiagnostics=true;localStorage.setItem('time-stratum-v2',JSON.stringify(prefs));localStorage.setItem('time-stratum-0.5-migrated','1');}}catch{}
const appendWebSources=()=>{const group=document.createElement('optgroup');group.label='Live HTTPS time';for(const [id,s] of Object.entries(webSources))group.append(new Option(s.label,id));group.append(new Option('Custom HTTPS endpoint','custom'));$('server').append(group);};
if(preview){
  $('server').replaceChildren();
  const nistOption=new Option('NIST · time.nist.gov (PHP required)','nist');nistOption.disabled=true;$('server').append(nistOption);
  appendWebSources();
  const unavailable=document.createElement('optgroup');unavailable.label='Direct NTP sources · PHP required';
  for(const label of ['Canada · NRC','Germany · PTB','United Kingdom · NPL','Switzerland · METAS','Japan · NICT','Brazil · NTP.br','Chile · NTP Pool','Australia · NTP Pool','New Zealand · NTP Pool','New Zealand · MSL (NZ networks only)','Global NTP Pool','South Africa · NTP Pool','Europe · NTP Pool','Asia · NTP Pool','Google · leap smear']){
    const option=new Option(label+' (PHP)','');option.disabled=true;unavailable.append(option);
  }
  $('server').append(unavailable);
  if(!Object.hasOwn(webSources,prefs.server)&&prefs.server!=='custom')prefs.server=defaults.server;
  $('source-help').hidden=false;
  $('source-help').textContent='Web edition: live HTTPS reference; independent NIST NTP diagnostic from GitHub Actions is shown separately. Direct live NTP requires PHP.';
  $('fallback-label').textContent='Allow alternate HTTPS provider';
  $('provider-credit').hidden=false;
  $('nist-source-help').hidden=false;
  $('nist-diagnostic').hidden=false;
  $('stratum').previousElementSibling.textContent='Reported upstream stratum';
  $('age').previousElementSibling.textContent='Reported reference age';
  $('interval').querySelector('option[value="30"]').disabled=true;
  if(prefs.interval==='30')prefs.interval='60';
}
if(prefs.server==='custom'){try{customEndpoint(prefs.customUrl);}catch{prefs.server=defaults.server;}}
if(typeof Intl.supportedValuesOf==='function'){
  for(const zone of Intl.supportedValuesOf('timeZone')){
    if([...$('zone').options].some(o=>o.value===zone))continue;
    const option=document.createElement('option');option.value=zone;option.textContent=zone.replaceAll('_',' ');$('zone').append(option);
  }
}
for(const key of Object.keys(defaults).filter(k=>$(k).tagName==='SELECT'&&k!=='server')) if(![...$(key).options].some(o=>o.value===prefs[key])) prefs[key]=defaults[key];
let reference=null, syncing=false, generation=0, lastSync=null, lastFrame=performance.now(), lastWall=Date.now(), parts, partKey='', formatter, dateKey='';
const canvas=$('dial'), dialFrame=$('dial-frame'), ctx=canvas.getContext('2d');
let colors={}, timer=null, audio=null, lastTick=null, immersive=false;
const fullscreenActive=()=>Boolean(document.fullscreenElement)||immersive;
const standalone=()=>window.matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
const nativeAvailable=()=>Boolean(document.fullscreenEnabled&&document.documentElement.requestFullscreen);
let previousScroll=null;
let installPrompt=null;
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installPrompt=e;$('install-app').hidden=false;});
$('install-app').onclick=async()=>{if(!installPrompt)return;const prompt=installPrompt;installPrompt=null;$('install-app').hidden=true;try{await prompt.prompt();}catch{}};
window.addEventListener('appinstalled',()=>{$('installed-status').hidden=false;$('install-app').hidden=true;});
$('installed-status').hidden=!standalone();
function installHint(){
  const hint=$('presentation-hint');
  hint.hidden=standalone()||Boolean(document.fullscreenElement)||nativeAvailable()&&!immersive;
  hint.textContent=immersive?'Immersive view · install the web app to remove browser bars.':'On iPhone: open in Safari, Share → Add to Home Screen → Open as Web App.';
}
let wakeRetry=null,wakeAttempts=0;
const wakeDesired=()=>fullscreenActive()?prefs.wakeFullscreen:prefs.keepAwake;
const wake=createWakeController({
  request:navigator.wakeLock?()=>navigator.wakeLock.request('screen'):null,
  desired:wakeDesired,
  visible:()=>document.visibilityState==='visible',
  onState:state=>{
    const el=$('wake-status');el.dataset.state=state;
    clearTimeout(wakeRetry);wakeRetry=null;
    if(state==='active'||state==='off')wakeAttempts=0;
    if(['denied','released'].includes(state)&&wakeDesired()&&!document.hidden&&wakeAttempts<4){const delay=[600,1500,3000,6000][wakeAttempts++];wakeRetry=setTimeout(()=>void wake.sync(),delay);}
    el.textContent={off:'',requesting:'Requesting screen wake lock…',active:'Screen stays awake',released:'Screen wake lock released — tap to retry',denied:wakeAttempts<4?'Activating screen wake lock…':'Screen wake lock not granted by system — tap to retry',unsupported:'Screen wake lock unsupported by this browser'}[state];
    el.hidden=state==='off';
    el.disabled=!['released','denied'].includes(state);
  }
});
function screenWake(reset=false){if(reset){wakeAttempts=0;clearTimeout(wakeRetry);wakeRetry=null;}return wake.sync();}
function updateFullscreen(){
  const active=fullscreenActive();
  if(active&&previousScroll===null)previousScroll=window.scrollY;
  document.documentElement.dataset.clockMode=active?'fullscreen':'normal';
  if(active)window.scrollTo(0,0);
  else if(previousScroll!==null){window.scrollTo(0,previousScroll);previousScroll=null;}
  installHint();
  $('fullscreen').textContent=fullscreenActive()?'Exit full screen':'Full screen';
  $('fullscreen').setAttribute('aria-pressed',String(fullscreenActive()));
  void screenWake();
}
async function toggleFullscreen(){
  if(fullscreenActive()){
    immersive=false;
    if(document.fullscreenElement){try{await document.exitFullscreen();}catch{}}
    updateFullscreen();return;
  }
  // iPhone browsers may not implement element fullscreen. In that case an
  // immersive viewport layout works without pretending browser chrome is hidden.
  if(nativeAvailable()&&!standalone()){
    try{await document.documentElement.requestFullscreen();}catch{immersive=true;}
  }else immersive=true;
  updateFullscreen();
}

function enableAudio(){
  if(!prefs.tickSound)return;
  try{audio??=new (window.AudioContext||window.webkitAudioContext)();void audio.resume().catch(()=>{});}catch{}
}
function tick(epoch){
  const sec=Math.floor(epoch/1000);
  if(lastTick===sec)return;
  const previous=lastTick;lastTick=sec;
  if(previous===null||!prefs.tickSound||!audio||audio.state!=='running'||document.hidden)return;
  const t=audio.currentTime, oscillator=audio.createOscillator(), gain=audio.createGain();
  oscillator.type='triangle';oscillator.frequency.setValueAtTime(sec%2?1500:1100,t);
  gain.gain.setValueAtTime(Math.max(.0001,Number(prefs.volume)/100*.12),t);
  gain.gain.exponentialRampToValueAtTime(.0001,t+.035);oscillator.connect(gain);gain.connect(audio.destination);oscillator.start(t);oscillator.stop(t+.04);
}
function setSyncTimer(){
  clearInterval(timer);const interval=Number(prefs.interval);
  if(interval>0)timer=setInterval(()=>void sync(),Math.max(preview?60:0,interval)*1000);
}
function apply(){
  document.documentElement.dataset.theme=prefs.theme;
  const css=getComputedStyle(document.documentElement);
  colors=Object.fromEntries(['dial','hand','accent','line'].map(k=>[k,css.getPropertyValue('--'+k).trim()]));
  dialFrame.hidden=prefs.display==='digital'; $('digital').hidden=prefs.display==='analog';
  dialFrame.dataset.size=prefs.clockSize;$('digital').dataset.style=prefs.digitalStyle;$('date').hidden=!prefs.showDate;document.querySelector('.telemetry').hidden=!prefs.showDiagnostics;
  $('zone-label').textContent=prefs.zone==='local'?(Intl.DateTimeFormat().resolvedOptions().timeZone||'Local'):prefs.zone;
  const options=prefs.dateFormat==='long'?{weekday:'long',year:'numeric',month:'long',day:'numeric'}:{year:'numeric',month:'2-digit',day:'2-digit'};
  if(prefs.zone!=='local')options.timeZone=prefs.zone;
  formatter=new Intl.DateTimeFormat(prefs.dateFormat==='iso'?'en-CA':'en-GB',options);partKey='';dateKey='';setSyncTimer();
}
function draw(p,ms){
  if(dialFrame.hidden)return;
  const size=dialFrame.clientWidth, px=Math.round(size*Math.min(devicePixelRatio||1,3));
  if(px>0&&canvas.width!==px){canvas.width=canvas.height=px;}
  const r=canvas.width/2;
  ctx.setTransform(r/220,0,0,r/220,r,r);ctx.clearRect(-220,-220,440,440);
  const face=prefs.face;
  const markers=({railway:'lines',minimal:'hours',pilot:'lines',diver:'dots',roman:'lines'})[face]||prefs.markers;
  const numbers=({railway:'none',minimal:'none',pilot:'arabic',diver:'quarters',roman:'roman'})[face]||prefs.numerals;
  const hands=({railway:'bold',minimal:'thin',pilot:'bold',diver:'bold',roman:'thin'})[face]||prefs.hands;
  if(face!=='minimal'){ctx.strokeStyle=colors.line;ctx.lineWidth=face==='diver'?5:1;ctx.beginPath();ctx.arc(0,0,208,0,Math.PI*2);ctx.stroke();}
  for(let i=0;i<60;i++){
    if(markers==='none'||(markers==='hours'&&i%5!==0))continue;
    ctx.save();ctx.rotate(i*Math.PI/30);ctx.strokeStyle=i%5===0?colors.dial:colors.line;ctx.lineWidth=i%5===0?(face==='railway'?9:face==='pilot'?5:3):face==='railway'?2.5:1.5;
    ctx.beginPath();if(markers==='dots'){ctx.fillStyle=i%5===0?colors.dial:colors.line;ctx.arc(0,-191,i%5===0?(face==='diver'?8:4):2,0,Math.PI*2);ctx.fill();}else{ctx.moveTo(0,-198);ctx.lineTo(0,i%5===0?(face==='railway'?-165:-179):-190);ctx.stroke();}ctx.restore();
  }
  ctx.font=face==='roman'?'21px Georgia, serif':face==='pilot'?'bold 24px system-ui':'17px system-ui'; ctx.fillStyle=colors.dial;ctx.textAlign='center';ctx.textBaseline='middle';
  const numerals=numbers==='none'?[]:numbers==='quarters'?[12,3,6,9]:Array.from({length:12},(_,i)=>i+1);
  const romans=['I','II','III','IV','V','VI','VII','VIII','IX','X','XI','XII'];
  for(const n of numerals){const a=n*Math.PI/6;ctx.fillText(numbers==='roman'?romans[n-1]:String(n),160*Math.sin(a),-160*Math.cos(a));}
  function hand(angle,length,width,color,tail=0){ctx.save();ctx.rotate(angle);ctx.strokeStyle=color;ctx.lineWidth=width;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(0,tail);ctx.lineTo(0,-length);ctx.stroke();ctx.restore();}
  const s=secondPosition(p.second,ms,prefs.movement);
  const widths=hands==='thin'?[4,2,1.5]:hands==='bold'?[12,8,3]:[8,5,2];
  hand((p.hour%12+p.minute/60+s/3600)*Math.PI/6,108,widths[0],colors.hand);
  hand((p.minute+s/60)*Math.PI/30,155,widths[1],colors.dial);
  if(prefs.showSeconds)hand(s*Math.PI/30,184,widths[2],colors.accent,25);
  ctx.beginPath();ctx.arc(0,0,6,0,Math.PI*2);ctx.fillStyle=colors.accent;ctx.fill();
}
const msText=n=>Number.isFinite(n)?n.toFixed(1)+' ms':'—';
function diagnostics(mono){
  const r=reference, elapsed=r?mono-r.mono:0;
  const valid=r&&elapsed>=0&&r.sampleAgeMs+elapsed<=3600000;
  if(r&&!valid){reference=null;return diagnostics(mono);}
  const state=r?(r.state==='holdover'||elapsed>Math.max(90000,Number(prefs.interval)*1500)?'holdover':'synchronized'):'local';
  $('status').dataset.state=state;$('status').textContent=state==='synchronized'?(r.timescale.includes('HTTPS')?(r.uncertaintyKnown===false?'HTTPS TIME':'HTTPS REFERENCE'):'NTP SYNCHRONIZED'):state==='holdover'?'HOLDOVER':'LOCAL CLOCK';
  $('source').textContent=r?r.host+' · '+r.timescale:'Device clock';
  $('uncertainty').textContent=r&&r.uncertaintyKnown!==false?'± '+msText(r.uncertainty+elapsed*.0001):'—';
  $('stratum').textContent=r&&Number.isInteger(r.stratum)?String(r.stratum):'—';
  $('ntp-rtt').textContent=r?msText(r.ntpRttMs):'—';
  $('http-rtt').textContent=r?msText(r.httpDelay)+' / '+msText(r.jitter):'—';
  $('offset').textContent=r?msText(clockNow(r,mono)-Date.now()):'—';
  $('age').textContent=r&&r.ageKnown!==false?Math.floor((r.sampleAgeMs+elapsed)/1000)+' s':'—';
  $('last-sync').textContent=lastSync?new Date(lastSync).toISOString().replace('T',' ').replace('Z',' UTC'):'—';
}
let diagAt=0,copyrightMinute=null;
function frame(mono){
  const wall=Date.now();
  if(Math.abs((wall-lastWall)-(mono-lastFrame))>1500){reference=null;partKey='';void sync();}
  lastWall=wall;lastFrame=mono;
  if(reference && reference.sampleAgeMs+mono-reference.mono>3600000){reference=null;$('notice').textContent='Reference expired. Showing device time.';}
  const epoch=reference?clockNow(reference,mono):wall, integer=Math.floor(epoch), ms=((integer%1000)+1000)%1000;
  const minute=Math.floor(epoch/60000);
  if(minute!==copyrightMinute){$('copyright-year').textContent=copyrightYear(epoch);copyrightMinute=minute;}
  const key=Math.floor(epoch/1000)+'|'+prefs.zone+'|'+prefs.format;
  if(key!==partKey){parts=timeParts(epoch,prefs.zone,prefs.format);partKey=key;$('hms').textContent=parts.hms;$('period').textContent=parts.period;}
  const n=Number(prefs.digits);$('fraction').textContent=n?'.'+String(ms).padStart(3,'0').slice(0,n):'';
  const date=prefs.dateFormat==='iso'?(()=>{const a=Object.fromEntries(formatter.formatToParts(new Date(epoch)).map(x=>[x.type,x.value]));return a.year+'-'+a.month+'-'+a.day;})():formatter.format(new Date(epoch));if(date!==dateKey){$('date').textContent=date;dateKey=date;}
  tick(epoch);draw(parts,ms);if(mono-diagAt>300){diagnostics(mono);diagAt=mono;}requestAnimationFrame(frame);
}
async function timedFetch(url,options,timeout){
  const controller=new AbortController(), timer=setTimeout(()=>controller.abort(),timeout);
  try{return await fetch(url,{...options,signal:controller.signal})}finally{clearTimeout(timer)}
}
async function sync(){
  if(syncing)return;
  syncing=true;const run=++generation;$('sync').disabled=true;$('notice').textContent='Measuring time reference and network delay…';
  const selection=prefs.server, fallback=prefs.fallback, web=preview||Object.hasOwn(webSources,selection)||selection==='custom';
  const samples=[];
  try{
    if(preview||Object.hasOwn(webSources,selection)||selection==='custom'){
      const ids=[selection,...(fallback?['exact','timeapi','analogue','utctime'].filter(id=>id!==selection).slice(0,2):[])];
      for(const id of ids){
        for(let i=0;i<2;i++){
          const start=performance.now();
          try{
            const response=await timedFetch(id==='custom'?customEndpoint(prefs.customUrl):webSources[id].url,{cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',redirect:id==='custom'?'error':'follow'},6000);
            if(!response.ok)break;
            const data=await response.json(),end=performance.now();
            samples.push(id==='custom'?customMeasure(data,start,end,prefs):webMeasure(id,data,start,end));
          }catch{break;}
        }
        if(samples.length)break;
      }
    }else for(let i=0;i<3;i++){
      const start=performance.now();
      let response;try{response=await timedFetch('api/time.php?source='+encodeURIComponent(selection)+'&fallback='+(fallback?'1':'0'),{cache:'no-store'},12000);}catch{break;}
      if(!response.ok)break;
      const data=await response.json(),end=performance.now();
      try{samples.push(measure(data,start,end));}catch{}
    }
    if(run!==generation)return;
    const next=choose(samples);reference=next;lastSync=clockNow(next);
    $('notice').textContent=(next.state==='holdover'?'Using the last valid upstream sample. ':'Reference acquired. ')+(next.source!==selection?'Fallback source active. ':'')+(web?'HTTPS, not direct NTP. '+(next.uncertaintyKnown===false?'Provider uncertainty unknown.':'Uncertainty is estimated.'):'Uncertainty is an estimate, not a precision guarantee.');
  }catch{
    if(run===generation){
      if(reference)reference={...reference,state:'holdover'};
      $('notice').textContent=reference?'Sync unavailable; retaining the previous reference temporarily.':(web?'HTTPS time unavailable. Showing unsynchronized device time.':'NTP unavailable. Showing unsynchronized device time.');
    }
  }finally{syncing=false;$('sync').disabled=false;if(run!==generation)void sync();}
}
function updateCustom(){$('customUrl').setCustomValidity('');const custom=$('server').value==='custom';$('custom-fields').hidden=!custom;$('customUrl').required=custom;$('customField').required=custom&&$('customFormat').value!=='stratum';}
$('server').addEventListener('change',updateCustom);$('customFormat').addEventListener('change',updateCustom);
function settingsFields(){for(const k of Object.keys(defaults)){const el=$(k);if(el.type==='checkbox')el.checked=Boolean(prefs[k]);else el.value=prefs[k];}updateCustom();}
$('settings-open').onclick=()=>{settingsFields();$('settings').returnValue='cancel';$('settings').showModal();};
$('settings').addEventListener('close',()=>{
  if($('settings').returnValue!=='save')return;
  const before=JSON.stringify([prefs.server,prefs.fallback,prefs.customUrl,prefs.customField,prefs.customFormat]);
  for(const k of Object.keys(defaults)){const el=$(k);prefs[k]=el.type==='checkbox'?el.checked:el.value;}
  try{localStorage.setItem('time-stratum-v2',JSON.stringify(prefs));}catch{}
  apply();enableAudio();void screenWake(true);if(before!==JSON.stringify([prefs.server,prefs.fallback,prefs.customUrl,prefs.customField,prefs.customFormat])){reference=null;generation++;void sync();}
});
$('sync').onclick=()=>void sync();
$('fullscreen').onclick=()=>void toggleFullscreen();
$('wake-status').onclick=()=>void screenWake(true);
document.addEventListener('pointerdown',()=>{if(wakeDesired()&&$('wake-status').dataset.state!=='active')void screenWake(true);},{passive:true});
document.addEventListener('click',()=>{if(wakeDesired()&&$('wake-status').dataset.state!=='active')void screenWake();},{passive:true});
const clockPanel=document.querySelector('.clock-panel');
for(const event of ['gesturestart','gesturechange','gestureend'])clockPanel.addEventListener(event,e=>e.preventDefault(),{passive:false});
clockPanel.addEventListener('touchmove',e=>{if(e.touches.length>1)e.preventDefault();},{passive:false});
clockPanel.addEventListener('dblclick',e=>e.preventDefault());
document.addEventListener('fullscreenchange',updateFullscreen);
window.addEventListener('pageshow',()=>void screenWake(true));
window.addEventListener('focus',()=>void screenWake(true));
window.addEventListener('keydown',e=>{if(e.key==='Escape'&&immersive){immersive=false;updateFullscreen();}});
document.addEventListener('visibilitychange',()=>{void screenWake(true);if(!document.hidden)void sync();});
window.addEventListener('online',()=>void sync());
async function loadSources(){try{
  const r=await fetch('api/sources.php',{cache:'no-store'});if(!r.ok)throw Error();
  const sources=await r.json();$('server').replaceChildren();
  for(const [id,s] of Object.entries(sources)){const el=document.createElement('option');el.value=id;el.textContent=s.label+' · '+s.host;$('server').append(el);}
  appendWebSources();
  if(!Object.hasOwn(sources,prefs.server)&&!Object.hasOwn(webSources,prefs.server)&&prefs.server!=='custom')prefs.server='nist';
}catch{appendWebSources();}}
$('reset').onclick=()=>{for(const [k,v] of Object.entries(defaults)){const el=$(k);if(el.type==='checkbox')el.checked=Boolean(v);else el.value=v;}updateCustom();};
$('settings-form').addEventListener('submit',e=>{if(e.submitter?.value==='save'&&$('server').value==='custom'){try{customEndpoint($('customUrl').value);if($('customFormat').value!=='stratum'&&!/^[a-zA-Z0-9_-]+(?:\.[a-zA-Z0-9_-]+)*$/.test($('customField').value))throw Error('Invalid field');}catch{e.preventDefault();$('customUrl').setCustomValidity('Enter a valid HTTPS endpoint and timestamp field');$('customUrl').reportValidity();return;}}if(e.submitter?.value==='save'&&$('tickSound').checked){try{audio??=new (window.AudioContext||window.webkitAudioContext)();void audio.resume().catch(()=>{});}catch{}}});
$('customUrl').addEventListener('input',()=>{$('customUrl').setCustomValidity('');});$('customField').addEventListener('input',()=>{$('customUrl').setCustomValidity('');});$('customFormat').addEventListener('change',()=>{$('customUrl').setCustomValidity('');});
apply();updateFullscreen();requestAnimationFrame(frame);
async function loadNistDiagnostic(){
  const status=$('nist-diagnostic-status');
  try{
    const response=await timedFetch('nist-diagnostic.json',{cache:'no-store'},8000);
    if(!response.ok)throw Error('Unavailable');
    const sample=validateNistDiagnostic(await response.json());
    $('nist-stratum').textContent=String(sample.stratum);
    $('nist-rtt').textContent=msText(sample.rttMs);
    $('nist-uncertainty').textContent='± '+msText(sample.uncertaintyMs);
    $('nist-offset').textContent=msText(sample.offsetMs);
    $('nist-queried').textContent=new Date(sample.sampleUtcMs).toISOString().replace('T',' ').replace('Z',' UTC');
    const now=reference?clockNow(reference):Date.now();
    const age=now-sample.sampleUtcMs;
    status.textContent=(age>8*3600000?'Stale snapshot · ':'')+'NIST responded to GitHub Actions'+(age>=0?' · about '+Math.floor(age/60000)+' min ago':' · timestamp is ahead of this clock')+'. Not a live NIST clock.';
  }catch{
    for(const id of ['nist-stratum','nist-rtt','nist-uncertainty','nist-offset','nist-queried'])$(id).textContent='—';
    status.textContent='No published NIST measurement available. The clock above uses its own source.';
  }
}
if(preview){void sync();void loadNistDiagnostic();setInterval(()=>void loadNistDiagnostic(),300000);$('sync').addEventListener('click',()=>void loadNistDiagnostic());}
else loadSources().finally(()=>void sync());
if('serviceWorker'in navigator)navigator.serviceWorker.register('sw.js',{updateViaCache:'none'}).catch(()=>{});
