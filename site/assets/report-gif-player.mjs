import {createImageFormatBadge} from './report-image-actions.mjs?v=attachment-download';
import {finishReportImageLoading} from './report-image-loading.mjs';

const framesPerPage = 24;
const motionIcons = {
  play: 'M8 5l11 7-11 7z',
  pause: 'M8 5h3v14H8z M14 5h3v14h-3z',
  previous: 'M15 5l-7 7 7 7',
  next: 'M9 5l7 7-7 7',
};

function motionIcon(name) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  const path = document.createElementNS(svg.namespaceURI, 'path');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  path.setAttribute('d', motionIcons[name]);
  if (name === 'previous' || name === 'next') {
    path.setAttribute('fill', 'none');
    path.setAttribute('stroke', 'currentColor');
    path.setAttribute('stroke-width', '2');
    path.setAttribute('stroke-linecap', 'round');
    path.setAttribute('stroke-linejoin', 'round');
  }
  svg.append(path);
  return svg;
}

function button(label, icon = label) {
  const element = document.createElement('button');
  element.type = 'button';
  element.title = label;
  element.setAttribute('aria-label', label);
  element.textContent = icon;
  return element;
}

export function playReportGifs(body, scrollArea, signal, options = {}) {
  const players = new WeakMap();
  const observer = new IntersectionObserver(entries => {
    for (const {target, isIntersecting} of entries) {
      const player = players.get(target);
      player.visible = isIntersecting;
      if (!isIntersecting) continue;
      if (player.update) player.update();
      else if (!player.started) {
        player.started = true;
        void loadPlayer(target, player, signal, options);
      }
    }
  }, {root: scrollArea});
  signal.addEventListener('abort', () => observer.disconnect(), {once: true});
  for (const copy of body.querySelectorAll('[data-image-action="frame"]')) {
    const frame = copy.closest('.report-image-frame');
    players.set(frame, {visible: false});
    observer.observe(frame);
  }
}

function drawGifFrame(context, frame, width, height) {
  if (frame.draw) frame.draw(context, width, height);
  else context.drawImage(frame, 0, 0, width, height);
}

async function loadPlayer(frame, player, signal, options) {
  const image = frame.querySelector('img');
  const copy = frame.querySelector('[data-image-action="frame"]');
  let decoder;
  const dispose = () => decoder?.close();
  try {
    const response = await fetch(image.src, {signal});
    if (!response.ok) throw new Error('GIF unavailable');
    const supportsNative = response.body && globalThis.ImageDecoder &&
      await ImageDecoder.isTypeSupported('image/gif').catch(() => false);
    signal.throwIfAborted();
    if (supportsNative) {
      const native = new ImageDecoder({type: 'image/gif', data: response.body});
      decoder = {
        get frameCount() { return native.tracks.selectedTrack.frameCount; },
        decode: async frameIndex => (await native.decode({frameIndex})).image,
        close: () => native.close(),
      };
      signal.addEventListener('abort', dispose, {once: true});
      await native.completed;
    } else {
      const [{createGifDecoder}, bytes] = await Promise.all([
        import('./report-gif-decoder.mjs'),
        response.arrayBuffer(),
      ]);
      signal.throwIfAborted();
      decoder = createGifDecoder(bytes);
      signal.addEventListener('abort', dispose, {once: true});
    }
    signal.throwIfAborted();
    const first = await decoder.decode(0);
    try {
      signal.throwIfAborted();
      mountPlayer(frame, image, copy, player, decoder, first, signal, options);
    } finally {
      first.close?.();
    }
  } catch {
    if (!signal.aborted) {
      dispose();
      signal.removeEventListener('abort', dispose);
      copy.setAttribute('aria-description', '이 GIF의 프레임을 불러오지 못했습니다.');
    }
  }
}

function mountPlayer(frame, image, copy, player, decoder, first, signal, {openSheet, startWithSheet}) {
  const {frameCount} = decoder;
  const original = image.dataset.spriteSheet;
  const canvas = document.createElement('canvas');
  canvas.className = 'report-gif-canvas';
  canvas.width = first.displayWidth;
  canvas.height = first.displayHeight;
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', image.alt || 'GIF');
  if (image.classList.contains('report-media-image')) {
    canvas.classList.add('report-media-image');
    canvas.style.cssText = image.style.cssText;
  }
  const context = canvas.getContext('2d');
  drawGifFrame(context, first, canvas.width, canvas.height);
  image.replaceWith(canvas);
  finishReportImageLoading(frame);
  copy.disabled = false;

  const controls = document.createElement('span');
  controls.className = 'report-gif-controls';
  controls.setAttribute('role', 'group');
  controls.setAttribute('aria-label', 'GIF 재생');
  const previous = button('이전 프레임', '');
  previous.className = 'report-gif-previous';
  previous.append(motionIcon('previous'));
  const toggle = button('재생', '');
  toggle.className = 'report-gif-toggle';
  toggle.append(motionIcon('play'));
  const next = button('다음 프레임', '');
  next.className = 'report-gif-next';
  next.append(motionIcon('next'));
  const range = document.createElement('input');
  range.type = 'range';
  range.min = '1';
  range.max = String(frameCount);
  range.value = '1';
  range.setAttribute('aria-label', '이동할 프레임');
  const count = document.createElement('span');
  count.className = 'report-gif-count';
  const sheetToggle = button(original ? '스프라이트 시트 원본 보기' : '전체 프레임 보기');
  sheetToggle.className = 'report-gif-sheet-toggle';
  controls.append(previous, toggle, next, range, count, sheetToggle);
  frame.append(controls);

  const sheetBack = button('재생 화면으로');
  sheetBack.className = 'report-gif-sheet-back';
  sheetBack.hidden = true;
  const sheet = document.createElement('span');
  sheet.className = 'report-gif-sheet';
  sheet.hidden = true;
  frame.after(sheetBack, sheet);
  let displayed = 0;
  let target = 0;
  let playing = frameCount > 1;
  let timer;
  let revision = 0;

  function sync() {
    const label = playing ? '일시정지' : '재생';
    if (toggle.title !== label) {
      toggle.title = label;
      toggle.setAttribute('aria-label', label);
      toggle.replaceChildren(motionIcon(playing ? 'pause' : 'play'));
    }
    controls.toggleAttribute('data-playing', playing);
    const hideSteps = playing || frameCount < 2;
    if (hideSteps && [previous, next, range].includes(document.activeElement)) toggle.focus();
    previous.hidden = next.hidden = range.hidden = hideSteps;
    range.value = String(target + 1);
    count.textContent = `${displayed + 1} / ${frameCount}`;
    count.hidden = frameCount < 2;
    toggle.hidden = frameCount < 2;
  }

  function pause() {
    playing = false;
    clearTimeout(timer);
    revision += 1;
    target = displayed;
    sync();
  }

  function queue(duration) {
    clearTimeout(timer);
    if (!playing || !player.visible || signal.aborted) return;
    timer = setTimeout(() => {
      if (!player.visible) return;
      void draw((displayed + 1) % frameCount);
    }, duration);
  }

  async function draw(index) {
    const token = ++revision;
    target = index;
    sync();
    try {
      const picture = await decoder.decode(index);
      try {
        if (signal.aborted || token !== revision) return;
        context.clearRect(0, 0, canvas.width, canvas.height);
        drawGifFrame(context, picture, canvas.width, canvas.height);
        displayed = index;
        sync();
        queue(picture.duration / 1000 || 100);
      } finally {
        picture.close?.();
      }
    } catch {
      if (!signal.aborted && token === revision) pause();
    }
  }

  function seek(index) {
    const nextIndex = (index + frameCount) % frameCount;
    pause();
    void draw(nextIndex);
  }

  function togglePlayback() {
    if (playing) {
      pause();
      return;
    }
    playing = true;
    void draw(displayed);
  }

  async function showFrames(page) {
    const token = ++revision;
    const grid = document.createElement('span');
    grid.className = 'report-gif-grid';
    const pages = Math.ceil(frameCount / framesPerPage);
    if (pages > 1) {
      const navigation = document.createElement('span');
      navigation.className = 'report-gif-pages';
      const back = button('이전 프레임 페이지', '‹');
      const forward = button('다음 프레임 페이지', '›');
      back.disabled = page === 0;
      forward.disabled = page === pages - 1;
      back.onclick = () => void showFrames(page - 1);
      forward.onclick = () => void showFrames(page + 1);
      navigation.append(back, `${page + 1} / ${pages}`, forward);
      sheet.replaceChildren(navigation, grid);
    } else {
      sheet.replaceChildren(grid);
    }
    const end = Math.min(frameCount, (page + 1) * framesPerPage);
    try {
      for (let index = page * framesPerPage; index < end; index += 1) {
        const picture = await decoder.decode(index);
        try {
          if (signal.aborted || token !== revision) return;
          const cell = button(`${index + 1}번 프레임 보기`, String(index + 1));
          const thumbnail = document.createElement('canvas');
          thumbnail.width = Math.min(canvas.width, 220);
          thumbnail.height = Math.max(1, Math.round(canvas.height * thumbnail.width / canvas.width));
          drawGifFrame(thumbnail.getContext('2d'), picture, thumbnail.width, thumbnail.height);
          thumbnail.setAttribute('aria-hidden', 'true');
          cell.prepend(thumbnail);
          cell.onclick = () => {
            closeSheet();
            seek(index);
          };
          grid.append(cell);
        } finally {
          picture.close?.();
        }
      }
    } catch {
      if (!signal.aborted && token === revision) grid.textContent = '프레임을 불러오지 못했습니다.';
    }
  }

  function closeSheet() {
    revision += 1;
    sheet.replaceChildren();
    sheet.hidden = true;
    sheetBack.hidden = true;
    frame.hidden = false;
    sync();
    sheetToggle.focus({preventScroll: true});
  }

  sheetToggle.onclick = () => {
    if (openSheet) {
      openSheet(frame, sheetToggle);
      return;
    }
    pause();
    sheet.hidden = false;
    sheetBack.hidden = false;
    frame.hidden = true;
    sheetBack.focus({preventScroll: true});
    if (original) {
      const link = document.createElement('a');
      link.className = 'report-image-frame report-gif-sheet-source';
      link.href = original;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      const source = document.createElement('img');
      source.src = original;
      source.alt = '스프라이트 시트 원본';
      link.append(source);
      const format = createImageFormatBadge(original);
      if (format) link.append(format);
      sheet.replaceChildren(link);
    } else {
      void showFrames(Math.floor(displayed / framesPerPage));
    }
    sync();
  };

  sheetBack.onclick = closeSheet;
  previous.onclick = () => seek(target - 1);
  next.onclick = () => seek(target + 1);
  range.oninput = () => seek(Number(range.value) - 1);
  toggle.onclick = togglePlayback;
  controls.addEventListener('keydown', event => {
    if (playing || event.target === range || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    seek(target + (event.key === 'ArrowLeft' ? -1 : 1));
  });
  frame.addEventListener('report-gif-pause', pause, {signal});
  player.update = () => queue(0);
  signal.addEventListener('abort', () => clearTimeout(timer), {once: true});
  sync();
  if (startWithSheet) sheetToggle.click();
  else queue(first.duration / 1000 || 100);
}
