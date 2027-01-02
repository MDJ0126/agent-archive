import test from 'node:test';
import assert from 'node:assert/strict';
import {access, readFile} from 'node:fs/promises';
import {boardActivity, boardProject} from '../assets/project-identity.mjs';
import {reportMarkdownURL} from '../assets/report-source.mjs';

test('historical filters use one board without rewriting source locations', () => {
  for (const id of ['dotaction', 'camp-guardian', 'iron-dirge']) {
    assert.equal(boardProject(id), 'iron-dirge');
    const path = reportMarkdownURL(`projects/${id}/reports/old.html`).pathname;
    const source = id === 'dotaction' ? 'camp-guardian' : id;
    assert.ok(path.endsWith(`/projects/${source}/posts/old.md`));
  }
  assert.equal(boardProject(null), null);
  assert.equal(boardProject('lumern'), 'lumern');
});

test('Pixel Studio unifies both categories while preserving original report URLs', async () => {
  const oldId = 'runekra-motion-studio';
  const id = 'runekra-pixel-studio';
  const registry = JSON.parse(await readFile(new URL('../projects.json', import.meta.url)));
  assert.equal(registry[id].name, '루네크라 픽셀 스튜디오');
  assert.ok(!Object.hasOwn(registry, oldId));
  for (const source of [oldId, id]) {
    assert.equal(boardProject(source), id);
    const url = reportMarkdownURL(`projects/${source}/reports/example.html`);
    assert.ok(url.pathname.endsWith(`/projects/${source}/posts/example.md`));
  }
  const totals = boardActivity({[oldId]: {'2027-01-02': 2}, [id]: {'2027-01-02': 1}});
  assert.deepEqual(Object.keys(totals), [id]);
  assert.equal(totals[id]['2027-01-02'], 3);
});

test('overlapping dates add together once, including after auto refresh', () => {
  const input = {
    'iron-dirge': {'2026-12-30': 2},
    'camp-guardian': {'2026-12-29': 1, '2026-12-30': 7},
    dotaction: {'2026-12-29': 1},
    lumern: {'2026-12-30': 4},
  };
  for (let i = 0; i < 2; i++) {
    const counts = boardActivity(input);
    assert.deepEqual(counts['iron-dirge'], {'2026-12-29': 2, '2026-12-30': 9});
    assert.deepEqual(counts.lumern, input.lumern);
    assert.equal(Object.keys(counts).length, 2);
  }
});

test('the registry contains one Iron Dirge entry and local icons for every project', async () => {
  const registry = JSON.parse(await readFile(new URL('../projects.json', import.meta.url)));
  assert.equal(registry['iron-dirge'].name, '아이언 더지');
  for (const [id, project] of Object.entries(registry)) {
    assert.equal(boardProject(id), id);
    assert.match(project.logo, /^assets\/brand\//);
    await access(new URL('../' + project.logo, import.meta.url));
  }
});
