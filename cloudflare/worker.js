// NIST DAYTIME (RFC 867) HTTPS bridge. Not an NTP server.
import {connect} from 'cloudflare:sockets';
import {DurableObject} from 'cloudflare:workers';
import {parseDaytime} from './daytime.js';
const HOST='time.nist.gov', ORIGIN='https://felipealfonsog.github.io', MIN_POLL=256000, MAX_AGE=3600000;
const headers={'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store, max-age=0','Access-Control-Allow-Origin':ORIGIN,'Vary':'Origin','X-Content-Type-Options':'nosniff'};
const reply=(value,status=200)=>new Response(JSON.stringify(value),{status,headers});
async function acquire(){
  const started=Date.now(), socket=connect({hostname:HOST,port:13});
  let reader, timer;
  try {
    return await Promise.race([(async()=>{
      await socket.opened;reader=socket.readable.getReader();
      let payload='';const decoder=new TextDecoder();
      while(payload.length<512){
        const {done,value}=await reader.read();if(done)break;
        payload+=decoder.decode(value,{stream:true});
        if(payload.includes('*')){
          const received=Date.now(), parsed=parseDaytime(payload);
          const tcpQueryMs=received-started;
          if(tcpQueryMs<0||tcpQueryMs>8000)throw Error('Invalid query duration');
          // DAYTIME has no measured upstream uncertainty: conservative estimate,
          // using NIST's typical ~100 ms plus entire observed query duration.
          return {...parsed,wallMs:received,tcpQueryMs,uncertaintyMs:100+tcpQueryMs};
        }
      }
      throw Error('No NIST on-time marker');
    })(),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('NIST timeout')),8000)})]);
  }finally{clearTimeout(timer);try{await reader?.cancel()}catch{}try{await socket.close()}catch{}}
}
export class NistReference extends DurableObject{
  constructor(ctx,env){super(ctx,env);this.ctx=ctx;this.pending=null;}
  async fetch(){
    const start=Date.now();
    // Serializes upstream polling globally across visitors and edge locations.
    let record=await this.ctx.storage.get('reference')||{};
    if(!record.attempt||start-record.attempt>=MIN_POLL){
      if(!this.pending)this.pending=(async()=>{
        const next={attempt:start,sample:record.sample,failed:false};
        await this.ctx.storage.put('reference',{...next,failed:true});
        try{next.sample=await acquire()}catch{next.failed=true}
        await this.ctx.storage.put('reference',next);return next;
      })().finally(()=>{this.pending=null});
      record=await this.pending;
    }else if(this.pending)record=await this.pending;
    const s=record.sample, end=Date.now(), age=s?end-s.wallMs:Infinity;
    if(!s||age<0||age>MAX_AGE)return reply({state:'unavailable',source:'nist-daytime'},503);
    const sendMs=s.utcMs+age;
    return reply({state:record.failed||age>MIN_POLL+30000?'holdover':'synchronized',source:'nist-daytime',host:HOST,timescale:'UTC(NIST) via DAYTIME/TCP',receiveMs:sendMs-(end-start),sendMs,sampleAgeMs:age,uncertaintyMs:s.uncertaintyMs+age*.0001,tcpQueryMs:s.tcpQueryMs,ntpRttMs:null,stratum:null,leap:s.leap,health:0});
  }
}
export default {async fetch(request,env){
  const url=new URL(request.url);
  if(url.pathname!=='/time'||request.method!=='GET')return reply({error:'Not found'},404);
  const origin=request.headers.get('Origin');
  if(origin&&origin!==ORIGIN)return reply({error:'Origin not allowed'},403);
  return env.NIST.get(env.NIST.idFromName('global')).fetch(request);
}};
