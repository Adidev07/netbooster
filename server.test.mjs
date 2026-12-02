import { test, after, before } from 'node:test';
import assert from 'node:assert/strict';
import { server } from './server.mjs';
let base;
before(async () => { await new Promise(resolve => server.listen(0, '127.0.0.1', resolve)); base = `http://127.0.0.1:${server.address().port}`; });
after(() => new Promise(resolve => server.close(resolve)));
test('serves interface and browser assets', async () => { for (const path of ['/', '/app.js', '/style.css']) { const response = await fetch(base + path); assert.equal(response.status, 200); assert.ok((await response.text()).length > 100); } });
test('latency endpoint is uncached', async () => { const response = await fetch(base + '/api/ping'); assert.equal(response.status, 204); assert.equal(response.headers.get('cache-control'), 'no-store'); });
test('download sends the requested number of bytes', async () => { const response = await fetch(base + '/api/download?bytes=123456'); assert.equal((await response.arrayBuffer()).byteLength, 123456); });
test('upload reports actual received bytes', async () => { const response = await fetch(base + '/api/upload', { method: 'POST', body: new Uint8Array(12345) }); assert.deepEqual(await response.json(), { bytes: 12345 }); });
test('unknown paths return 404', async () => { assert.equal((await fetch(base + '/missing')).status, 404); });

test('serves methodology and dashboard modules', async () => {
  for (const path of ['/methodology','/dashboard.js','/insights.js','/meter.js','/measurement.js','/favicon.svg']) assert.equal((await fetch(base+path)).status,200);
  const html=await (await fetch(base+'/methodology')).text(); assert.match(html, /Packet loss/); assert.doesNotMatch(html, /src="\/app.js"/);
});
test('production SEO uses configured origin instead of request host', async () => {
  const previous=process.env.SITE_URL;
  try {
    process.env.SITE_URL='https://netbooster.example';
    const response=await fetch(base+'/');const html=await response.text();
    assert.equal(response.headers.has('x-robots-tag'),false);
    assert.match(html, /rel="canonical" href="https:\/\/netbooster.example\/"/);
    const structured=JSON.parse(html.match(/<script type="application\/ld\+json">(.*?)<\/script>/s)[1]);assert.equal(structured['@type'],'WebApplication');
    const sitemap=await (await fetch(base+'/sitemap.xml')).text();
    assert.match(sitemap, /https:\/\/netbooster.example\/methodology/); assert.doesNotMatch(sitemap, /127\.0\.0\.1/);
    assert.match(await (await fetch(base+'/robots.txt')).text(), /Sitemap: https:\/\/netbooster.example\/sitemap.xml/);
    const methodology=await (await fetch(base+'/methodology')).text();assert.match(methodology,/rel="canonical" href="https:\/\/netbooster.example\/methodology"/);
  } finally { if(previous===undefined)delete process.env.SITE_URL;else process.env.SITE_URL=previous; }
});
test('unconfigured preview cannot advertise localhost to search engines', async () => {
  const previous=process.env.SITE_URL;
  try { delete process.env.SITE_URL;
    assert.equal((await fetch(base+'/')).headers.get('x-robots-tag'),'noindex, nofollow');
    assert.match(await (await fetch(base+'/robots.txt')).text(),/Disallow: \//);
    assert.equal((await fetch(base+'/sitemap.xml')).status,503);
  } finally { if(previous!==undefined)process.env.SITE_URL=previous; }
});

test('development download endpoint rejects malformed byte counts without crashing',async()=>{
  for(const bytes of ['12.5','NaN','Infinity','-1','0'])assert.equal((await fetch(base+'/api/download?bytes='+bytes)).status,400);
  assert.equal((await fetch(base+'/api/ping')).status,204);
});
