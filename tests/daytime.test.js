import test from 'node:test';
import assert from 'node:assert/strict';
import {parseDaytime} from '../cloudflare/daytime.js';
const t=Date.UTC(2027,0,1),mjd=t/86400000+40587;
test('NIST DAYTIME validates MJD, UTC, health and on-time marker, subtracts advance',()=>{
 const r=parseDaytime(`\n${mjd} 27-01-01 00:00:03 00 0 0 50.0 UTC(NIST) *\n`);
 assert.equal(r.utcMs,t+2950);assert.equal(r.advance,50);
});
test('NIST rejects unhealthy, contradictory and incomplete samples',()=>{
 for(const text of [`${mjd} 27-01-01 00:00:03 00 0 2 50.0 UTC(NIST) *`,`${mjd} 27-01-02 00:00:03 00 0 0 50.0 UTC(NIST) *`,`${mjd} 27-01-01 00:00:03 00 0 0 50.0 UTC(NIST)`])assert.throws(()=>parseDaytime(text));
});
