export function measure(data, start, end) {
  const processing=data.sendMs-data.receiveMs;
  const delay=end-start-processing;
  if (![data.sendMs,data.receiveMs,data.uncertaintyMs,data.sampleAgeMs,start,end].every(Number.isFinite)
    || processing<0 || data.uncertaintyMs<0 || data.sampleAgeMs<0 || delay < -4 || delay>10000
    || !['synchronized','holdover'].includes(data.state)) throw Error('Invalid time measurement');
  return {...data,anchor:data.sendMs+Math.max(0,delay)/2,mono:end,
    httpDelay:Math.max(0,delay),uncertainty:data.uncertaintyMs+Math.max(0,delay)/2};
}
export function clockNow(ref, mono=performance.now()) {
  return ref.anchor+(mono-ref.mono);
}
export function choose(samples) {
  if (!samples.length) throw Error('No samples');
  const sorted=[...samples].sort((a,b)=>(a.state==='synchronized'?0:1)-(b.state==='synchronized'?0:1)||a.uncertainty-b.uncertainty);
  const best=sorted[0];
  const same=sorted.filter(s=>s.source===best.source && s.state===best.state);
  const offsets=same.map(s=>s.anchor-s.mono);
  return {...best,jitter:Math.sqrt(offsets.reduce((sum,v)=>sum+(v-(best.anchor-best.mono))**2,0)/offsets.length)};
}
export function timeParts(epoch,zone,format) {
  const opt={hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'};
  if(zone!=='local') opt.timeZone=zone;
  const p=Object.fromEntries(new Intl.DateTimeFormat('en-GB',opt).formatToParts(new Date(epoch)).map(x=>[x.type,x.value]));
  const hour=Number(p.hour), period=format==='12'?(hour>=12?'PM':'AM'):'';
  const shown=format==='12'?(hour%12||12):hour;
  return {hour,minute:Number(p.minute),second:Number(p.second),period,
    hms:String(shown).padStart(2,'0')+':'+p.minute+':'+p.second};
}

// Quantize the second hand without reducing the precision of the digital readout.
export function secondPosition(second, milliseconds, movement) {
  const fraction=Math.max(0,Math.min(999,milliseconds))/1000;
  if(movement==='sweep')return second+fraction;
  if(movement==='beat')return second+Math.floor(fraction*8)/8;
  return second;
}

// Copyright uses the author's home time zone, independently of clock preferences.
const copyrightFormatter=new Intl.DateTimeFormat('en-US',{timeZone:'America/Santiago',year:'numeric',calendar:'gregory',numberingSystem:'latn'});
export function copyrightYear(epoch=Date.now()){
  return copyrightFormatter.format(new Date(epoch));
}
