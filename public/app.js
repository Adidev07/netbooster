import {formatMbps} from './insights.js';
import {createThroughputWindow, INITIAL_UPLOAD_BYTES, MAX_UPLOAD_BYTES, nextUploadSize} from './measurement.js';
import {buildMeter, meterFraction, meterAngle, createSpeedAnimator} from './meter.js';
import {resetDashboard, updateGraph, finishDashboard, setTestStep, interruptDashboard} from './dashboard.js';
import {latencyProbe} from './diagnostics.js';
import {latencySummary} from './tools-core.js';
const $ = id => document.getElementById(id);
const testOrigin = 'https://speed.cloudflare.com';
$('local-note').hidden = false;
$('server-name').textContent = 'Cloudflare edge network';
$('details-toggle').onclick = () => {
  const open = $('details').hidden;
  $('details').hidden = !open;
  $('details-toggle').textContent = open ? 'Hide info' : 'Show more info';
  $('details-toggle').setAttribute('aria-expanded', String(open));
  if (open) $('details').scrollIntoView({block:'start'});
};
const format = value => value >= 100 ? Math.round(value).toString() : value.toFixed(1);

function renderSpeed(direction, speed) {
  const valid = Number.isFinite(speed) && speed >= 0;
  $(direction).textContent = formatMbps(speed);
  $(direction).dataset.compact = String($(direction).textContent.length >= 5);
  const fraction = valid ? meterFraction(speed) : 0;
  $(direction + '-needle').style.transform = 'rotate(' + meterAngle(speed) + 'deg)';
  $(direction + '-arc').style.strokeDasharray = fraction * 100 + ' 100';
}
const speedAnimators = Object.fromEntries(['download','upload'].map(direction => [direction,createSpeedAnimator(speed => renderSpeed(direction,speed))]));
function setSpeed(direction,speed) { speedAnimators[direction](speed); }
for (const direction of ['download', 'upload']) buildMeter($(direction + '-ticks'));

let controller, running = false;
const embedded = new URLSearchParams(location.search).get('embed') === '1';
if(embedded) document.body.classList.add('embedded');
async function request(path, options = {}, signal = controller.signal) {
  const response = await fetch(new URL(path, testOrigin), { ...options, cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer', signal });
  if (!response.ok) throw new Error(`Server returned ${response.status}`);
  return response;
}
async function measure(direction, result) {
  const upload = direction === 'upload';
  const phase = new AbortController();
  const signal = AbortSignal.any([controller.signal, phase.signal]);
  const warmup = 1500, duration = 8000;
  const throughput = createThroughputWindow();
  const graphSamples = [];
  const loadedSamples = [];
  let probeBusy=false;
  const probes=setInterval(async()=>{
    if(probeBusy || !throughput.active || signal.aborted)return;
    probeBusy=true;
    try { const ms=await latencyProbe(signal); if(throughput.active && !signal.aborted)loadedSamples.push(ms); } catch {} finally {probeBusy=false;}
  },400);
  const payload = new Uint8Array(MAX_UPLOAD_BYTES);
  if (upload) for (let offset = 0; offset < payload.length; offset += 65536) crypto.getRandomValues(payload.subarray(offset, offset + 65536));
  const started = performance.now();
  const count = amount => throughput.add(amount,performance.now());
  const timer = setTimeout(() => { throughput.close(performance.now()); phase.abort(); }, warmup + duration);
  const warmupTimer = setTimeout(() => throughput.begin(performance.now()), warmup);
  const display = setInterval(() => {
    const sample = throughput.snapshot(performance.now());
    if (sample.elapsedMs > 0) {
      const speed = sample.mbps;
      setSpeed(direction, speed);
      graphSamples.push({time:sample.elapsedMs/1000,speed});
      updateGraph(direction, graphSamples);
    }
    $('progress').style.width = `${(upload ? 50 : 0) + Math.min((performance.now() - started) / (warmup + duration), 1) * 50}%`;
  }, 200);
  async function worker() {
    let size = INITIAL_UPLOAD_BYTES;
    while (!signal.aborted) {
      const before = performance.now();
      if (upload) {
        // Count only completed, server-acknowledged requests entirely inside the measurement window.
        const inWindow = throughput.active;
        const response = await request('/__up?bytes=' + size, { method: 'POST', body: payload.subarray(0, size), headers: { 'Content-Type': 'application/octet-stream' } }, signal);
        const acknowledged = response.headers.get('cf-meta-upload-bytes');
        await response.arrayBuffer();
        const received = acknowledged === null ? size : Number(acknowledged);
        if (!Number.isFinite(received) || received !== size) throw new Error('Incomplete upload');
        if (inWindow) count(received);
        size = nextUploadSize(size, performance.now() - before);
      } else {
        const response = await request('/__down?bytes=1000000', {}, signal);
        const reader = response.body.getReader();
        for (;;) { const { value, done } = await reader.read(); if (done) break; count(value.byteLength); }
      }
    }
  }
  let failure;
  try {
    await Promise.allSettled(Array.from({ length: 4 }, () => worker().catch(error => {
      if (!phase.signal.aborted && !controller.signal.aborted) { failure = error; phase.abort(); }
    })));
    if (failure) throw failure;
    if (controller.signal.aborted) throw new DOMException('Test stopped','AbortError');
  } finally {
    phase.abort(); clearTimeout(timer); clearTimeout(warmupTimer); clearInterval(display); clearInterval(probes);
  }
  const sample = throughput.snapshot(performance.now());
  if (sample.elapsedMs <= 0 || sample.bytes === 0) throw new Error('Insufficient data');
  const speed = sample.mbps;
  result['loaded'+(upload?'Upload':'Download')]=latencySummary(loadedSamples,result.latency);
  setSpeed(direction, speed);
  graphSamples.push({time:sample.elapsedMs/1000,speed}); updateGraph(direction, graphSamples);
  return speed;
}
async function start() {
  if (running) { controller.abort(); return; }
  running = true; controller = new AbortController();
  window.dispatchEvent(new CustomEvent('netbooster:running',{detail:true}));
  const testStarted = performance.now();
  const result = {date:Date.now()};
  resetDashboard(); setTestStep('ping','active');
  const timeout = setTimeout(() => controller.abort('timeout'), 45000);
  $('start').textContent = 'Ⅱ'; $('start').setAttribute('aria-label', 'Stop test'); $('start').title = 'Stop test';
  for (const direction of ['download', 'upload']) { setSpeed(direction, 0); $(direction + '-state').textContent = 'Waiting'; $(direction).closest('section').className = 'reading'; }
  $('latency').textContent = $('jitter').textContent = '—';
  $('progress').style.width = '0%';
  try {
    $('status').textContent = 'Connecting…';
    await request('/__down?bytes=0');
    const samples = [];
    for (let i = 0; i < 8; i++) { const before = performance.now(); await request('/__down?bytes=0'); samples.push(performance.now() - before); }
    result.latency = samples.reduce((a, b) => a + b) / samples.length;
    $('latency').textContent = format(result.latency);
    result.jitter = samples.slice(1).reduce((sum, n, i) => sum + Math.abs(n - samples[i]), 0) / (samples.length - 1);
    $('jitter').textContent = format(result.jitter);
    setTestStep('ping','done');
    for (const direction of ['download', 'upload']) {
      $(direction).closest('section').className = 'reading active';
      $(direction + '-state').textContent = 'Measuring…';
      $('status').textContent = `Measuring ${direction} speed…`;
      setTestStep(direction,'active');
      result[direction] = await measure(direction,result);
      setTestStep(direction,'done');
      $(direction).closest('section').className = 'reading done';
      $(direction + '-state').textContent = 'Complete';
    }
    setTestStep('analysis','active');
    result.duration = (performance.now()-testStarted)/1000;
    finishDashboard(result); setTestStep('analysis','done');
    window.dispatchEvent(new CustomEvent('netbooster:result',{detail:result}));
    $('progress').style.width = '100%'; $('status').textContent = 'Your speed test is complete';
  } catch (error) {
    if (!controller.signal.aborted) console.warn('Speed test failed:', error.name, error.message);
    const stopped = controller.signal.aborted;
    interruptDashboard(stopped);
    $('status').textContent = controller.signal.reason === 'timeout' ? 'Test timed out. Please try again.' : stopped ? 'Test stopped' : error.message === 'Insufficient data' ? 'Not enough data received. Try again on a stable connection.' : 'The remote test could not finish. Please try again.';
    for (const direction of ['download', 'upload']) {
      if ($(direction + '-state').textContent !== 'Complete') { setSpeed(direction, NaN); $(direction + '-state').textContent = stopped ? 'Stopped' : 'Unavailable'; }
      $(direction).closest('section').classList.remove('active');
    }
  } finally {
    clearTimeout(timeout); running = false; $('start').textContent = '↻'; $('start').setAttribute('aria-label', 'Restart speed test'); $('start').title = 'Restart speed test';
    window.dispatchEvent(new CustomEvent('netbooster:running',{detail:false}));
  }
}
$('start').onclick = start;
if(!embedded && navigator.onLine)start();
else $('status').textContent=embedded?'Press start to test your connection':'Offline — reconnect to run a speed test';
