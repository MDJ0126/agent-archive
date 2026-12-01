import {finishPageLoading} from './page-loading.mjs?v=external-ready';
import {Marked} from '../vendor/marked/marked.esm.js';
import {reportMarkdownURL,projectIcon} from './report-source.mjs';

const title = document.querySelector('#report-title');
try {
  const source = reportMarkdownURL(new URL(location.href).searchParams.get('report'));
  const response = await fetch(source, {cache: 'no-cache', signal: AbortSignal.timeout(10000)});
  if (!response.ok) throw new Error(`Report HTTP ${response.status}`);
  const markdown = await response.text();
  const sections = /^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/.exec(markdown);
  if (!sections) throw new Error('Report metadata missing');

  const parser = new Marked({gfm: true, renderer: {html: () => ''}});
  const template = document.createElement('template');
  template.innerHTML = parser.parse(sections[2].replace(/^\s*# [^\n]+\n+/, ''));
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
  title.textContent = /^title:\s*(.+)$/m.exec(sections[1])?.[1].trim() || '보고서';
  document.title = title.textContent + ' · 에이전트 아카이브';
  document.querySelector('#report-body').replaceChildren(template.content);
  const project = source.pathname.match(/\/projects\/([^/]+)\/posts\//u)?.[1];
  await fetch(new URL('./project-registry.json', import.meta.url), {signal:AbortSignal.timeout(5000)})
    .then(response => response.ok ? response.json() : {})
    .then(registry => {
      const info = registry[project];
      if (info) title.prepend(projectIcon(info,info.name));
    }).catch(() => {});
  const original = document.querySelector('#report-source');
  original.href = source.href;
  original.hidden = false;
} catch {
  title.textContent = '보고서를 불러오지 못했습니다.';
} finally { void finishPageLoading(); }