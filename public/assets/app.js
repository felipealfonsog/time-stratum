import {measure,clockNow,choose,timeParts} from './clock.js';
const $=id=>document.getElementById(id);
const defaults={server:'nist',fallback:true,zone:'local',format:'24',digits:'3',display:'both',theme:'dark',sweep:true};
let prefs={...defaults};
try {prefs={...defaults,...JSON.parse(localStorage.getItem('time-stratum')||'{}')};}catch{}
for(const key of ['zone','format','digits','display','theme']) if(![...$(key).options].some(o=>o.value===prefs[key])) prefs[key]=defaults[key];
let reference=null, syncing=false, generation=0, lastSync=null, lastFrame=performance.now(), lastWall=Date.now(), parts, partKey='', formatter, dateKey='';
const canvas=$('dial'), ctx=canvas.getContext('2d');
let colors={};
function apply(){
  document.documentElement.dataset.theme=prefs.theme;
  const css=getComputedStyle(document.documentElement);
  colors=Object.fromEntries(['dial','hand','accent','line'].map(k=>[k,css.getPropertyValue('--'+k).trim()]));
  canvas.hidden=prefs.display==='digital'; $('digital').hidden=prefs.display==='analog';
  $('zone-label').textContent=prefs.zone==='local'?(Intl.DateTimeFormat().resolvedOptions().timeZone||'Local'):prefs.zone;
  const options={weekday:'long',year:'numeric',month:'long',day:'numeric'};
  if(prefs.zone!=='local')options.timeZone=prefs.zone;
  formatter=new Intl.DateTimeFormat('en-GB',options);partKey='';dateKey='';
}
function draw(p,ms){
  if(canvas.hidden)return;
  const size=canvas.clientWidth, px=Math.round(size*Math.min(devicePixelRatio||1,3));
  if(px>0&&canvas.width!==px){canvas.width=canvas.height=px;}
  const r=canvas.width/2;
  ctx.setTransform(r/220,0,0,r/220,r,r);ctx.clearRect(-220,-220,440,440);
  ctx.strokeStyle=colors.line;ctx.lineWidth=1;ctx.beginPath();ctx.arc(0,0,208,0,Math.PI*2);ctx.stroke();
  for(let i=0;i<60;i++){
    ctx.save();ctx.rotate(i*Math.PI/30);ctx.strokeStyle=i%5===0?colors.dial:colors.line;ctx.lineWidth=i%5===0?3:1.5;
    ctx.beginPath();ctx.moveTo(0,-198);ctx.lineTo(0,i%5===0?-179:-190);ctx.stroke();ctx.restore();
  }
  ctx.font='17px system-ui'; ctx.fillStyle=colors.dial;ctx.textAlign='center';ctx.textBaseline='middle';
  for(const n of [12,3,6,9]){const a=n*Math.PI/6;ctx.fillText(String(n),160*Math.sin(a),-160*Math.cos(a));}
  function hand(angle,length,width,color,tail=0){ctx.save();ctx.rotate(angle);ctx.strokeStyle=color;ctx.lineWidth=width;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(0,tail);ctx.lineTo(0,-length);ctx.stroke();ctx.restore();}
  const s=p.second+(prefs.sweep?ms/1000:0);
  hand((p.hour%12+p.minute/60+s/3600)*Math.PI/6,108,8,colors.hand);
  hand((p.minute+s/60)*Math.PI/30,155,5,colors.dial);
  hand(s*Math.PI/30,184,2,colors.accent,25);
  ctx.beginPath();ctx.arc(0,0,6,0,Math.PI*2);ctx.fillStyle=colors.accent;ctx.fill();
}
const msText=n=>Number.isFinite(n)?n.toFixed(1)+' ms':'—';
function diagnostics(mono){
  const r=reference, elapsed=r?mono-r.mono:0;
  const valid=r&&elapsed>=0&&r.sampleAgeMs+elapsed<=3600000;
  if(r&&!valid){reference=null;return diagnostics(mono);}
  const state=r?(r.state==='holdover'||elapsed>90000?'holdover':'synchronized'):'local';
  $('status').dataset.state=state;$('status').textContent=state==='synchronized'?'NTP SYNCHRONIZED':state==='holdover'?'HOLDOVER':'LOCAL CLOCK';
  $('source').textContent=r?r.host+' · '+r.timescale:'Device clock';
  $('uncertainty').textContent=r?'± '+msText(r.uncertainty+elapsed*.0001):'—';
  $('stratum').textContent=r?String(r.stratum):'—';$('ntp-rtt').textContent=r?msText(r.ntpRttMs):'—';
  $('http-rtt').textContent=r?msText(r.httpDelay)+' / '+msText(r.jitter):'—';
  $('offset').textContent=r?msText(clockNow(r,mono)-Date.now()):'—';
  $('age').textContent=r?Math.floor((r.sampleAgeMs+elapsed)/1000)+' s':'—';
  $('last-sync').textContent=lastSync?new Date(lastSync).toISOString().replace('T',' ').replace('Z',' UTC'):'—';
}
let diagAt=0;
function frame(mono){
  const wall=Date.now();
  if(Math.abs((wall-lastWall)-(mono-lastFrame))>1500){reference=null;partKey='';void sync();}
  lastWall=wall;lastFrame=mono;
  if(reference && reference.sampleAgeMs+mono-reference.mono>3600000){reference=null;$('notice').textContent='Reference expired. Showing device time.';}
  const epoch=reference?clockNow(reference,mono):wall, integer=Math.floor(epoch), ms=((integer%1000)+1000)%1000;
  const key=Math.floor(epoch/1000)+'|'+prefs.zone+'|'+prefs.format;
  if(key!==partKey){parts=timeParts(epoch,prefs.zone,prefs.format);partKey=key;$('hms').textContent=parts.hms;$('period').textContent=parts.period;}
  const n=Number(prefs.digits);$('fraction').textContent=n?'.'+String(ms).padStart(3,'0').slice(0,n):'';
  const date=formatter.format(new Date(epoch));if(date!==dateKey){$('date').textContent=date;dateKey=date;}
  draw(parts,ms);if(mono-diagAt>300){diagnostics(mono);diagAt=mono;}requestAnimationFrame(frame);
}
async function sync(){
  if(syncing)return;
  syncing=true;const run=++generation;$('sync').disabled=true;$('notice').textContent='Measuring time reference and network delay…';
  const selection=prefs.server, fallback=prefs.fallback;
  const samples=[];
  try{
    for(let i=0;i<3;i++){
      const start=performance.now();
      let response;try{response=await fetch('api/time.php?source='+encodeURIComponent(selection)+'&fallback='+(fallback?'1':'0'),{cache:'no-store',signal:AbortSignal.timeout(12000)});}catch{break;}
      if(!response.ok)break;
      const data=await response.json(),end=performance.now();
      try{samples.push(measure(data,start,end));}catch{}
    }
    if(run!==generation)return;
    const next=choose(samples);reference=next;lastSync=clockNow(next);
    $('notice').textContent=(next.state==='holdover'?'Using the last valid upstream sample. ':'Reference acquired. ')+(next.source!==selection?'Fallback source active. ':'')+'Uncertainty is an estimate, not a precision guarantee.';
  }catch{
    if(run===generation){
      if(reference)reference={...reference,state:'holdover'};
      $('notice').textContent=reference?'Sync unavailable; retaining the previous reference temporarily.':'NTP unavailable. Showing unsynchronized device time.';
    }
  }finally{syncing=false;$('sync').disabled=false;if(run!==generation)void sync();}
}
function settingsFields(){for(const k of Object.keys(defaults)){const el=$(k);if(el.type==='checkbox')el.checked=Boolean(prefs[k]);else el.value=prefs[k];}}
$('settings-open').onclick=()=>{settingsFields();$('settings').returnValue='cancel';$('settings').showModal();};
$('settings').addEventListener('close',()=>{
  if($('settings').returnValue!=='save')return;
  const before=prefs.server+'|'+prefs.fallback;
  for(const k of Object.keys(defaults)){const el=$(k);prefs[k]=el.type==='checkbox'?el.checked:el.value;}
  try{localStorage.setItem('time-stratum',JSON.stringify(prefs));}catch{}
  apply();if(before!==prefs.server+'|'+prefs.fallback){reference=null;generation++;void sync();}
});
$('sync').onclick=()=>void sync();
$('fullscreen').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else if(document.documentElement.requestFullscreen)await document.documentElement.requestFullscreen();else $('notice').textContent='Full screen is unavailable here. Add Time Stratum to the Home Screen for standalone viewing.';}catch{$('notice').textContent='Full screen is not available in this browser.';}};
document.addEventListener('visibilitychange',()=>{if(!document.hidden)void sync();});
window.addEventListener('online',()=>void sync());
async function loadSources(){try{
  const r=await fetch('api/sources.php',{cache:'no-store'});if(!r.ok)throw Error();
  const sources=await r.json();$('server').replaceChildren();
  for(const [id,s] of Object.entries(sources)){const el=document.createElement('option');el.value=id;el.textContent=s.label+' · '+s.host;$('server').append(el);}
  if(!Object.hasOwn(sources,prefs.server))prefs.server='nist';
}catch{}}
apply();requestAnimationFrame(frame);loadSources().finally(()=>void sync());setInterval(()=>void sync(),60000);
if('serviceWorker'in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
