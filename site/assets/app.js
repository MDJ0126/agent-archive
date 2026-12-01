import {finishPageLoading} from './page-loading.mjs?v=external-ready';
import {createActivityGrass} from './activity-grass.js';
import {exactTime} from './relative-time.mjs';
import {bindReportDialog} from './report-dialog.mjs?v=project-heading';
import {fetchReportRecords,mergeReportRecords,projectIcon,reportSourceURL} from './report-source.mjs';

const board = document.querySelector('#project-reports');
const nav = document.querySelector('#project-nav');
const title = document.querySelector('#project-title');
const search = document.querySelector('#report-search');
bindReportDialog(board, document.querySelector('#report-dialog'));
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
  const activitySection = document.querySelector('.activity-board');
  let activity;
  let day = '';
  function updateActivity(project) {
    if (!activity) return;
    const reports = project ? projects.get(project) || [] : recentReports;
    updateGrass(reports,day,project ? activity.projects[project] || emptyCounts : activity.all);
  }
  const emptyCounts = {};
  const updateGrass = createActivityGrass(activitySection, async date => {
    search.value = '';
    const project = title.dataset.project;
    day = date;
    show(project);
    if (!date) return;
    board.textContent = '해당 날짜의 게시물을 불러오는 중입니다.';
    try {
      const reports = await loadAllReports();
      if (day !== date || title.dataset.project !== project || search.value.trim()) return;
      const matches = reports.filter(report => report.date === date && (!project || report.project === project));
      if (matches.length) renderRows(matches);
      else board.textContent = '이 날짜에 작성된 게시물이 없습니다.';
    } catch {
      if (day === date && title.dataset.project === project) board.textContent = '게시물 목록을 불러오지 못했습니다.';
    }
  });
  const activityReady = fetch(reportSourceURL('tracker-activity.json'), {cache:'no-cache', signal:AbortSignal.timeout(5000)})
    .then(response => response.ok ? response.json() : Promise.reject())
    .then(data => {
      if (!data.all || !data.projects) throw new Error('Invalid activity data');
      activity = data;
      updateActivity(title.dataset.project || '');
    }).catch(() => { activitySection.hidden = true; });
  let allReports;
  function loadAllReports() {
    return allReports ||= fetchReportRecords().then(decorate).catch(error => {
      allReports = undefined;
      throw error;
    });
  }
  const more = document.querySelector('#report-more');
  more.addEventListener('click', async () => {
    const project = title.dataset.project;
    more.disabled = true;
    try {
      expanded.set(project, (await loadAllReports()).filter(report => !project || report.project === project));
      if (!search.value.trim() && !day) show(title.dataset.project);
    } catch {
      more.textContent = '다시 불러오기';
    } finally {
      more.disabled = false;
    }
  });
  const visibleProjectLimit = 5;
  const projectEntries = [...projects].sort(([, left], [, right]) => Date.parse(right[0].updated) - Date.parse(left[0].updated));
  const extraProjects = document.createElement('div');
  extraProjects.id = 'project-extra';
  extraProjects.hidden = true;
  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'project-more-toggle';
  toggle.setAttribute('aria-controls', extraProjects.id);
  function showExtra(open) {
    extraProjects.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
    toggle.textContent = open ? '프로젝트 접기' : '프로젝트 더보기';
  }
  showExtra(false);
  toggle.addEventListener('click', () => showExtra(extraProjects.hidden));
  const buttons = new Map();
  function show(project) {
    const id = projects.has(project) ? project : '';
    const reports = expanded.get(id) || (id ? projects.get(id) : recentReports);
    title.dataset.project = id || '';
    more.hidden = !!day || expanded.has(id) || (id ? reports.length < 20 : [...projects.values()].every(rows => rows.length < 20));
    more.textContent = '더보기';
    title.textContent = id ? reports[0].projectName : '전체';
    for (const [key, button] of buttons) {
      button.classList.toggle('active', key === id);
      button.setAttribute('aria-pressed', String(key === id));
    }
    renderRows(reports);
    updateActivity(id);
  }

  function renderRows(reports) {
    const rows = document.createDocumentFragment();
    for (const report of reports) {
      const link = document.createElement('a');
      const label = document.createElement('span');
      const date = document.createElement('time');
      link.className = 'report-list-row';
      link.setAttribute('aria-haspopup', 'dialog');
      link.href = report.href;
      link.dataset.projectName = report.projectName;
      label.className = 'report-list-title';
      label.textContent = report.title;
      date.dateTime = report.updated;
      date.dataset.exactTime = exactTime(report.updated);
      date.textContent = date.dataset.exactTime;
      link.append(projectIcon(registry[report.project],report.projectName),label,date);
      rows.append(link);
    }
    board.replaceChildren(rows);
  }

  search.disabled = false;
  search.addEventListener('input', async () => {
    const query = search.value.trim().toLowerCase();
    if (!query) {
      show(title.dataset.project);
      return;
    }
    day = '';
    updateActivity(title.dataset.project);
    title.textContent = '제목 검색 결과';
    more.hidden = true;
    board.textContent = '전체 게시물에서 검색 중입니다.';
    try {
      const reports = await loadAllReports();
      if (query !== search.value.trim().toLowerCase()) return;
      const results = reports.filter(report => report.title.toLowerCase().includes(query));
      if (results.length) renderRows(results);
      else board.textContent = '일치하는 제목이 없습니다.';
    } catch {
      if (query === search.value.trim().toLowerCase()) board.textContent = '목록을 불러오지 못했습니다. 검색어를 다시 입력해 주세요.';
    }
  });

  for (const [index, [project, reports]] of [['', []], ...projectEntries].entries()) {
    const button = document.createElement('button');
    button.type = 'button';
    const label = document.createElement('span');
    label.textContent = reports[0]?.projectName || '전체';
    if (project) button.append(projectIcon(registry[project],label.textContent));
    button.append(label);
    button.addEventListener('click', () => {
      const url = new URL(location.href);
      if (project) url.searchParams.set('project', project); else url.searchParams.delete('project');
      search.value = '';
      day = '';
      history.pushState(null, '', url);
      show(project);
    });
    buttons.set(project, button);
    (index <= visibleProjectLimit ? nav : extraProjects).append(button);
  }
  if (projectEntries.length > visibleProjectLimit) nav.append(toggle, extraProjects);
  const restore = () => {
    search.value = '';
    day = '';
    const project = new URL(location.href).searchParams.get('project');
    if (extraProjects.contains(buttons.get(project) || null)) showExtra(true);
    show(project);
  };
  window.addEventListener('popstate', restore);
  restore();
  await activityReady;
} catch {
  board.textContent = '보고서 목록을 불러오지 못했습니다.';
} finally { void finishPageLoading(); }
