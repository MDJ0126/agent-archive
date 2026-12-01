import {finishPageLoading} from './page-loading.mjs?v=external-ready';
import {projectIcon} from './report-source.mjs';
import {loadReportContent} from './report-content.mjs?v=published-time';
import {exactTime} from './relative-time.mjs?v=absolute-date';

const title = document.querySelector('#report-title');
try {
  const report = await loadReportContent(new URL(location.href).searchParams.get('report'));
  const {source} = report;
  title.textContent = report.title || '보고서';
  document.title = title.textContent + ' · 에이전트 아카이브';
  if (Number.isFinite(Date.parse(report.date))) {
    const published = document.createElement('time');
    published.className = 'report-published';
    published.setAttribute('data-absolute-time', '');
    published.dateTime = report.date;
    published.textContent = exactTime(report.date);
    title.after(published);
  }
  document.querySelector('#report-body').replaceChildren(report.body);
  const project = source.pathname.match(/\/projects\/([^/]+)\/posts\//u)?.[1];
  await fetch(new URL('./project-registry.json', import.meta.url), {signal:AbortSignal.timeout(5000)})
    .then(response => response.ok ? response.json() : {})
    .then(registry => {
      const info = registry[project];
      if (info) title.prepend(projectIcon(info,info.name));
    }).catch(() => {});
  const original = document.querySelector('#report-source');
  original.href = source.href;
  original.hidden = false;
} catch {
  title.textContent = '보고서를 불러오지 못했습니다.';
} finally { void finishPageLoading(); }
