import {test} from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
const source=await readFile(new URL('./public/sw.js',import.meta.url),'utf8');
function harness({offline=false,cached=new Response('cached shell')}={}){
  const handlers={},puts=[],deleted=[],added=[];
  const cache={addAll:async files=>added.push(...files),put:async(req,res)=>puts.push([req.url,await res.text()])};
  const context={URL,Response,self:{registration:{scope:'https://example.com/netbooster/'},clients:{claim:async()=>{}},addEventListener:(name,handler)=>handlers[name]=handler},caches:{open:async()=>cache,match:async()=>cached,keys:async()=>['other-app','netbooster-shell-old','netbooster-shell-v3'],delete:async key=>deleted.push(key)},fetch:async()=>{if(offline)throw new TypeError('offline');return new Response('fresh shell');}};
  vm.runInNewContext(source,context);
  function request(url,method='GET'){
    const waits=[];let response;
    handlers.fetch({request:{url,method},waitUntil:p=>waits.push(p),respondWith:p=>response=p});
    return{get response(){return response;},waits};
  }
  return{handlers,request,puts,deleted,added};
}
test('offline shell returns cached assets without intercepting real measurements',async()=>{
  const h=harness({offline:true});
  for(const url of ['https://speed.cloudflare.com/__down?bytes=1000000','https://example.com/netbooster/api/ping','https://example.com/netbooster/?embed=1','https://example.com/other-app/app.js'])assert.equal(h.request(url).response,undefined);
  assert.equal(h.request('https://example.com/netbooster/app.js','POST').response,undefined);
  const r=h.request('https://example.com/netbooster/app.js');assert.equal(await(await r.response).text(),'cached shell');
});
test('online shell prefers network and offline cache misses do not invent a successful page',async()=>{
  const h=harness();const r=h.request('https://example.com/netbooster/style.css');assert.equal(await(await r.response).text(),'fresh shell');await Promise.all(r.waits);assert.equal(h.puts[0][0],'https://example.com/netbooster/style.css');
  const missing=harness({offline:true,cached:null}).request('https://example.com/netbooster/app.js');assert.equal((await missing.response).status,503);
});
test('service worker installs guides and only removes its own obsolete caches',async()=>{
  const h=harness();let p;h.handlers.install({waitUntil:promise=>p=promise});await p;assert.ok(h.added.includes('methodology/'));assert.ok(h.added.includes('india/'));
  h.handlers.activate({waitUntil:promise=>p=promise});await p;assert.deepEqual(h.deleted,['netbooster-shell-old']);
});
