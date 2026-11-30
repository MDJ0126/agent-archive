import {validateReport, toMarkdown, issueBody} from './report-contract.mjs';
import {composeReport} from './compose-report.mjs';

const form = document.querySelector('#report-form');
const errors = document.querySelector('#form-errors');
const message = document.querySelector('#form-message');
const panel = document.querySelector('#report-preview');
const draftKey = 'tracefolio-project-report-v1';
const projects = await fetch('../assets/project-registry.json').then(response => {
  if (!response.ok) throw new Error('프로젝트 목록을 불러오지 못했습니다.');
  return response.json();
}).catch(error => {
  errors.textContent = error.message;
  errors.hidden = false;
  return null;
});
const project = new URLSearchParams(location.search).get('project');
if (projects && Object.hasOwn(projects, project)) form.elements.project.value = project;

function showError(text) {
  errors.textContent = text;
  errors.hidden = false;
}

function preview() {
  errors.hidden = true;
  panel.hidden = true;
  try {
    if (!projects) throw new Error('프로젝트 목록을 불러오지 못했습니다.');
    const input = Object.fromEntries(new FormData(form));
    const report = validateReport(composeReport(input), projects);
    document.querySelector('#markdown-preview').textContent = toMarkdown(report);
    panel.hidden = false;
    panel.open = true;
    return report;
  } catch (error) {
    showError(error.message);
    return null;
  }
}

document.querySelector('#preview-report').addEventListener('click', preview);
document.querySelector('#save-draft').addEventListener('click', () => {
  try {
    localStorage.setItem(draftKey, JSON.stringify(Object.fromEntries(new FormData(form))));
    message.textContent = '이 브라우저에 초안을 저장했습니다.';
  } catch {
    showError('이 브라우저에 초안을 저장할 수 없습니다.');
  }
});
document.querySelector('#load-draft').addEventListener('click', () => {
  try {
    const saved = JSON.parse(localStorage.getItem(draftKey) || localStorage.getItem('tracefolio-draft-v2') || 'null');
    if (!saved) {
      message.textContent = '저장된 초안이 없습니다.';
      return;
    }
    for (const field of ['project', 'title', 'outcome', 'verification', 'media', 'remaining']) {
      if (typeof saved[field] === 'string') form.elements[field].value = saved[field];
    }
    form.elements.verified.checked = saved.verified === 'yes';
    message.textContent = '초안을 불러왔습니다.';
  } catch {
    showError('초안을 불러올 수 없습니다.');
  }
});
document.querySelector('#download-json').addEventListener('click', () => {
  const report = preview();
  if (!report) return;
  const url = URL.createObjectURL(new Blob([JSON.stringify(report, null, 2)], {type: 'application/json'}));
  const link = document.createElement('a');
  link.href = url;
  link.download = `tracefolio-${report.project}.json`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});
form.addEventListener('submit', event => {
  event.preventDefault();
  const report = preview();
  if (!report) return;
  const destination = new URL('https://github.com/MDJ0126/agent-archive-reports/issues/new');
  destination.searchParams.set('template', 'tracefolio.md');
  destination.searchParams.set('title', `[Tracefolio/${report.project}/result] ${report.title}`);
  destination.searchParams.set('body', issueBody(report));
  if (destination.href.length > 7500) {
    showError('내용이 길어서 등록 주소를 만들 수 없습니다. JSON을 다운로드해 GitHub 보고서 양식의 JSON 블록에 붙여넣으세요.');
    return;
  }
  location.assign(destination.href);
});
