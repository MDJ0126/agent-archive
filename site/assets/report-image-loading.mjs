export function finishReportImageLoading(host) {
  host.querySelector(':scope > .report-image-loading')?.remove();
  host.removeAttribute('aria-busy');
}

export function observeReportImageLoading(body) {
  for (const image of body.querySelectorAll('img.report-media-image[src]')) {
    if (image.complete && image.naturalWidth) continue;
    let host = image.closest('.report-image-frame');
    if (!host) {
      const media = image.parentElement?.matches('a') ? image.parentElement : image;
      host = document.createElement('span');
      host.className = 'report-media-loading-shell';
      const width = image.style.getPropertyValue('--report-image-width');
      if (width) host.style.setProperty('--report-image-width', width);
      media.replaceWith(host);
      host.append(media);
    }
    const indicator = document.createElement('span');
    indicator.className = 'report-image-loading';
    indicator.setAttribute('aria-hidden', 'true');
    const label = document.createElement('span');
    label.textContent = '이미지 불러오는 중';
    indicator.append(label);
    host.setAttribute('aria-busy', 'true');
    host.append(indicator);
    const finish = () => {
      image.removeEventListener('load', finish);
      image.removeEventListener('error', finish);
      finishReportImageLoading(host);
    };
    image.addEventListener('load', finish);
    image.addEventListener('error', finish);
    if (image.complete && image.naturalWidth) finish();
  }
}
