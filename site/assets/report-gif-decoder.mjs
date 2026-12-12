import {GifReader} from './vendor/omggif-1.0.10.mjs';

export function createGifDecoder(bytes) {
  const reader = new GifReader(new Uint8Array(bytes));
  const {width, height} = reader;
  const frameCount = reader.numFrames();
  if (!frameCount || !width || !height || width * height > 16_000_000) {
    throw new Error('Unsupported GIF dimensions');
  }
  const frames = Array.from({length: frameCount}, (_, index) => reader.frameInfo(index));
  if (frames.some(frame => !frame.width || !frame.height ||
      frame.x + frame.width > width || frame.y + frame.height > height)) {
    throw new Error('Invalid GIF frame bounds');
  }
  const pixels = new Uint8ClampedArray(width * height * 4);
  let rendered = -1;
  let saved;
  let thumbnailSource;

  function disposeFrame() {
    if (rendered < 0) return;
    const frame = frames[rendered];
    if (frame.disposal === 2) {
      for (let y = frame.y; y < frame.y + frame.height; y += 1) {
        const start = (y * width + frame.x) * 4;
        pixels.fill(0, start, start + frame.width * 4);
      }
    }
    if (frame.disposal === 3 && saved) pixels.set(saved);
    saved = undefined;
  }

  return {
    frameCount,
    decode(index) {
      if (index < rendered) {
        pixels.fill(0);
        rendered = -1;
        saved = undefined;
      }
      while (rendered < index) {
        disposeFrame();
        rendered += 1;
        if (frames[rendered].disposal === 3) saved = pixels.slice();
        reader.decodeAndBlitFrameRGBA(rendered, pixels);
      }
      const snapshot = new ImageData(pixels.slice(), width, height);
      return {
        displayWidth: width,
        displayHeight: height,
        duration: (frames[index].delay > 1 ? frames[index].delay : 10) * 10_000,
        draw(context, targetWidth, targetHeight) {
          if (targetWidth === width && targetHeight === height) {
            context.putImageData(snapshot, 0, 0);
            return;
          }
          if (!thumbnailSource) {
            thumbnailSource = document.createElement('canvas');
            thumbnailSource.width = width;
            thumbnailSource.height = height;
          }
          thumbnailSource.getContext('2d').putImageData(snapshot, 0, 0);
          context.drawImage(thumbnailSource, 0, 0, targetWidth, targetHeight);
        },
      };
    },
    close() {
      saved = undefined;
      thumbnailSource = undefined;
    },
  };
}
