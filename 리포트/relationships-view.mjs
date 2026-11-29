import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {readMarkdownTree} from '../tools/markdown-tree.mjs';
import {readMarkdownTags,stripMarkdownTags} from '../tools/markdown-tags.mjs';
import { escapeHTML as escape, renderMarkdown } from './render.mjs';

const repository = 'https://github.com/MDJ0126/codex-config/blob/main/';
const exceptionFile = '관계도/보고 예외 프로젝트.md';

async function readDocumentTree(root, source) {
  const repo = path.resolve(root, '..');
  const seen = new Set();
  const nodes = [];
  async function visit(target, raw, parent, depth, role) {
    if (seen.has(target)) throw Error('Duplicate relationship source: ' + target);
    seen.add(target);
    const relation = readMarkdownTree(raw);
    if (!relation || (parent && relation.parent !== parent.target)) throw Error('Invalid document parent: ' + target);
    const file = target === 'AGENTS.md' ? null : target.slice('리포트/guide/'.length);
    const id = !file ? 'global' : file === exceptionFile ? 'reporting-exceptions' : 'doc-' + nodes.length;
    const label = file ? (raw.match(/^# ([^\r\n]+)/m)?.[1] || path.posix.basename(file, '.md')) : 'AGENTS';
    const link = repository + target.split('/').map(encodeURIComponent).join('/');
    const node = {id, label, link, description: role || relation.role, file, depth, parent: parent?.id, target};
    nodes.push(node);
    for (const child of relation.children) {
      if (!child.startsWith('리포트/guide/')) continue;
      if (child.includes('\\') || child.split('/').includes('..') || !child.endsWith('.md')) throw Error('Invalid guide path: ' + child);
      await visit(child, await readFile(path.join(repo, child), 'utf8'), node, depth + 1, relation.childRoles.get(child));
    }
  }
  await visit('AGENTS.md', source, null, 0);
  return nodes;
}

export async function buildRelationships(root, _projects, shell) {
  const instructions = await readFile(path.join(root, '../AGENTS.md'), 'utf8');
  const nodes = await readDocumentTree(root, instructions);
  const byTarget = new Map(nodes.map(node => [node.target, node]));
  function documentFooter(raw) {
    const tree = readMarkdownTree(raw);
    const tags = readMarkdownTags(raw);
    function item(file, role) {
      const node = byTarget.get(file);
      const label = node?.label || file.split('/').at(-1);
      const href = node?.link || (file.endsWith('.md') ? repository + file.split('/').map(encodeURIComponent).join('/') : '');
      const description = role || node?.description;
      return '<li>' + (href ? '<a class="report-link" href="' + escape(href) + '">' + escape(label) + '</a>' : escape(label)) + (description ? ' — ' + escape(description) : '') + '</li>';
    }
    const relations = tree ? '<section aria-label="문서 관계"><h2>문서 관계</h2>'
      + (tree.parent ? '<h3>상위 문서</h3><ul>' + item(tree.parent) + '</ul>' : '')
      + (tree.role ? '<p>문서 역할 — ' + escape(tree.role) + '</p>' : '')
      + (tree.children.length ? '<h3>하위 문서</h3><ul>' + tree.children.map(child => item(child, tree.childRoles.get(child))).join('') + '</ul>' : '') + '</section>' : '';
    return relations + (tags.length ? '<p>' + escape(tags.map(tag => '#' + tag).join(' ')) + '</p>' : '');
  }
  const entries = await Promise.all(nodes.map(async node => {
    const { id, file, label, link, description } = node;
    const raw = file ? await readFile(path.join(root, 'guide', file), 'utf8') : instructions;
    const markdown = raw.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n\s*/, '');
    const base = file ? file.split('/').map(encodeURIComponent).join('/') : link;
    const title = `${label}.md`;
    const { html, toc } = renderMarkdown(stripMarkdownTags(markdown), { bodyMode: true });
    const sections = /^#\s/.test(markdown) ? toc.slice(1) : toc;
    const contents = file && sections.length > 3
      ? `<details class="relations-contents"><summary>이 문서의 목차</summary><ul>${sections.map(({ id, label }) =>
        `<li><a href="#${id}" data-jump="${id}">${label}</a></li>`).join('')}</ul></details>`
      : '';
    const card = `<button type="button" class="relations-node" data-node="${escape(id)}" data-preview="${escape(base)}" data-source="${escape(link)}" data-title="${escape(title)}"><strong>${escape(title)}</strong><small>${escape(description)}</small></button>`;
    return { ...node, card, preview: `<template id="preview-${escape(id)}">${contents}${html}${documentFooter(raw)}</template>` };
  }));

  const byParent = new Map();
  for (const entry of entries) {
    const children = byParent.get(entry.parent) || [];
    children.push(entry);
    byParent.set(entry.parent, children);
  }
  function branch(entry) {
    const children = byParent.get(entry.id) || [];
    const disclosure = children.length ? '<details class="relations-branch"><summary>하위 문서 ' + children.length +
      '개</summary><ul class="relations-children">' + children.map(branch).join('') + '</ul></details>' : '';
    return '<li>' + entry.card + disclosure + '</li>';
  }

  const rootEntry = entries[0];
  const topics = byParent.get(rootEntry.id) || [];
  const branches = topics.map(entry => {
    const count = byParent.get(entry.id)?.length;
    const button = count ? '<button type="button" class="relations-expand" aria-expanded="false" aria-controls="branch-' +
      escape(entry.id) + '">하위 문서 ' + count + '개</button>' : '';
    return '<li>' + entry.card + button + '</li>';
  }).join('');
  const selections = topics.filter(entry => byParent.has(entry.id)).map(entry =>
    '<section class="relations-selection" id="branch-' + escape(entry.id) + '" hidden><h2>' + escape(entry.label)
      + '</h2><ul class="relations-children">' + byParent.get(entry.id).map(branch).join('') + '</ul></section>'
  ).join('');
  const versions = await Promise.all(['relationships.css','relationships.js'].map(async file =>
    createHash('sha256').update(await readFile(path.join(root, 'assets', file))).digest('hex').slice(0,12)));
  const [cssVersion, scriptVersion] = versions;
  const body = `<main class="relations-page">
    <div class="relations-heading">
      <h1>AGENTS.md 관계도</h1>
      <p>제목을 누르면 문서가 열립니다. 하위 문서는 주제별로 펼쳐 볼 수 있습니다.</p>
      <nav class="relations-shortcuts" aria-label="관련 페이지"><a href="index.html">작성 가이드</a><a href="../manuals/index.html">작업 메뉴얼</a><a href="updates.html">업데이트 이력</a></nav>
    </div>
    <section class="relations-panel" aria-label="AGENTS.md 관계도">
      <div class="relations-root">${rootEntry.card}</div>
      <ul class="relations-branches" aria-label="AGENTS.md 하위 문서">${branches}</ul>
      ${selections}
    </section>
    <dialog class="relations-dialog" aria-labelledby="relations-title">
      <div class="relations-dialog-bar"><div><strong id="relations-title"></strong><small id="relations-location"></small></div>
      <a class="relations-source" target="_blank" rel="noopener">Markdown 원문 ↗</a><form method="dialog"><button autofocus>닫기 <span aria-hidden="true">×</span></button></form></div>
      <article class="relations-document"></article>
    </dialog>
${entries.map(entry => entry.preview).join('')}
  </main><script defer src="../assets/relationships.js?v=${scriptVersion}"></script>`;
  const html = shell('AGENTS.md 관계도', body, '../').replace('</head>',
    `<link rel="stylesheet" href="../assets/relationships.css?v=${cssVersion}"></head>`);
  await writeFile(path.join(root, 'guide/relationships.html'), html);
}
