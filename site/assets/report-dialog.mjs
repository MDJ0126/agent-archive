import {loadReportContent} from './report-content.mjs';

export function bindReportDialog(board, dialog) {
  const heading = dialog.querySelector('#report-dialog-title');
  const content = dialog.querySelector('.post-body');
  const scrollArea = dialog.querySelector('.report-dialog-scroll');
  const status = dialog.querySelector('.report-dialog-status');
  const copy = dialog.querySelector('[data-copy-url]');
  let opener;
  let request;
  let pressedBackdrop;

  async function close() {
    if (!dialog.open || dialog.classList.contains('is-closing')) return;
    request?.abort();
    dialog.classList.add('is-closing');
    await Promise.allSettled(dialog.getAnimations().map(animation => animation.finished));
    dialog.close();
    dialog.classList.remove('is-closing');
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

  board.addEventListener('click', async event => {
    const link = event.target.closest('a.report-list-row');
    if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey ||
        event.ctrlKey || event.shiftKey || event.altKey || dialog.open) return;
    const path = new URL(link.href).searchParams.get('report');
    if (!path) return;
    event.preventDefault();

    opener = link;
    request = new AbortController();
    const signal = request.signal;
    heading.textContent = link.querySelector('.report-list-title').textContent;
    copy.dataset.copyUrl = link.href;
    copy.textContent = '링크 복사';
    status.textContent = '게시물을 불러오는 중입니다.';
    content.replaceChildren();
    dialog.showModal();
    scrollArea.scrollTop = 0;

    try {
      const report = await loadReportContent(path, AbortSignal.any([signal, AbortSignal.timeout(10000)]));
      if (signal.aborted) return;
      heading.textContent = report.title || heading.textContent;
      content.append(report.body);
      status.textContent = '';
    } catch {
      if (!signal.aborted) status.textContent = '게시물을 불러오지 못했습니다. 닫은 뒤 다시 열어 주세요.';
    }
  });
}
