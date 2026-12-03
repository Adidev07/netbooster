import {test} from 'node:test';
import assert from 'node:assert/strict';
import {planPercent,transferSeconds,stats,latencySummary} from './public/tools-core.js';
import {dnsComparison,httpReliability,lookupConnection} from './public/diagnostics.js';
test('plan comparison retains above-plan measurements and rejects invalid plans',()=>{
  assert.equal(planPercent(120,100),120);assert.equal(planPercent(0,100),0);
  for(const p of [0,-1,NaN,Infinity])assert.equal(planPercent(50,p),null);
  assert.equal(planPercent(undefined,100),null);
});
test('transfer calculator distinguishes decimal and binary sizes',()=>{
  assert.equal(transferSeconds(1,'GB',100),80);assert.equal(transferSeconds(1000,'MB',100),80);
  assert.equal(transferSeconds(1,'GiB',100),85.89934592);
  assert.equal(transferSeconds(1,'GB',0),null);assert.equal(transferSeconds(-1,'MB',100),null);
});
test('history statistics and loaded delay handle sparse and incomplete samples',()=>{
  assert.equal(stats([]),null);assert.deepEqual(stats([10,20,NaN]),{average:15,best:20,worst:10});
  assert.equal(latencySummary([],10),null);
  assert.deepEqual(latencySummary([20,10,40,30,NaN],15),{median:25,p95:40,increase:10,samples:4});
  assert.equal(latencySummary([5],10).increase,0);
});
test('DoH failures are unavailable and warm-up is excluded',async()=>{
  const original=globalThis.fetch;let count=0;
  globalThis.fetch=async url=>{count++;if(String(url).includes('dns.google'))throw new TypeError('CORS blocked');return {ok:true,json:async()=>({Status:0,Answer:[{data:'93.184.216.34'}]})};};
  try{const r=await dnsComparison(new AbortController().signal);assert.equal(count,8);assert.equal(r[0].samples.length,3);assert.equal(r[1].samples.length,0);}finally{globalThis.fetch=original;}
});
test('HTTP reliability counts request failures without treating them as packet loss',async()=>{
  const original=globalThis.fetch;let count=0;
  globalThis.fetch=async()=>{count++;if(count%4===0)throw new TypeError('network failed');return{ok:true,arrayBuffer:async()=>new ArrayBuffer(0)};};
  try{const r=await httpReliability(new AbortController().signal);assert.equal(r.total,20);assert.equal(r.failed,5);assert.equal(r.samples.length,15);}finally{globalThis.fetch=original;}
});
test('IP lookup falls back without inventing an operator and never falls back after cancellation',async()=>{
  const original=globalThis.fetch;const calls=[];
  globalThis.fetch=async url=>{calls.push(url);return String(url).includes('ipapi.co')?{ok:false,json:async()=>({error:true})}:{ok:true,json:async()=>({ip:'203.0.113.4'})};};
  try{
    assert.deepEqual(await lookupConnection(new AbortController().signal),{ip:'203.0.113.4',operator:null,provider:'ipify'});assert.equal(calls.length,2);
    const controller=new AbortController();calls.length=0;
    globalThis.fetch=async url=>{calls.push(url);controller.abort(new DOMException('Stopped','AbortError'));throw controller.signal.reason;};
    await assert.rejects(lookupConnection(controller.signal),{name:'AbortError'});assert.equal(calls.length,1);
  }finally{globalThis.fetch=original;}
});
