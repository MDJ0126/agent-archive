import {countReportActivity} from './activity-index.mjs';
import {readFile,writeFile} from 'node:fs/promises';
import path from 'node:path';
import {trackerRecords} from './tracker-page.mjs';

export async function publishTrackerRecord(root,site,post,projects) {
  const raw = await readFile(post,'utf8');
  const header = /^---\r?\n([\s\S]+?)\r?\n---\r?\n/.exec(raw)?.[1];
  if (!header) throw new Error('Missing report metadata');
  const meta = Object.fromEntries(header.split(/\r?\n/).map(line => {
    const separator = line.indexOf(':');
    if (separator < 1) throw new Error('Invalid report metadata');
    return [line.slice(0,separator),line.slice(separator+1).trim()];
  }));
  if (['discussion','manual'].includes(meta.report_kind)) return;
  const file = path.basename(post);
  const reportPath = path.relative(root,post).split(path.sep).join('/').replace('/posts/','/reports/').replace(/\.md$/,'.html');
  const projectGroups = JSON.parse(await readFile(path.join(site,'project-groups.json'),'utf8'));
  const [record] = trackerRecords([{...meta,file,reportPath}],projects,projectGroups);
  const index = path.join(root,'tracker-data.json');
  const records = JSON.parse(await readFile(index,'utf8'));
  if (records.length && records.every(entry => typeof entry === 'string' || typeof entry?.path === 'string')) {
    const source = path.relative(root,post).split(path.sep).join('/');
    const input = records.filter(entry => (typeof entry === 'string' ? entry : entry.path) !== source);
    const next = [{path:source,title:meta.title,date:meta.date},...input];
    const counts = new Map();
    const summary = next.filter(entry => typeof entry === 'object').sort((a,b)=>Date.parse(b.date)-Date.parse(a.date)).filter(entry => {
      const project = entry.path.split('/')[1];
      const count = (counts.get(project) || 0) + 1;
      counts.set(project,count);
      return count <= 20;
    });
    await writeFile(index,JSON.stringify(next,null,2)+'\n');
    await writeFile(path.join(root,'tracker-summary.json'),JSON.stringify(summary,null,2)+'\n');
    await writeFile(path.join(root,'tracker-activity.json'),JSON.stringify(countReportActivity(next),null,2)+'\n');
    return;
  }
  await writeFile(index,JSON.stringify([record,...records.filter(row=>row.href!==record.href && !(meta.issue && row.ticket===record.ticket && row.project===record.project))],null,2)+'\n');
}
