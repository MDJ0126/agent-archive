import {cp,mkdir,readFile,rm,writeFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {shell,pageLoading} from './page-shell.mjs';
import {trackerPage,reportDialog} from './tracker-page.mjs';
import {buildRelationships} from './relationships-view.mjs';

const root=path.dirname(fileURLToPath(import.meta.url));
const output=path.join(root,'.site');
const json=async name=>JSON.parse(await readFile(path.join(root,name),'utf8'));
const [projects,groups]=await Promise.all([json('projects.json'),json('project-groups.json')]);
await rm(output,{recursive:true,force:true});
await mkdir(path.join(output,'read'),{recursive:true});
await mkdir(path.join(output,'guide'),{recursive:true});
await mkdir(path.join(output,'journal'),{recursive:true});
const excluded=new Set(['tracker-data.json','report-catalog.json','manual-registry.json','project-registry.json','imports','report-form.js','compose-report.mjs']);
await cp(path.join(root,'assets'),path.join(output,'assets'),{recursive:true,filter:source=>!excluded.has(path.basename(source))});
await mkdir(path.join(output,'vendor/marked'),{recursive:true});
await cp(path.join(root,'vendor/marked/marked.esm.js'),path.join(output,'vendor/marked/marked.esm.js'));
await writeFile(path.join(output,'assets/project-registry.json'),JSON.stringify(projects));
await writeFile(path.join(output,'index.html'),shell('프로젝트 보고서',pageLoading+trackerPage([],projects,null,groups)));
await writeFile(path.join(output,'journal/index.html'),shell('일지',pageLoading+
  '<main class="detail"><div class="tracker-heading"><h1>일지</h1></div><div id="journal-entries" class="archive" aria-live="polite">일지를 불러오는 중입니다.</div></main>'+
  reportDialog+'<script type="module" src="../assets/journal.mjs"></script>','../'));
await buildRelationships(root,shell);
await cp(path.join(root,'guide/relationships.html'),path.join(output,'guide/relationships.html'));
await writeFile(path.join(output,'.nojekyll'),'');
const redirects=await json('migration/layout-redirects.json');
await writeFile(path.join(output,'assets/legacy-report-routes.json'),JSON.stringify(redirects));
await writeFile(path.join(output,'404.html'),'<html lang="ko"><meta charset="utf-8"><title>에이전트 아카이브</title><p>보고서를 찾을 수 없습니다. <a href="/agent-archive/">보고서 목록</a></p><script type="module" src="/agent-archive/assets/legacy-report.mjs"></script></html>');
await writeFile(path.join(output,'read/index.html'),shell('보고서 읽기',pageLoading+'<main class="detail"><article class="post"><a class="back" href="../index.html">← 프로젝트 보고서</a><h1 id="report-title">보고서를 불러오는 중입니다</h1><div id="report-body" class="post-body"></div><a id="report-source" hidden>Markdown 원본</a></article></main><script type="module" src="../assets/read-report.mjs?v=journal"></script>','../'));
