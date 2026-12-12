import {activityView} from './activity-view.mjs';
import {kstDate} from './assets/activity-core.mjs';
import {projectMembership} from './project-tree.mjs';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {WORKFLOW} from './assets/report-contract.mjs';
const appVersion=createHash('sha256').update(readFileSync(new URL('./assets/app.js',import.meta.url))).update(readFileSync(new URL('./assets/tracker-record-view.mjs',import.meta.url))).digest('hex').slice(0,12);
const reportDialog = `<dialog id="report-dialog" class="report-dialog" aria-labelledby="report-dialog-title">
  <div class="report-dialog-panel">
    <div class="report-dialog-toolbar">
      <div class="report-dialog-heading">
        <div class="report-project-label"></div>
        <h2 id="report-dialog-title" tabindex="-1" autofocus></h2>
        <time class="report-published" data-absolute-time></time>
      </div>
      <div class="report-dialog-actions">
        <div class="report-dialog-history" role="group" aria-label="게시물 이동 기록">
          <button type="button" data-report-back aria-label="뒤로 가기" title="뒤로 가기" disabled></button>
          <button type="button" data-report-forward aria-label="앞으로 가기" title="앞으로 가기" disabled></button>
        </div>
        <div class="report-dialog-links">
          <button type="button" class="copy-link" data-copy-url>
            <span class="report-dialog-copy-icon" aria-hidden="true"></span>
            <span data-copy-text aria-live="polite">링크 복사</span>
          </button>
          <a class="report-dialog-source" data-report-source target="_blank" rel="noopener noreferrer">
            저장소에서 열기 <span aria-hidden="true">↗</span>
          </a>
        </div>
      </div>
    </div>
    <div class="report-dialog-viewport">
      <div class="report-dialog-scroll" tabindex="0" role="region" aria-label="게시물 본문">
        <div class="report-dialog-status" role="status">
          <span class="page-loading-spinner" aria-hidden="true"></span>
          <span data-report-status></span>
        </div>
        <div class="post-body"></div>
        <span class="report-image-status" data-report-image-status role="status" hidden></span>
      </div>
    </div>
    <div class="report-dialog-footer">
      <button type="button" data-report-close>닫기</button>
    </div>
  </div>
</dialog>`;
export function trackerRecords(posts,projects,projectGroups={}){
 const membership=projectMembership(projectGroups,projects),latest=new Map();for(const p of posts)if(p.issue&&!latest.has(p.issue))latest.set(p.issue,p);
 return posts.filter(p=>!p.issue||latest.get(p.issue)===p).map(p=>({title:p.title,summary:p.summary,project:p.project,type:p.type,group:p.type==='버그'?'bug':'result',stage:p.type==='버그'?(p.workflow||'unclassified'):'none',collection:membership[p.project]||'',href:p.reportPath.split('/').map(encodeURIComponent).join('/'),date:kstDate(p.date),updated:p.date,state:p.state||'',status:p.type==='버그'?(WORKFLOW.find(([id])=>id===p.workflow)?.[1]||'단계 미분류'):p.status,priority:p.priority||'',version:p.version,category:p.category,projectName:projects[p.project].name,logo:projects[p.project].logo||'',ticket:p.issue?'TF-'+p.issue:'AR-'+createHash('sha256').update(p.file).digest('hex').slice(0,5).toUpperCase()}));
}
export function trackerPage(posts,projects,projectIcon,projectGroups={}, journal=false) {
  const dataVersion=createHash('sha256').update(JSON.stringify(trackerRecords(posts,projects,projectGroups))).digest('hex').slice(0,12);
  const prefix = journal ? '../' : '';
  const current = ' aria-current="page"';
  return `<main class="tracker"><div class="tracker-rail"><nav class="board-tabs" aria-label="게시판"><a data-board="report" href="${prefix}index.html"${journal ? '' : current}>보고서</a><a data-board="journal" href="${prefix}journal/"${journal ? current : ''}>일지</a></nav><nav class="project-sidebar" aria-label="프로젝트" id="project-nav"></nav></div><section class="tracker-content"><div class="tracker-heading"><h1 id="project-title">전체</h1><input id="report-search" type="search" aria-label="게시물 제목 검색" placeholder="제목 검색" disabled></div>${activityView()}<div id="project-reports" class="archive" aria-live="polite">게시물을 불러오는 중입니다.</div><button type="button" id="report-more" hidden>더보기</button></section></main>${reportDialog}<script type="module" data-records-url="./tracker-data.json?v=${dataVersion}" src="${prefix}assets/app.js?v=${appVersion}"></script>`;
}
