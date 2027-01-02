import {boardProject} from './project-identity.mjs?v=pixel-studio';
import {journalReportCommits} from './journal-report-commits.mjs';
import {loadReportContent} from './report-content.mjs?v=media-first';
import {exactTime} from './relative-time.mjs';
import {journalMarkdownURL, projectIcon, reportMarkdownURL} from './report-source.mjs?v=journal';
import {bindImageMenus, addReportImageActions, runReportImageAction} from './report-image-actions.mjs?v=touch-menu';
import {playReportGifs} from './report-gif-player.mjs?v=attachment-download';
import {openReportImageViewer} from './report-image-viewer.mjs?v=touch-menu';
import {observeReportImageLoading} from './report-image-loading.mjs';

const archive = new URL('../', import.meta.url);

function postTarget(url) {
  let key, path;
  if (url.origin === archive.origin && url.pathname.startsWith(archive.pathname)) {
    const page = url.pathname.slice(archive.pathname.length);
    if (/^(?:index\.html|journal\/(?:index\.html)?|read\/index\.html)?$/.test(page)) {
      key = url.searchParams.has('journal') ? 'journal' : 'report';
      path = url.searchParams.get(key);
    } else if (/^projects\/[a-z0-9-]+\/reports\/[^/]+\.html$/.test(page)) {
      key = 'report';
      path = page;
    }
  } else if (url.protocol === 'https:') {
    const source = /^\/mdj0126\/agent-archive-reports\/(?:blob\/|refs\/heads\/)?[\w.-]+\/(.+)$/i.exec(url.pathname)?.[1];
    if (source && ['github.com', 'raw.githubusercontent.com'].includes(url.host)) {
      const report = /^reports\/projects\/([a-z0-9-]+)\/posts\/([^/]+)\.md$/.exec(source);
      const journal = /^journals\/entries\/([^/]+\.md)$/.exec(source);
      if (report) {
        key = 'report';
        path = 'projects/' + report[1] + '/reports/' + report[2] + '.html';
      } else if (journal) {
        key = 'journal';
        path = decodeURIComponent(journal[1]);
      }
    }
  }
  if (!path) return;
  const source = key === 'journal' ? journalMarkdownURL(path) : reportMarkdownURL(path);
  return {key, path, source: source.href};
}

function targetOf(link) {
  try { return postTarget(new URL(link.href)); } catch { return undefined; }
}

function normalClick(event) {
  return !event.defaultPrevented && event.button === 0 && !event.metaKey &&
    !event.ctrlKey && !event.shiftKey && !event.altKey;
}

function groupRelatedReports(body) {
  const related = [];
  for (const paragraph of body.querySelectorAll('p')) {
    for (const link of paragraph.querySelectorAll('a[href]')) {
      const commit = /^https:\/\/github\.com\/MDJ0126\/agent-archive-reports\/commit\/([a-f0-9]{10,40})$/i.exec(link.href);
      if (commit && journalReportCommits[commit[1]] && link.textContent.trim() === '관련 보고서') {
        link.href = 'https://github.com/MDJ0126/agent-archive-reports/blob/main/' + journalReportCommits[commit[1]];
      }
    }
    const children = [...paragraph.children];
    const links = children.filter(element => element.matches('a[href]') &&
      targetOf(element)?.key === 'report');
    if (!links.some(link => link.textContent.trim() === '관련 보고서') ||
        [...paragraph.childNodes].some(node => node.nodeType === Node.TEXT_NODE && node.textContent.trim() && node.textContent.trim() !== '·') ||
        children.some(element => !links.includes(element) && !element.matches('img, br'))) continue;

    const previous = paragraph.previousElementSibling;
    if (previous?.matches('.report-related') && !paragraph.querySelector('img')) {
      previous.append(...links);
      [...previous.querySelectorAll('a')].forEach((link, i) => { link.textContent = '보고서 ' + (i + 1); });
      related.push(...links);
      paragraph.remove();
      continue;
    }
    const group = document.createElement('div');
    group.className = 'report-related';
    group.setAttribute('role', 'group');
    group.setAttribute('aria-label', '관련 보고서');
    const label = document.createElement('div');
    label.className = 'report-related-label';
    label.textContent = '관련 보고서';
    group.append(label);
    links.forEach((link, index) => {
      link.textContent = links.length === 1 ? '보고서 열기' : `보고서 ${index + 1}`;
      group.append(link);
    });
    related.push(...links);
    paragraph.after(group);
    if (paragraph.querySelector('img')) paragraph.classList.add('report-related-media');
    else paragraph.remove();
  }
  return related;
}

export function bindReportDialog(board, dialog, registry) {
  const heading = dialog.querySelector('#report-dialog-title');
  const project = dialog.querySelector('.report-project-label');
  const date = dialog.querySelector('.report-published');
  const content = dialog.querySelector('.post-body');
  bindImageMenus(content);
  const scrollArea = dialog.querySelector('.report-dialog-scroll');
  const viewport = scrollArea.closest('.report-dialog-viewport');
  const status = dialog.querySelector('.report-dialog-status');
  const statusText = status.querySelector('[data-report-status]');
  const copy = dialog.querySelector('[data-copy-url]');
  const copyText = copy.querySelector('[data-copy-text]');
  const repository = dialog.querySelector('[data-report-source]');
  const imageStatus = dialog.querySelector('[data-report-image-status]');
  const back = dialog.querySelector('[data-report-back]');
  const forward = dialog.querySelector('[data-report-forward]');
  let opener;
  let openedAt;
  let request;
  let pressedBackdrop;
  let entries = [];
  let position = 0;
  const reportTitles = new Map();

  function updateScrollFades() {
    const {scrollTop, scrollHeight, clientHeight, offsetWidth, clientWidth} = scrollArea;
    viewport.toggleAttribute('data-scroll-above', scrollTop > 1);
    viewport.toggleAttribute('data-scroll-below', scrollHeight - clientHeight - scrollTop > 1);
    viewport.style.setProperty('--report-scrollbar-width', `${offsetWidth - clientWidth}px`);
  }

  scrollArea.addEventListener('scroll', updateScrollFades, {passive: true});
  const scrollResize = new ResizeObserver(updateScrollFades);
  scrollResize.observe(scrollArea);
  scrollResize.observe(content);
  scrollResize.observe(status);

  function loadReportTitle(source) {
    if (!reportTitles.has(source)) {
      const pending = fetch(source, {signal: AbortSignal.timeout(5000)}).then(async response => {
        if (!response.ok) return;
        const metadata = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(await response.text())?.[1];
        return /^title:[ \t]*(.+)$/m.exec(metadata || '')?.[1].trim();
      }).catch(() => undefined);
      reportTitles.set(source, pending);
    }
    return reportTitles.get(source);
  }

  function getShareURL(key, path) {
    const url = new URL(key === 'journal' ? 'journal/' : 'index.html', archive);
    const filter = new URLSearchParams(location.search).get('project');
    if (filter) url.searchParams.set('project', filter);
    url.searchParams.set(key, path);
    return url;
  }

  async function close() {
    if (!dialog.open || dialog.classList.contains('is-closing')) return;
    request?.abort();
    dialog.classList.add('is-closing');
    await Promise.allSettled(dialog.getAnimations().map(animation => animation.finished));
    dialog.close();
    document.removeEventListener('wheel', scrollFromOutsideBody, true);
    dialog.classList.remove('is-closing');
    if (location.href === openedAt) {
      const url = new URL(openedAt);
      url.searchParams.delete('report');
      url.searchParams.delete('journal');
      history.replaceState(history.state, '', url);
    }
    entries = [];
    opener?.focus({preventScroll: true});
  }

  dialog.querySelector('[data-report-close]').addEventListener('click', close);
  dialog.addEventListener('cancel', event => {
    event.preventDefault();
    void close();
  });
  dialog.addEventListener('pointerdown', event => { pressedBackdrop = event.target === dialog; });
  dialog.addEventListener('click', event => {
    if (pressedBackdrop && event.target === dialog) void close();
  });
  function scrollFromOutsideBody(event) {
    if (!dialog.contains(event.target) || scrollArea.contains(event.target) ||
        event.target.closest('.report-image-viewer') ||
        event.ctrlKey || !event.deltaY) return;
    const unit = event.deltaMode === WheelEvent.DOM_DELTA_PAGE ? scrollArea.clientHeight
      : event.deltaMode === WheelEvent.DOM_DELTA_LINE ? parseFloat(getComputedStyle(scrollArea).lineHeight) || 16
      : 1;
    if (event.cancelable) event.preventDefault();
    scrollArea.scrollTop += event.deltaY * unit;
  }

  board.addEventListener('click', event => {
    const link = event.target.closest('a.report-list-row');
    if (!link || !normalClick(event) || dialog.open || !targetOf(link)) return;
    event.preventDefault();
    void open(link);
  });

  function markSelected(link) {
    board.querySelector('[data-last-opened]')?.removeAttribute('data-last-opened');
    opener = link;
    board.dataset.lastOpenedHref = link.href;
    opener.setAttribute('data-last-opened', '');
  }

  function entryFor(target, row, label) {
    const time = row?.querySelector('time');
    return {
      ...target, row, title: row?.querySelector('.report-list-title').textContent || label,
      projectId: row?.dataset.project || /^projects\/([^/]+)/.exec(target.path)?.[1],
      date: time?.dateTime, scroll: 0,
    };
  }

  function updateHeading(entry) {
    repository.href = entry.source.replace(
      'https://raw.githubusercontent.com/MDJ0126/agent-archive-reports/refs/heads/main/',
      'https://github.com/MDJ0126/agent-archive-reports/blob/main/',
    );
    heading.textContent = entry.title;
    const id = boardProject(entry.projectId);
    const name = entry.row?.dataset.projectName || registry[id]?.name || id;
    project.hidden = !name;
    if (name) project.replaceChildren(projectIcon(registry[id], name), name);
    date.hidden = !entry.date;
    date.dateTime = entry.date || '';
    date.textContent = entry.date ? exactTime(entry.date) : '';
  }

  function showBody(entry) {
    const body = entry.report.body.cloneNode(true);
    observeReportImageLoading(body);
    content.append(body);
    playReportGifs(content, scrollArea, request.signal, {
      openSheet: (frame, trigger) => openReportImageViewer(dialog, frame, trigger, {startWithSheet: true}),
    });
    statusText.textContent = '';
    scrollArea.scrollTop = entry.scroll;
    updateScrollFades();
    if (!entry.related?.length) return;
    const visibleLinks = [...content.querySelectorAll('.report-related a')];
    entry.related.forEach((link, index) => {
      void loadReportTitle(targetOf(link).source).then(title => {
        if (title) link.textContent = visibleLinks[index].textContent = title;
      });
    });
  }

  async function showEntry() {
    const entry = entries[position];
    request?.abort();
    request = new AbortController();
    const signal = request.signal;
    if (entry.row?.isConnected) markSelected(entry.row);
    back.disabled = position === 0;
    forward.disabled = position === entries.length - 1;
    updateHeading(entry);
    copy.dataset.copyUrl = getShareURL(entry.key, entry.path).href;
    copyText.textContent = '링크 복사';
    copy.removeAttribute('data-copied');
    status.dataset.state = 'loading';
    statusText.textContent = '불러오는 중';
    imageStatus.hidden = true;
    content.replaceChildren();
    scrollArea.scrollTop = 0;
    updateScrollFades();

    if (entry.report) {
      showBody(entry);
      return;
    }
    try {
      const report = await loadReportContent(entry.path, AbortSignal.any([signal, AbortSignal.timeout(10000)]), {journal: entry.key === 'journal'});
      if (signal.aborted) return;
      entry.related = groupRelatedReports(report.body);
      addReportImageActions(report.body);
      entry.report = report;
      entry.title = report.title || entry.title;
      entry.date = report.date || entry.date;
      entry.projectId = report.project || entry.projectId;
      updateHeading(entry);
      showBody(entry);
    } catch {
      if (!signal.aborted) {
        status.dataset.state = 'error';
        statusText.textContent = '게시물을 불러오지 못했습니다. 닫은 뒤 다시 열어 주세요.';
      }
    }
  }

  function move(next) {
    if (next < 0 || next >= entries.length || dialog.classList.contains('is-closing')) return;
    entries[position].scroll = scrollArea.scrollTop;
    position = next;
    void showEntry();
    heading.focus({preventScroll: true});
  }

  back.addEventListener('click', () => move(position - 1));
  forward.addEventListener('click', () => move(position + 1));
  content.addEventListener('click', event => {
    const zoom = event.target.closest('.report-image-zoom, .report-image-enlarge');
    if (zoom && normalClick(event)) {
      event.preventDefault();
      openReportImageViewer(dialog, zoom.closest('.report-image-frame'), zoom);
      return;
    }
    const imageAction = event.target.closest('button[data-image-action]');
    if (imageAction) {
      void runReportImageAction(imageAction, imageStatus, request.signal);
      return;
    }
    const link = event.target.closest('a[href]');
    if (!link || !normalClick(event)) return;
    const target = targetOf(link);
    if (!target) return;
    event.preventDefault();
    if (target.source === entries[position].source || dialog.classList.contains('is-closing')) return;
    const row = [...board.querySelectorAll('a.report-list-row')].find(item => targetOf(item)?.source === target.source);
    entries.splice(position + 1, entries.length, entryFor(target, row, link.textContent.trim() || target.path));
    move(position + 1);
  });

  function open(link) {
    const target = targetOf(link);
    if (!target || dialog.open) return;
    openedAt = location.href;
    entries = [entryFor(target, link)];
    position = 0;
    void showEntry();
    dialog.showModal();
    document.addEventListener('wheel', scrollFromOutsideBody, {capture: true, passive: false});
  }

  return open;
}
