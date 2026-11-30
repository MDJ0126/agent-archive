import {projectOptions} from './project-tree.mjs';

export function formPage(projects, projectGroups = {}) {
  return `<main class="composer">
    <a class="back" href="../index.html">← 프로젝트 보고서</a>
    <div class="compose-heading"><h1>보고서 작성</h1></div>
    <form id="report-form">
      <section class="form-panel">
        <div class="form-grid">
        <label class="form-field"><span>프로젝트 *</span>
          <select name="project" required>${projectOptions(projects, projectGroups)}</select>
        </label>
        <label class="form-field"><span>제목 *</span><input name="title" maxlength="180" required></label>
        </div>
        <label class="form-field"><span>작업 결과 *</span><textarea name="outcome" rows="4" required></textarea></label>
        <div class="form-grid">
          <label class="form-field">확인한 내용<textarea name="verification" rows="2"></textarea></label>
          <label class="form-field">남은 사항<textarea name="remaining" rows="2"></textarea></label>
        </div>
        <label class="form-field">미디어 근거<textarea name="media" rows="2"></textarea>
          <small>스크린샷·GIF·영상 원본을 보관하고 접근 가능한 주소를 한 줄에 하나씩 붙여넣으세요. 직접 첨부하는 GitHub 등록 화면에서는 공개 범위를 확인하세요.</small>
        </label>
        <label class="public-consent"><input type="checkbox" name="verified" value="yes"> 검증 완료로 표시</label>
      </section>
      <section class="form-panel submit-panel">
        <label class="public-consent"><input type="checkbox" id="public-consent" required> 보고서와 첨부 자료를 공개할 수 있습니다.</label>
        <div id="form-errors" role="alert" hidden></div>
        <div class="form-actions">
          <button type="button" id="preview-report">미리보기</button>
          <button type="button" id="save-draft">임시 저장</button>
          <button type="button" id="load-draft">초안 불러오기</button>
          <button class="primary" type="submit">GitHub에서 등록</button>
        </div>
        <p id="form-message" role="status"></p>
        <details id="report-preview" hidden><summary>보고서 미리보기</summary>
          <button type="button" id="download-json">JSON 다운로드</button>
          <pre id="markdown-preview"></pre>
        </details>
      </section>
    </form>
  </main><script type="module" src="../assets/report-form.js?v=report-repository-1"></script>`;
}
