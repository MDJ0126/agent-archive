import {createActivityGrass} from './activity-grass.js?v=full-weeks-1';
import {recordHTML} from './tracker-record-view.mjs';
import {trackerCounts} from './tracker-counts.mjs';
import {matchesRecord} from './filter-core.mjs?v=project-tree-1';
import {fetchReportRecords,mergeReportRecords} from './report-source.mjs';
const localIndex = fetch(new URL(document.querySelector('script[data-records-url]')?.dataset.recordsUrl || './tracker-data.json', import.meta.url)).then(response => {
 if (!response.ok) throw new Error('보고서 목록을 불러오지 못했습니다.');
 return response.json();
});
const remoteIndex = fetchReportRecords().catch(() => []);
const buttons=[...document.querySelectorAll('[data-filter]')],projectButtons=[...document.querySelectorAll('[data-project-filter]')],groupButtons=[...document.querySelectorAll('[data-group-filter]')],records=mergeReportRecords(await localIndex, await remoteIndex).map(data=>{data.search=[data.title,data.summary,data.category,data.version,data.projectName,data.type,data.ticket].join(' ').toLowerCase();return {dataset:data};});
let currentPage=1,previousScope='',matching=[];
function renderPage(){const pages=Math.max(1,Math.ceil(matching.length/50));currentPage=Math.min(currentPage,pages);document.querySelector('#records').innerHTML=matching.slice((currentPage-1)*50,currentPage*50).map(r=>recordHTML(r.dataset)).join('');document.querySelector('#page-status').textContent=currentPage+' / '+pages+' 페이지 · 50개씩';document.querySelector('#page-prev').disabled=currentPage===1;document.querySelector('#page-next').disabled=currentPage===pages;}
document.querySelector('#page-prev').addEventListener('click',()=>{currentPage--;renderPage();});
document.querySelector('#page-next').addEventListener('click',()=>{currentPage++;renderPage();});
const filters={type:'전체',project:'전체',group:'all',stage:'all',query:'',date:''};
const moreToggle=document.querySelector('#project-more-toggle'),moreProjects=document.querySelector('#project-more');
if(moreToggle&&moreProjects){
 const key='tracefolio:project-more:v1',day=24*60*60*1000,closedLabel=moreToggle.textContent;let expiresAt=0,timer;
 function renderMore(expanded){moreProjects.hidden=!expanded;moreToggle.setAttribute('aria-expanded',String(expanded));moreToggle.textContent=expanded?'다른 프로젝트 접기':closedLabel;}
 function expireMore(){clearTimeout(timer);if(expiresAt>Date.now()){timer=setTimeout(expireMore,expiresAt-Date.now());return;}expiresAt=0;renderMore(false);try{localStorage.removeItem(key);}catch{}}
 function restoreMore(){let saved;try{saved=JSON.parse(localStorage.getItem(key));}catch{}expiresAt=Number(saved?.expiresAt)||0;if(expiresAt>Date.now()&&expiresAt<=Date.now()+day){renderMore(saved.expanded===true);expireMore();}else{expiresAt=0;expireMore();}}
 moreToggle.addEventListener('click',()=>{const expanded=moreProjects.hidden;expiresAt=Date.now()+day;renderMore(expanded);try{localStorage.setItem(key,JSON.stringify({expanded,expiresAt}));}catch{}expireMore();});
 window.addEventListener('storage',event=>{if(event.key===key||event.key===null)restoreMore();});
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)expireMore();});
 restoreMore();
}
const renderActivity=createActivityGrass(document.querySelector('.activity-board'),date=>{filters.date=date;update();});
function select(group,button){for(const b of group){b.classList.toggle('active',b===button);b.setAttribute('aria-pressed',String(b===button));}}
for(const button of document.querySelectorAll('[data-collection-toggle]'))button.addEventListener('click',()=>{const children=document.getElementById(button.getAttribute('aria-controls'));children.hidden=!children.hidden;button.setAttribute('aria-expanded',String(!children.hidden));});
function update(){for(const parent of projectButtons.filter(b=>b.dataset.projectMembers))parent.classList.toggle('contains-active',parent.dataset.projectMembers.split(' ').includes(filters.project));filters.query=document.querySelector('#search').value;const url=new URL(location.href);for(const [key,value]of Object.entries(filters)){const name=key==='query'?'q':key;if(value&&value!=='all'&&value!=='전체')url.searchParams.set(name,value);else url.searchParams.delete(name);}history.replaceState(null,'',url.href);const scope=JSON.stringify(filters);if(scope!==previousScope){currentPage=1;previousScope=scope;}const scoped=records.filter(row=>matchesRecord(row.dataset,filters));matching=filters.date?scoped.filter(row=>row.dataset.date===filters.date):scoped;renderActivity(scoped.map(row=>row.dataset),filters.date);const count=matching.length;renderPage();document.querySelector('#count').textContent=`${count}개의 기록`;document.querySelector('#empty').hidden=count!==0;const totals=trackerCounts(records.map(r=>r.dataset),filters);for(const node of document.querySelectorAll('[data-group-count]'))node.textContent=totals[node.dataset.groupCount];}
for(const b of buttons)b.addEventListener('click',()=>{filters.type=b.dataset.filter;select(buttons,b);update();});
for(const b of projectButtons)b.addEventListener('click',()=>{filters.project=b.dataset.projectFilter;select(projectButtons,b);update();});
for(const b of groupButtons)b.addEventListener('click',()=>{filters.group=b.dataset.groupFilter;filters.stage='all';filters.type='전체';select(groupButtons,b);select(buttons,buttons[0]);update();});
let searchFrame;document.querySelector('#search').addEventListener('input',()=>{cancelAnimationFrame(searchFrame);searchFrame=requestAnimationFrame(update);});
document.querySelector('#reset-filters').addEventListener('click',()=>{Object.assign(filters,{type:'전체',project:'전체',group:'all',stage:'all',query:'',date:''});document.querySelector('#search').value='';for(const list of [buttons,projectButtons,groupButtons])select(list,list[0]);update();});
function restoreFilters(){const params=new URLSearchParams(location.search);Object.assign(filters,{type:'전체',project:'전체',group:'all',stage:'all',query:'',date:''});for(const [key,list,attr]of [['type',buttons,'filter'],['project',projectButtons,'projectFilter'],['group',groupButtons,'groupFilter']])if(list.some(b=>b.dataset[attr]===params.get(key)))filters[key]=params.get(key);if(/^\d{4}-\d{2}-\d{2}$/.test(params.get('date')||''))filters.date=params.get('date');if(['new','review','in_progress','resolved','closed','unclassified'].includes(params.get('stage')))filters.stage=params.get('stage');if(filters.stage!=='all'){filters.group='bug';filters.type='버그';}document.querySelector('#search').value=params.get('q')||'';for(const [list,key,attr]of [[buttons,'type','filter'],[projectButtons,'project','projectFilter'],[groupButtons,'group','groupFilter']])select(list,list.find(b=>b.dataset[attr]===filters[key]));update();}
window.addEventListener('popstate',restoreFilters);restoreFilters();
