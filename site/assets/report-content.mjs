import {Marked} from '../vendor/marked/marked.esm.js';
import {journalMarkdownURL,reportMarkdownURL} from './report-source.mjs?v=journal';

const parser = new Marked({gfm: true, renderer: {html: () => ''}});

const attachmentTypes = {
  video: /\.(mp4|webm|mov|m4v|ogv)$/i,
  image: /\.(avif|bmp|gif|heic|ico|jpe?g|png|svg|tiff?|webp)$/i,
  program: /\.(apk|app|appimage|bat|cmd|com|deb|dmg|exe|jar|msi|msix|pkg|ps1|rpm|sh)$/i,
  document: /\.(csv|docx?|epub|hwp[x]?|md|od[fpst]|pdf|pptx?|rtf|txt|xlsx?)$/i,
};

function arrangeSections(body) {
  const boundary = 'h1,h2,h3,h4,h5,h6,hr';
  for (const heading of [...body.children].filter(el => el.matches('h1,h2,h3,h4,h5,h6'))) {
    if (/^(첨부(?:\s*(?:파일|자료))?|attachments?)$/iu.test(heading.textContent.trim())) continue;
    const blocks = [];
    let end = heading.nextElementSibling;
    while (end && !end.matches(boundary) && !/^#[^\s#]/u.test(end.textContent.trim())) {
      blocks.push(end);
      end = end.nextElementSibling;
    }

    const related = [];
    const content = [];
    for (const block of blocks) {
      const links = [...block.querySelectorAll(':scope > a[href]')].filter(a => !a.querySelector('img'));
      if (block.matches('p') && links.some(a => a.textContent.trim() === '관련 보고서') &&
          [...block.childNodes].every(n => links.includes(n) || n.matches?.('br,img') ||
            (n.nodeType === Node.TEXT_NODE && /^[\s·]*$/u.test(n.textContent)))) {
        if (!block.querySelector('img')) {
          related.push(block);
          continue;
        }
        const group = document.createElement('p');
        group.append(...links);
        related.push(group);
        block.replaceChildren(...block.querySelectorAll('img'));
      }
      content.push(block);
    }

    // Older sections put each description before its media. Keep consecutive
    // galleries together and leave already media-first sections in source order.
    const media = block => block.matches('p') && (
      (!block.textContent.trim() && block.querySelector('img')) ||
      (block.childNodes.length === 1 && block.firstElementChild?.matches('a[href]') &&
        attachmentTypes.video.test(new URL(block.firstElementChild.href).pathname)));
    if (content.length && !media(content[0])) {
      let start = 0;
      for (let i = 0; i < content.length; i++) {
        if (!media(content[i])) continue;
        const first = i;
        while (i + 1 < content.length && media(content[i + 1])) i++;
        if (first > start) {
          for (const item of content.slice(first, i + 1)) body.insertBefore(item, content[start]);
        }
        start = i + 1;
      }
    }
    for (const link of related) body.insertBefore(link, end);
  }
}

function styleAttachments(body) {
  for (const heading of body.children) {
    if (!heading.matches('h2,h3,h4') || !/^(첨부(?:\s*(?:파일|자료))?|attachments?)$/iu.test(heading.textContent.trim())) continue;
    for (let block = heading.nextElementSibling; block && !block.matches('h1,h2,h3,h4,h5,h6'); block = block.nextElementSibling) {
      if (!block.matches('ul, ol')) continue;
      for (const item of block.children) {
        const link = item.querySelector(':scope > a[href], :scope > p > a[href]');
        if (!link || link.querySelector('img')) continue;
        link.classList.add('report-attachment');
        link.download = '';
        const icon = document.createElement('span');
        icon.className = 'report-attachment-icon';
        icon.setAttribute('aria-hidden', 'true');
        const pathname = new URL(link.getAttribute('href')).pathname;
        icon.dataset.fileType = Object.keys(attachmentTypes).find(type => attachmentTypes[type].test(pathname)) || 'file';
        const label = document.createElement('span');
        label.className = 'report-attachment-label';
        label.append(...link.childNodes);
        const download = document.createElement('span');
        download.className = 'report-attachment-arrow report-image-download-icon';
        download.setAttribute('aria-hidden', 'true');
        link.append(icon, label, download);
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
  arrangeSections(template.content);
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
