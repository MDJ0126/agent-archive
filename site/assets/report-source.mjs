const reportRoot = new URL('https://raw.githubusercontent.com/MDJ0126/agent-archive-reports/main/reports/');

export function reportSourceURL(path) {
  const segments = String(path).split('/');
  if (segments.some(segment => !segment || segment === '.' || segment === '..' || /[\\?#\u0000-\u001f]/u.test(segment))) {
    throw new Error('Invalid report path');
  }
  return new URL(segments.map(encodeURIComponent).join('/'), reportRoot);
}

export async function fetchReportRecords(localRecords = []) {
  const response = await fetch(reportSourceURL('tracker-data.json'), {cache: 'no-cache', signal: AbortSignal.timeout(5000)});
  if (!response.ok) throw new Error(`Report index HTTP ${response.status}`);
  const index = await response.json();
  if (Array.isArray(index) && index.every(path => typeof path === 'string')) {
    const local = new Map(localRecords.map(record => [record.href, record]));
    const projects = new Map(localRecords.map(record => [record.project, record]));
    const records = [];
    let cursor = 0;
    await Promise.all(Array.from({length: Math.min(8, index.length)}, async () => {
      while (cursor < index.length) {
        const file = index[cursor++];
        const match = /^projects\/([a-z0-9-]+)\/posts\/([^/]+)\.md$/u.exec(file);
        if (!match) continue;
        const [, project, name] = match;
        const href = `projects/${project}/reports/${encodeURIComponent(name)}.html`;
        if (local.has(href)) continue;
        try {
          const source = await fetch(reportSourceURL(file), {cache: 'no-cache', signal: AbortSignal.timeout(5000)});
          if (!source.ok) continue;
          const metadata = /^---\r?\n([\s\S]*?)\r?\n---\r?\n/u.exec(await source.text())?.[1];
          if (!metadata) continue;
          const meta = Object.fromEntries(metadata.split(/\r?\n/u).map(line => {
            const separator = line.indexOf(':');
            return [line.slice(0, separator), line.slice(separator + 1).trim()];
          }));
          const updated = meta.date;
          if (!meta.title || !Number.isFinite(Date.parse(updated))) continue;
          const group = meta.type === '버그' ? 'bug' : 'result';
          const known = projects.get(project);
          records.push({
            href, project, group, updated, title: meta.title, type: meta.type || '작업 결과',
            date: new Date(Date.parse(updated) + 9 * 3600000).toISOString().slice(0, 10),
            summary: meta.summary || '', category: meta.category || '', version: meta.version || '',
            state: meta.state || '', status: meta.status || '', priority: meta.priority || '',
            stage: group === 'bug' ? (meta.workflow || 'unclassified') : 'none',
            ticket: meta.issue ? 'TF-' + meta.issue : '', collection: known?.collection || '',
            projectName: known?.projectName || project, logo: known?.logo || '',
          });
        } catch {
          continue;
        }
      }
    }));
    return records;
  }
  if (!Array.isArray(index) || index.some(record => !record || typeof record.title !== 'string' || typeof record.projectName !== 'string' || typeof record.href !== 'string' || !/^projects\/[a-z0-9-]+\/reports\/[^/?#]+\.html$/i.test(record.href))) {
    throw new Error('Invalid report index');
  }
  for (const record of index) reportMarkdownURL(record.href);
  return index;
}

export function reportMarkdownURL(href) {
  const match = /^projects\/([a-z0-9-]+)\/reports\/([^/?#]+)\.html$/i.exec(href);
  if (!match) throw new Error('Invalid report location');
  return reportSourceURL(`projects/${match[1]}/posts/${decodeURIComponent(match[2])}.md`);
}

export function mergeReportRecords(local, remote) {
  const records = new Map(local.map(record => [record.href, record]));
  for (const record of remote) {
    if (records.has(record.href)) continue;
    reportMarkdownURL(record.href);
    records.set(record.href, {...record, href: 'read/index.html?report=' + encodeURIComponent(record.href)});
  }
  return [...records.values()].sort((a, b) => Date.parse(b.updated) - Date.parse(a.updated));
}

