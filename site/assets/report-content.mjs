import {Marked} from '../vendor/marked/marked.esm.js';
import {journalMarkdownURL,reportMarkdownURL} from './report-source.mjs?v=journal';

const parser = new Marked({gfm: true, renderer: {html: () => ''}});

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
  return {
    title: /^title:\s*(.+)$/m.exec(sections[1])?.[1].trim(),
    date: /^date:[ \t]*(.+)$/m.exec(sections[1])?.[1].trim(),
    project: /^project:[ \t]*([a-z0-9-]+)[ \t]*\r?$/m.exec(sections[1])?.[1],
    body: template.content,
    source,
  };
}
