import { test } from 'node:test';
import assert from 'node:assert/strict';
import {readHistory,addHistory,downloadSeconds,durationLabel,explainResult,validResult} from './public/insights.js';
const result = {date:Date.now(),download:100,upload:25,latency:30,jitter:5,duration:20};
test('history rejects corrupt, incomplete and nonnumeric results',()=>{
  assert.deepEqual(readHistory('{bad'),[]);
  assert.deepEqual(readHistory(JSON.stringify([{}, {...result,download:'100'}, {...result,upload:0},result])),[result]);
  assert.equal(validResult({...result,latency:NaN}),false);
});
test('history caps results and excludes extra identifying data',()=>{
  const list = addHistory(Array(20).fill(result),{...result,ip:'private',download:99});
  assert.equal(list.length,20); assert.equal(list[0].download,99); assert.equal('ip' in list[0],false);
});
test('decimal gigabytes convert to transfer time correctly',()=>{
  assert.equal(downloadSeconds(1,100),80); assert.equal(downloadSeconds(5,100),400);
  assert.equal(downloadSeconds(1,0),null); assert.equal(durationLabel(80),'~1.3 minutes');
});
test('activity estimates account for upload and latency, not download alone',()=>{
  assert.equal(explainResult(result).quality.find(q=>q.name==='4K streaming').ready,true);
  const weak = explainResult({...result,upload:1,latency:200});
  assert.equal(weak.quality.find(q=>q.name==='Video calls').ready,false);
  assert.equal(weak.quality.find(q=>q.name==='Online gaming').ready,false);
});

test('positive low speeds stay visible instead of rounding to zero',async()=>{
  const {formatMbps,resultText}=await import('./public/insights.js');
  assert.equal(formatMbps(0.016384),'0.016');assert.equal(formatMbps(0.18),'0.18');
  assert.equal(formatMbps(0.0001),'<0.001');assert.equal(formatMbps(0),'0.0');assert.equal(formatMbps(NaN),'—');
  assert.match(resultText({...result,upload:0.016384}),/Upload: 0\.016 Mbps/);
});
