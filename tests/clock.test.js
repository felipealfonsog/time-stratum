import test from 'node:test';
import assert from 'node:assert/strict';
import {measure,clockNow,choose,timeParts,secondPosition,copyrightYear} from '../public/assets/v0.5.3/clock.js';
const response={state:'synchronized',source:'nist',sendMs:100010,receiveMs:100000,uncertaintyMs:4,sampleAgeMs:0};
test('compensates HTTP delay minus backend processing',()=>{
 const r=measure(response,10,50);
 assert.equal(r.httpDelay,30);assert.equal(r.anchor,100025);assert.equal(r.uncertainty,19);assert.equal(clockNow(r,150),100125);
});
test('rejects malformed and unavailable time data',()=>{
 assert.throws(()=>measure({...response,state:'unavailable'},10,50));
 assert.throws(()=>measure({...response,receiveMs:200000},10,50));
 assert.throws(()=>measure({...response,uncertaintyMs:-1},10,50));
});
test('filter selects lowest uncertainty and calculates jitter',()=>{
 let a=measure(response,10,50),b=measure(response,10,30);
 assert.equal(choose([a,b]).httpDelay,10);
 assert.ok(choose([a,b]).jitter>=0);
});
test('UTC midnight, local zone information and 12-hour conversion',()=>{
 const t=Date.UTC(2027,0,1,0,0,1);
 assert.equal(timeParts(t,'UTC','24').hms,'00:00:01');
 assert.equal(timeParts(t,'UTC','12').hms,'12:00:01');
 assert.equal(timeParts(t,'UTC','12').period,'AM');
 assert.equal(timeParts(t,'America/New_York','24').hms,'19:00:01');
});

test('quartz is stepped, mechanical is quantized, sweep is continuous',()=>{
 assert.equal(secondPosition(42,999,'tick'),42);
 assert.equal(secondPosition(42,999,'beat'),42.875);
 assert.equal(secondPosition(42,500,'sweep'),42.5);
 assert.equal(secondPosition(43,0,'tick'),43);
});

test('New Zealand and Chatham use their actual zone offsets',()=>{
  const epoch=Date.UTC(2027,0,1);
  assert.equal(timeParts(epoch,'Pacific/Auckland','24').hms,'13:00:00');
  assert.equal(timeParts(epoch,'Pacific/Chatham','24').hms,'13:45:00');
});

test('copyright year changes automatically at Santiago New Year',()=>{
  assert.equal(copyrightYear(Date.UTC(2027,0,1,2,59,59,999)),'2026');
  assert.equal(copyrightYear(Date.UTC(2027,0,1,3,0,0)),'2027');
  assert.equal(copyrightYear(Date.UTC(2028,0,1,3,0,0)),'2028');
});
