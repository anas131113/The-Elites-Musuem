// Text → particle targets.
//
// 1. Word-wrap the text with Canvas 2D metrics, keeping the source offset of
//    every line so each glyph keeps its *global* character index.
// 2. Keep only the last `maxLines` lines (the full text stays in the DOM).
// 3. Draw the visible lines on an offscreen canvas and sample its alpha on a
//    grid. Each sample becomes one particle and stores the index of the glyph
//    that covers it, found with a binary search over per-line prefix widths.
//
// Results are written into preallocated typed arrays: no allocation per
// rebuild, the GPU buffers are reused and only `drawRange` changes.

import { TEXT_LAYOUT } from '../constants.js';

const ALPHA_THRESHOLD = 110;
const PAD_PX = 12;

export function createTextSampler() {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d', { willReadFrequently: true });

  const setFont = () => {
    ctx.font = `${TEXT_LAYOUT.fontPx}px ${TEXT_LAYOUT.fontFamily}`;
    ctx.textBaseline = 'alphabetic';
  };

  function wrap(text, maxWidth) {
    setFont();
    const lines = [];
    let offset = 0;
    for (const para of text.split('\n')) {
      const tokenRe = /\S+\s*/g;
      let cur = '';
      let curStart = offset;
      let m;
      while ((m = tokenRe.exec(para))) {
        const tok = m[0];
        const tokStart = offset + m.index;
        if (cur && ctx.measureText((cur + tok).trimEnd()).width > maxWidth) {
          lines.push({ start: curStart, str: cur.trimEnd() });
          cur = tok;
          curStart = tokStart;
        } else {
          if (!cur) curStart = tokStart;
          cur += tok;
        }
        // Hard-break a single token wider than the line.
        while (cur.length > 1 && ctx.measureText(cur.trimEnd()).width > maxWidth) {
          let k = cur.length - 1;
          while (k > 1 && ctx.measureText(cur.slice(0, k)).width > maxWidth) k--;
          lines.push({ start: curStart, str: cur.slice(0, k) });
          curStart += k;
          cur = cur.slice(k);
        }
      }
      if (cur.trim()) lines.push({ start: curStart, str: cur.trimEnd() });
      else if (!para.trim()) lines.push({ start: offset, str: '' });
      offset += para.length + 1;
    }
    return lines;
  }

  /**
   * @param {string} text
   * @param {object} o
   * @param {number} o.canvasWidth   logical line width in canvas px
   * @param {number} o.worldWidth    world width the canvas maps to
   * @param {number} o.step          sampling step in px
   * @param {number} o.maxPoints
   * @param {number} [o.maxLines]   visible lines (the last ones are kept)
   * @param {number} [o.top]        world Y of the first line
   * @param {number[]} o.births      birth time per global char index
   * @param {{position: Float32Array, aChar: Float32Array, aOrder: Float32Array,
   *          aRand: Float32Array, aBirth: Float32Array}} o.out
   */
  function sample(text, o) {
    const { canvasWidth, worldWidth, maxPoints, births, out } = o;
    const empty = { count: 0, pointWorldSize: 0, firstChar: 0, lastChar: 0, box: null };
    if (!text.trim()) return empty;

    const lines = wrap(text, canvasWidth - PAD_PX * 2).slice(-(o.maxLines ?? TEXT_LAYOUT.maxLines));
    if (!lines.length) return empty;

    const lh = TEXT_LAYOUT.lineHeightPx;
    const W = canvasWidth;
    const H = lines.length * lh + PAD_PX * 2;
    canvas.width = W;
    canvas.height = H;
    setFont();
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#fff';

    // Per-line prefix widths: bounds[k] = x where char k starts.
    let widestPx = 0;
    const bounds = lines.map((line, i) => {
      const y = PAD_PX + i * lh + lh * 0.72;
      ctx.fillText(line.str, PAD_PX, y);
      const b = new Float32Array(line.str.length + 1);
      for (let k = 1; k <= line.str.length; k++) {
        b[k] = ctx.measureText(line.str.slice(0, k)).width;
      }
      widestPx = Math.max(widestPx, b[line.str.length]);
      return b;
    });

    const data = ctx.getImageData(0, 0, W, H).data;
    const firstChar = lines[0].start;
    const lastLine = lines[lines.length - 1];
    const lastChar = Math.max(firstChar + 1, lastLine.start + lastLine.str.length);
    const span = lastChar - firstChar;

    const scale = worldWidth / W;
    const left = -worldWidth / 2;
    const top = o.top ?? TEXT_LAYOUT.top;

    // Increase the step until the text fits in the buffer budget.
    let step = o.step;
    let count = 0;
    for (;;) {
      count = 0;
      let overflow = false;
      for (let py = 0; py < H && !overflow; py += step) {
        const li = Math.min(lines.length - 1, Math.max(0, Math.floor((py - PAD_PX) / lh)));
        const line = lines[li];
        const b = bounds[li];
        for (let px = 0; px < W; px += step) {
          if (data[(py * W + px) * 4 + 3] < ALPHA_THRESHOLD) continue;
          if (count >= maxPoints) {
            overflow = true;
            break;
          }
          // Binary search: last k with b[k] <= x.
          const x = px - PAD_PX;
          let lo = 0;
          let hi = Math.max(0, b.length - 2);
          while (lo < hi) {
            const mid = (lo + hi + 1) >> 1;
            if (b[mid] <= x) lo = mid;
            else hi = mid - 1;
          }
          const charIndex = line.start + lo;

          const jx = (Math.random() - 0.5) * step * 0.8;
          const jy = (Math.random() - 0.5) * step * 0.8;
          const i3 = count * 3;
          out.position[i3] = left + (px + jx) * scale;
          out.position[i3 + 1] = top - (py + jy - PAD_PX) * scale;
          out.position[i3 + 2] = TEXT_LAYOUT.z + (Math.random() - 0.5) * 0.03;
          out.aChar[count] = charIndex;
          out.aOrder[count] = Math.min(1, Math.max(0, (charIndex - firstChar) / span + Math.random() * 0.02));
          const i4 = count * 4;
          out.aRand[i4] = Math.random();
          out.aRand[i4 + 1] = Math.random();
          out.aRand[i4 + 2] = Math.random();
          out.aRand[i4 + 3] = Math.random();
          out.aBirth[count] = births[charIndex] ?? -1000;
          count++;
        }
      }
      if (!overflow) break;
      step += 1;
    }

    return {
      count,
      pointWorldSize: step * scale * 1.45,
      firstChar,
      lastChar,
      // World-space box of the visible lines (fireflies orbit / sweep it).
      box: {
        left: left + PAD_PX * scale,
        right: left + (PAD_PX + widestPx) * scale,
        top,
        bottom: top - lines.length * lh * scale,
        lineHeight: lh * scale,
        lines: lines.length,
      },
    };
  }

  /** Number of wrapped lines `text` needs at this canvas width. */
  function countLines(text, canvasWidth) {
    return wrap(text, canvasWidth - PAD_PX * 2).length;
  }

  function dispose() {
    canvas.width = 0;
    canvas.height = 0;
  }

  return { sample, countLines, dispose };
}
