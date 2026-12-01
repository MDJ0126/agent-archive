export async function finishPageLoading() {
  const overlay = document.getElementById('page-loading');
  if (!overlay) return;
  const images = Array.from(document.images).filter(image => image.loading !== 'lazy');
  await Promise.allSettled([
    document.fonts.ready,
    ...images.map(image => image.decode()),
  ]);
  overlay.classList.add('page-loading-ready');
  requestAnimationFrame(() => requestAnimationFrame(() => {
    const fade = overlay.animate([{opacity: 1}, {opacity: 0}], {
      duration: 220,
      easing: 'ease-out',
      fill: 'forwards',
    });
    fade.finished.then(() => overlay.remove(), () => overlay.remove());
  }));
}
