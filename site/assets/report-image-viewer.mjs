import {playReportGifs} from './report-gif-player.mjs';
import {addReportImageActions, runReportImageAction} from './report-image-actions.mjs?v=gif-player';

export function openReportImageViewer(parent, media, trigger, {startWithSheet = false} = {}) {
  const {imageUrl, imageAlt, spriteSheet} = media.dataset;
  media.dispatchEvent(new Event('report-gif-pause'));
  const viewer = document.createElement('dialog');
  viewer.className = 'report-image-viewer';
  const panel = document.createElement('div');
  panel.className = 'report-image-viewer-panel';
  const toolbar = document.createElement('div');
  toolbar.className = 'report-image-viewer-toolbar';
  const title = document.createElement('h2');
  title.textContent = imageAlt || '이미지 보기';
  viewer.setAttribute('aria-label', title.textContent);
  const source = document.createElement('a');
  source.className = 'report-dialog-source';
  source.href = startWithSheet && spriteSheet ? spriteSheet : imageUrl;
  source.target = '_blank';
  source.rel = 'noopener noreferrer';
  source.textContent = '원본 파일 ↗';
  const close = document.createElement('button');
  close.type = 'button';
  close.textContent = '닫기';
  close.autofocus = true;
  close.onclick = () => viewer.close();
  toolbar.append(title, source, close);

  const scroll = document.createElement('div');
  scroll.className = 'report-image-viewer-scroll';
  const image = document.createElement('img');
  image.src = imageUrl;
  image.alt = imageAlt;
  if (spriteSheet) image.dataset.spriteSheet = spriteSheet;
  scroll.append(image);
  addReportImageActions(scroll, {zoom: false});

  const status = document.createElement('span');
  status.className = 'report-image-status';
  status.setAttribute('role', 'status');
  status.hidden = true;
  panel.append(toolbar, scroll, status);
  viewer.append(panel);
  const controller = new AbortController();
  scroll.addEventListener('click', event => {
    const action = event.target.closest('button[data-image-action]');
    if (action) void runReportImageAction(action, status, controller.signal);
  });
  viewer.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    event.stopPropagation();
    event.preventDefault();
    viewer.close();
  });
  viewer.addEventListener('cancel', event => {
    event.stopPropagation();
    event.preventDefault();
    viewer.close();
  });
  let backdrop;
  viewer.addEventListener('pointerdown', event => { backdrop = event.target === viewer; });
  viewer.addEventListener('click', event => {
    if (backdrop && event.target === viewer) viewer.close();
  });
  viewer.addEventListener('close', () => {
    controller.abort();
    viewer.remove();
    trigger.focus({preventScroll: true});
  }, {once: true});
  parent.append(viewer);
  viewer.showModal();
  playReportGifs(scroll, scroll, controller.signal, {startWithSheet});
}
