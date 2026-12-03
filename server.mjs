import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const payload = randomBytes(256 * 1024);
const assets = { '/': ['index.html', 'text/html'], '/style.css': ['style.css', 'text/css'], '/app.js': ['app.js', 'text/javascript'], '/dashboard.js': ['dashboard.js', 'text/javascript'], '/insights.js': ['insights.js', 'text/javascript'], '/meter.js': ['meter.js', 'text/javascript'], '/measurement.js': ['measurement.js', 'text/javascript'], '/methodology': ['methodology.html', 'text/html'], '/favicon.svg': ['favicon.svg', 'image/svg+xml'] };
for(const file of ['advanced.js','diagnostics.js','tools-core.js','sw.js'])assets['/'+file]=[file,'text/javascript'];
assets['/manifest.webmanifest']=['manifest.webmanifest','application/manifest+json'];
assets['/app-icon.svg']=['app-icon.svg','image/svg+xml'];
assets['/india']=['india.html','text/html'];
export function publicOrigin(value = process.env.SITE_URL) {
  if (!value) return null;
  try { const url = new URL(value); return ['http:','https:'].includes(url.protocol) && !url.username && !url.password ? url.origin : null; } catch { return null; }
}
function xmlEscape(value) { return value.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;'); }
export function seoMetadata(origin, path, application = path === '/') {
  if (!origin) return '';
  const canonical = new URL(path, origin).href;
  const schema = application ? { '@context':'https://schema.org', '@type':'WebApplication', name:'Netbooster', url:canonical, applicationCategory:'UtilitiesApplication', operatingSystem:'Any', isAccessibleForFree:true, description:'Internet download and upload speed test with latency, jitter, and local history.' } : { '@context':'https://schema.org', '@type':'WebPage', name:'How Our Internet Speed Test Works', url:canonical, description:'Netbooster measurement methodology and privacy.' };
  if(!application && /\/india\/?$/.test(path)){schema.name='Internet Speed in India';schema.description='A guide to comparing Indian broadband plans and interpreting independent speed data.';}
  return '<link rel="canonical" href="'+xmlEscape(canonical)+'"><meta property="og:url" content="'+xmlEscape(canonical)+'"><script type="application/ld+json">'+JSON.stringify(schema).replaceAll('<','\\u003c')+'</script>';
}
export const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  const origin = publicOrigin();
  if (!origin) res.setHeader('X-Robots-Tag','noindex, nofollow');
  if(url.pathname==='/india/'){res.writeHead(308,{Location:'/india'});return res.end();}
  if (url.pathname === '/methodology/') { res.writeHead(308,{Location:'/methodology'}); return res.end(); }
  if (url.pathname === '/robots.txt') {
    res.writeHead(200,{'Content-Type':'text/plain; charset=utf-8'});
    return res.end(origin ? 'User-agent: *\nAllow: /\nDisallow: /api/\nSitemap: '+origin+'/sitemap.xml\n' : 'User-agent: *\nDisallow: /\n');
  }
  if (url.pathname === '/sitemap.xml') {
    if (!origin) {res.writeHead(503,{'Content-Type':'text/plain'});return res.end('Set SITE_URL to the public origin to enable the sitemap.');}
    res.writeHead(200,{'Content-Type':'application/xml; charset=utf-8'});
    return res.end('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+['/','/methodology','/india'].map(path=>'<url><loc>'+xmlEscape(origin+path)+'</loc></url>').join('')+'</urlset>');
  }
  if (url.pathname === '/api/ping' && req.method === 'GET') {
    res.writeHead(204); return res.end();
  }
  if (url.pathname === '/api/download' && req.method === 'GET') {
    const requested = url.searchParams.get('bytes');
    const parsed = requested === null ? 8 * 1024 * 1024 : Number(requested);
    if (!Number.isSafeInteger(parsed) || parsed < 1) { res.writeHead(400); return res.end('bytes must be a positive integer'); }
    const bytes = Math.min(64 * 1024 * 1024, Math.max(1024, parsed));
    res.writeHead(200, { 'Content-Type': 'application/octet-stream', 'Content-Length': bytes });
    let sent = 0;
    const pump = () => {
      while (sent < bytes && !res.destroyed) {
        const part = payload.subarray(0, Math.min(payload.length, bytes - sent));
        sent += part.length;
        if (!res.write(part)) { res.once('drain', pump); return; }
      }
      res.end();
    };
    pump(); return;
  }
  if (url.pathname === '/api/upload' && req.method === 'POST') {
    let bytes = 0;
    req.on('data', chunk => {
      bytes += chunk.length;
      if (bytes > 32 * 1024 * 1024) { res.writeHead(413); res.end(); req.destroy(); }
    });
    req.on('end', () => { if (!res.writableEnded) { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ bytes })); } });
    return;
  }
  if (assets[url.pathname] && req.method === 'GET') {
    try {
      const [file, type] = assets[url.pathname];
      let body = await readFile(new URL(`./public/${file}`, import.meta.url));
      if(type==='text/html')body=Buffer.from(body.toString('utf8').replace('<!-- EXTRA INFO -->',await readFile(new URL('./public/extra-info.html',import.meta.url),'utf8')));
      if (type === 'text/html') body = Buffer.from(body.toString('utf8').replace('<!-- SEO -->',seoMetadata(origin,url.pathname)));
      res.writeHead(200, { 'Content-Type': `${type}; charset=utf-8` }); res.end(body);
    } catch { res.writeHead(500); res.end('Unable to load application'); }
    return;
  }
  res.writeHead(404); res.end('Not found');
});
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT) || 3000;
  server.listen(port, '0.0.0.0', () => console.log(`Netbooster ready at http://localhost:${port}`));
}
