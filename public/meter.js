// Calibrated, segmented scale: every printed label is an exact needle position.
export const METER_MARKS = [0,5,10,25,50,100,250,500,1000,2500,5000,10000];
export function meterFraction(speed) {
  if (!Number.isFinite(speed) || speed <= 0) return 0;
  for (let i=1;i<METER_MARKS.length;i++) {
    if(speed<=METER_MARKS[i]) return (i-1+(speed-METER_MARKS[i-1])/(METER_MARKS[i]-METER_MARKS[i-1]))/(METER_MARKS.length-1);
  }
  return 1;
}
export const meterAngle = speed => -135 + meterFraction(speed)*270;
export function buildMeter(ticks) {
  const ns='http://www.w3.org/2000/svg';
  const position = (fraction,radius) => {const angle=(-225+fraction*270)*Math.PI/180;return [160+Math.cos(angle)*radius,160+Math.sin(angle)*radius];};
  ticks.replaceChildren();
  for(let index=0;index<=(METER_MARKS.length-1)*5;index++) {
    const major=index%5===0;
    const fraction=index/((METER_MARKS.length-1)*5);
    const line=document.createElementNS(ns,'line');
    const [x1,y1]=position(fraction,major?106:111), [x2,y2]=position(fraction,117);
    for(const [key,value]of Object.entries({x1,y1,x2,y2}))line.setAttribute(key,value);
    line.classList.add(major?'major-tick':'minor-tick'); ticks.append(line);
    if(major) {
      const speed=METER_MARKS[index/5];
      const text=document.createElementNS(ns,'text');const [x,y]=position(fraction,91);
      text.setAttribute('x',x);text.setAttribute('y',y);text.setAttribute('dominant-baseline','middle');
      text.textContent=speed>=1000?speed/1000+'k':String(speed);ticks.append(text);
    }
  }
}

// Frame-rate independent easing of presentation values only; measurements stay raw.
export function smoothSpeed(current, target, elapsedMs) {
  if (!Number.isFinite(target) || target < 0) return 0;
  if (!Number.isFinite(current) || current < 0) current = 0;
  const tau = target >= current ? 650 : 400;
  const alpha = 1 - Math.exp(-Math.max(0,elapsedMs) / tau);
  const next = current + (target-current)*alpha;
  return Math.abs(next-target) < 0.015 ? target : next;
}
export function createSpeedAnimator(render) {
  let displayed=0,target=0,frame=null,lastTime=null;
  const reducedMotion=window.matchMedia('(prefers-reduced-motion: reduce)');
  function animate(time) {
    const elapsed=lastTime===null?1000/60:Math.min(64,time-lastTime);
    lastTime=time;
    displayed=smoothSpeed(displayed,target,elapsed);
    render(displayed);
    if(displayed!==target) frame=requestAnimationFrame(animate);
    else {frame=null;lastTime=null;}
  }
  return speed => {
    const valid=Number.isFinite(speed)&&speed>=0;
    if(!valid || speed===0 || reducedMotion.matches) {
      if(frame!==null)cancelAnimationFrame(frame);
      frame=null;lastTime=null;displayed=valid?speed:0;target=displayed;
      render(valid?speed:NaN);
      return;
    }
    target=speed;
    if(frame===null)frame=requestAnimationFrame(animate);
  };
}
