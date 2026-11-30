import {fetchReportRecords,mergeReportRecords} from './report-source.mjs';

const board = document.querySelector('#project-reports');
try {
  const url = new URL(document.querySelector('script[data-records-url]').dataset.recordsUrl, import.meta.url);
  const response = await fetch(url);
  if (!response.ok) throw new Error('Report list unavailable');
  const local = await response.json();
  const remote = await fetchReportRecords(local).catch(() => []);
  const projects = new Map();
  for (const report of mergeReportRecords(local, remote)) {
    if (!projects.has(report.project)) projects.set(report.project, []);
    projects.get(report.project).push(report);
  }
  const fragment = document.createDocumentFragment();
  const selected = new URL(location.href).searchParams.get('project');
  for (const [project, reports] of projects) {
    const section = document.createElement('details');
    section.className = 'archive-project';
    section.open = selected ? selected === project : fragment.childNodes.length === 0;
    const heading = document.createElement('summary');
    heading.textContent = reports[0].projectName;
    section.append(heading);
    const list = document.createElement('ul');
    for (const report of reports) {
      const item = document.createElement('li');
      const link = document.createElement('a');
      const date = document.createElement('time');
      link.href = report.href;
      link.textContent = report.title;
      date.dateTime = report.date;
      date.textContent = report.date;
      item.append(link,date);
      list.append(item);
    }
    section.append(list);
    fragment.append(section);
  }
  board.replaceChildren(fragment);
} catch {
  board.textContent = '보고서 목록을 불러오지 못했습니다.';
}
