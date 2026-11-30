import {postFiles} from './layout.mjs';
import {mediaRegistry} from './media-registry.mjs';
import assert from 'node:assert/strict';
import { readFile, readdir, access } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import vm from 'node:vm';
const root=path.dirname(fileURLToPath(import.meta.url));
const media=await mediaRegistry(root);
const index=await readFile(path.join(root,'index.html'),'utf8');
const registry=JSON.parse(await readFile(path.join(root,'projects.json'),'utf8'));
const entries=await postFiles(root,registry);
const reports=entries.map(e=>e.reportPath);
const posts=entries.map(e=>e.postPath);
assert.equal(posts.length,reports.length);
assert.doesNotMatch(index, /(?:guidelines|discussions|manuals)\/[^"]*\.html|guide\/(?!relationships\.html)[^"]*\.html/);
let links=0;
for(const file of ['index.html','write/index.html','guide/relationships.html',...reports,...(await readdir(path.join(root,'reports'))).filter(f=>f.endsWith('.html')).map(f=>`reports/${f}`)]){
 const html=await readFile(path.join(root,file),'utf8');
 assert.match(html,/<html lang="ko">/);assert.match(html,/name="viewport"/);
 for(const match of html.matchAll(/(?:href|src)="([^"]+)"/g)){
  const target=decodeURIComponent(match[1]).split(/[?#]/)[0];if(!target||/^[a-z]+:/.test(target))continue;
  const resolved=path.resolve(path.dirname(path.join(root,file)),target);
  assert.ok(resolved.startsWith(root+path.sep));const relative=path.relative(root,resolved).split(path.sep).join('/'),entry=media.byPath.get(relative);await access(entry?path.join(media.objects,entry.object):resolved);links++;
 }
}
assert.match(index, /id="project-reports"/);
assert.doesNotMatch(index, /data-filter|data-group-filter|validation-key/);
const elements=JSON.parse(await readFile(path.join(root,'assets/tracker-data.json'),'utf8'));
assert.ok(elements.length>0);
for(const row of elements) {
 assert.ok(row.project&&row.title&&row.href);
 assert.ok(Number.isFinite(Date.parse(row.updated)));
}
assert.ok(!index.includes('design-example'));
const projects=JSON.parse(await readFile(path.join(root,'projects.json'),'utf8'));
for(const p of Object.values(projects)){if(p.logo){const data=await readFile(path.join(root,p.logo));if(path.extname(p.logo).toLowerCase()==='.svg'){assert.match(data.toString(),/<svg\b[^>]*xmlns="http:\/\/www\.w3\.org\/2000\/svg"/);assert.match(data.toString(),/<\/svg>\s*$/);}else assert.equal(data.subarray(1,4).toString(),'PNG');assert.ok(data.length>100);}}
console.log(`PASS: ${reports.length} Markdown/HTML pairs, ${links} local links, project-scoped folders, legacy redirect targets, simple project list and report metadata, example removal and PNG/SVG logos. Browser layout not tested.`);
