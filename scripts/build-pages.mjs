import {mkdir,readFile,writeFile,copyFile} from 'node:fs/promises';
import {resolve,dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {seoMetadata} from '../server.mjs';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
export const STATIC_FILES=['style.css','app.js','dashboard.js','insights.js','measurement.js','meter.js','favicon.svg','advanced.js','diagnostics.js','tools-core.js','sw.js','manifest.webmanifest','app-icon.svg'];
export async function buildPages({siteUrl=process.env.SITE_URL,outputDir=join(root,'dist')}={}) {
  if(!siteUrl)throw new Error('Set SITE_URL to the full public site URL, including the repository path.');
  const site=new URL(siteUrl);
  if(site.protocol!=='https:' || site.username || site.password || site.search || site.hash)throw new Error('SITE_URL must be an HTTPS URL without credentials, query, or fragment.');
  const base=site.pathname.replace(/\/?$/,'/');
  site.pathname=base;
  const rewrite=html=>html.replace(/\b(href|src)="\/([^"]*)"/g,(_,attribute,path)=>`${attribute}="${base}${['methodology','india'].includes(path)?path+'/':path}"`);
  await mkdir(join(outputDir,'methodology'),{recursive:true});
  await mkdir(join(outputDir,'india'),{recursive:true});
  for(const filename of STATIC_FILES)await copyFile(join(root,'public',filename),join(outputDir,filename));
  for(const [source,path,output,application] of [['index.html',base,'index.html',true],['methodology.html',base+'methodology/','methodology/index.html',false],['india.html',base+'india/','india/index.html',false]]) {
    let raw=await readFile(join(root,'public',source),'utf8');
    raw=raw.replace('<!-- EXTRA INFO -->',await readFile(join(root,'public','extra-info.html'),'utf8'));
    let html=rewrite(raw);
    html=html.replace('<!-- SEO -->',seoMetadata(site.origin,path,application));
    await writeFile(join(outputDir,output),html);
  }
  const escape=value=>value.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
  await writeFile(join(outputDir,'sitemap.xml'),'<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+[site.href,new URL('methodology/',site).href,new URL('india/',site).href].map(url=>'<url><loc>'+escape(url)+'</loc></url>').join('')+'</urlset>');
  await writeFile(join(outputDir,'sitemap.txt'),[site.href,new URL('methodology/',site).href,new URL('india/',site).href].join('\n')+'\n');
  await writeFile(join(outputDir,'robots.txt'),`User-agent: *\nAllow: /\nSitemap: ${new URL('sitemap.xml',site).href}\n`);
  await writeFile(join(outputDir,'.nojekyll'),'');
  return {siteUrl:site.href,outputDir};
}
if(process.argv[1]===fileURLToPath(import.meta.url)) {
  const result=await buildPages();console.log(`Built GitHub Pages site: ${result.siteUrl}`);
}
