import {activityView} from './activity-view.mjs';
import {kstDate} from './assets/activity-core.mjs';
import {projectMembership} from './project-tree.mjs';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {WORKFLOW} from './assets/report-contract.mjs';
const appVersion=createHash('sha256').update(readFileSync(new URL('./assets/app.js',import.meta.url))).update(readFileSync(new URL('./assets/tracker-record-view.mjs',import.meta.url))).digest('hex').slice(0,12);
const reportExpansion = `<template id="report-expansion-template">
  <section id="report-expansion" class="report-expansion" aria-labelledby="report-expansion-title">
    <div class="report-expansion-status" role="status">
      <span class="page-loading-spinner" aria-hidden="true"></span>
      <span data-report-status></span>
    </div>
    <div class="report-expansion-reveal">
      <div class="report-expansion-inner" hidden>
        <div class="report-expansion-toolbar">
          <div>
            <div class="report-project-label"></div>
            <h2 id="report-expansion-title"></h2>
            <time class="report-published" data-absolute-time></time>
          </div>
          <div class="report-expansion-actions">
            <button type="button" class="copy-link" data-copy-url><span data-copy-text aria-live="polite">링크 복사</span></button>
            <button type="button" data-report-close>접기</button>
          </div>
        </div>
        <div class="post-body"></div>
      </div>
    </div>
  </section>
</template>`;
export function trackerRecords(posts,projects,projectGroups={}){
 const membership=projectMembership(projectGroups,projects),latest=new Map();for(const p of posts)if(p.issue&&!latest.has(p.issue))latest.set(p.issue,p);
 return posts.filter(p=>!p.issue||latest.get(p.issue)===p).map(p=>({title:p.title,summary:p.summary,project:p.project,type:p.type,group:p.type==='버그'?'bug':'result',stage:p.type==='버그'?(p.workflow||'unclassified'):'none',collection:membership[p.project]||'',href:p.reportPath.split('/').map(encodeURIComponent).join('/'),date:kstDate(p.date),updated:p.date,state:p.state||'',status:p.type==='버그'?(WORKFLOW.find(([id])=>id===p.workflow)?.[1]||'단계 미분류'):p.status,priority:p.priority||'',version:p.version,category:p.category,projectName:projects[p.project].name,logo:projects[p.project].logo||'',ticket:p.issue?'TF-'+p.issue:'AR-'+createHash('sha256').update(p.file).digest('hex').slice(0,5).toUpperCase()}));
}
export function trackerPage(posts,projects,projectIcon,projectGroups={}, journal=false) {
  const dataVersion=createHash('sha256').update(JSON.stringify(trackerRecords(posts,projects,projectGroups))).digest('hex').slice(0,12);
  const prefix = journal ? '../' : '';
  const current = ' aria-current="page"';
  return `<main class="tracker"><div class="tracker-rail"><nav class="board-tabs" aria-label="게시판"><a data-board="report" href="${prefix}index.html"${journal ? '' : current}>보고서</a><a data-board="journal" href="${prefix}journal/"${journal ? current : ''}>일지</a></nav><nav class="project-sidebar" aria-label="프로젝트" id="project-nav"></nav></div><section class="tracker-content"><div class="tracker-heading"><h1 id="project-title">전체</h1><input id="report-search" type="search" aria-label="게시물 제목 검색" placeholder="제목 검색" disabled></div>${activityView()}<div id="project-reports" class="archive" aria-live="polite">게시물을 불러오는 중입니다.</div><button type="button" id="report-more" hidden>더보기</button></section></main>${reportExpansion}<script type="module" data-records-url="./tracker-data.json?v=${dataVersion}" src="${prefix}assets/app.js?v=${appVersion}"></script>`;
}
