import {kstDate} from './activity-core.mjs';
import {journalIndexURL,journalMarkdownURL} from './report-source.mjs?v=journal';

export async function fetchJournalRecords(signal = AbortSignal.timeout(5000)) {
  const response = await fetch(journalIndexURL, {cache: 'no-cache', signal});
  if (!response.ok) throw new Error(`Journal index HTTP ${response.status}`);
  const entries = await response.json();
  if (!Array.isArray(entries)) throw new Error('Invalid journal index');
  return entries.map(entry => {
    if (!entry || typeof entry.title !== 'string' || typeof entry.date !== 'string' ||
        !Number.isFinite(Date.parse(entry.date))) throw new Error('Invalid journal entry');
    journalMarkdownURL(entry.path);
    return {
      project: entry.project || '',
      title: entry.title,
      updated: entry.date,
      date: kstDate(entry.date),
      href: 'read/index.html?' + new URLSearchParams({journal: entry.path}),
    };
  }).sort((left, right) => Date.parse(right.updated) - Date.parse(left.updated));
}
