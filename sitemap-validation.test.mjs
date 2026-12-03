import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,writeFile,unlink} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {buildPages} from './scripts/build-pages.mjs';
const site='https://adidev07.github.io/netbooster/';
const verifier=fileURLToPath(new URL('./scripts/verify-sitemap.ps1',import.meta.url));
function verify(directory){
  const result=spawnSync('pwsh',['-NoLogo','-NoProfile','-File',verifier,'-Directory',directory,'-SiteUrl',site],{encoding:'utf8',windowsHide:true});
  if(result.error)throw result.error;
  return {status:result.status,output:result.stdout+result.stderr};
}
async function fixture(){const outputDir=await mkdtemp(join(tmpdir(),'netbooster-sitemap-'));await buildPages({siteUrl:site,outputDir});return outputDir;}
test('production sitemap validation accepts a complete Pages export',async()=>{
  const result=verify(await fixture());assert.equal(result.status,0,result.output);assert.match(result.output,/3 canonical pages/);
});
test('deployment validation rejects XML, discovery and indexing regressions',async()=>{
  const cases=[
    ['malformed XML',async dir=>writeFile(join(dir,'sitemap.xml'),'<urlset>'),/Exception|Load/i],
    ['duplicate URL',async dir=>{const p=join(dir,'sitemap.xml');await writeFile(p,(await readFile(p,'utf8')).replace('</urlset>',`<url><loc>${site}</loc></url></urlset>`));},/Duplicate sitemap URL/i],
    ['missing page',async dir=>unlink(join(dir,'india','index.html')),/existing canonical HTML pages/i],
    ['wrong canonical',async dir=>{const p=join(dir,'methodology','index.html');await writeFile(p,(await readFile(p,'utf8')).replace(`rel="canonical" href="${site}methodology/"`,`rel="canonical" href="${site}"`));},/Canonical URL does not match/i],
    ['noindex page',async dir=>{const p=join(dir,'index.html');await writeFile(p,(await readFile(p,'utf8')).replace('</head>','<meta name="robots" content="noindex"></head>'));},/marked noindex/i],
    ['robots block',async dir=>{const p=join(dir,'robots.txt');await writeFile(p,(await readFile(p,'utf8')).replace('Allow: /','Disallow: /'));},/rule blocking/i],
    ['text sitemap drift',async dir=>writeFile(join(dir,'sitemap.txt'),site+'\n'),/text sitemap must match/i]
  ];
  for(const [name,mutate,reason]of cases){const dir=await fixture();await mutate(dir);const result=verify(dir);assert.notEqual(result.status,0,name+' was accepted');assert.match(result.output,reason,name+': '+result.output);}
});
