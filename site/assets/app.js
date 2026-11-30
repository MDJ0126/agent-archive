import {fetchReportRecords,mergeReportRecords} from './report-source.mjs';

const board = document.querySelector('#project-reports');
const nav = document.querySelector('#project-nav');
const title = document.querySelector('#project-title');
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

  const buttons = new Map();
  function show(project) {
    const reports = projects.get(project) || projects.values().next().value || [];
    title.textContent = reports[0]?.projectName || '프로젝트 보고서';
    for (const [id, button] of buttons) {
      button.classList.toggle('active', id === reports[0]?.project);
      button.setAttribute('aria-pressed', String(id === reports[0]?.project));
    }
    const rows = document.createDocumentFragment();
    for (const report of reports) {
      const link = document.createElement('a');
      const label = document.createElement('span');
      const date = document.createElement('time');
      link.className = 'report-list-row';
      link.href = report.href;
      label.textContent = report.title;
      date.dateTime = report.date;
      date.textContent = report.date;
      link.append(label,date);
      rows.append(link);
    }
    board.replaceChildren(rows);
  }

  for (const [project, reports] of projects) {
    const button = document.createElement('button');
    button.type = 'button';
    const label = document.createElement('span');
    label.textContent = reports[0].projectName;
    if (reports[0].logo) {
      const logo = document.createElement('img');
      logo.className = 'project-logo';
      logo.src = reports[0].logo;
      logo.alt = '';
      button.append(logo);
    }
    button.append(label);
    button.addEventListener('click', () => {
      const url = new URL(location.href);
      url.searchParams.set('project', project);
      history.pushState(null, '', url);
      show(project);
    });
    buttons.set(project, button);
    nav.append(button);
  }
  const restore = () => show(new URL(location.href).searchParams.get('project'));
  window.addEventListener('popstate', restore);
  restore();
} catch {
  board.textContent = '보고서 목록을 불러오지 못했습니다.';
}
