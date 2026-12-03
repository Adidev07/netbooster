export function planPercent(measured, plan) {
  return Number.isFinite(measured) && measured >= 0 && Number.isFinite(plan) && plan > 0 ? measured / plan * 100 : null;
}
export function transferSeconds(size, unit, speed) {
  const multiplier = {MB:8,GB:8000,GiB:8589.934592}[unit];
  return Number.isFinite(size) && size > 0 && Number.isFinite(speed) && speed > 0 && multiplier ? size * multiplier / speed : null;
}
export function stats(values) {
  const v=values.filter(Number.isFinite);
  return v.length ? {average:v.reduce((a,b)=>a+b,0)/v.length,best:Math.max(...v),worst:Math.min(...v)} : null;
}
export function latencySummary(values, idle) {
  const sorted=values.filter(v=>Number.isFinite(v)&&v>=0).sort((a,b)=>a-b);
  if(!sorted.length)return null;
  const median=sorted.length%2 ? sorted[(sorted.length-1)/2] : (sorted[sorted.length/2-1]+sorted[sorted.length/2])/2;
  return {median,p95:sorted[Math.ceil(sorted.length*.95)-1],increase:Math.max(0,median-idle),samples:sorted.length};
}
