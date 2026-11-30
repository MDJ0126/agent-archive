import {fetchReportRecords,mergeReportRecords,projectIcon} from './report-source.mjs';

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
  const recentReports = decorate(recent);
  for (const report of recentReports) {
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
      expanded.set(project, (await allReports).filter(report => !project || report.project === project));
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
    const id = projects.has(project) ? project : '';
    const reports = expanded.get(id) || (id ? projects.get(id) : recentReports);
    title.dataset.project = id || '';
    more.hidden = expanded.has(id) || (id ? reports.length < 20 : [...projects.values()].every(rows => rows.length < 20));
    more.textContent = '더보기';
    title.textContent = id ? reports[0].projectName : '전체';
    for (const [key, button] of buttons) {
      button.classList.toggle('active', key === id);
      button.setAttribute('aria-pressed', String(key === id));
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
      link.append(projectIcon(registry[report.project],report.projectName),label,date);
      rows.append(link);
    }
    board.replaceChildren(rows);
  }

  for (const [project, reports] of [['', []], ...projects]) {
    const button = document.createElement('button');
    button.type = 'button';
    const label = document.createElement('span');
    label.textContent = reports[0]?.projectName || '전체';
    if (project) button.append(projectIcon(registry[project],label.textContent));
    button.append(label);
    button.addEventListener('click', () => {
      const url = new URL(location.href);
      if (project) url.searchParams.set('project', project); else url.searchParams.delete('project');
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
