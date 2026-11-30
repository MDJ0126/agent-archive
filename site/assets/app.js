import {fetchReportRecords,mergeReportRecords,reportSourceURL} from './report-source.mjs';

const board = document.querySelector('#project-reports');
const nav = document.querySelector('#project-nav');
const title = document.querySelector('#project-title');
try {
  const labelsURL = new URL('./project-registry.json', import.meta.url);
  const [registry, recent] = await Promise.all([
    fetch(labelsURL).then(response => response.ok ? response.json() : {}),
    fetchReportRecords([], 'tracker-summary.json'),
  ]);
  const decorate = reports => mergeReportRecords([],reports).map(report => ({
    ...report, projectName: registry[report.project]?.name || report.project,
  }));
  const projects = new Map();
  for (const report of decorate(recent)) {
    if (!projects.has(report.project)) projects.set(report.project, []);
    projects.get(report.project).push(report);
  }
  const expanded = new Map();
  let allReports;
  const more = document.querySelector('#report-more');
  more.addEventListener('click', async () => {
    const project = title.dataset.project;
    more.disabled = true;
    try {
      allReports ||= fetchReportRecords().then(decorate);
      expanded.set(project, (await allReports).filter(report => report.project === project));
      show(title.dataset.project);
    } catch {
      allReports = undefined;
      more.textContent = '다시 불러오기';
    } finally {
      more.disabled = false;
    }
  });
  const buttons = new Map();
  function show(project) {
    const id = projects.has(project) ? project : projects.keys().next().value;
    const reports = expanded.get(id) || projects.get(id) || [];
    title.dataset.project = id || '';
    more.hidden = !id || expanded.has(id) || reports.length < 20;
    more.textContent = '더보기';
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
    const logo = registry[project]?.logo;
    if (logo) {
      const icon = document.createElement('img');
      icon.className = 'project-logo';
      icon.alt = '';
      icon.src = logo.startsWith('projects/') ? reportSourceURL(logo).href : logo;
      button.append(icon);
    } else {
      const fallback = document.createElement('span');
      fallback.className = 'project-fallback';
      fallback.setAttribute('aria-hidden', 'true');
      fallback.textContent = reports[0].projectName.slice(0, 1);
      button.append(fallback);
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
