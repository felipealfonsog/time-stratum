import test from 'node:test';
import assert from 'node:assert/strict';
import {webMeasure} from '../public/assets/v0.5.1/web-time.js';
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

import {customEndpoint,customMeasure} from '../public/assets/v0.5.1/web-time.js';
test('additional HTTPS sources return time without invented upstream metadata',()=>{
  const a=webMeasure('analogue',{timezone:'UTC',unixMs:epoch},0,100);
  const b=webMeasure('utctime',{utc_iso:'2027-01-01T00:00:00Z'},0,100);
  for(const r of [a,b]){assert.equal(r.anchor,epoch+50);assert.equal(r.uncertaintyKnown,false);assert.equal(r.stratum,null);}
});
test('custom HTTPS timestamp formats and endpoint security',()=>{
  const prefs={customUrl:'https://example.org/time',customField:'data.timestamp',customFormat:'ms'};
  assert.equal(customMeasure({data:{timestamp:epoch}},0,100,prefs).anchor,epoch+50);
  assert.equal(customMeasure({data:{timestamp:epoch/1000}},0,100,{...prefs,customFormat:'seconds'}).anchor,epoch+50);
  assert.equal(customMeasure({data:{timestamp:'2027-01-01T13:00:00+13:00'}},0,100,{...prefs,customFormat:'iso'}).anchor,epoch+50);
  assert.throws(()=>customEndpoint('http://example.org/time'));assert.throws(()=>customEndpoint('https://user:pass@example.org/time'));
  assert.throws(()=>customMeasure({data:{timestamp:'2027-01-01T00:00:00'}},0,100,{...prefs,customFormat:'iso'}));
});
