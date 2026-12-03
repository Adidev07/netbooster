// Pure result interpretation shared by the dashboard and unit tests.
export const HISTORY_KEY = 'netbooster.results.v2';
export const HISTORY_LIMIT = 20;
export function validResult(result) {
  return Boolean(result && ['download','upload','latency','jitter','duration'].every(key => Number.isFinite(result[key]) && result[key] >= 0)
    && result.download > 0 && result.upload > 0 && Number.isFinite(result.date) && result.date > 0 && Number.isFinite(new Date(result.date).getTime()));
}
export function readHistory(raw) {
  try { const list = JSON.parse(raw); return Array.isArray(list) ? list.filter(validResult).slice(0,HISTORY_LIMIT) : []; } catch { return []; }
}
export function addHistory(history, result) {
  if (!validResult(result)) return history;
  const {date,download,upload,latency,jitter,duration} = result;
  return [{date,download,upload,latency,jitter,duration}, ...history].slice(0,HISTORY_LIMIT);
}
export function downloadSeconds(gigabytes, mbps) {
  return mbps > 0 ? gigabytes * 8000 / mbps : null;
}
export function durationLabel(seconds) {
  if (seconds === null || !Number.isFinite(seconds)) return 'Unavailable';
  if (seconds < 60) return `~${Math.max(1,Math.round(seconds))} seconds`;
  if (seconds < 3600) return `~${(seconds/60).toFixed(1)} minutes`;
  return `~${(seconds/3600).toFixed(1)} hours`;
}
export function explainResult(result) {
  if (!validResult(result)) return null;
  const {download:d, upload:u, latency:l, jitter:j} = result;
  const quality = [
    {name:'HD streaming',ready:d >= 5,reason:'5 Mbps download for one Full HD stream.'},
    {name:'4K streaming',ready:d >= 15,reason:'15 Mbps download for one Netflix 4K stream.'},
    {name:'Video calls',ready:d >= 5 && u >= 5 && l < 150 && j < 30,reason:'Our guide: 5 Mbps each way, HTTP latency below 150 ms and jitter below 30 ms.'},
    {name:'Online gaming',ready:d >= 5 && u >= 2 && l < 60 && j < 20,reason:'Our guide: 5 Mbps down, 2 Mbps up, HTTP latency below 60 ms and jitter below 20 ms. Game-server latency can differ.'},
    {name:'Everyday browsing',ready:d >= 5 && u >= 1,reason:'Our guide: 5 Mbps down and 1 Mbps up for one user.'},
    {name:'Cloud backup',ready:u >= 10,reason:'Our planning guide: 10 Mbps upload for recurring backups; large backups still take time.'}
  ];
  const tips = [];
  tips.push(d >= 25 ? 'Your measured download throughput has headroom for a single 4K stream. Other devices share that capacity.' : d >= 5 ? 'Your measured download throughput meets the Full HD streaming guide. Higher-resolution streams may need more bandwidth.' : 'Download throughput was below our Full HD guide. Pause other downloads and try again near your router.');
  if (u < 5) tips.push('Upload throughput may limit video calls or cloud backups. Pause backups and compare a wired test.');
  else tips.push('Upload throughput meets our single-call bandwidth guide. Call quality also depends on latency, congestion, and the call service.');
  if (l >= 100 || j >= 30) tips.push('HTTP response delay or variation was elevated. Compare Ethernet with Wi-Fi and repeat when other devices are idle.');
  else tips.push('HTTP latency and variation were relatively low in this test. Loaded HTTP delay is reported separately for download and upload.');
  return {quality,tips};
}
export function resultText(result) {
  return `Netbooster Internet speed test\nDownload: ${formatMbps(result.download)} Mbps\nUpload: ${formatMbps(result.upload)} Mbps\nHTTP latency: ${result.latency.toFixed(1)} ms\nHTTP jitter: ${result.jitter.toFixed(1)} ms\nDuration: ${result.duration.toFixed(1)} seconds\nTested: ${new Date(result.date).toISOString()}\nServer: Cloudflare edge network\nPoint-in-time estimates; not a service guarantee.`;
}

export function formatMbps(value) {
  if (!Number.isFinite(value) || value < 0) return '—';
  if (value === 0) return '0.0';
  if (value < 0.001) return '<0.001';
  if (value < 0.1) return value.toFixed(3);
  if (value < 1) return value.toFixed(2);
  return value >= 100 ? Math.round(value).toString() : value.toFixed(1);
}
