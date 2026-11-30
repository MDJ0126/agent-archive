import {readFile,writeFile,mkdir} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {validateReport,toMarkdown} from './assets/report-contract.mjs';
import {validateDiscussionLinks} from './assets/discussion-contract.mjs';
import {readCatalog} from './discussion-data.mjs';
import {validateManualLinks} from './assets/manual-contract.mjs';
import {validatePost} from './standards.mjs';
const site=path.dirname(fileURLToPath(import.meta.url));
const root=process.env.REPORT_DATA_ROOT?path.resolve(process.env.REPORT_DATA_ROOT):site;
const args=process.argv.slice(2),index=args.indexOf('--input');if(index<0||!args[index+1])throw new Error('Usage: node site/create-report.mjs --input report.json [--dry-run]');
const projects=JSON.parse(await readFile(path.join(site,'projects.json'),'utf8'));
const report=validateReport(JSON.parse(await readFile(path.resolve(args[index+1]),'utf8')),projects);
const catalog=await readCatalog(root,projects);validateDiscussionLinks(report,catalog);validateManualLinks(report,catalog);
const date=new Date().toISOString(),file=`${date.slice(0,10)}-${report.kind}-${date.replace(/\D/g,'')}-v1.0.0.md`;
const destination=path.join(root,'projects',report.project,'posts',file),payloadPath=`../assets/submissions/${file.replace(/\.md$/,'.json')}`,markdown=toMarkdown(report,{date,payloadPath});
// Apply the build's post rules before writing either source file.
const generated=/^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(markdown);
const meta=Object.fromEntries(generated[1].split('\n').map(line=>{const i=line.indexOf(':');return [line.slice(0,i),line.slice(i+1).trim()];}));
validatePost(meta,generated[2],destination);
if(args.includes('--dry-run'))console.log(markdown);else{const payload=path.resolve(path.dirname(destination),payloadPath);await mkdir(path.dirname(payload),{recursive:true});await writeFile(payload,JSON.stringify({report},null,2)+'\n',{flag:'wx'});await mkdir(path.dirname(destination),{recursive:true});await writeFile(destination,markdown,{flag:'wx'});if(root!==site)await (await import('./publish-tracker-record.mjs')).publishTrackerRecord(root,site,destination,projects);console.log(destination);}
