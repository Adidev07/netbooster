import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {buildPages,STATIC_FILES} from './scripts/build-pages.mjs';
test('Pages build preserves repository subpath for all internal pages and assets',async()=>{
  const outputDir=await mkdtemp(join(tmpdir(),'netbooster-pages-'));
  await buildPages({siteUrl:'https://adidev07.github.io/netbooster/',outputDir});
  const home=await readFile(join(outputDir,'index.html'),'utf8');
  const methodology=await readFile(join(outputDir,'methodology','index.html'),'utf8');
  assert.match(home,/<meta name="google-site-verification" content="nGFgJVO9-yNd6goiJd-vXYEP5uLqg359dvwFZtj99xU" \/>/);
  assert.match(home,/src="\/netbooster\/app.js"/);assert.match(home,/href="\/netbooster\/style.css"/);
  assert.match(home,/href="\/netbooster\/methodology\/"/);assert.match(methodology,/href="\/netbooster\/"/);
  for(const html of [home,methodology])assert.doesNotMatch(html,/(?:href|src)="\/(?!netbooster\/)/);
  const schema=JSON.parse(home.match(/<script type="application\/ld\+json">(.*?)<\/script>/s)[1]);
  assert.equal(schema['@type'],'WebApplication');assert.equal(schema.url,'https://adidev07.github.io/netbooster/');
  assert.match(methodology,/rel="canonical" href="https:\/\/adidev07.github.io\/netbooster\/methodology\/"/);
  assert.deepEqual((await readFile(join(outputDir,'sitemap.txt'),'utf8')).trim().split('\n'),['https://adidev07.github.io/netbooster/','https://adidev07.github.io/netbooster/methodology/']);
  assert.match(home,/<footer>[\s\S]*href="\/netbooster\/methodology\/">How it works<\/a>/);
  for(const file of STATIC_FILES)assert.ok((await readFile(join(outputDir,file))).length>0);
  assert.match(await readFile(join(outputDir,'sitemap.xml'),'utf8'),/https:\/\/adidev07.github.io\/netbooster\/methodology\//);
});
test('Pages build refuses missing or unsafe site URLs',async()=>{
  for(const siteUrl of ['', 'http://example.com','https://user:pass@example.com','https://example.com/?secret=x'])await assert.rejects(buildPages({siteUrl}));
});
