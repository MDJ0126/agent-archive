import {playReportGifs} from './report-gif-player.mjs?v=attachment-download';
import {bindImageMenus, addReportImageActions, runReportImageAction} from './report-image-actions.mjs?v=touch-menu';

export function openReportImageViewer(parent, media, trigger, {startWithSheet = false} = {}) {
  const {imageUrl, imageAlt, spriteSheet} = media.dataset;
  media.dispatchEvent(new Event('report-gif-pause'));
  const viewer = document.createElement('dialog');
  viewer.className = 'report-image-viewer';
  viewer.setAttribute('aria-label', imageAlt || '이미지 보기');

  const scroll = document.createElement('div');
  scroll.className = 'report-image-viewer-scroll';
  scroll.tabIndex = -1;
  scroll.autofocus = true;
  const image = document.createElement('img');
  image.src = imageUrl;
  image.alt = imageAlt;
  if (spriteSheet) image.dataset.spriteSheet = spriteSheet;
  scroll.append(image);
  bindImageMenus(scroll);
  addReportImageActions(scroll, {zoom: false});

  const status = document.createElement('span');
  status.className = 'report-image-status';
  status.setAttribute('role', 'status');
  status.hidden = true;
  viewer.append(scroll, status);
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
