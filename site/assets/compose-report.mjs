export function composeReport({project, title, outcome, verification, media, remaining, verified}) {
  const summary = outcome.trim().split(/\r?\n/, 1)[0].slice(0, 180);
  const evidence = media.split(/\r?\n/).map(line => line.trim()).filter(Boolean).map((line, index) => {
    let url;
    try {
      url = new URL(line);
    } catch {
      throw new Error(`미디어 ${index + 1}번째 줄에 HTTPS 주소를 입력하세요.`);
    }
    if (url.protocol !== 'https:' || url.username || url.password) {
      throw new Error(`미디어 ${index + 1}번째 줄에 공개 가능한 HTTPS 주소를 입력하세요.`);
    }
    const address = url.href.replaceAll('(', '%28').replaceAll(')', '%29');
    const image = /\.(?:png|jpe?g|webp|gif|avif)$/i.test(url.pathname);
    const video = /\.(?:mp4|webm)$/i.test(url.pathname);
    const label = `${image ? '이미지' : video ? '영상' : '첨부 자료'} ${index + 1}`;
    return `${image ? '!' : ''}[${label}](${address})`;
  });
  return {
    schemaVersion: 2,
    kind: 'result',
    project,
    title,
    summary,
    outcome,
    verification: [verification.trim(), ...evidence].filter(Boolean).join('\n\n'),
    remaining,
    state: verified === 'yes' ? 'complete' : remaining.trim() ? 'partial' : 'verification',
  };
}
