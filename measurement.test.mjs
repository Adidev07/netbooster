import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createThroughputWindow} from './public/measurement.js';
test('throughput counts only bytes inside the measurement window',()=>{
  const w=createThroughputWindow(); w.add(1000000,0);w.begin(1500);w.add(1000000,1499);
  w.add(12500000,2000);w.close(2500);w.add(10000000,2600);
  assert.deepEqual(w.snapshot(2500),{bytes:12500000,elapsedMs:1000,mbps:100});
});
test('cleanup delays cannot change a completed speed measurement',()=>{
  const w=createThroughputWindow();w.begin(0);w.add(100000000,7999);w.close(8000);
  assert.equal(w.active,false);assert.equal(w.snapshot(20000).mbps,100);assert.equal(w.snapshot(20000).elapsedMs,8000);
  w.close(30000);assert.equal(w.snapshot(40000).mbps,100);
});
test('throughput uses actual elapsed time and guards empty samples',()=>{
  const w=createThroughputWindow();assert.equal(w.snapshot(0).mbps,0);w.begin(100);assert.equal(w.snapshot(100).mbps,0);
  w.add(1000000,200);w.add(NaN,200);w.add(-50,200);w.close(2100);
  assert.equal(w.snapshot(5000).mbps,4);
});

test('upload requests shrink for slow connections and stay bounded for fast ones',async()=>{
  const {INITIAL_UPLOAD_BYTES,MAX_UPLOAD_BYTES,nextUploadSize}=await import('./public/measurement.js');
  assert.ok(INITIAL_UPLOAD_BYTES<=16*1024);
  assert.equal(nextUploadSize(INITIAL_UPLOAD_BYTES,1600),4*1024);
  assert.equal(nextUploadSize(INITIAL_UPLOAD_BYTES,400),INITIAL_UPLOAD_BYTES);
  assert.equal(nextUploadSize(MAX_UPLOAD_BYTES,1),MAX_UPLOAD_BYTES);
});
