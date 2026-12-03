import {HISTORY_KEY, readHistory, addHistory, explainResult, downloadSeconds, durationLabel, resultText, formatMbps} from './insights.js';
const $ = id => document.getElementById(id);
let history = [], current = null, saveEnabled = true;
try {
  history = readHistory(localStorage.getItem(HISTORY_KEY));
  saveEnabled = localStorage.getItem('netbooster.saveHistory') !== 'false';
} catch { $('storage-status').textContent = 'Browser storage is unavailable. Results will only stay in memory for this visit.'; }
$('save-history').checked = saveEnabled;
const number = n => n >= 100 ? Math.round(n).toString() : n.toFixed(1);
function node(tag, text, className) { const element = document.createElement(tag); element.textContent = text; if(className) element.className = className; return element; }
function persist() {
  try { localStorage.setItem(HISTORY_KEY, JSON.stringify(history)); }
  catch { $('storage-status').textContent = 'Could not save history in this browser. You can still export this visit’s results.'; }
}
function renderHistory() {
  window.dispatchEvent(new CustomEvent('netbooster:history',{detail:history}));
  const host = $('history-list'); host.replaceChildren();
  $('clear-history').disabled = $('export-history').disabled = history.length === 0;
  if (!history.length) { host.append(node('p','No saved tests yet. Completed tests will appear here when saving is enabled.','muted')); return; }
  const wrap = node('div','','history-table-wrap');
  const table = document.createElement('table'); table.className = 'history-table';
  const caption = node('caption','Completed tests on this device'); caption.className='sr-only'; table.append(caption);
  const head = document.createElement('thead'), headers = document.createElement('tr');
  for(const text of ['Tested','Download · Mbps','Upload · Mbps','Latency · ms','Jitter · ms']) { const th=node('th',text); th.scope='col'; headers.append(th); }
  head.append(headers);table.append(head);
  const body=document.createElement('tbody');
  for(const result of history) {
    const row=document.createElement('tr');
    for(const value of [new Date(result.date).toLocaleString(),formatMbps(result.download),formatMbps(result.upload),number(result.latency),number(result.jitter)]) row.append(node('td',value));
    body.append(row);
  }
  table.append(body);wrap.append(table);host.append(wrap);
}
function saveFile(content, type, name) {
  const url=URL.createObjectURL(new Blob([content],{type})); const a=document.createElement('a');
  a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
$('save-history').onchange = event => {
  saveEnabled=event.target.checked;
  try { localStorage.setItem('netbooster.saveHistory',String(saveEnabled)); } catch {}
  $('storage-status').textContent=saveEnabled ? 'Future completed tests will be saved on this device.' : 'Saving is off. Existing history stays until you clear it.';
};
$('clear-history').onclick=()=>{history=[];persist();renderHistory();$('storage-status').textContent='Saved test history cleared from this browser.';};
$('export-history').onclick=()=>{
  const rows=[['tested_utc','download_mbps','upload_mbps','http_latency_ms','http_jitter_ms','duration_seconds'],...history.map(r=>[new Date(r.date).toISOString(),r.download,r.upload,r.latency,r.jitter,r.duration])];
  saveFile(rows.map(row=>row.join(',')).join('\r\n'),'text/csv;charset=utf-8','netbooster-history.csv');
};
$('download-result').onclick=()=>{if(current) saveFile(resultText(current),'text/plain;charset=utf-8','netbooster-result.txt');};
$('copy-result').onclick=async()=>{
  if(!current)return;
  try { await navigator.clipboard.writeText(resultText(current));$('share-status').textContent='Result copied. No IP address or location included.'; }
  catch { $('share-status').textContent='Clipboard is unavailable. Use Download result to save a copy.'; }
};
export function setTestStep(step,state) {
  const item=$('step-'+step); item.className=state;
  item.querySelector('span').textContent=({active:'Measuring…',done:'Complete',waiting:'Waiting',stopped:'Stopped',failed:'Unavailable'})[state];
}
export function resetDashboard() {
  current=null;
  $('copy-result').disabled=$('download-result').disabled=true;
  $('result-date').textContent='Current test in progress';$('test-duration').textContent='Duration: —';$('share-status').textContent='';
  for(const id of ['summary-download','summary-upload'])$(id).textContent='—';
  for(const id of ['activity-list','download-times','diagnosis'])$(id).replaceChildren(node('p','Complete this test to see your connection insights.','muted'));
  for(const step of ['ping','download','upload','analysis'])setTestStep(step,'waiting');
  for(const direction of ['download','upload'])updateGraph(direction,[]);
}
export function updateGraph(direction, samples) {
  const max=Math.max(1,...samples.map(point=>point.speed))*1.1;
  const coords=samples.map(point=>[36+Math.min(point.time/8,1)*354,112-Math.min(point.speed/max,1)*100]);
  const line=coords.map(([x,y],i)=>`${i?'L':'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
  $(direction+'-line').setAttribute('d',line);
  $(direction+'-area').setAttribute('d',coords.length?`${line} L${coords.at(-1)[0]} 112 L${coords[0][0]} 112 Z`:'');
  $(direction+'-graph-max').textContent=number(max);
  const latest=samples.at(-1);
  $(direction+'-graph-value').textContent=latest?formatMbps(latest.speed)+' Mbps':'—';
  $(direction+'-graph').setAttribute('aria-label',`${direction} running-average graph. ${latest?formatMbps(latest.speed)+' Mbps after '+latest.time.toFixed(1)+' seconds.':'Waiting for measurements.'}`);
  $('summary-'+direction).textContent=latest?formatMbps(latest.speed):'—';
}
export function finishDashboard(result) {
  current=result;
  for(const direction of ['download','upload'])$('summary-'+direction).textContent=formatMbps(result[direction]);
  $('result-date').textContent=new Date(result.date).toLocaleString();$('test-duration').textContent=`Duration: ${result.duration.toFixed(1)} seconds`;
  $('copy-result').disabled=$('download-result').disabled=false;
  const insights=explainResult(result);
  $('activity-list').replaceChildren();
  for(const activity of insights.quality) {
    const row=node('div','','activity-row');row.append(node('span',({'HD streaming':'▣','4K streaming':'▣','Video calls':'◉','Online gaming':'🎮','Everyday browsing':'◎','Cloud backup':'☁'}[activity.name]||'•')+' '+activity.name));
    const badge=node('b',activity.ready?'Meets guide':'May be limited',activity.ready?'ready':'limited');
    row.title=activity.reason; row.append(badge);$('activity-list').append(row);
    const reason=node('p',activity.reason,'activity-reason');row.after(reason);
  }
  $('download-times').replaceChildren();
  for(const gb of [1,5,10]) {const row=node('div','','time-row');row.append(node('span',gb+' GB'),node('strong',durationLabel(downloadSeconds(gb,result.download))));$('download-times').append(row);}
  const tips=node('ul','','diagnosis-list');for(const tip of insights.tips)tips.append(node('li',tip));$('diagnosis').replaceChildren(tips);
  if(saveEnabled){history=addHistory(history,result);persist();renderHistory();}
}
export function interruptDashboard(stopped) {
  for(const step of ['ping','download','upload','analysis']) {
    const item=$('step-'+step);
    if(!item.classList.contains('done'))setTestStep(step,stopped?'stopped':'failed');
  }
  $('result-date').textContent='Incomplete test — not saved';
}
renderHistory();
