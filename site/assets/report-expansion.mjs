import {loadReportContent} from './report-content.mjs?v=journal';

export function bindReportExpansion(board, template) {
  const panel = template.content.firstElementChild.cloneNode(true);
  const heading = panel.querySelector('h2');
  const project = panel.querySelector('.report-project-label');
  const date = panel.querySelector('.report-published');
  const content = panel.querySelector('.post-body');
  const status = panel.querySelector('[data-report-status]');
  const reveal = panel.querySelector('.report-expansion-reveal');
  const inner = panel.querySelector('.report-expansion-inner');
  const copy = panel.querySelector('[data-copy-url]');
  const copyText = copy.querySelector('[data-copy-text]');
  let opener;
  let request;
  let animation;

  function close() {
    if (!opener) return;
    request.abort();
    animation?.cancel();
    opener.setAttribute('aria-expanded', 'false');
    opener.removeAttribute('aria-controls');
    panel.remove();
    opener = undefined;
  }

  panel.querySelector('[data-report-close]').addEventListener('click', () => {
    const row = opener;
    close();
    row.focus();
  });

  board.addEventListener('click', async event => {
    const link = event.target.closest('a.report-list-row');
    if (!link || event.defaultPrevented || event.button !== 0 ||
        event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const params = new URL(link.href).searchParams;
    const journal = params.has('journal');
    const path = params.get(journal ? 'journal' : 'report');
    if (!path) return;
    event.preventDefault();

    const wasOpen = link === opener;
    close();
    if (wasOpen) return;

    board.querySelector('[data-last-opened]')?.removeAttribute('data-last-opened');
    opener = link;
    board.dataset.lastOpenedHref = link.href;
    link.setAttribute('data-last-opened', '');
    link.setAttribute('aria-expanded', 'true');
    link.setAttribute('aria-controls', panel.id);
    request = new AbortController();
    const signal = request.signal;
    heading.textContent = link.querySelector('.report-list-title').textContent;
    project.replaceChildren(link.firstElementChild.cloneNode(true), link.dataset.projectName);
    const published = link.querySelector('time');
    date.dateTime = published.dateTime;
    date.textContent = published.dataset.exactTime;
    copy.dataset.copyUrl = link.href;
    copyText.textContent = '링크 복사';
    copy.removeAttribute('data-copied');
    inner.hidden = true;
    panel.dataset.state = 'loading';
    status.textContent = '게시물을 불러오는 중입니다.';
    content.replaceChildren();
    link.after(panel);

    try {
      const [report] = await Promise.all([
        loadReportContent(path, AbortSignal.any([signal, AbortSignal.timeout(10000)]), {journal}),
        new Promise(resolve => setTimeout(resolve, 160)),
      ]);
      if (signal.aborted) return;
      content.append(report.body);
      const images = [...content.querySelectorAll('img[src]')];
      if (images.length) {
        await Promise.race([
          Promise.allSettled(images.map(image => image.decode())),
          new Promise(resolve => setTimeout(resolve, 400)),
        ]);
      }
      if (signal.aborted) return;
      heading.textContent = report.title || heading.textContent;
      status.textContent = '';
      panel.dataset.state = 'ready';
      inner.hidden = false;
      animation = reveal.animate(
        [{gridTemplateRows: '0fr'}, {gridTemplateRows: '1fr'}],
        {duration: 420, easing: 'cubic-bezier(.4, 0, .2, 1)'},
      );
    } catch {
      if (!signal.aborted) {
        panel.dataset.state = 'error';
        status.textContent = '게시물을 불러오지 못했습니다. 접은 뒤 다시 열어 주세요.';
      }
    }
  });

  return {close, get open() { return Boolean(opener); }};
}
