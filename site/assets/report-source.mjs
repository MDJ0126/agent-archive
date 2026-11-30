const reportRoot = new URL('https://raw.githubusercontent.com/MDJ0126/agent-archive-reports/main/reports/');

export function reportSourceURL(path) {
  const segments = String(path).split('/');
  if (segments.some(segment => !segment || segment === '.' || segment === '..' || /[\\?#\u0000-\u001f]/u.test(segment))) {
    throw new Error('Invalid report path');
  }
  return new URL(segments.map(encodeURIComponent).join('/'), reportRoot);
}

export async function fetchReportRecords() {
  const response = await fetch(reportSourceURL('tracker-data.json'), {cache: 'no-cache', signal: AbortSignal.timeout(5000)});
  if (!response.ok) throw new Error(`Report index HTTP ${response.status}`);
  const index = await response.json();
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

