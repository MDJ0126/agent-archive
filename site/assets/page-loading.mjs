export async function finishPageLoading() {
  const overlay = document.getElementById('page-loading');
  if (!overlay) return;
  const images = Array.from(document.images).filter(image => image.loading !== 'lazy');
  let timeout;
  try {
    await Promise.race([
      Promise.allSettled(images.map(image => image.decode())),
      new Promise(resolve => { timeout = setTimeout(resolve, 4000); }),
    ]);
  } finally {
    clearTimeout(timeout);
    requestAnimationFrame(() => requestAnimationFrame(() => overlay.remove()));
  }
}
