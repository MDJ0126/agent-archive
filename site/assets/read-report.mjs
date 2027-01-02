import {boardProject} from './project-identity.mjs?v=pixel-studio';
import {finishPageLoading} from './page-loading.mjs?v=external-ready';
import {projectIcon} from './report-source.mjs';
import {loadReportContent} from './report-content.mjs?v=media-first';
import {exactTime} from './relative-time.mjs?v=absolute-date';
import {observeReportImageLoading} from './report-image-loading.mjs';
import {bindReportAttachmentDownloads} from './report-download.mjs';

bindReportAttachmentDownloads();

const title = document.querySelector('#report-title');
const params = new URL(location.href).searchParams;
const journal = params.has('journal');
const back = document.querySelector('.detail .back');
if (journal) {
  back.href = '../journal/';
  back.textContent = '← 일지 목록';
}
try {
  const report = await loadReportContent(params.get(journal ? 'journal' : 'report'), undefined, {journal});
  const {source} = report;
  title.textContent = report.title || (journal ? '일지' : '보고서');
  document.title = title.textContent + ' · 에이전트 아카이브';
  if (Number.isFinite(Date.parse(report.date))) {
    const published = document.createElement('time');
    published.className = 'report-published';
    published.setAttribute('data-absolute-time', '');
    published.dateTime = report.date;
    published.textContent = exactTime(report.date);
    title.after(published);
  }
  observeReportImageLoading(report.body);
  document.querySelector('#report-body').replaceChildren(report.body);
  const project = boardProject(journal ? report.project : source.pathname.match(/\/projects\/([^/]+)\/posts\//u)?.[1]);
  const registry = !project ? {} : await fetch(new URL('./project-registry.json?v=pixel-studio', import.meta.url), {signal:AbortSignal.timeout(5000)})
    .then(response => response.ok ? response.json() : {}).catch(() => ({}));
  const info = registry[project];
  const label = document.createElement('div');
  label.className = 'report-project-label';
  const labelText = info?.name || project || '일지';
  label.append(projectIcon(info, labelText), labelText);
  title.before(label);
  const original = document.querySelector('#report-source');
  original.href = source.href;
  original.hidden = false;
} catch {
  title.textContent = journal ? '일지를 불러오지 못했습니다.' : '보고서를 불러오지 못했습니다.';
} finally { void finishPageLoading(); }
