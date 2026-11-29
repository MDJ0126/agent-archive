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
    const siblings = byParent.get(entry.parent) ?? [];
    siblings.push(entry);
    byParent.set(entry.parent, siblings);
  }
  function subtree(entry) {
    const children = byParent.get(entry.id) ?? [];
    if (entry.id === 'reporting-exceptions' && children.every(child => !byParent.has(child.id))) {
      const cards = children.length ? '<div class="relations-exceptions">' + children.map(child => child.card).join('') + '</div>' : '';
      return '<div class="relations-exception-branch">' + entry.card + cards + '</div>';
    }
    const descendants = children.length ? '<div class="relations-descendants">' + children.map(subtree).join('') + '</div>' : '';
    return '<div class="relations-subtree">' + entry.card + descendants + '</div>';
  }
  const rootEntry = entries[0];
  const topics = [...(byParent.get(rootEntry.id) ?? [])];
  const exceptions = topics.findIndex(entry => entry.id === 'reporting-exceptions');
  if (exceptions >= 0) topics.push(...topics.splice(exceptions, 1));
  const lanes = topics.map(subtree).join('');
  const edges = nodes.slice(1).map(({ parent, id, depth }) =>
    '<span data-from="' + escape(parent) + '" data-to="' + escape(id) + '" data-kind="' +
    (depth === 1 ? 'required' : 'reference') + '"></span>'
  ).join('');
  const versions = await Promise.all(['relationships.css','relationships.js'].map(async file =>
    createHash('sha256').update(await readFile(path.join(root, 'assets', file))).digest('hex').slice(0,12)));
  const [cssVersion, scriptVersion] = versions;
  const body = `<main class="relations-page">
    <div class="relations-heading"><h1>AGENTS.md 관계도</h1><p>전역 AGENTS.md의 문서 트리에서 공통 가이드와 프로젝트별 보고 예외를 확인하세요.<br>관련 페이지: <a href="index.html">작성 가이드</a> · <a href="../manuals/index.html">작업 메뉴얼 목록</a> · <a href="updates.html">업데이트 이력</a></p></div>
    <section class="relations-panel" aria-label="AGENTS.md 관계도">
      <div class="relations-toolbar"><div class="relations-legend"><span>적용 지침</span><span>참조 문서</span></div></div>
      <div class="relations-scroll" tabindex="0" aria-label="AGENTS.md 관계도, 가로 스크롤 가능"><div class="relations-board"><canvas aria-hidden="true"></canvas>
        <div class="relations-root">${rootEntry.card}</div><div class="relations-lanes">${lanes}</div>
      </div></div>
    </section>
    <dialog class="relations-dialog" aria-labelledby="relations-title">
      <div class="relations-dialog-bar"><div><strong id="relations-title"></strong><small id="relations-location"></small></div>
      <a class="relations-source" target="_blank" rel="noopener">Markdown 원문 ↗</a><form method="dialog"><button autofocus>닫기 <span aria-hidden="true">×</span></button></form></div>
      <article class="relations-document"></article>
    </dialog>
    <template id="relations-edges">${edges}</template>${entries.map(entry => entry.preview).join('')}
  </main><script defer src="../assets/relationships.js?v=${scriptVersion}"></script>`;
  const html = shell('AGENTS.md 관계도', body, '../').replace('</head>',
    `<link rel="stylesheet" href="../assets/relationships.css?v=${cssVersion}"></head>`);
  await writeFile(path.join(root, 'guide/relationships.html'), html);
}
