const origin='https://speed.cloudflare.com';
const options={cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer'};
export async function lookupConnection(signal) {
  const providers=[['ipapi.co','https://ipapi.co/json/'],['ipify','https://api64.ipify.org?format=json']];
  for(const [provider,url]of providers){
    signal.throwIfAborted();
    try{
      const r=await fetch(url,{...options,signal:AbortSignal.any([signal,AbortSignal.timeout(8000)])});
      const data=await r.json();signal.throwIfAborted();
      if(!r.ok||data.error||typeof data.ip!=='string'||!data.ip.trim())throw new Error('Lookup unavailable');
      return {ip:data.ip,operator:provider==='ipapi.co'&&typeof data.org==='string'?data.org:null,provider};
    }catch(error){if(signal.aborted)throw signal.reason;}
  }
  throw new Error('Lookup providers unavailable');
}
export async function latencyProbe(signal) {
  const start=performance.now();
  const response=await fetch(origin+'/__down?bytes=0&probe='+crypto.randomUUID(),{...options,signal:AbortSignal.any([signal,AbortSignal.timeout(2500)])});
  if(!response.ok)throw new Error('Probe unavailable');
  await response.arrayBuffer();return performance.now()-start;
}
export async function httpReliability(signal, progress) {
  const samples=[];let failed=0;
  for(let i=0;i<20;i++) {
    if(signal.aborted)throw signal.reason;
    try{samples.push(await latencyProbe(signal));}catch{if(signal.aborted)throw signal.reason;failed++;}
    progress?.(i+1);
  }
  return {samples,failed,total:20};
}
export async function dnsComparison(signal) {
  const providers=[['Cloudflare','https://cloudflare-dns.com/dns-query?name=example.com&type=A'],['Google','https://dns.google/resolve?name=example.com&type=A']];
  const results=[];
  // Alternate providers so warm-up and changing network conditions do not always favor one.
  for(let i=0;i<4;i++)for(const [name,url]of (i%2?[...providers].reverse():providers)) {
    const start=performance.now();
    try{
      const r=await fetch(url,{...options,headers:{Accept:'application/dns-json'},signal:AbortSignal.any([signal,AbortSignal.timeout(4000)])});
      const data=await r.json();if(!r.ok || data.Status!==0 || !data.Answer?.length)throw new Error('No DNS answer');
      if(i>0)results.push({name,ms:performance.now()-start});
    }catch{if(signal.aborted)throw signal.reason;if(i>0)results.push({name,ms:null});}
  }
  return providers.map(([name])=>({name,samples:results.filter(r=>r.name===name&&r.ms!==null).map(r=>r.ms)}));
}
export async function regionalLatency(signal) {
  const regions=[['Mumbai','ap-south-1'],['Singapore','ap-southeast-1'],['Frankfurt','eu-central-1'],['Virginia','us-east-1']];
  const results=[];
  for(const [name,region]of regions) {
    const samples=[];
    for(let i=0;i<4;i++) {
      if(signal.aborted)throw signal.reason;
      const before=performance.now();
      try{
        // Opaque responses allow timing arrival, but cannot establish HTTP success.
        await fetch(`https://s3.${region}.amazonaws.com/?netbooster=${crypto.randomUUID()}`,{...options,mode:'no-cors',signal:AbortSignal.any([signal,AbortSignal.timeout(3000)])});
        if(i>0)samples.push(performance.now()-before);
      }catch{if(signal.aborted)throw signal.reason;}
    }
    results.push({name,samples});
  }
  return results;
}
