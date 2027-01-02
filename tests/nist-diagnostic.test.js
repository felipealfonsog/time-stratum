import test from 'node:test';
import assert from 'node:assert/strict';
import {validateNistDiagnostic} from '../public/assets/v0.5.1/nist-diagnostic.js';
const sample={state:'sampled',host:'time.nist.gov',transport:'NTP/UDP',observer:'GitHub Actions runner',sampleUtcMs:Date.UTC(2027,0,1),stratum:1,rttMs:40,uncertaintyMs:20,offsetMs:2};
test('accepts a valid independent NIST measurement without deriving a clock anchor',()=>{const r=validateNistDiagnostic(sample);assert.equal(r.stratum,1);assert.equal(r.anchor,undefined);});
test('rejects unavailable, invalid or wrong-source measurements',()=>{for(const s of [{...sample,state:'unavailable'},{...sample,host:'other'},{...sample,stratum:0},{...sample,observer:'phone'},{...sample,rttMs:-2}])assert.throws(()=>validateNistDiagnostic(s));});
