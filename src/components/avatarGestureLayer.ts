/**
 * Photorealistic In-Frame Hand Gesture Pose Engine for NIRAJ AI.
 *
 * Preloads the matching studio portraits in /public/assets/avatar/ and renders
 * smooth cross-faded gesture poses with live 60fps audio-driven lip-sync,
 * natural eyelid blinks, and organic hand/body micro-motion inside the
 * concentric golden circular ring.
 */

export type AvatarGestureType =
  | 'none'
  | 'namaste'
  | 'wave'
  | 'salute'
  | 'thumbs_up'
  | 'v_sign'
  | 'ok_sign'
  | 'smile'
  | 'explain_one'
  | 'explain_both';

export interface AvatarGestureCommand {
  gesture: Exclude<AvatarGestureType, 'none'>;
  until: number;
  seq: number;
}

export interface AvatarGestureMeta {
  url: string;
  label: string;
  drawScale: number;
  offsetX: number; // normalized shift inside square canvas
  offsetY: number;
  // Anatomical landmark positions in source image normalized coordinates (0..1)
  mouthX: number;
  mouthY: number;
  mouthHalfW: number;
  leftEyeX: number;
  leftEyeY: number;
  rightEyeX: number;
  rightEyeY: number;
  eyeRx: number;
  eyeRy: number;
  hasSmileTeeth: boolean;
  // Subtle natural motion signature (radians & normalized fractions)
  swayAmp: number;
  swayFreq: number;
  bobAmp: number;
  bobFreq: number;
  tiltAmp: number;
  tiltFreq: number;
}

export const AVATAR_GESTURE_META: Record<
  Exclude<AvatarGestureType, 'none'>,
  AvatarGestureMeta
> = {
  namaste: {
    url: '/assets/avatar/namaste.jpg',
    label: 'Namaste! 🙏',
    drawScale: 1.04,
    offsetX: 0.0,
    offsetY: 0.035,
    mouthX: 0.518,
    mouthY: 0.453,
    mouthHalfW: 0.072,
    leftEyeX: 0.453,
    leftEyeY: 0.328,
    rightEyeX: 0.595,
    rightEyeY: 0.329,
    eyeRx: 0.034,
    eyeRy: 0.015,
    hasSmileTeeth: true,
    swayAmp: 0.004,
    swayFreq: 1.25,
    bobAmp: 0.009,
    bobFreq: 1.85,
    tiltAmp: 0.014,
    tiltFreq: 1.35,
  },
  explain_one: {
    url: '/assets/avatar/explain_one.jpg',
    label: 'Explaining with hand gesture',
    drawScale: 1.08,
    offsetX: 0.0,
    offsetY: 0.025,
    mouthX: 0.518,
    mouthY: 0.453,
    mouthHalfW: 0.068,
    leftEyeX: 0.453,
    leftEyeY: 0.328,
    rightEyeX: 0.595,
    rightEyeY: 0.329,
    eyeRx: 0.034,
    eyeRy: 0.015,
    hasSmileTeeth: true,
    swayAmp: 0.008,
    swayFreq: 1.9,
    bobAmp: 0.007,
    bobFreq: 2.35,
    tiltAmp: 0.018,
    tiltFreq: 1.65,
  },
  explain_both: {
    url: '/assets/avatar/explain_both.jpg',
    label: 'Speaking warmly with you',
    drawScale: 1.04,
    offsetX: 0.0,
    offsetY: 0.035,
    mouthX: 0.518,
    mouthY: 0.455,
    mouthHalfW: 0.072,
    leftEyeX: 0.453,
    leftEyeY: 0.33,
    rightEyeX: 0.595,
    rightEyeY: 0.33,
    eyeRx: 0.034,
    eyeRy: 0.015,
    hasSmileTeeth: true,
    swayAmp: 0.007,
    swayFreq: 1.6,
    bobAmp: 0.008,
    bobFreq: 2.1,
    tiltAmp: 0.015,
    tiltFreq: 1.45,
  },
  wave: {
    url: '/assets/avatar/wave.jpg',
    label: 'Hello! 👋',
    drawScale: 1.08,
    offsetX: 0.0,
    offsetY: 0.02,
    mouthX: 0.518,
    mouthY: 0.453,
    mouthHalfW: 0.068,
    leftEyeX: 0.453,
    leftEyeY: 0.328,
    rightEyeX: 0.595,
    rightEyeY: 0.329,
    eyeRx: 0.034,
    eyeRy: 0.015,
    hasSmileTeeth: true,
    swayAmp: 0.012,
    swayFreq: 3.1,
    bobAmp: 0.007,
    bobFreq: 2.2,
    tiltAmp: 0.026,
    tiltFreq: 2.8,
  },
  salute: {
    url: '/assets/avatar/salute.jpg',
    label: 'Salute! 🫡',
    drawScale: 1.08,
    offsetX: 0.0,
    offsetY: 0.02,
    mouthX: 0.518,
    mouthY: 0.453,
    mouthHalfW: 0.064,
    leftEyeX: 0.453,
    leftEyeY: 0.328,
    rightEyeX: 0.595,
    rightEyeY: 0.329,
    eyeRx: 0.034,
    eyeRy: 0.015,
    hasSmileTeeth: false,
    swayAmp: 0.003,
    swayFreq: 1.1,
    bobAmp: 0.005,
    bobFreq: 1.5,
    tiltAmp: 0.008,
    tiltFreq: 1.1,
  },
  thumbs_up: {
    url: '/assets/avatar/thumbs_up.jpg',
    label: 'Awesome! 👍',
    drawScale: 1.08,
    offsetX: 0.0,
    offsetY: 0.02,
    mouthX: 0.518,
    mouthY: 0.454,
    mouthHalfW: 0.072,
    leftEyeX: 0.453,
    leftEyeY: 0.328,
    rightEyeX: 0.595,
    rightEyeY: 0.329,
    eyeRx: 0.034,
    eyeRy: 0.015,
    hasSmileTeeth: true,
    swayAmp: 0.006,
    swayFreq: 2.1,
    bobAmp: 0.01,
    bobFreq: 3.1,
    tiltAmp: 0.018,
    tiltFreq: 2.0,
  },
  v_sign: {
    url: '/assets/avatar/v_sign.jpg',
    label: 'Victory! ✌️',
    drawScale: 1.08,
    offsetX: 0.0,
    offsetY: 0.02,
    mouthX: 0.518,
    mouthY: 0.454,
    mouthHalfW: 0.07,
    leftEyeX: 0.453,
    leftEyeY: 0.328,
    rightEyeX: 0.595,
    rightEyeY: 0.329,
    eyeRx: 0.034,
    eyeRy: 0.015,
    hasSmileTeeth: true,
    swayAmp: 0.008,
    swayFreq: 2.2,
    bobAmp: 0.009,
    bobFreq: 2.8,
    tiltAmp: 0.022,
    tiltFreq: 2.1,
  },
  ok_sign: {
    url: '/assets/avatar/ok_sign.jpg',
    label: 'Perfect! 👌',
    drawScale: 1.08,
    offsetX: 0.0,
    offsetY: 0.02,
    mouthX: 0.518,
    mouthY: 0.453,
    mouthHalfW: 0.064,
    leftEyeX: 0.453,
    leftEyeY: 0.328,
    rightEyeX: 0.595,
    rightEyeY: 0.329,
    eyeRx: 0.034,
    eyeRy: 0.015,
    hasSmileTeeth: false,
    swayAmp: 0.006,
    swayFreq: 1.75,
    bobAmp: 0.007,
    bobFreq: 2.2,
    tiltAmp: 0.016,
    tiltFreq: 1.75,
  },
  smile: {
    url: '/assets/avatar/smile.jpg',
    label: 'Smiling warmly with you 😊',
    drawScale: 1.08,
    offsetX: 0.0,
    offsetY: 0.02,
    mouthX: 0.518,
    mouthY: 0.454,
    mouthHalfW: 0.072,
    leftEyeX: 0.453,
    leftEyeY: 0.328,
    rightEyeX: 0.595,
    rightEyeY: 0.329,
    eyeRx: 0.034,
    eyeRy: 0.015,
    hasSmileTeeth: true,
    swayAmp: 0.004,
    swayFreq: 1.35,
    bobAmp: 0.006,
    bobFreq: 1.75,
    tiltAmp: 0.012,
    tiltFreq: 1.3,
  },
};

export interface LoadedGestureAsset {
  canvas: HTMLCanvasElement;
  basePixels: Uint8ClampedArray;
  eyelidRgb: [number, number, number];
  meta: AvatarGestureMeta;
}

const GESTURE_WORK_SIZE = 512;

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / Math.max(1e-5, edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function sampleAvgRgb(
  data: Uint8ClampedArray,
  size: number,
  cx: number,
  cy: number,
  radius: number
): [number, number, number] {
  let r = 0;
  let g = 0;
  let b = 0;
  let count = 0;
  const x0 = Math.max(0, Math.floor(cx - radius));
  const x1 = Math.min(size - 1, Math.ceil(cx + radius));
  const y0 = Math.max(0, Math.floor(cy - radius));
  const y1 = Math.min(size - 1, Math.ceil(cy + radius));
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const idx = (y * size + x) * 4;
      r += data[idx];
      g += data[idx + 1];
      b += data[idx + 2];
      count++;
    }
  }
  if (!count) return [164, 108, 72];
  return [Math.round(r / count), Math.round(g / count), Math.round(b / count)];
}

/**
 * Preloads all photorealistic gesture portraits into ready-to-warp 512x512 canvases.
 */
export function preloadGestureAssets(
  onAssetReady?: (gesture: Exclude<AvatarGestureType, 'none'>, asset: LoadedGestureAsset) => void
): {
  assets: Partial<Record<Exclude<AvatarGestureType, 'none'>, LoadedGestureAsset>>;
  dispose: () => void;
} {
  let cancelled = false;
  const assets: Partial<Record<Exclude<AvatarGestureType, 'none'>, LoadedGestureAsset>> = {};
  const keys = Object.keys(AVATAR_GESTURE_META) as Exclude<AvatarGestureType, 'none'>[];

  keys.forEach((key) => {
    const meta = AVATAR_GESTURE_META[key];
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.referrerPolicy = 'no-referrer';
    img.onload = () => {
      if (cancelled) return;
      const off = document.createElement('canvas');
      off.width = GESTURE_WORK_SIZE;
      off.height = GESTURE_WORK_SIZE;
      const ctx = off.getContext('2d', { willReadFrequently: true });
      if (!ctx) return;

      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, GESTURE_WORK_SIZE, GESTURE_WORK_SIZE);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';

      // Center-fit with gentle per-pose framing so face AND hands sit nicely inside the ring
      const drawDim = GESTURE_WORK_SIZE * meta.drawScale;
      const dx = (GESTURE_WORK_SIZE - drawDim) * 0.5 + meta.offsetX * GESTURE_WORK_SIZE;
      const dy = (GESTURE_WORK_SIZE - drawDim) * 0.5 + meta.offsetY * GESTURE_WORK_SIZE;
      ctx.drawImage(img, dx, dy, drawDim, drawDim);

      try {
        const imgData = ctx.getImageData(0, 0, GESTURE_WORK_SIZE, GESTURE_WORK_SIZE);
        const basePixels = new Uint8ClampedArray(imgData.data);
        const eyeSampleX = (0.5 + (meta.leftEyeX - 0.5) * meta.drawScale + meta.offsetX) * GESTURE_WORK_SIZE;
        const eyeSampleY =
          (0.5 + (meta.leftEyeY - 0.02 - 0.5) * meta.drawScale + meta.offsetY) * GESTURE_WORK_SIZE;
        const eyelidRgb = sampleAvgRgb(basePixels, GESTURE_WORK_SIZE, eyeSampleX, eyeSampleY, 2);

        const loaded: LoadedGestureAsset = {
          canvas: off,
          basePixels,
          eyelidRgb,
          meta,
        };
        assets[key] = loaded;
        onAssetReady?.(key, loaded);
      } catch {
        // Fallback without pixel readback if tainted
      }
    };
    img.src = meta.url;
  });

  return {
    assets,
    dispose: () => {
      cancelled = true;
    },
  };
}

/**
 * Computes transformed normalized landmark coordinate after center-fit drawScale + offset.
 */
function mapCoord(n: number, scale: number, offset: number): number {
  return (0.5 + (n - 0.5) * scale + offset) * GESTURE_WORK_SIZE;
}

/**
 * Renders a live, speaking, blinking gesture pose onto the target 2D canvas
 * with seamless circular masking and audio-reactive jaw/lip articulation.
 */
export function renderGesturePoseFrame(params: {
  ctx: CanvasRenderingContext2D;
  targetSize: number;
  asset: LoadedGestureAsset;
  scratchCanvas: HTMLCanvasElement;
  scratchImageData: ImageData;
  alpha: number;
  timeSec: number;
  smoothOpen: number;
  smoothSpread: number;
  smoothBlink: number;
  isSpeaking: boolean;
  nodImpulse: number;
}): void {
  const {
    ctx,
    targetSize,
    asset,
    scratchCanvas,
    scratchImageData,
    alpha,
    timeSec,
    smoothOpen,
    smoothSpread,
    smoothBlink,
    isSpeaking,
    nodImpulse,
  } = params;

  if (alpha <= 0.008) return;
  const sCtx = scratchCanvas.getContext('2d');
  if (!sCtx) return;

  const { meta, basePixels, eyelidRgb } = asset;
  const dst = scratchImageData.data;
  dst.set(basePixels);

  const mouthCx = mapCoord(meta.mouthX, meta.drawScale, meta.offsetX);
  const mouthCy = mapCoord(meta.mouthY, meta.drawScale, meta.offsetY);
  const mouthHalfW = meta.mouthHalfW * meta.drawScale * GESTURE_WORK_SIZE;
  const jawHalfW = mouthHalfW * 1.95;
  const chinEndY = mouthCy + GESTURE_WORK_SIZE * 0.145;
  const upperAnchorSpan = 10;

  // --- Live Audio-Reactive Lip-Sync on Active Gesture Pose ---
  const jawOpenPx = smoothOpen * GESTURE_WORK_SIZE * (meta.hasSmileTeeth ? 0.028 : 0.031);
  const cornerSpreadPx = smoothSpread * 1.5;

  if (jawOpenPx > 0.35 || Math.abs(cornerSpreadPx) > 0.25) {
    const bx0 = Math.max(0, Math.floor(mouthCx - jawHalfW - 4));
    const bx1 = Math.min(GESTURE_WORK_SIZE - 1, Math.ceil(mouthCx + jawHalfW + 4));
    const by0 = Math.max(0, Math.floor(mouthCy - upperAnchorSpan - 2));
    const by1 = Math.min(GESTURE_WORK_SIZE - 1, Math.ceil(chinEndY + 2));
    const chinSpan = Math.max(4, chinEndY - mouthCy);

    for (let x = bx0; x <= bx1; x++) {
      const dxJaw = Math.abs(x - mouthCx) / jawHalfW;
      if (dxJaw >= 1) continue;
      const wx = Math.pow(0.5 * (1 + Math.cos(Math.PI * dxJaw)), 1.15);

      const dxMouth = Math.abs(x - mouthCx) / Math.max(6, mouthHalfW + Math.max(0, cornerSpreadPx) * 0.45);
      const lipShape = dxMouth < 1 ? Math.pow(Math.max(0, 1 - dxMouth * dxMouth), 0.72) : 0;

      // Upper lip barely moves under mustache; lower jaw drops smoothly for speech
      const liftH = jawOpenPx * 0.16 * lipShape;
      const dropH = jawOpenPx * 0.84 * lipShape;
      const openH = liftH + dropH;
      const topLipY = mouthCy - liftH;
      const botLipY = mouthCy + dropH;
      const warpedChinSpan = Math.max(3, chinEndY - botLipY);

      const signedX = x - mouthCx;
      const xNorm = dxMouth < 1.35 ? clamp(dxMouth / 1.35, 0, 1) : 1;
      const shiftX = (signedX >= 0 ? 1 : -1) * cornerSpreadPx * (xNorm < 1 ? Math.sin(xNorm * Math.PI) * wx : 0);

      for (let y = by0; y <= by1; y++) {
        const outIdx = (y * GESTURE_WORK_SIZE + x) * 4;

        if (y >= topLipY && y <= botLipY && openH > 0.75) {
          const v = (y - topLipY) / Math.max(0.5, botLipY - topLipY);
          const distTop = y - topLipY;
          const distBot = botLipY - y;
          const edgeFeather = clamp(Math.min(distTop, distBot) / 1.45, 0, 1);

          // On already teeth-smiling poses, expose warm recessed speech shadow underneath upper teeth
          let cavR = meta.hasSmileTeeth ? 36 : 26;
          let cavG = meta.hasSmileTeeth ? 16 : 11;
          let cavB = meta.hasSmileTeeth ? 18 : 13;

          // On closed-mouth poses (salute, ok_sign), add realistic shaded ivory upper teeth
          if (!meta.hasSmileTeeth && openH > 2.0 && v >= 0.16 && v <= 0.48 && dxMouth < 0.76) {
            const topShade = smoothstep(0.16, 0.27, v);
            const botFade = 1 - smoothstep(0.36, 0.48, v);
            const cornerShade = 1 - Math.pow(dxMouth / 0.78, 2.0) * 0.36;
            const teethAlpha = topShade * botFade * clamp((openH - 2.0) / 3.0, 0, 0.85);
            cavR += (208 * cornerShade - cavR) * teethAlpha;
            cavG += (196 * cornerShade - cavG) * teethAlpha;
            cavB += (186 * cornerShade - cavB) * teethAlpha;
          } else if (meta.hasSmileTeeth && v < 0.36 && dxMouth < 0.80) {
            // Preserve the genuine photographed upper teeth while jaw drops beneath them!
            const teethSrcY = clamp(mouthCy - 1.2 + (v / 0.36) * 2.2, 0, GESTURE_WORK_SIZE - 1.001);
            const teethSrcX = clamp(x - shiftX * 0.35, 0, GESTURE_WORK_SIZE - 1.001);
            const tx = Math.floor(teethSrcX);
            const ty = Math.floor(teethSrcY);
            const ti = (ty * GESTURE_WORK_SIZE + tx) * 4;
            const keepAlpha = (1 - smoothstep(0.20, 0.36, v)) * (1 - dxMouth * 0.28);
            cavR += (basePixels[ti] - cavR) * keepAlpha;
            cavG += (basePixels[ti + 1] - cavG) * keepAlpha;
            cavB += (basePixels[ti + 2] - cavB) * keepAlpha;
          }

          if (openH > 4.2 && v >= 0.58 && dxMouth < 0.62) {
            const tAlpha = smoothstep(0.56, 0.85, v) * clamp((openH - 4.2) / 4.2, 0, 0.52) * (1 - dxMouth * 0.45);
            cavR += (142 - cavR) * tAlpha;
            cavG += (66 - cavG) * tAlpha;
            cavB += (68 - cavB) * tAlpha;
          }

          const lipSampleY = distTop <= distBot ? Math.max(0, mouthCy - 2.0) : Math.min(GESTURE_WORK_SIZE - 1.001, mouthCy + 3.0);
          const lx = Math.floor(clamp(x - shiftX * 0.45, 0, GESTURE_WORK_SIZE - 1.001));
          const ly = Math.floor(lipSampleY);
          const li = (ly * GESTURE_WORK_SIZE + lx) * 4;
          const lipR = basePixels[li] * 0.86;
          const lipG = basePixels[li + 1] * 0.86;
          const lipB = basePixels[li + 2] * 0.86;

          dst[outIdx] = Math.round(lipR + (cavR - lipR) * edgeFeather);
          dst[outIdx + 1] = Math.round(lipG + (cavG - lipG) * edgeFeather);
          dst[outIdx + 2] = Math.round(lipB + (cavB - lipB) * edgeFeather);
        } else {
          let srcY = y;
          const vWeight =
            y < topLipY
              ? clamp(1 - (topLipY - y) / upperAnchorSpan, 0, 1)
              : clamp(1 - (y - botLipY) / Math.max(4, chinEndY - botLipY), 0, 1);

          if (y < topLipY && topLipY - y < upperAnchorSpan) {
            const tUp = (topLipY - y) / upperAnchorSpan;
            srcY = y + liftH * 0.5 * (1 + Math.cos(Math.PI * tUp));
          } else if (y > botLipY && y < chinEndY) {
            const tChin = (y - botLipY) / warpedChinSpan;
            srcY = y + (mouthCy + tChin * chinSpan - y) * wx;
          }

          const srcX = clamp(x - shiftX * (0.35 + 0.65 * vWeight), 0, GESTURE_WORK_SIZE - 1.001);
          const sYc = clamp(srcY, 0, GESTURE_WORK_SIZE - 1.001);
          const sx0 = Math.floor(srcX);
          const sx1 = Math.min(GESTURE_WORK_SIZE - 1, sx0 + 1);
          const fx = srcX - sx0;
          const sy0 = Math.floor(sYc);
          const sy1 = Math.min(GESTURE_WORK_SIZE - 1, sy0 + 1);
          const fy = sYc - sy0;

          const i00 = (sy0 * GESTURE_WORK_SIZE + sx0) * 4;
          const i10 = (sy0 * GESTURE_WORK_SIZE + sx1) * 4;
          const i01 = (sy1 * GESTURE_WORK_SIZE + sx0) * 4;
          const i11 = (sy1 * GESTURE_WORK_SIZE + sx1) * 4;

          dst[outIdx] = Math.round(
            (basePixels[i00] * (1 - fx) + basePixels[i10] * fx) * (1 - fy) +
              (basePixels[i01] * (1 - fx) + basePixels[i11] * fx) * fy
          );
          dst[outIdx + 1] = Math.round(
            (basePixels[i00 + 1] * (1 - fx) + basePixels[i10 + 1] * fx) * (1 - fy) +
              (basePixels[i01 + 1] * (1 - fx) + basePixels[i11 + 1] * fx) * fy
          );
          dst[outIdx + 2] = Math.round(
            (basePixels[i00 + 2] * (1 - fx) + basePixels[i10 + 2] * fx) * (1 - fy) +
              (basePixels[i01 + 2] * (1 - fx) + basePixels[i11 + 2] * fx) * fy
          );
        }
      }
    }
  }

  sCtx.putImageData(scratchImageData, 0, 0);

  // --- Natural Feathered Eyelid Blink ---
  if (smoothBlink > 0.04) {
    const [er, eg, eb] = eyelidRgb;
    const lx = mapCoord(meta.leftEyeX, meta.drawScale, meta.offsetX);
    const ly = mapCoord(meta.leftEyeY, meta.drawScale, meta.offsetY);
    const rx = mapCoord(meta.rightEyeX, meta.drawScale, meta.offsetX);
    const ry = mapCoord(meta.rightEyeY, meta.drawScale, meta.offsetY);
    const eRx = meta.eyeRx * meta.drawScale * GESTURE_WORK_SIZE;
    const eRy = meta.eyeRy * meta.drawScale * GESTURE_WORK_SIZE;

    for (const eye of [
      { ex: lx, ey: ly },
      { ex: rx, ey: ry },
    ]) {
      const curRy = eRy * 1.2 * smoothBlink;
      const lidCy = eye.ey - eRy * 0.25 * (1 - smoothBlink);
      sCtx.save();
      sCtx.translate(eye.ex, lidCy);
      sCtx.scale(eRx * 1.1, Math.max(0.5, curRy));
      const grad = sCtx.createRadialGradient(0, 0, 0.2, 0, 0, 1);
      grad.addColorStop(0, `rgba(${er}, ${eg}, ${eb}, ${(0.96 * smoothBlink).toFixed(3)})`);
      grad.addColorStop(0.68, `rgba(${er}, ${eg}, ${eb}, ${(0.76 * smoothBlink).toFixed(3)})`);
      grad.addColorStop(1, `rgba(${er}, ${eg}, ${eb}, 0)`);
      sCtx.beginPath();
      sCtx.arc(0, 0, 1, 0, Math.PI * 2);
      sCtx.fillStyle = grad;
      sCtx.fill();
      sCtx.restore();

      if (smoothBlink > 0.58) {
        sCtx.save();
        sCtx.beginPath();
        sCtx.moveTo(eye.ex - eRx * 0.84, eye.ey + curRy * 0.08);
        sCtx.quadraticCurveTo(eye.ex, eye.ey + curRy * 0.44, eye.ex + eRx * 0.84, eye.ey + curRy * 0.08);
        sCtx.strokeStyle = `rgba(34, 20, 14, ${(0.66 * smoothBlink).toFixed(3)})`;
        sCtx.lineWidth = 1.2;
        sCtx.stroke();
        sCtx.restore();
      }
    }
  }

  // --- Draw Masked Inside Steady Golden Circle with Organic Hand/Body Motion ---
  const voiceBoost = isSpeaking ? 1 + smoothOpen * 0.45 : 1;
  const swayPx = Math.sin(timeSec * meta.swayFreq) * meta.swayAmp * targetSize * voiceBoost;
  const bobPx =
    (Math.sin(timeSec * meta.bobFreq) * meta.bobAmp + nodImpulse * 0.014) *
    targetSize *
    voiceBoost;
  const tiltRad = Math.sin(timeSec * meta.tiltFreq) * meta.tiltAmp * voiceBoost;
  const breatheScale = 1.035 + (isSpeaking ? smoothOpen * 0.016 : 0.005 * Math.sin(timeSec * 1.4));

  ctx.save();
  ctx.globalAlpha = clamp(alpha, 0, 1);

  // Clean circular mask keeping outer ring rock-steady
  const cx = targetSize * 0.5;
  const cy = targetSize * 0.5;
  const radius = targetSize * 0.486;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.clip();

  // Deep obsidian backing behind subtle sway
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, targetSize, targetSize);

  ctx.translate(cx + swayPx, cy + bobPx);
  ctx.rotate(tiltRad);
  ctx.scale(breatheScale, breatheScale);
  ctx.drawImage(scratchCanvas, -cx, -cy, targetSize, targetSize);
  ctx.restore();

  // Steady concentric thin warm gold inner bezel accent matching the base avatar
  ctx.save();
  ctx.globalAlpha = clamp(alpha * 0.88, 0, 1);
  const ringGrad = ctx.createLinearGradient(0, 0, targetSize, targetSize);
  ringGrad.addColorStop(0, 'rgba(253, 224, 71, 0.90)');
  ringGrad.addColorStop(0.5, 'rgba(245, 158, 11, 0.72)');
  ringGrad.addColorStop(1, 'rgba(250, 204, 21, 0.92)');
  ctx.strokeStyle = ringGrad;
  ctx.lineWidth = Math.max(1.8, targetSize * 0.0075);
  ctx.beginPath();
  ctx.arc(cx, cy, radius - ctx.lineWidth * 0.6, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}
