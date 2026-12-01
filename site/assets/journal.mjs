import {finishPageLoading} from './page-loading.mjs?v=external-ready';
import {exactTime} from './relative-time.mjs';
import {bindReportDialog} from './report-dialog.mjs?v=journal';
import {journalIndexURL,journalMarkdownURL,projectIcon} from './report-source.mjs?v=journal';

const board = document.querySelector('#journal-entries');
bindReportDialog(board, document.querySelector('#report-dialog'));

try {
  const response = await fetch(journalIndexURL, {cache: 'no-cache', signal: AbortSignal.timeout(5000)});
  if (!response.ok) throw new Error(`Journal index HTTP ${response.status}`);
  const entries = await response.json();
  if (!Array.isArray(entries) || entries.some(entry => !entry || typeof entry.title !== 'string' ||
      typeof entry.date !== 'string' || !Number.isFinite(Date.parse(entry.date)))) {
    throw new Error('Invalid journal index');
  }

  const rows = document.createDocumentFragment();
  for (const entry of entries.toSorted((left, right) => Date.parse(right.date) - Date.parse(left.date))) {
    journalMarkdownURL(entry.path);
    const link = document.createElement('a');
    link.className = 'report-list-row';
    link.setAttribute('aria-haspopup', 'dialog');
    link.href = '../read/index.html?' + new URLSearchParams({journal: entry.path});
    link.dataset.projectName = '일지';
    const title = document.createElement('span');
    title.className = 'report-list-title';
    title.textContent = entry.title;
    const date = document.createElement('time');
    date.dateTime = entry.date;
    date.dataset.exactTime = exactTime(entry.date);
    date.textContent = date.dataset.exactTime;
    link.append(projectIcon(null, '일지'), title, date);
    rows.append(link);
  }
  if (entries.length) board.replaceChildren(rows);
  else board.textContent = '아직 작성된 일지가 없습니다.';
} catch {
  board.textContent = '일지 목록을 불러오지 못했습니다.';
} finally { void finishPageLoading(); }
