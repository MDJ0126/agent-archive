import {downloadReportAsset, showReportActionStatus} from './report-download.mjs';

const isGif = url => /\.gif$/i.test(new URL(url).pathname);

export function createImageFormatBadge(url) {
  const extension = /\.(apng|avif|bmp|gif|heic|heif|ico|jpe?g|jxl|png|svg|tiff?|webp)$/i.exec(new URL(url).pathname)?.[1].toUpperCase();
  if (!extension) return;
  const format = {JPG: 'JPEG', TIF: 'TIFF'}[extension] || extension;
  const badge = document.createElement('span');
  badge.className = 'report-image-format';
  badge.textContent = format;
  return badge;
}

export function bindImageMenus(container) {
  container.addEventListener('click', event => {
    const toggle = event.target.closest('.report-image-menu');
    const open = container.querySelector('.report-image-menu[aria-expanded="true"]');
    open?.setAttribute('aria-expanded', 'false');
    if (toggle && toggle !== open) toggle.setAttribute('aria-expanded', 'true');
  });
}

export function addReportImageActions(body, {zoom = true} = {}) {
  for (const image of body.querySelectorAll('img[src]')) {
    const link = image.closest('a');
    const media = link || image;
    if (media.closest('.report-image-frame')) continue;

    const frame = document.createElement('span');
    frame.className = 'report-image-frame';
    frame.dataset.imageUrl = image.src;
    frame.dataset.imageAlt = image.alt;
    if (image.classList.contains('report-media-image')) {
      frame.classList.add('report-image-reserved');
      const width = image.style.getPropertyValue('--report-image-width');
      if (width) frame.style.setProperty('--report-image-width', width);
    }
    if (image.dataset.spriteSheet) frame.dataset.spriteSheet = image.dataset.spriteSheet;
    const actions = document.createElement('span');
    actions.className = 'report-image-actions';
    actions.setAttribute('role', 'group');
    actions.setAttribute('aria-label', '이미지 작업');
    const gif = isGif(image.src);
    const controls = gif
      ? [['frame', '현재 프레임 복사'], ['gif', 'GIF 복사'], ['download', '다운로드']]
      : [['copy', '이미지 복사'], ['download', '다운로드']];
    for (const [kind, label] of controls) {
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.imageAction = kind;
      const accessibleLabel = kind === 'frame' ? '현재 프레임을 PNG로 복사' : label;
      if (kind === 'frame') {
        button.disabled = true;
      }
      button.setAttribute('aria-label', image.alt ? `${accessibleLabel}, ${image.alt}` : accessibleLabel);
      const icon = document.createElement('span');
      icon.className = kind === 'download' ? 'report-image-download-icon' : 'report-dialog-copy-icon';
      icon.setAttribute('aria-hidden', 'true');
      button.append(icon, label);
      actions.append(button);
    }
    if (zoom) {
      const enlarge = document.createElement('button');
      enlarge.className = 'report-image-enlarge';
      enlarge.type = 'button';
      enlarge.setAttribute('aria-haspopup', 'dialog');
      const icon = document.createElement('span');
      icon.className = 'report-image-enlarge-icon';
      icon.setAttribute('aria-hidden', 'true');
      icon.textContent = '↗';
      enlarge.append(icon, '이미지 크게 보기');
      actions.append(enlarge);
    }
    media.replaceWith(frame);
    if (zoom && !gif) {
      const trigger = link || document.createElement('button');
      if (!link) {
        trigger.type = 'button';
        trigger.append(image);
      }
      trigger.classList.add('report-image-zoom');
      trigger.setAttribute('aria-haspopup', 'dialog');
      trigger.setAttribute('aria-label', image.alt ? `${image.alt} 확대 보기` : '이미지 확대 보기');
      frame.append(trigger, actions);
    } else {
      frame.append(media, actions);
    }
    const menu = document.createElement('button');
    menu.type = 'button';
    menu.className = 'report-image-menu';
    menu.textContent = '•••';
    menu.setAttribute('aria-label', '이미지 작업');
    menu.setAttribute('aria-expanded', 'false');
    actions.before(menu);
    const format = createImageFormatBadge(image.src);
    if (format) frame.append(format);
  }
}

async function fetchImage(url, signal) {
  const response = await fetch(url, {signal});
  if (!response.ok) throw new Error(`Image HTTP ${response.status}`);
  return response.blob();
}

function canvasPng(canvas) {
  return new Promise((resolve, reject) => canvas.toBlob(
    png => png ? resolve(png) : reject(new Error('PNG conversion failed')), 'image/png',
  ));
}

async function pngImage(blob) {
  if (blob.type === 'image/png') return blob;
  const bitmap = await createImageBitmap(blob);
  try {
    const canvas = document.createElement('canvas');
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    canvas.getContext('2d').drawImage(bitmap, 0, 0);
    return await canvasPng(canvas);
  } finally {
    bitmap.close();
  }
}

export async function runReportImageAction(button, status, signal) {
  const frame = button.closest('.report-image-frame');
  const url = new URL(frame.dataset.imageUrl);
  const action = button.dataset.imageAction;
  const copy = action !== 'download';
  button.disabled = true;
  let message;
  try {
    if (copy) {
      if (!navigator.clipboard?.write || !globalThis.ClipboardItem) throw new Error('Clipboard unavailable');
      const canvas = action !== 'copy' && frame.querySelector('.report-gif-canvas');
      const gifType = action === 'gif' && ['image/gif', 'web image/gif'].find(type => ClipboardItem.supports?.(type));
      const source = !canvas || gifType ? fetchImage(url, signal) : undefined;
      const formats = {'image/png': canvas ? canvasPng(canvas) : source.then(pngImage)};
      if (action === 'gif') {
        // Match the browser's image paste formats and additionally preserve the GIF bytes where supported.
        if (ClipboardItem.supports?.('text/html') !== false) {
          const image = document.createElement('img');
          image.src = url.href;
          image.alt = frame.dataset.imageAlt;
          formats['text/html'] = new Blob([image.outerHTML], {type: 'text/html'});
        }
        if (gifType) formats[gifType] = source.then(blob => new Blob([blob], {type: 'image/gif'}));
      }
      // Submit the pending data while the click still grants clipboard access.
      await Promise.all([navigator.clipboard.write([new ClipboardItem(formats)]), ...Object.values(formats)]);
      message = action === 'gif' ? (gifType ? 'GIF와 붙여넣기용 이미지를 복사했습니다.' : '붙여넣기용 이미지를 복사했습니다.')
        : action === 'frame' ? '현재 프레임을 PNG로 복사했습니다.' : '이미지를 복사했습니다.';
    } else {
      await downloadReportAsset(url, signal);
      message = '이미지 다운로드를 시작했습니다.';
    }
  } catch {
    message = copy ? '이미지를 복사하지 못했습니다.' : '이미지를 다운로드하지 못했습니다.';
  } finally {
    button.disabled = false;
  }
  if (signal.aborted) return;
  showReportActionStatus(status, message);
}
