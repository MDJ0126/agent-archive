import {reportSourceURL} from './report-source.mjs';

const base = new URL('../', import.meta.url);
if (location.pathname.startsWith(base.pathname)) {
  try {
    const file = decodeURIComponent(location.pathname.slice(base.pathname.length));
    let target = file;
    if (!target.startsWith('projects/')) {
      const response = await fetch(new URL('assets/legacy-report-routes.json',base));
      if (response.ok) target = (await response.json())[target] || target;
    }
    if (/^projects\/[a-z0-9-]+\/reports\/[^/]+\.html$/u.test(target)) {
      const reader = new URL('read/index.html',base);
      reader.searchParams.set('report',target.split('/').map(encodeURIComponent).join('/'));
      reader.hash = location.hash;
      location.replace(reader);
    } else if (/^projects\/[a-z0-9-]+\/(?:assets|posts)\//u.test(target)) {
      location.replace(reportSourceURL(target));
    }
  } catch {
    // Retain the built-in not-found page.
  }
}
