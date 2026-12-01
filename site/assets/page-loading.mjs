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
    requestAnimationFrame(() => {
      if (!overlay.isConnected) return;
      const fade = overlay.animate([{opacity: 1}, {opacity: 0}], {
        duration: 220,
        easing: 'ease-out',
        fill: 'forwards',
      });
      fade.finished.then(() => overlay.remove(), () => overlay.remove());
    });
  }
}
