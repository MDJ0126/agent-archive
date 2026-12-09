import {loadReportContent} from './report-content.mjs?v=journal';

export function bindReportDialog(board, dialog) {
  const heading = dialog.querySelector('#report-dialog-title');
  const project = dialog.querySelector('.report-project-label');
  const date = dialog.querySelector('.report-published');
  const content = dialog.querySelector('.post-body');
  const scrollArea = dialog.querySelector('.report-dialog-scroll');
  const status = dialog.querySelector('.report-dialog-status');
  const statusText = status.querySelector('[data-report-status]');
  const copy = dialog.querySelector('[data-copy-url]');
  const copyText = copy.querySelector('[data-copy-text]');
  let opener;
  let request;
  let pressedBackdrop;

  function getShareURL(key, path) {
    const url = new URL(location.href);
    const project = url.searchParams.get('project');
    url.search = '';
    url.hash = '';
    if (project) url.searchParams.set('project', project);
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
    const url = new URL(location.href);
    const shared = new URL(copy.dataset.copyUrl).searchParams;
    for (const key of ['report', 'journal']) {
      if (url.searchParams.has(key) && url.searchParams.get(key) === shared.get(key)) {
        url.searchParams.delete(key);
        history.replaceState(history.state, '', url);
      }
    }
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
        event.ctrlKey || !event.deltaY) return;
    const unit = event.deltaMode === WheelEvent.DOM_DELTA_PAGE ? scrollArea.clientHeight
      : event.deltaMode === WheelEvent.DOM_DELTA_LINE ? parseFloat(getComputedStyle(scrollArea).lineHeight) || 16
      : 1;
    if (event.cancelable) event.preventDefault();
    scrollArea.scrollTop += event.deltaY * unit;
  }

  board.addEventListener('click', event => {
    const link = event.target.closest('a.report-list-row');
    if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey ||
        event.ctrlKey || event.shiftKey || event.altKey || dialog.open) return;
    event.preventDefault();
    void open(link);
  });

  async function open(link) {
    if (dialog.open) return;
    const params = new URL(link.href).searchParams;
    const journal = params.has('journal');
    const key = journal ? 'journal' : 'report';
    const path = params.get(key);
    if (!path) return;

    board.querySelector('[data-last-opened]')?.removeAttribute('data-last-opened');
    opener = link;
    board.dataset.lastOpenedHref = link.href;
    opener.setAttribute('data-last-opened', '');
    request = new AbortController();
    const signal = request.signal;
    heading.textContent = link.querySelector('.report-list-title').textContent;
    project.replaceChildren(link.firstElementChild.cloneNode(true), link.dataset.projectName);
    const published = link.querySelector('time');
    date.dateTime = published.dateTime;
    date.textContent = published.dataset.exactTime;
    copy.dataset.copyUrl = getShareURL(key, path).href;
    copyText.textContent = '링크 복사';
    copy.removeAttribute('data-copied');
    status.dataset.state = 'loading';
    statusText.textContent = '불러오는 중';
    content.replaceChildren();
    dialog.showModal();
    document.addEventListener('wheel', scrollFromOutsideBody, {capture: true, passive: false});
    scrollArea.scrollTop = 0;

    try {
      const report = await loadReportContent(path, AbortSignal.any([signal, AbortSignal.timeout(10000)]), {journal});
      if (signal.aborted) return;
      heading.textContent = report.title || heading.textContent;
      content.append(report.body);
      statusText.textContent = '';
    } catch {
      if (!signal.aborted) {
        status.dataset.state = 'error';
        statusText.textContent = '게시물을 불러오지 못했습니다. 닫은 뒤 다시 열어 주세요.';
      }
    }
  }

  return open;
}
