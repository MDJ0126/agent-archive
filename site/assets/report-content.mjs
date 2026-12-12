import {Marked} from '../vendor/marked/marked.esm.js';
import {journalMarkdownURL,reportMarkdownURL} from './report-source.mjs?v=journal';

const parser = new Marked({gfm: true, renderer: {html: () => ''}});

const attachmentTypes = {
  image: /\.(avif|bmp|gif|heic|ico|jpe?g|png|svg|tiff?|webp)$/i,
  program: /\.(apk|app|appimage|bat|cmd|com|deb|dmg|exe|jar|msi|msix|pkg|ps1|rpm|sh)$/i,
  document: /\.(csv|docx?|epub|hwp[x]?|md|od[fpst]|pdf|pptx?|rtf|txt|xlsx?)$/i,
};

function styleAttachments(body) {
  for (const heading of body.children) {
    if (!heading.matches('h2,h3,h4') || !/^(첨부(?:\s*(?:파일|자료))?|attachments?)$/iu.test(heading.textContent.trim())) continue;
    for (let block = heading.nextElementSibling; block && !block.matches('h1,h2,h3,h4,h5,h6'); block = block.nextElementSibling) {
      if (!block.matches('ul, ol')) continue;
      for (const item of block.children) {
        const link = item.querySelector(':scope > a[href], :scope > p > a[href]');
        if (!link || link.querySelector('img')) continue;
        link.classList.add('report-attachment');
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        const icon = document.createElement('span');
        icon.className = 'report-attachment-icon';
        icon.setAttribute('aria-hidden', 'true');
        const pathname = new URL(link.getAttribute('href')).pathname;
        icon.dataset.fileType = Object.keys(attachmentTypes).find(type => attachmentTypes[type].test(pathname)) || 'file';
        const label = document.createElement('span');
        label.className = 'report-attachment-label';
        label.append(...link.childNodes);
        const arrow = document.createElement('span');
        arrow.className = 'report-attachment-arrow';
        arrow.setAttribute('aria-hidden', 'true');
        arrow.textContent = '↗';
        link.append(icon, label, arrow);
        if (item.textContent.trim() === link.textContent.trim() && !item.querySelector('ul, ol')) {
          item.classList.add('report-attachment-item');
        }
      }
      if (Array.from(block.children).every(item => item.classList.contains('report-attachment-item'))) {
        block.classList.add('report-attachments');
      }
    }
  }
}

export async function loadReportContent(path, signal = AbortSignal.timeout(10000), {journal = false} = {}) {
  const source = journal ? journalMarkdownURL(path) : reportMarkdownURL(path);
  const response = await fetch(source, {cache: 'no-cache', signal});
  if (!response.ok) throw new Error(`Report HTTP ${response.status}`);
  const markdown = await response.text();
  const sections = /^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/.exec(markdown);
  if (!sections) throw new Error('Report metadata missing');

  const template = document.createElement('template');
  template.innerHTML = parser.parse(sections[2].replace(/^\s*# [^\n]+\n+/, ''));
  const metadata = template.content.firstElementChild;
  if (!journal && metadata?.matches('ul')) {
    for (const item of Array.from(metadata.children)) {
      if (/^(프로젝트|상태)\s*[:：]/u.test(item.textContent.trim()) && !item.querySelector('ul, ol')) {
        item.remove();
      }
    }
    if (!metadata.childElementCount) metadata.remove();
  }
  for (const element of template.content.querySelectorAll('[href], [src]')) {
    const attribute = element.hasAttribute('href') ? 'href' : 'src';
    try {
      const target = new URL(element.getAttribute(attribute), source);
      if (!['https:', 'http:'].includes(target.protocol)) throw new Error('Invalid link');
      element.setAttribute(attribute, target.href);
    } catch {
      element.removeAttribute(attribute);
    }
  }
  for (const image of template.content.querySelectorAll('img[src][title^="sprite-sheet:"]')) {
    if (!/\.gif$/i.test(new URL(image.src).pathname)) continue;
    try {
      const sheet = new URL(image.title.slice('sprite-sheet:'.length).trim(), source);
      if (!['http:', 'https:'].includes(sheet.protocol) || !attachmentTypes.image.test(sheet.pathname)) continue;
      image.dataset.spriteSheet = sheet.href;
      image.removeAttribute('title');
    } catch {
      // Keep the GIF usable when its optional sheet URL is malformed.
    }
  }
  const images = [...template.content.querySelectorAll('img[src]')];
  images.forEach((image, index) => {
    image.decoding = 'async';
    if (index > 0) image.loading = 'lazy';
    const media = image.parentElement?.matches('a') ? image.parentElement : image;
    const block = media.parentElement;
    if (!block?.matches('p') || block.textContent.trim()) return;
    image.classList.add('report-media-image');
    const size = /^size:\s*([1-9]\d{0,4})\s*[x×]\s*([1-9]\d{0,4})$/i.exec(image.title);
    if (size) {
      image.width = Number(size[1]);
      image.height = Number(size[2]);
      image.style.setProperty('--report-image-width', `${image.width}px`);
      image.style.setProperty('--report-image-ratio', `${image.width} / ${image.height}`);
      image.removeAttribute('title');
    }
  });
  styleAttachments(template.content);
  return {
    title: /^title:\s*(.+)$/m.exec(sections[1])?.[1].trim(),
    date: /^date:[ \t]*(.+)$/m.exec(sections[1])?.[1].trim(),
    project: /^project:[ \t]*([a-z0-9-]+)[ \t]*\r?$/m.exec(sections[1])?.[1],
    body: template.content,
    source,
  };
}
