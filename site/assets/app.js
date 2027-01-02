import {boardProject, boardActivity} from './project-identity.mjs?v=pixel-studio';
import {finishPageLoading} from './page-loading.mjs?v=external-ready';
import {createActivityGrass} from './activity-grass.js?v=today-outline';
import {exactTime} from './relative-time.mjs';
import {bindReportDialog} from './report-dialog.mjs?v=pixel-studio';
import {bindReportAttachmentDownloads} from './report-download.mjs';
import {fetchReportRecords,mergeReportRecords,projectIcon,reportSourceURL} from './report-source.mjs?v=visibility-refresh';
import {fetchJournalRecords} from './journal-records.mjs?v=visibility-refresh';

bindReportAttachmentDownloads();

const board = document.querySelector('#project-reports');
const nav = document.querySelector('#project-nav');
const title = document.querySelector('#project-title');
const search = document.querySelector('#report-search');
const archiveURL = new URL('../', import.meta.url);
const journalURL = new URL('journal/', archiveURL);
const tabs = [...document.querySelectorAll('.board-tabs a')];
// Keep the icon URL stable when switching between index.html and journal/ via pushState.
const favicon = document.querySelector('link[rel="icon"]');
if (favicon) favicon.setAttribute('href', favicon.href);
const enteredAt = new Date();
const isJournal = () => location.pathname.startsWith(journalURL.pathname);
const dialog = document.querySelector('#report-dialog');
try {
  const labelsURL = new URL('./project-registry.json?v=pixel-studio', import.meta.url);
  const [registry, initialRecent, initialJournals] = await Promise.all([
    fetch(labelsURL).then(response => response.ok ? response.json() : {}),
    fetchReportRecords([], 'tracker-summary.json').catch(() => null),
    fetchJournalRecords().catch(() => null),
  ]);
  const openReport = bindReportDialog(board, dialog, registry);
  let recent = initialRecent, journals = initialJournals;
  const decorate = posts => posts.map(post => {
    const project = boardProject(post.project);
    return {
      ...post, project,
      href: new URL(post.href, archiveURL).href,
      projectName: registry[project]?.name || project || '일지',
    };
  });
  const projects = new Map(Object.keys(registry).map(project => [project, []]));
  let recentReports, journalEntries, activityPosts;
  function updatePosts() {
    recentReports = decorate(mergeReportRecords([], recent || []));
    journalEntries = decorate(journals || []);
    for (const rows of projects.values()) rows.length = 0;
    for (const report of recentReports) {
      if (!projects.has(report.project)) projects.set(report.project, []);
      projects.get(report.project).push(report);
    }
    activityPosts = [...recentReports, ...journalEntries].sort((a, b) => Date.parse(b.updated) - Date.parse(a.updated));
  }
  updatePosts();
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
      renderRows(matches);
    } catch {
      if (day === date && title.dataset.project === project && isJournal() === journal) board.textContent = '게시물 목록을 불러오지 못했습니다.';
    }
  }
  async function fetchActivity(signal = AbortSignal.timeout(5000)) {
    const response = await fetch(reportSourceURL('tracker-activity.json'), {cache:'no-cache', signal});
    if (!response.ok) throw new Error('Activity index unavailable');
    const data = await response.json();
    if (!data.all || !data.projects) throw new Error('Invalid activity data');
    return data;
  }
  let activityIndex;
  function updateActivityCounts() {
    if (!activityIndex) return;
    const data = {all: {...activityIndex.all}, projects: boardActivity(activityIndex.projects)};
    for (const {date,project} of journalEntries) {
      data.all[date] = (data.all[date] || 0) + 1;
      if (Object.hasOwn(registry, project)) {
        const counts = data.projects[project] ||= {};
        counts[date] = (counts[date] || 0) + 1;
      }
    }
    activity = data;
    activitySection.hidden = false;
  }
  const activityReady = fetchActivity().then(data => {
    activityIndex = data;
    updateActivityCounts();
    updateActivity(title.dataset.project || '');
  }).catch(() => { activitySection.hidden = true; });
  let allReports;
  async function loadAllPosts() {
    if (isJournal()) {
      if (!journals) throw new Error('Journal index unavailable');
      return journalEntries;
    }
    const pending = allReports ||= fetchReportRecords().then(posts => decorate(mergeReportRecords([], posts)));
    return pending.catch(error => {
      if (allReports === pending) allReports = undefined;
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
    if (!posts.length && !(journal ? journals : recent)) board.textContent = '게시물 목록을 불러오지 못했습니다.';
    else renderRows(posts);
    updateActivity(id);
  }

  function reportRow(report) {
      const link = document.createElement('a');
      const label = document.createElement('span');
      const date = document.createElement('time');
      link.className = 'report-list-row';
      link.setAttribute('aria-haspopup', 'dialog');
      link.href = report.href;
      link.toggleAttribute('data-last-opened', link.href === board.dataset.lastOpenedHref);
      link.dataset.project = report.project;
      link.dataset.projectName = report.projectName;
      label.className = 'report-list-title';
      label.textContent = report.title;
      date.dateTime = report.updated;
      date.dataset.exactTime = exactTime(report.updated);
      date.textContent = date.dataset.exactTime;
      link.append(projectIcon(registry[report.project],report.projectName),label,date);
      return link;
  }

  function emptyIllustration(journal) {
    const icon = journal
      ? `<path fill="var(--green)" fill-opacity=".2" d="M23 17q15-5 29 2 14-7 29-2v34q-16-4-29 2-13-6-29-2z"/>
         <path fill="var(--paper)" d="M27 13q13-4 25 2 12-6 25-2v33q-13-4-25 2-12-6-25-2z"/>
         <path d="M52 15v33M33 22q7-1 13 2m-13 5q7-1 13 2m-13 5q4-1 8 0m17-12 3-1m-3 8q6-3 13-2m-13 9q4-2 9-2"/>
         <path fill="var(--green)" stroke="none" d="M64 11h7v14l-3.5-3-3.5 3z"/>`
      : `<rect x="31" y="13" width="35" height="43" rx="4" fill="var(--green)" fill-opacity=".2" transform="rotate(-8 48 34)"/>
         <path fill="var(--paper)" d="M41 7h22l11 11v30q0 4-4 4H41q-4 0-4-4V11q0-4 4-4z"/>
         <path d="M63 7v8q0 3 3 3h8M45 18h10M45 25h21"/>
         <path stroke="var(--green)" stroke-width="4" d="M47 42v-5m8 5V32m8 10v-8"/>`;
    return `<svg aria-hidden="true" viewBox="0 0 104 64" width="104" height="64"
        fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
      <ellipse cx="52" cy="57" rx="32" ry="3" fill="currentColor" opacity=".12" stroke="none"/>
      <path stroke="var(--green)" d="M13 20v8m-4-4h8m70-13v6m-3-3h6m2 24v4m-2-2h4"/>
      ${icon}
    </svg>`;
  }

  function renderEmpty() {
    const journal = isJournal();
    const panel = document.createElement('div');
    panel.className = 'board-empty';
    panel.innerHTML = emptyIllustration(journal);
    const message = document.createElement('strong');
    const action = document.createElement('button');
    action.type = 'button';
    if (search.value.trim() || day) {
      message.textContent = day ? '이 날짜에 작성된 게시물이 없습니다.' : '일치하는 제목이 없습니다.';
      action.textContent = day ? '전체 날짜 보기' : '검색어 지우기';
      action.onclick = () => {
        const target = day ? activitySection.querySelector('[aria-pressed="true"]') : search;
        void selectDay('');
        target?.focus();
      };
    } else {
      const project = title.dataset.project;
      const otherPosts = journal ? recentReports : journalEntries;
      message.textContent = journal ? '아직 작성된 일지가 없습니다.' : '아직 작성된 보고서가 없습니다.';
      if (otherPosts.some(post => !project || post.project === project)) {
        const tab = tabs.find(tab => !tab.hasAttribute('aria-current'));
        action.textContent = journal ? '보고서 보기' : '일지 보기';
        action.onclick = () => {
          tab.click();
          tab.focus({preventScroll: true});
        };
      }
    }
    panel.append(message);
    if (action.textContent) panel.append(action);
    const hadFocus = board.contains(document.activeElement);
    board.replaceChildren(panel);
    if (hadFocus && action.isConnected) action.focus({preventScroll: true});
  }

  function renderRows(reports) {
    if (!reports.length) return renderEmpty();
    const focusedHref = board.contains(document.activeElement) ? document.activeElement.href : undefined;
    const rows = document.createDocumentFragment();
    let focusTarget;
    for (const report of reports) {
      const row = reportRow(report);
      if (row.href === focusedHref) focusTarget = row;
      rows.append(row);
    }
    board.replaceChildren(rows);
    focusTarget?.focus({preventScroll: true});
  }

  async function openSharedPost(url) {
    const key = isJournal() ? 'journal' : 'report';
    const path = url.searchParams.get(key);
    if (!path) return;
    const matches = href => new URL(href).searchParams.get(key) === path;
    const findRow = () => [...board.querySelectorAll('.report-list-row')].find(row => matches(row.href));
    let row = findRow();
    if (!row) {
      const posts = await loadAllPosts().catch(() => []);
      if (location.href !== url.href || day || search.value.trim() || dialog.open) return;
      row = findRow();
      if (!row) {
        const post = posts.find(post => matches(post.href));
        if (!post) return;
        row = reportRow(post);
        if (!board.querySelector('.report-list-row')) board.replaceChildren(row);
        else board.prepend(row);
      }
    }
    row.scrollIntoView({block: 'nearest'});
    void openReport(row);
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
      renderRows(results);
    } catch {
      if (query === search.value.trim().toLowerCase() && isJournal() === journal) board.textContent = '목록을 불러오지 못했습니다. 검색어를 다시 입력해 주세요.';
    }
  });

  function addProjectButtons() {
    const projectEntries = [...projects].filter(([project]) => project !== 'reddit').sort(([, left], [, right]) => recentTime(right) - recentTime(left));
    for (const [project, reports] of [['', []], ...projectEntries]) {
      if (buttons.has(project)) continue;
      const index = buttons.size;
      const button = document.createElement('button');
      button.type = 'button';
      const label = document.createElement('span');
      label.textContent = project ? registry[project]?.name || reports[0]?.projectName || project : '전체';
      if (project) button.append(projectIcon(registry[project],label.textContent));
      button.append(label);
      button.addEventListener('click', () => {
        const url = new URL(location.href);
        url.searchParams.delete('report');
        url.searchParams.delete('journal');
        if (project) url.searchParams.set('project', project); else url.searchParams.delete('project');
        search.value = '';
        day = '';
        history.pushState(null, '', url);
        show(project);
      });
      buttons.set(project, button);
      (index <= visibleProjectLimit ? nav : extraProjects).append(button);
    }
    if (projectEntries.length > visibleProjectLimit && !toggle.isConnected) nav.append(toggle, extraProjects);
  }
  addProjectButtons();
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
    const url = new URL(location.href);
    const requested = url.searchParams.get('project');
    const project = boardProject(requested);
    if (project !== requested) {
      url.searchParams.set('project', project);
      history.replaceState(history.state, '', url);
    }
    document.title = (isJournal() ? '일지' : '프로젝트 보고서') + ' · 에이전트 아카이브';
    if (extraProjects.contains(buttons.get(project) || null)) showExtra(true);
    show(project);
    void openSharedPost(url);
  };
  window.addEventListener('popstate', restore);
  restore();
  await activityReady;

  const mobile = window.matchMedia('(max-width: 600px), (hover: none) and (pointer: coarse)');
  let refreshTimer;
  let refreshProgress;
  let refreshRequest;
  const refreshInterval = 10000;
  let refreshDueAt = enteredAt.getTime() + refreshInterval;
  const refreshStatus = document.createElement('aside');
  refreshStatus.className = 'archive-refresh';
  refreshStatus.setAttribute('aria-label', '자동 갱신 상태');
  refreshStatus.innerHTML = '<span class="archive-refresh-icon" aria-hidden="true"></span><span class="archive-refresh-last">마지막 갱신 <time data-absolute-time>—</time></span>';
  const progressIcon = refreshStatus.querySelector('.archive-refresh-icon');
  const refreshedAt = refreshStatus.querySelector('time');
  const localDate = new Intl.DateTimeFormat('ko-KR', {
    year: 'numeric', month: 'long', day: 'numeric',
  });
  const localClock = new Intl.DateTimeFormat('ko-KR', {
    hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
  });
  function markRefreshed(at) {
    refreshedAt.dateTime = at.toISOString();
    refreshedAt.textContent = `${localDate.format(at)} ${localClock.format(at)}`;
  }
  markRefreshed(enteredAt);
  const differs = (next, previous) => next !== null && JSON.stringify(next) !== JSON.stringify(previous);
  let away = document.hidden || !document.hasFocus();
  function scheduleRefresh() {
    clearTimeout(refreshTimer);
    if (away || refreshRequest) return;
    if (mobile.matches || document.hidden) return;
    const remaining = Math.max(0, refreshDueAt - Date.now());
    if (!remaining) {
      void refresh();
      return;
    }
    const elapsed = refreshInterval - remaining;
    refreshProgress?.cancel();
    refreshProgress = progressIcon.animate(
      [{ '--archive-refresh-fill': '0%' }, { '--archive-refresh-fill': '100%' }],
      { duration: refreshInterval, delay: -elapsed, fill: 'forwards', easing: 'linear' },
    );
    refreshTimer = setTimeout(refresh, remaining);
  }
  async function refresh() {
    if (away || mobile.matches || document.hidden || refreshRequest) return;
    refreshProgress?.finish();
    const request = refreshRequest = new AbortController();
    const timeout = setTimeout(() => request.abort(), 5000);
    const started = Date.now();
    try {
      const signal = request.signal;
      const previousFull = allReports;
      const [nextRecent, nextJournals, nextActivity, nextFull, previousPosts] = await Promise.all([
        fetchReportRecords([], 'tracker-summary.json', signal).catch(() => null),
        fetchJournalRecords(signal).catch(() => null),
        fetchActivity(signal).catch(() => null),
        previousFull ? fetchReportRecords([], 'tracker-data.json', signal)
          .then(posts => decorate(mergeReportRecords([], posts))).catch(() => null) : null,
        previousFull?.catch(() => null),
      ]);
      if (refreshRequest !== request || mobile.matches || document.hidden) return;
      if ([nextRecent, nextJournals, nextActivity, nextFull].some(result => result !== null)) {
        markRefreshed(new Date());
      }
      // Keep the dialog's return focus target and the expanded list intact.
      if (dialog.open || more.disabled) return;
      const fullChanged = differs(nextFull, previousPosts);
      const recentChanged = differs(nextRecent, recent);
      const journalsChanged = differs(nextJournals, journals);
      const activityChanged = differs(nextActivity, activityIndex);
      if (!fullChanged && !recentChanged && !journalsChanged && !activityChanged) return;
      const scrollX = window.scrollX;
      const scrollY = window.scrollY;
      const visibleRow = [...board.querySelectorAll('.report-list-row')].find(row => {
        const {top, bottom} = row.getBoundingClientRect();
        return bottom > 0 && top < window.innerHeight;
      });
      const rowTop = visibleRow?.getBoundingClientRect().top;
      const calendarScroll = activitySection.querySelector('.activity-scroll');
      const calendarLeft = calendarScroll.scrollLeft;
      const calendarAtEnd = calendarScroll.scrollWidth - calendarScroll.clientWidth - calendarLeft <= 1;
      recent = nextRecent ?? recent;
      journals = nextJournals ?? journals;
      activityIndex = nextActivity ?? activityIndex;
      if (fullChanged) {
        allReports = Promise.resolve(nextFull);
        for (const project of expanded.keys()) {
          expanded.set(project, nextFull.filter(report => !project || report.project === project));
        }
      }
      if (recentChanged || journalsChanged) updatePosts();
      if (activityChanged || journalsChanged) updateActivityCounts();
      addProjectButtons();
      const query = search.value.trim().toLowerCase();
      const project = title.dataset.project;
      const posts = isJournal() ? journalEntries : nextFull ?? previousPosts;
      if (query || day) {
        // Refresh filtered rows directly so the loading message cannot collapse the page.
        if (posts && (isJournal() ? journalsChanged : fullChanged)) {
          const matches = query
            ? posts.filter(post => post.title.toLowerCase().includes(query))
            : posts.filter(post => post.date === day && (!project || post.project === project));
          renderRows(matches);
        }
        updateActivity(project);
      } else if ((isJournal() ? journalsChanged : recentChanged || fullChanged) ||
                 (board.querySelector('.board-empty') && (recentChanged || journalsChanged))) {
        show(project);
      } else {
        updateActivity(project);
      }
      if (!calendarAtEnd) calendarScroll.scrollLeft = calendarLeft;
      const replacement = visibleRow && [...board.querySelectorAll('.report-list-row')]
        .find(row => row.href === visibleRow.href);
      window.scrollTo({
        left: scrollX,
        top: replacement ? window.scrollY + replacement.getBoundingClientRect().top - rowTop : scrollY,
        behavior: 'instant',
      });
    } finally {
      clearTimeout(timeout);
      if (refreshRequest === request) {
        refreshRequest = undefined;
        refreshDueAt = started + refreshInterval;
        if (refreshDueAt <= Date.now()) refreshDueAt = Date.now() + refreshInterval;
        scheduleRefresh();
      }
    }
  }
  function updatePresence() {
    const inactive = document.hidden || !document.hasFocus();
    if (inactive === away) return;
    away = inactive;
    if (!away) {
      scheduleRefresh();
      return;
    }
    clearTimeout(refreshTimer);
    refreshRequest?.abort();
    refreshRequest = undefined;
    refreshProgress?.pause();
  }
  document.addEventListener('visibilitychange', updatePresence);
  window.addEventListener('blur', updatePresence);
  window.addEventListener('focus', updatePresence);
  function updateRefreshMode() {
    if (mobile.matches) {
      clearTimeout(refreshTimer);
      refreshRequest?.abort();
      refreshRequest = undefined;
      refreshProgress?.cancel();
      refreshStatus.remove();
      return;
    }
    document.body.append(refreshStatus);

    scheduleRefresh();
  }
  mobile.addEventListener('change', updateRefreshMode);
  updateRefreshMode();
} catch {
  board.textContent = '게시물 목록을 불러오지 못했습니다.';
} finally { void finishPageLoading(); }
