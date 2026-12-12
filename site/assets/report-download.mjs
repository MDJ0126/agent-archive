const notices = new WeakMap();
const activeDownloads = new WeakSet();

export function showReportActionStatus(status, message) {
  if (!status) return;
  clearTimeout(notices.get(status));
  status.hidden = false;
  status.textContent = message;
  notices.set(status, setTimeout(() => { status.hidden = true; }, 2500));
}

function attachmentSource(url) {
  const githubFile = url.hostname === 'github.com' && /^\/([^/]+\/[^/]+)\/blob\/(.+)$/.exec(url.pathname);
  return githubFile ? new URL(`https://raw.githubusercontent.com/${githubFile[1]}/${githubFile[2]}`) : url;
}

function downloadName(url) {
  const name = url.pathname.split('/').filter(Boolean).at(-1) || 'attachment';
  try { return decodeURIComponent(name); }
  catch { return name; }
}

export async function downloadReportAsset(url, signal) {
  const response = await fetch(attachmentSource(url), {signal});
  if (!response.ok) throw new Error(`Download HTTP ${response.status}`);
  const blob = await response.blob();
  signal?.throwIfAborted();
  const link = document.createElement('a');
  link.download = downloadName(new URL(response.url || url.href));
  const objectUrl = URL.createObjectURL(blob);
  link.href = objectUrl;
  link.click();
  setTimeout(() => URL.revokeObjectURL(objectUrl), 30000);
}

export function bindReportAttachmentDownloads() {
  async function activate(event) {
    if (event.type === 'auxclick' && event.button !== 1) return;
    const link = event.target.closest('a.report-attachment[href]');
    if (!link) return;
    event.preventDefault();
    if (activeDownloads.has(link)) return;
    activeDownloads.add(link);
    link.setAttribute('aria-busy', 'true');
    const status = link.closest('dialog')?.querySelector('[data-report-image-status]') ?? document.querySelector('#copy-status');
    try {
      await downloadReportAsset(new URL(link.href));
      if (link.isConnected) showReportActionStatus(status, '첨부 파일 다운로드를 시작했습니다.');
    } catch {
      if (link.isConnected) showReportActionStatus(status, '첨부 파일을 다운로드하지 못했습니다.');
    } finally {
      activeDownloads.delete(link);
      link.removeAttribute('aria-busy');
    }
  }
  document.addEventListener('click', activate, {capture: true});
  document.addEventListener('auxclick', activate, {capture: true});
}
