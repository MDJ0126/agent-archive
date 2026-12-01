const archiveRoot = new URL('https://raw.githubusercontent.com/MDJ0126/agent-archive-reports/refs/heads/main/');

export function reportSourceURL(path) {
  const segments = String(path).split('/');
  if (segments.some(segment => !segment || segment === '.' || segment === '..' || /[\\?#\u0000-\u001f]/u.test(segment))) {
    throw new Error('Invalid report path');
  }
  if (segments[0] === 'projects' && segments[1] === 'dotaction') {
    segments[1] = 'camp-guardian';
  }
  return new URL('reports/' + segments.map(encodeURIComponent).join('/'), archiveRoot);
}

export const journalIndexURL = new URL('journals/index.json', archiveRoot);

export function journalMarkdownURL(filename) {
  if (typeof filename !== 'string' || !/^[^/\\?#\u0000-\u001f]+\.md$/u.test(filename)) {
    throw new Error('Invalid journal entry');
  }
  return new URL('journals/entries/' + encodeURIComponent(filename), archiveRoot);
}

export async function fetchReportRecords(localRecords = [], indexPath = 'tracker-data.json', signal = AbortSignal.timeout(5000)) {
  const response = await fetch(reportSourceURL(indexPath), {cache: 'no-cache', signal});
  if (!response.ok) throw new Error(`Report index HTTP ${response.status}`);
  const index = await response.json();
  if (Array.isArray(index) && index.every(entry => typeof entry === 'string' || typeof entry?.path === 'string')) {
    const local = new Map(localRecords.map(record => [record.href, record]));
    const projects = new Map(localRecords.map(record => [record.project, record]));
    return index.flatMap(entry => {
      const file = typeof entry === 'string' ? entry : entry.path;
      const match = /^projects\/([a-z0-9-]+)\/posts\/([^/]+)\.md$/u.exec(file);
      if (!match) return [];
      const [, project, name] = match;
      const href = `projects/${project}/reports/${encodeURIComponent(name)}.html`;
      const old = local.get(href);
      const updated = entry.date || old?.updated || name.slice(0, 10);
      if (!Number.isFinite(Date.parse(updated))) return [];
      return [{
        href, project, updated,
        title: entry.title || old?.title || name,
        date: new Date(Date.parse(updated) + 9 * 3600000).toISOString().slice(0, 10),
        projectName: projects.get(project)?.projectName || project,
        logo: projects.get(project)?.logo || '',
      }];
    });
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
    const existing = records.get(record.href);
    reportMarkdownURL(record.href);
    records.set(record.href, {...record, href: existing ? record.href : 'read/index.html?report=' + encodeURIComponent(record.href)});
  }
  return [...records.values()].sort((a, b) => Date.parse(b.updated) - Date.parse(a.updated));
}


export function projectIcon(project, name) {
  const element = document.createElement(project?.logo ? 'img' : 'span');
  if (project?.logo) {
    element.className = 'project-logo';
    element.alt = '';
    element.src = project.logo.startsWith('projects/') ? reportSourceURL(project.logo).href : new URL('../'+project.logo, import.meta.url).href;
  } else {
    element.className = 'project-fallback';
    element.setAttribute('aria-hidden', 'true');
    element.textContent = name.slice(0, 1);
  }
  return element;
}
