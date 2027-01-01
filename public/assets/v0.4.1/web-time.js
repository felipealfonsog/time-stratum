// Public HTTPS time references for the static edition. No direct UDP NTP.
import {measure} from './clock.js';
export const webSources={
  exact:{label:'Exact Time EU · atomic-referenced HTTPS',url:'https://time.exact-time.eu/api/v1/time'},
  timeapi:{label:'TimeAPI.io · HTTPS (reference unverified)',url:'https://www.timeapi.io/api/Time/current/zone?timeZone=UTC'}
};
export function webMeasure(id,data,start,end){
  if(id==='nist-daytime'){
    if(data?.source!==id||data.host!=='time.nist.gov'||data.health!==0||data.stratum!==null||data.ntpRttMs!==null||!Number.isFinite(data.tcpQueryMs)||data.tcpQueryMs<0||data.tcpQueryMs>8000||!Number.isFinite(data.sendMs)||data.sendMs<Date.UTC(2000,0,1)||data.sendMs>Date.UTC(2100,0,1)||data.sampleAgeMs>3600000)throw Error('Invalid NIST relay response');
    return {...measure(data,start,end),uncertaintyKnown:true,ageKnown:true};
  }
  let epoch, uncertainty=0, uncertaintyKnown=false, ageKnown=false, sampleAgeMs=0, stratum=null, host;
  if(id==='exact'){
    const ref=data?.reference;
    if(ref?.synced!==true||!Number.isFinite(data.unixtime_ms)||!Number.isFinite(ref.uncertainty_ms)||ref.uncertainty_ms<0||!Number.isInteger(ref.stratum)||ref.stratum<1||ref.stratum>15||!Number.isFinite(ref.status_age_s)||ref.status_age_s<0||ref.status_age_s>300)throw Error('Unverified upstream');
    epoch=data.unixtime_ms;uncertainty=ref.uncertainty_ms;uncertaintyKnown=true;ageKnown=true;sampleAgeMs=ref.status_age_s*1000;stratum=ref.stratum;
    host='Exact Time EU ('+String(ref.host||'upstream').slice(0,100)+')';
  }else if(id==='timeapi'){
    if(data?.timeZone!=='UTC'||typeof data.dateTime!=='string'||!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,7})?Z?$/.test(data.dateTime))throw Error('Invalid UTC response');
    epoch=Date.parse(data.dateTime.replace(/Z?$/,'Z'));host='TimeAPI.io (unverified upstream)';
  }else throw Error('Unknown source');
  if(!Number.isFinite(epoch)||epoch<Date.UTC(2000,0,1)||epoch>Date.UTC(2100,0,1))throw Error('Invalid timestamp');
  return {...measure({state:'synchronized',source:id,host,timescale:'UTC via HTTPS',receiveMs:epoch,sendMs:epoch,uncertaintyMs:uncertainty,sampleAgeMs,stratum,ntpRttMs:null},start,end),uncertaintyKnown,ageKnown};
}
