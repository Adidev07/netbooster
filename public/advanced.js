import {formatMbps,readHistory,HISTORY_KEY,durationLabel} from './insights.js';
import {planPercent,transferSeconds,stats} from './tools-core.js';
import {httpReliability,dnsComparison,regionalLatency,lookupConnection} from './diagnostics.js';
const $=id=>document.getElementById(id);
let current=null, optional=null, optionalOutput=null, imageURL=null, mainRunning=$('start').getAttribute('aria-label')==='Stop test';
const text=(id,value)=>$(id).textContent=value;
function renderPlan(){const p=planPercent(current?.download,Number($('plan-speed').value));text('plan-output',p===null?'Complete a test and enter a positive plan speed.':`${p.toFixed(1)}% of your ${$('plan-speed').value} Mbps download plan (${formatMbps(current.download)} Mbps measured).`);}
function renderCalculator(){const n=transferSeconds(Number($('file-size').value),$('file-unit').value,Number($('file-speed').value));text('file-output',n===null?'Enter a positive file size and speed.':durationLabel(n));}
function renderConverter(){const n=$('convert-mbps').valueAsNumber;text('convert-output',Number.isFinite(n)&&n>=0?`${n} Mbps = ${(n/8).toLocaleString(undefined,{maximumFractionDigits:4})} MB/s`:'Enter a non-negative number.');}
$('plan-speed').addEventListener('input',renderPlan);
for(const id of ['file-size','file-speed','file-unit'])$(id).addEventListener('input',renderCalculator);
$('convert-mbps').addEventListener('input',renderConverter);
$('use-measured').onclick=()=>{if(current){$('file-speed').value=String(current.download);renderCalculator();}else text('file-output','Complete a test first.');};
renderCalculator();renderConverter();
function renderHistory(records){
  const list=[...records].sort((a,b)=>a.date-b.date),max=Math.max(1,...list.flatMap(r=>[r.download,r.upload]));
  const first=list[0]?.date,last=list.at(-1)?.date,span=Math.max(1,last-first);
  $('history-points').replaceChildren();
  for(const [field,id,color]of [['download','history-down','#008b8b'],['upload','history-up','#8f51b5']]){
    const points=list.map(r=>[list.length===1?365:50+(r.date-first)/span*630,180-r[field]/max*160]);
    $(id).setAttribute('d',points.map(([x,y],i)=>`${i?'L':'M'}${x} ${y}`).join(' '));
    for(let i=0;i<points.length;i++){
      const circle=document.createElementNS('http://www.w3.org/2000/svg','circle');circle.setAttribute('cx',points[i][0]);circle.setAttribute('cy',points[i][1]);circle.setAttribute('r',3);circle.setAttribute('fill',color);
      const title=document.createElementNS(circle.namespaceURI,'title');title.textContent=`${new Date(list[i].date).toLocaleString()}: ${field} ${formatMbps(list[i][field])} Mbps`;circle.append(title);$('history-points').append(circle);
    }
  }
  const summaries=['download','upload'].map(key=>{const s=stats(list.map(r=>r[key]));return s?`${key}: average ${formatMbps(s.average)}, best ${formatMbps(s.best)}, worst ${formatMbps(s.worst)} Mbps`:'';});
  text('history-stats',list.length?summaries.join(' · '):'No saved tests yet.');
  text('history-max',list.length?formatMbps(max):'');
  text('history-first',list.length?new Date(first).toLocaleString():'');text('history-last',list.length>1?new Date(last).toLocaleString():'');
  $('history-chart').setAttribute('aria-label',list.length?`${list.length} saved tests. ${summaries.join('. ')}`:'No saved history yet');
}
try{renderHistory(readHistory(localStorage.getItem(HISTORY_KEY)));}catch{renderHistory([]);}
window.addEventListener('netbooster:history',e=>renderHistory(e.detail));
window.addEventListener('netbooster:result',e=>{
  current=e.detail;renderPlan();text('idle-latency',current.latency.toFixed(1));
  const loaded=[current.loadedDownload,current.loadedUpload].filter(Boolean);
  for(const [key,id]of [['loadedDownload','loaded-download'],['loadedUpload','loaded-upload']])text(id,current[key]?current[key].median.toFixed(1):'Unavailable');
  const increase=loaded.length?Math.max(...loaded.map(s=>s.increase)):null;
  text('loaded-increase',increase===null?'—':increase.toFixed(1));
  text('bufferbloat-result',loaded.length?loaded.map((s,i)=>`${i===0&&current.loadedDownload?'Download':'Upload'}: ${s.samples} successful probes, p95 ${s.p95.toFixed(1)} ms.`).join(' ')+(increase>=50?' Delay rose substantially; repeat on Ethernet and consider router SQM.':' Repeat under the same conditions to compare queueing delay.'):'No loaded probes completed in the measurement window; no bufferbloat inference is available.');
  $('share-image').disabled=$('save-image').disabled=false;
});
function updateLocks(){document.querySelectorAll('.network-check').forEach(b=>b.disabled=mainRunning||Boolean(optional));$('stop-diagnostics').disabled=!optional;}
window.addEventListener('netbooster:running',e=>{
  mainRunning=e.detail;
  if(mainRunning){optional?.abort();current=null;renderPlan();$('share-image').disabled=$('save-image').disabled=true;
    if(imageURL)URL.revokeObjectURL(imageURL);imageURL=null;$('image-download-link').hidden=true;$('image-download-link').removeAttribute('href');text('image-status','');
    for(const id of ['idle-latency','loaded-download','loaded-upload','loaded-increase'])text(id,'—');text('bufferbloat-result','Test in progress…');}
  updateLocks();translateControls();
});
async function runOptional(output,task){
  if(mainRunning||optional)return;
  const controller=new AbortController();optional=controller;optionalOutput=output;const deadline=setTimeout(()=>controller.abort(),65000);updateLocks();text(output,'Measuring…');text('diagnostic-status','Optional check running.');
  try{await task(controller.signal);controller.signal.throwIfAborted();text('diagnostic-status','Check finished.');}
  catch{ text(output,controller.signal.aborted?'Check stopped; no conclusion available.':'Provider unavailable or blocked by this browser. No result inferred.');text('diagnostic-status','Check ended without a complete result.');}
  finally{clearTimeout(deadline);optional=null;optionalOutput=null;updateLocks();}
}
$('stop-diagnostics').onclick=()=>optional?.abort();
$('run-reliability').onclick=()=>runOptional('reliability-output',async signal=>{const r=await httpReliability(signal,n=>text('reliability-output',`${n}/20 requests checked…`));text('reliability-output',`${r.total-r.failed}/${r.total} requests succeeded; ${r.failed} failed. This is HTTP reliability, not packet loss.`);});
const average=samples=>samples.length?`${stats(samples).average.toFixed(1)} ms (${samples.length}/3 samples)`:'Unavailable';
$('run-dns').onclick=()=>runOptional('dns-output',async signal=>{const r=await dnsComparison(signal);text('dns-output',r.map(v=>`${v.name}: ${average(v.samples)}`).join(' · '));});
$('run-regions').onclick=()=>runOptional('regions-output',async signal=>{const r=await regionalLatency(signal);text('regions-output',r.map(v=>`${v.name}: ${average(v.samples)}`).join(' · ')+' — opaque HTTP response timing only.');});
$('lookup-ip').onclick=()=>runOptional('ip-output',async signal=>{
  const data=await lookupConnection(signal);
  signal.throwIfAborted();
  text('ip-output',`Public IP: ${data.ip} · Estimated operator: ${data.operator||'Unavailable'} · Source: ${data.provider}`);
});
$('clear-ip').onclick=()=>{if(optionalOutput==='ip-output')optional?.abort();text('ip-output','Not requested.');};
updateLocks();
async function resultImage(){
  if(!current)throw new Error('No completed result');const r=current;
  const canvas=document.createElement('canvas');canvas.width=1200;canvas.height=630;const c=canvas.getContext('2d');
  c.fillStyle='#101722';c.fillRect(0,0,1200,630);c.fillStyle='#ff4c61';c.font='bold 34px sans-serif';c.fillText('NETBOOSTER',70,85);
  c.fillStyle='#b8c7d9';c.font='24px sans-serif';c.fillText('DOWNLOAD',70,190);c.fillText('UPLOAD',650,190);
  c.fillStyle='#ffffff';c.font='bold 82px sans-serif';c.fillText(formatMbps(r.download),70,295);c.fillText(formatMbps(r.upload),650,295);
  c.font='28px sans-serif';c.fillStyle='#b8c7d9';c.fillText('Mbps',70,345);c.fillText('Mbps',650,345);
  c.font='26px sans-serif';c.fillText(`HTTP latency ${r.latency.toFixed(1)} ms · jitter ${r.jitter.toFixed(1)} ms`,70,440);
  c.font='22px sans-serif';c.fillText(new Date(r.date).toLocaleString(),70,490);c.fillText('adidev07.github.io/netbooster',70,540);
  c.font='18px sans-serif';c.fillText('Point-in-time estimates · Cloudflare edge · Not a plan guarantee',70,585);
  return new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(new Error('Image unavailable')),'image/png'));
}
function downloadBlob(blob){
  if(imageURL)URL.revokeObjectURL(imageURL);imageURL=URL.createObjectURL(blob);
  const a=$('image-download-link');a.href=imageURL;a.hidden=false;a.click();
}
$('save-image').onclick=async()=>{const result=current;try{const blob=await resultImage();if(current!==result)return;downloadBlob(blob);text('image-status','PNG ready. If downloading did not start, use Save generated PNG.');}catch{text('image-status','Complete a test first, then retry.');}};
$('share-image').onclick=async()=>{
  const result=current;
  try{const blob=await resultImage();if(current!==result)return;const file=new File([blob],'netbooster-result.png',{type:'image/png'});
    if(navigator.canShare?.({files:[file]})){await navigator.share({files:[file],title:'My Netbooster result'});text('image-status','Share action finished.');}
    else{downloadBlob(blob);text('image-status','PNG ready. Use Save generated PNG if downloading did not start, then attach it to your preferred app.');}
  }catch(e){text('image-status',e.name==='AbortError'?'Sharing cancelled.':'Image sharing unavailable. Try Download PNG.');}
};
const embedURL=new URL('./',location.href);embedURL.search='embed=1';embedURL.hash='';
$('embed-code').value=`<iframe src="${embedURL.href}" title="Netbooster speed test" width="100%" height="520" loading="lazy" style="border:0;border-radius:16px"></iframe>`;
$('copy-embed').onclick=async()=>{try{await navigator.clipboard.writeText($('embed-code').value);text('embed-status','Embed HTML copied.');}catch{text('embed-status','Select and copy the HTML above.');}};
let installPrompt;
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installPrompt=e;$('install-app').hidden=false;});
$('install-app').onclick=async()=>{if(!installPrompt)return;await installPrompt.prompt();const choice=await installPrompt.userChoice;text('install-status',choice.outcome==='accepted'?'Installation requested.':'You can install later from your browser menu.');installPrompt=null;$('install-app').hidden=true;};
if('serviceWorker'in navigator && location.protocol==='https:')navigator.serviceWorker.register(new URL('./sw.js',import.meta.url)).catch(()=>text('install-status','Offline caching is unavailable. The online app still works.'));
function store(key,value){try{localStorage.setItem(key,value);}catch{}}
function read(key,fallback){try{return localStorage.getItem(key)||fallback;}catch{return fallback;}}
const theme=read('netbooster.theme','system');$('theme').value=['system','light','dark'].includes(theme)?theme:'system';
function setTheme(){document.documentElement.dataset.theme=$('theme').value;store('netbooster.theme',$('theme').value);}
$('theme').onchange=setTheme;setTheme();
const mainStrings={en:['Download','Upload','Show more info','Hide info'],hi:['डाउनलोड','अपलोड','अधिक जानकारी','जानकारी छिपाएँ'],es:['Descarga','Subida','Más información','Ocultar información']};
function translateControls(){const l=$('language').value,s=mainStrings[l];text('download-label',s[0]);text('upload-label',s[1]);text('details-toggle',$('details').hidden?s[2]:s[3]);}
function translate(){const l=$('language').value;document.documentElement.lang=l;
  document.querySelectorAll('[data-hi],[data-es]').forEach(el=>{el.dataset.en??=el.textContent;el.textContent=l==='en'?el.dataset.en:el.dataset[l]||el.dataset.en;});
  translateControls();store('netbooster.language',l);
}
$('language').value=Object.hasOwn(mainStrings,read('netbooster.language','en'))?read('netbooster.language','en'):'en';
$('language').onchange=translate;$('details-toggle').addEventListener('click',translateControls);translate();
