// Public HTTPS time references for the static edition. No direct UDP NTP.
import {measure} from './clock.js';
export const webSources={
  exact:{label:'Exact Time EU · atomic-referenced HTTPS',url:'https://time.exact-time.eu/api/v1/time'},
  timeapi:{label:'TimeAPI.io · HTTPS (reference unverified)',url:'https://www.timeapi.io/api/Time/current/zone?timeZone=UTC'},
  analogue:{label:'AnalogueClock · HTTPS (reference unverified)',url:'https://analogueclock.com/api/v1/time'},
  utctime:{label:'UTC Time · HTTPS (reference unverified)',url:'https://utctime.app/api/now'}
};
export function webMeasure(id,data,start,end){
  let epoch, uncertainty=0, uncertaintyKnown=false, ageKnown=false, sampleAgeMs=0, stratum=null, host;
  if(id==='exact'){
    const ref=data?.reference;
    if(ref?.synced!==true||!Number.isFinite(data.unixtime_ms)||!Number.isFinite(ref.uncertainty_ms)||ref.uncertainty_ms<0||!Number.isInteger(ref.stratum)||ref.stratum<1||ref.stratum>15||!Number.isFinite(ref.status_age_s)||ref.status_age_s<0||ref.status_age_s>300)throw Error('Unverified upstream');
    epoch=data.unixtime_ms;uncertainty=ref.uncertainty_ms;uncertaintyKnown=true;ageKnown=true;sampleAgeMs=ref.status_age_s*1000;stratum=ref.stratum;
    host='Exact Time EU ('+String(ref.host||'upstream').slice(0,100)+')';
  }else if(id==='timeapi'){
    if(data?.timeZone!=='UTC'||typeof data.dateTime!=='string'||!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,7})?Z?$/.test(data.dateTime))throw Error('Invalid UTC response');
    epoch=Date.parse(data.dateTime.replace(/Z?$/,'Z'));host='TimeAPI.io (unverified upstream)';
  }else if(id==='analogue'){
    if(data?.timezone!=='UTC')throw Error('Invalid UTC response');epoch=data.unixMs;host='AnalogueClock (unverified upstream)';
  }else if(id==='utctime'){
    epoch=isoEpoch(data?.utc_iso);host='UTC Time (unverified upstream)';
  }else throw Error('Unknown source');
  if(!Number.isFinite(epoch)||epoch<Date.UTC(2000,0,1)||epoch>Date.UTC(2100,0,1))throw Error('Invalid timestamp');
  return {...measure({state:'synchronized',source:id,host,timescale:'UTC via HTTPS',receiveMs:epoch,sendMs:epoch,uncertaintyMs:uncertainty,sampleAgeMs,stratum,ntpRttMs:null},start,end),uncertaintyKnown,ageKnown};
}

export function customEndpoint(value){
  const u=new URL(value);
  if(u.protocol!=='https:'||u.username||u.password||u.hash)throw Error('Enter a clean HTTPS URL');
  return u.href;
}
function isoEpoch(text){
  if(typeof text!=='string'||!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,9})?(?:Z|[+-]\d\d:\d\d)$/.test(text))throw Error('Timestamp must specify a timezone');
  return Date.parse(text);
}
export function customMeasure(data,start,end,prefs){
  const host=new URL(customEndpoint(prefs.customUrl)).hostname;
  if(prefs.customFormat==='stratum'){
    if(!Number.isInteger(data?.stratum)||data.stratum<1||data.stratum>15||data.sampleAgeMs>3600000||!Number.isFinite(data.ntpRttMs)||data.ntpRttMs<0||!Number.isFinite(data.sendMs)||data.sendMs<Date.UTC(2000,0,1)||data.sendMs>Date.UTC(2100,0,1))throw Error('Invalid Time Stratum response');
    return {...measure({...data,source:'custom',host:host+' reports '+String(data.host||'NTP').slice(0,100),timescale:'Reported NTP via HTTPS'},start,end),uncertaintyKnown:true,ageKnown:true};
  }
  if(!/^[a-zA-Z0-9_-]+(?:\.[a-zA-Z0-9_-]+)*$/.test(prefs.customField))throw Error('Invalid timestamp field');
  let value=data;
  for(const key of prefs.customField.split('.')){
    if(value===null||typeof value!=='object'||!Object.hasOwn(value,key))throw Error('Missing timestamp');
    value=value[key];
  }
  const epoch=prefs.customFormat==='iso'?isoEpoch(value):typeof value==='number'?value*(prefs.customFormat==='seconds'?1000:1):NaN;
  if(!Number.isFinite(epoch)||epoch<Date.UTC(2000,0,1)||epoch>Date.UTC(2100,0,1))throw Error('Invalid timestamp');
  return {...measure({state:'synchronized',source:'custom',host:host+' (unverified upstream)',timescale:'UTC via HTTPS',receiveMs:epoch,sendMs:epoch,uncertaintyMs:0,sampleAgeMs:0,stratum:null,ntpRttMs:null},start,end),uncertaintyKnown:false,ageKnown:false};
}
