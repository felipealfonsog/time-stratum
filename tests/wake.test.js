import test from 'node:test';
import assert from 'node:assert/strict';
import {createWakeController} from '../public/assets/v0.4.2/wake.js';

function fixture(){
 let wanted=true,visible=true,requests=0,state,lock;
 const c=createWakeController({desired:()=>wanted,visible:()=>visible,
   request:async()=>{requests++; lock=new EventTarget();lock.released=false;lock.release=async()=>{lock.released=true;lock.dispatchEvent(new Event('release'));};return lock;},
   onState:s=>state=s});
 return {c,get state(){return state;},get requests(){return requests;},get lock(){return lock;},want:v=>wanted=v,visible:v=>visible=v};
}
test('wake lock requests once and releases when leaving fullscreen',async()=>{
 const f=fixture();await f.c.sync();await f.c.sync();assert.equal(f.requests,1);assert.equal(f.state,'active');
 f.want(false);await f.c.sync();assert.equal(f.lock.released,true);assert.equal(f.state,'off');
});
test('wake lock can be reacquired after OS releases it',async()=>{
 const f=fixture();await f.c.sync();await f.lock.release();assert.equal(f.state,'released');
 await f.c.sync();assert.equal(f.requests,2);assert.equal(f.state,'active');
});
test('unsupported API is reported honestly',async()=>{
 let state;const c=createWakeController({desired:()=>true,visible:()=>true,onState:s=>state=s});
 await c.sync();assert.equal(state,'unsupported');
});
test('hidden screen releases the lock and returning reacquires it',async()=>{
 const f=fixture();await f.c.sync();f.visible(false);await f.c.sync();assert.equal(f.state,'released');
 f.visible(true);await f.c.sync();assert.equal(f.requests,2);
});
