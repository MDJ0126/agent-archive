import {kstDate} from './assets/activity-core.mjs';

export function countReportActivity(rows) {
  const activity = {all:{},projects:{}};
  for (const row of rows) {
    if (typeof row?.path !== 'string') continue;
    const project = /^projects\/([a-z0-9-]+)\/posts\//u.exec(row.path)?.[1];
    const date = kstDate(row.date);
    if (!project || !date) continue;
    const counts = activity.projects[project] ||= {};
    counts[date] = (counts[date] || 0) + 1;
    activity.all[date] = (activity.all[date] || 0) + 1;
  }
  return activity;
}
