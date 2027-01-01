import test from 'node:test';
import assert from 'node:assert/strict';
import {webMeasure} from '../public/assets/v0.4.1/web-time.js';
const epoch=Date.UTC(2027,0,1);
const exact={unixtime_ms:epoch,reference:{synced:true,host:'ptbtime1.ptb.de',stratum:2,uncertainty_ms:3.5,status_age_s:28}};
test('HTTPS atomic reference compensates RTT and retains reported upstream metadata',()=>{
 const r=webMeasure('exact',exact,10,110);
 assert.equal(r.anchor,epoch+50);assert.equal(r.uncertainty,53.5);assert.equal(r.stratum,2);assert.equal(r.ntpRttMs,null);
});
test('rejects stale, unsynced, and malformed atomic reference',()=>{
 for(const ref of [{...exact.reference,synced:false},{...exact.reference,status_age_s:301},{...exact.reference,stratum:16}])assert.throws(()=>webMeasure('exact',{...exact,reference:ref},0,100));
});
test('fallback UTC parses fractions without pretending upstream is known',()=>{
 const r=webMeasure('timeapi',{timeZone:'UTC',dateTime:'2027-01-01T00:00:00.1234567'},0,100);
 assert.equal(r.anchor,epoch+173);assert.equal(r.uncertaintyKnown,false);assert.equal(r.stratum,null);
 assert.throws(()=>webMeasure('timeapi',{timeZone:'Europe/London',dateTime:'2027-01-01T00:00:00'},0,100));
});
test('NIST relay uses its actual time without fabricating NTP stratum or delay',()=>{
 const data={source:'nist-daytime',host:'time.nist.gov',timescale:'UTC(NIST) via DAYTIME/TCP',health:0,state:'synchronized',sendMs:epoch+20,receiveMs:epoch,uncertaintyMs:200,sampleAgeMs:100,tcpQueryMs:100,ntpRttMs:null,stratum:null};
 const r=webMeasure('nist-daytime',data,0,120);assert.equal(r.anchor,epoch+70);assert.equal(r.stratum,null);assert.equal(r.tcpQueryMs,100);
 assert.throws(()=>webMeasure('nist-daytime',{...data,host:'wrong.invalid'},0,120));
});
