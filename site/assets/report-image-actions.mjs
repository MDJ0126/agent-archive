export function addReportImageActions(body) {
  for (const image of body.querySelectorAll('img[src]')) {
    const link = image.closest('a');
    const media = link || image;
    if (media.closest('.report-image-frame')) continue;

    const frame = document.createElement('span');
    frame.className = 'report-image-frame';
    const actions = document.createElement('span');
    actions.className = 'report-image-actions';
    for (const [kind, label] of [['copy', '복사'], ['download', '다운로드']]) {
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.imageAction = kind;
      button.title = kind === 'copy' && /\.gif$/i.test(new URL(image.src).pathname)
        ? 'GIF 첫 프레임 복사' : `이미지 ${label}`;
      button.setAttribute('aria-label', image.alt ? `${button.title}, ${image.alt}` : button.title);
      const icon = document.createElement('span');
      icon.className = kind === 'copy' ? 'report-dialog-copy-icon' : 'report-image-download-icon';
      icon.setAttribute('aria-hidden', 'true');
      button.append(icon, label);
      actions.append(button);
    }
    media.replaceWith(frame);
    frame.append(media, actions);
  }
}

async function fetchImage(url, signal) {
  const response = await fetch(url, {signal});
  if (!response.ok) throw new Error(`Image HTTP ${response.status}`);
  return response.blob();
}

async function pngImage(url, signal) {
  const blob = await fetchImage(url, signal);
  if (blob.type === 'image/png') return blob;
  const bitmap = await createImageBitmap(blob);
  try {
    const canvas = document.createElement('canvas');
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    canvas.getContext('2d').drawImage(bitmap, 0, 0);
    return await new Promise((resolve, reject) => canvas.toBlob(
      png => png ? resolve(png) : reject(new Error('PNG conversion failed')), 'image/png',
    ));
  } finally {
    bitmap.close();
  }
}

const notices = new WeakMap();

export async function runReportImageAction(button, status, signal) {
  const image = button.closest('.report-image-frame').querySelector('img[src]');
  const url = new URL(image.currentSrc || image.src);
  const copy = button.dataset.imageAction === 'copy';
  const animated = /\.gif$/i.test(url.pathname);
  button.disabled = true;
  let message;
  try {
    if (copy) {
      if (!navigator.clipboard?.write || !globalThis.ClipboardItem) throw new Error('Clipboard unavailable');
      const png = pngImage(url, signal);
      // Hand the pending image to the clipboard during the user's click.
      await Promise.all([navigator.clipboard.write([new ClipboardItem({'image/png': png})]), png]);
      message = animated ? 'GIF 첫 프레임을 복사했습니다.' : '이미지를 복사했습니다.';
    } else {
      const blob = await fetchImage(url, signal);
      signal.throwIfAborted();
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = decodeURIComponent(url.pathname.split('/').at(-1)) || 'image';
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 30000);
      message = '이미지 다운로드를 시작했습니다.';
    }
  } catch {
    message = copy ? '이미지를 복사하지 못했습니다.' : '이미지를 다운로드하지 못했습니다.';
  } finally {
    button.disabled = false;
  }
  if (signal.aborted) return;
  clearTimeout(notices.get(status));
  status.hidden = false;
  status.textContent = message;
  notices.set(status, setTimeout(() => { status.hidden = true; }, 2500));
}
