import {test} from 'node:test';
import assert from 'node:assert/strict';
import {METER_MARKS,meterFraction,meterAngle} from './public/meter.js';
test('every numbered meter label matches its needle position',()=>{
  METER_MARKS.forEach((speed,index)=>assert.ok(Math.abs(meterFraction(speed)-index/(METER_MARKS.length-1))<1e-10));
});
test('meter is monotonic, interpolated, and safely bounded',()=>{
  assert.equal(meterAngle(0),-135);assert.equal(meterAngle(10000),135);assert.equal(meterFraction(50000),1);
  assert.equal(meterFraction(NaN),0);assert.equal(meterFraction(-1),0);
  for(let speed=1;speed<=12000;speed++) assert.ok(meterFraction(speed)>=meterFraction(speed-1));
  assert.ok(Math.abs(meterFraction(75)-(meterFraction(50)+meterFraction(100))/2)<1e-10);
});

test('display smoothing ramps from zero without inventing a higher speed',async()=>{
  const {smoothSpeed}=await import('./public/meter.js');
  let displayed=0;
  for(let i=0;i<120;i++) {const next=smoothSpeed(displayed,100,1000/60);assert.ok(next>=displayed && next<=100);displayed=next;}
  assert.ok(displayed>90 && displayed<100);
  for(let i=0;i<600;i++)displayed=smoothSpeed(displayed,100,1000/60);
  assert.equal(displayed,100);
});
test('display smoothing follows drops and behaves consistently across frame rates',async()=>{
  const {smoothSpeed}=await import('./public/meter.js');
  assert.ok(smoothSpeed(100,20,16)<100);assert.ok(smoothSpeed(100,20,16)>20);
  let fast=0,slow=0;
  for(let i=0;i<60;i++)fast=smoothSpeed(fast,100,1000/60);
  for(let i=0;i<30;i++)slow=smoothSpeed(slow,100,1000/30);
  assert.ok(Math.abs(fast-slow)<0.00001);
  assert.equal(smoothSpeed(20,NaN,16),0);
});
