import {finishPageLoading} from './page-loading.mjs?v=external-ready';
import {createActivityGrass} from './activity-grass.js?v=board-tabs';
import {exactTime} from './relative-time.mjs';
import {bindReportDialog} from './report-dialog.mjs?v=journal';
import {fetchReportRecords,mergeReportRecords,projectIcon,reportSourceURL} from './report-source.mjs';
import {fetchJournalRecords} from './journal-records.mjs';

const board = document.querySelector('#project-reports');
const nav = document.querySelector('#project-nav');
const title = document.querySelector('#project-title');
const search = document.querySelector('#report-search');
const archiveURL = new URL('../', import.meta.url);
const journalURL = new URL('journal/', archiveURL);
const tabs = [...document.querySelectorAll('.board-tabs a')];
const isJournal = () => location.pathname.startsWith(journalURL.pathname);
bindReportDialog(board, document.querySelector('#report-dialog'));
try {
  const labelsURL = new URL('./project-registry.json', import.meta.url);
  const [registry, recent, journals] = await Promise.all([
    fetch(labelsURL).then(response => response.ok ? response.json() : {}),
    fetchReportRecords([], 'tracker-summary.json').catch(() => null),
    fetchJournalRecords().catch(() => null),
  ]);
  const decorate = posts => posts.map(post => ({
    ...post,
    href: new URL(post.href, archiveURL).href,
    projectName: registry[post.project]?.name || post.project || '일지',
  }));
  const projects = new Map(Object.keys(registry).map(project => [project, []]));
  const recentReports = decorate(mergeReportRecords([], recent || []));
  const journalEntries = decorate(journals || []);
  for (const report of recentReports) {
    if (!projects.has(report.project)) projects.set(report.project, []);
    projects.get(report.project).push(report);
  }
  const activityPosts = [...recentReports, ...journalEntries].sort((a, b) => Date.parse(b.updated) - Date.parse(a.updated));
  const expanded = new Map();
  const activitySection = document.querySelector('.activity-board');
  let activity;
  let day = '';
  function updateActivity(project) {
    if (!activity) return;
    const posts = project ? activityPosts.filter(post => post.project === project) : activityPosts;
    updateGrass(posts,day,project ? activity.projects[project] || emptyCounts : activity.all);
  }
  const emptyCounts = {};
  const updateGrass = createActivityGrass(activitySection, selectDay);
  async function selectDay(date) {
    search.value = '';
    const project = title.dataset.project;
    const journal = isJournal();
    day = date;
    show(project);
    if (!date) return;
    board.textContent = '해당 날짜의 게시물을 불러오는 중입니다.';
    try {
      const reports = await loadAllPosts();
      if (day !== date || title.dataset.project !== project || search.value.trim() || isJournal() !== journal) return;
      const matches = reports.filter(report => report.date === date && (!project || report.project === project));
      if (matches.length) renderRows(matches);
      else board.textContent = '이 날짜에 작성된 게시물이 없습니다.';
    } catch {
      if (day === date && title.dataset.project === project && isJournal() === journal) board.textContent = '게시물 목록을 불러오지 못했습니다.';
    }
  }
  const activityReady = fetch(reportSourceURL('tracker-activity.json'), {cache:'no-cache', signal:AbortSignal.timeout(5000)})
    .then(response => response.ok ? response.json() : Promise.reject())
    .then(data => {
      if (!data.all || !data.projects) throw new Error('Invalid activity data');
      for (const {date,project} of journalEntries) {
        data.all[date] = (data.all[date] || 0) + 1;
        if (Object.hasOwn(registry, project)) {
          const counts = data.projects[project] ||= {};
          counts[date] = (counts[date] || 0) + 1;
        }
      }
      activity = data;
      updateActivity(title.dataset.project || '');
    }).catch(() => { activitySection.hidden = true; });
  let allReports;
  async function loadAllPosts() {
    if (isJournal()) {
      if (!journals) throw new Error('Journal index unavailable');
      return journalEntries;
    }
    return allReports ||= fetchReportRecords().then(posts => decorate(mergeReportRecords([], posts))).catch(error => {
      allReports = undefined;
      throw error;
    });
  }
  const more = document.querySelector('#report-more');
  more.addEventListener('click', async () => {
    const project = title.dataset.project;
    more.disabled = true;
    try {
      expanded.set(project, (await loadAllPosts()).filter(report => !project || report.project === project));
      if (!search.value.trim() && !day) show(title.dataset.project);
    } catch {
      more.textContent = '다시 불러오기';
    } finally {
      more.disabled = false;
    }
  });
  const visibleProjectLimit = 5;
  const recentTime = rows => Date.parse(rows[0]?.updated) || 0;
  const projectEntries = [...projects].sort(([, left], [, right]) => recentTime(right) - recentTime(left));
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
    const journal = isJournal();
    const posts = journal
      ? (id ? journalEntries.filter(post => post.project === id) : journalEntries)
      : expanded.get(id) || (id ? projects.get(id) : recentReports);
    title.dataset.project = id || '';
    more.hidden = journal || !!day || expanded.has(id) || (id ? posts.length < 20 : [...projects.values()].every(rows => rows.length < 20));
    more.textContent = '더보기';
    title.textContent = id ? registry[id]?.name || id : '전체';
    for (const tab of tabs) {
      const target = new URL(tab.dataset.board === 'journal' ? 'journal/' : 'index.html', archiveURL);
      if (id) target.searchParams.set('project', id);
      tab.href = target.href;
      if ((tab.dataset.board === 'journal') === journal) tab.setAttribute('aria-current', 'page');
      else tab.removeAttribute('aria-current');
    }
    for (const [key, button] of buttons) {
      button.classList.toggle('active', key === id);
      button.setAttribute('aria-pressed', String(key === id));
    }
    if (posts.length) renderRows(posts);
    else board.textContent = !(journal ? journals : recent) ? '게시물 목록을 불러오지 못했습니다.'
      : (journal ? '작성된 일지가 없습니다.' : '작성된 보고서가 없습니다.');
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
    const journal = isJournal();
    updateActivity(title.dataset.project);
    title.textContent = '제목 검색 결과';
    more.hidden = true;
    board.textContent = '전체 게시물에서 검색 중입니다.';
    try {
      const reports = await loadAllPosts();
      if (query !== search.value.trim().toLowerCase() || isJournal() !== journal) return;
      const results = reports.filter(report => report.title.toLowerCase().includes(query));
      if (results.length) renderRows(results);
      else board.textContent = '일치하는 제목이 없습니다.';
    } catch {
      if (query === search.value.trim().toLowerCase() && isJournal() === journal) board.textContent = '목록을 불러오지 못했습니다. 검색어를 다시 입력해 주세요.';
    }
  });

  for (const [index, [project, reports]] of [['', []], ...projectEntries].entries()) {
    const button = document.createElement('button');
    button.type = 'button';
    const label = document.createElement('span');
    label.textContent = project ? registry[project]?.name || reports[0]?.projectName || project : '전체';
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
  for (const tab of tabs) tab.addEventListener('click', event => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (tab.hasAttribute('aria-current')) return;
    history.pushState(null, '', tab.href);
    document.title = (isJournal() ? '일지' : '프로젝트 보고서') + ' · 에이전트 아카이브';
    if (search.value.trim()) {
      show(title.dataset.project);
      search.dispatchEvent(new Event('input'));
    } else void selectDay(day);
  });
  const restore = () => {
    search.value = '';
    day = '';
    const project = new URL(location.href).searchParams.get('project');
    document.title = (isJournal() ? '일지' : '프로젝트 보고서') + ' · 에이전트 아카이브';
    if (extraProjects.contains(buttons.get(project) || null)) showExtra(true);
    show(project);
  };
  window.addEventListener('popstate', restore);
  restore();
  await activityReady;
} catch {
  board.textContent = '게시물 목록을 불러오지 못했습니다.';
} finally { void finishPageLoading(); }
