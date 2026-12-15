import QRCode from 'qrcode';
import { jsPDF } from 'jspdf';
import {
  APP_OFFICIAL_NAME,
  buildCertificateVerificationUrl,
  CertificateSettings,
  DEFAULT_CERTIFICATE_SETTINGS,
  FOUNDER_OFFICIAL_NAME,
  FOUNDER_OFFICIAL_ROLE,
  getCertificateTheme,
  OFFICIAL_APP_ICON_URL,
  CertificateLevelTheme,
} from './certificateConfig';

export interface CertificateRenderInput {
  certificateId: string;
  studentName: string;
  classRole: string;
  levelNumber: number;
  levelTitle: string;
  badgeName: string;
  totalXp: number;
  country: string;
  state: string;
  district: string;
  issueDateFormatted: string;
  settings?: Partial<CertificateSettings>;
}

// Exact A4 Landscape ratio (297mm x 210mm = 1.4142857) at crisp print resolution
const CERT_WIDTH = 2100;
const CERT_HEIGHT = 1485;

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    if (!src) {
      resolve(null);
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const num = parseInt(full, 16);
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

/**
 * Extracts clean ink strokes from a photo/scan of a handwritten signature (like blue ink on white paper)
 * or preserves already-transparent PNG signatures, auto-crops empty margins, and tints the strokes
 * cleanly to match light or dark luxury certificates with zero rectangular paper box.
 */
export async function loadCleanedSignatureCanvas(
  signatureSrc: string,
  inkHexColor: string
): Promise<HTMLCanvasElement | null> {
  const img = await loadImage(signatureSrc);
  if (!img || img.naturalWidth === 0 || img.naturalHeight === 0) return null;

  const w = Math.min(img.naturalWidth, 1200);
  const scale = w / img.naturalWidth;
  const h = Math.max(1, Math.round(img.naturalHeight * scale));

  const temp = document.createElement('canvas');
  temp.width = w;
  temp.height = h;
  const ctx = temp.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  ctx.drawImage(img, 0, 0, w, h);

  let imageData: ImageData;
  try {
    imageData = ctx.getImageData(0, 0, w, h);
  } catch {
    // Fallback if canvas tainted
    return temp;
  }

  const data = imageData.data;

  // Detect if image already has significant transparency (transparent PNG)
  let transparentPixels = 0;
  for (let i = 3; i < data.length; i += 16) {
    if (data[i] < 220) transparentPixels++;
  }
  const hasNativeAlpha = transparentPixels > (w * h) / 40;

  // Build 2D Summed-Area Table (Integral Image) of luminance for uneven lighting normalization
  const stride = w + 1;
  const lumGrid = new Float32Array(w * h);
  const satGrid = new Float32Array(w * h);
  const integral = new Float64Array(stride * (h + 1));

  for (let y = 0; y < h; y++) {
    let rowSum = 0;
    const rowOff = y * w;
    const intRow = (y + 1) * stride;
    const prevIntRow = y * stride;
    for (let x = 0; x < w; x++) {
      const idx = (rowOff + x) * 4;
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      const sat = Math.max(r, g, b) - Math.min(r, g, b);
      lumGrid[rowOff + x] = lum;
      satGrid[rowOff + x] = sat;
      rowSum += lum;
      integral[intRow + x + 1] = integral[prevIntRow + x + 1] + rowSum;
    }
  }

  const winRadius = Math.max(12, Math.min(48, Math.round(Math.min(w, h) * 0.045)));
  const getLocalMeanLum = (x: number, y: number): number => {
    const x1 = Math.max(0, x - winRadius);
    const y1 = Math.max(0, y - winRadius);
    const x2 = Math.min(w - 1, x + winRadius);
    const y2 = Math.min(h - 1, y + winRadius);
    const area = (x2 - x1 + 1) * (y2 - y1 + 1);
    const sum =
      integral[(y2 + 1) * stride + (x2 + 1)] -
      integral[y1 * stride + (x2 + 1)] -
      integral[(y2 + 1) * stride + x1] +
      integral[y1 * stride + x1];
    return sum / Math.max(1, area);
  };

  // Compute raw ink strength map
  const strengthMap = new Float32Array(w * h);
  const mask = new Uint8Array(w * h);

  for (let y = 0; y < h; y++) {
    const rowOff = y * w;
    for (let x = 0; x < w; x++) {
      const p = rowOff + x;
      const idx = p * 4;
      const a = data[idx + 3];
      let inkStrength = 0;

      if (hasNativeAlpha) {
        if (a > 24) {
          const lum = lumGrid[p];
          inkStrength = a / 255;
          if (lum > 245 && a < 180) inkStrength = 0;
        }
      } else {
        const lum = lumGrid[p];
        const sat = satGrid[p];
        const localMean = getLocalMeanLum(x, y);
        // Pen strokes are sharply darker than their immediate paper neighborhood
        const localDrop = Math.max(0, localMean - lum);
        // Boost genuine colored pen ink (blue/purple) over neutral gray shadows
        const chromaBoost = Math.max(0, sat - 14) * 0.75;
        const score = localDrop * 1.35 + chromaBoost;
        if (localDrop > 14 && score > 30) {
          inkStrength = Math.min(1, (score - 30) / 38);
        }
      }

      if (inkStrength > 0.1) {
        strengthMap[p] = inkStrength;
        mask[p] = 1;
      }
    }
  }

  // For photographed paper signatures, eliminate border-connected shadow/table patches & tiny dust
  if (!hasNativeAlpha) {
    const borderMargin = Math.max(4, Math.round(Math.min(w, h) * 0.025));
    const visited = new Uint8Array(w * h);
    const queue = new Int32Array(w * h);
    const components: { pixels: number[]; touchesBorder: boolean }[] = [];
    let totalInkPixels = 0;

    for (let p = 0; p < w * h; p++) {
      if (!mask[p] || visited[p]) continue;
      let head = 0;
      let tail = 0;
      queue[tail++] = p;
      visited[p] = 1;
      const pixels: number[] = [];
      let touchesBorder = false;

      while (head < tail) {
        const cur = queue[head++];
        pixels.push(cur);
        const cx = cur % w;
        const cy = (cur - cx) / w;
        if (
          cx <= borderMargin ||
          cx >= w - 1 - borderMargin ||
          cy <= borderMargin ||
          cy >= h - 1 - borderMargin
        ) {
          touchesBorder = true;
        }
        // 8-connectivity so diagonal strokes & diagonal shadow edges stay linked
        for (let dy = -1; dy <= 1; dy++) {
          const ny = cy + dy;
          if (ny < 0 || ny >= h) continue;
          const nRow = ny * w;
          for (let dx = -1; dx <= 1; dx++) {
            if (dx === 0 && dy === 0) continue;
            const nx = cx + dx;
            if (nx < 0 || nx >= w) continue;
            const np = nRow + nx;
            if (mask[np] && !visited[np]) {
              visited[np] = 1;
              queue[tail++] = np;
            }
          }
        }
      }

      totalInkPixels += pixels.length;
      components.push({ pixels, touchesBorder });
    }

    // Count how many pixels remain if we drop border-touching blobs
    const interiorPixels = components.reduce(
      (sum, c) => (c.touchesBorder ? sum : sum + c.pixels.length),
      0
    );
    const dropBorderBlobs = interiorPixels >= Math.max(40, totalInkPixels * 0.12);
    const minSpeckleSize = Math.max(8, Math.round((w * h) / 60000));

    for (const comp of components) {
      const shouldRemove =
        (dropBorderBlobs && comp.touchesBorder) || comp.pixels.length < minSpeckleSize;
      if (shouldRemove) {
        for (let i = 0; i < comp.pixels.length; i++) {
          const cp = comp.pixels[i];
          mask[cp] = 0;
          strengthMap[cp] = 0;
        }
      }
    }
  }

  const targetRgb = hexToRgb(inkHexColor);

  let minX = w;
  let minY = h;
  let maxX = 0;
  let maxY = 0;

  for (let y = 0; y < h; y++) {
    const rowOff = y * w;
    for (let x = 0; x < w; x++) {
      const p = rowOff + x;
      const idx = p * 4;
      const strength = mask[p] ? strengthMap[p] : 0;

      if (strength > 0.08) {
        data[idx] = targetRgb.r;
        data[idx + 1] = targetRgb.g;
        data[idx + 2] = targetRgb.b;
        data[idx + 3] = Math.round(strength * 255);
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      } else {
        data[idx + 3] = 0;
      }
    }
  }

  ctx.putImageData(imageData, 0, 0);

  if (maxX <= minX || maxY <= minY) {
    return null;
  }

  const pad = 10;
  const cropX = Math.max(0, minX - pad);
  const cropY = Math.max(0, minY - pad);
  const cropW = Math.min(w - cropX, maxX - minX + pad * 2);
  const cropH = Math.min(h - cropY, maxY - minY + pad * 2);

  const cropped = document.createElement('canvas');
  cropped.width = cropW;
  cropped.height = cropH;
  const cCtx = cropped.getContext('2d');
  if (!cCtx) return null;
  cCtx.drawImage(temp, cropX, cropY, cropW, cropH, 0, 0, cropW, cropH);
  return cropped;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawWrappedCenteredText(
  ctx: CanvasRenderingContext2D,
  text: string,
  centerX: number,
  startY: number,
  maxWidth: number,
  lineHeight: number
): number {
  const paragraphs = text.split('\n');
  let y = startY;

  for (const para of paragraphs) {
    const words = para.trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      y += lineHeight * 0.55;
      continue;
    }
    let line = words[0];
    for (let i = 1; i < words.length; i++) {
      const testLine = `${line} ${words[i]}`;
      if (ctx.measureText(testLine).width <= maxWidth) {
        line = testLine;
      } else {
        ctx.fillText(line, centerX, y);
        y += lineHeight;
        line = words[i];
      }
    }
    ctx.fillText(line, centerX, y);
    y += lineHeight;
  }

  return y;
}

function drawCornerOrnament(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  dirX: 1 | -1,
  dirY: 1 | -1,
  theme: CertificateLevelTheme
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(dirX, dirY);

  // Outer architectural bracket
  ctx.strokeStyle = theme.frameOuter;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, 74);
  ctx.lineTo(0, 0);
  ctx.lineTo(74, 0);
  ctx.stroke();

  // Mid accent line
  ctx.strokeStyle = theme.frameMid;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(14, 58);
  ctx.lineTo(14, 14);
  ctx.lineTo(58, 14);
  ctx.stroke();

  if (theme.tierStyle === 'metallic' || theme.tierStyle === 'ornamental') {
    // Ornamental diamond flourish
    ctx.fillStyle = theme.accentSecondary;
    ctx.beginPath();
    ctx.moveTo(28, 14);
    ctx.lineTo(40, 26);
    ctx.lineTo(28, 38);
    ctx.lineTo(16, 26);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = theme.frameInner;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 32, 0, Math.PI / 2);
    ctx.stroke();
  }

  if (theme.tierStyle === 'luxury' || theme.tierStyle === 'diamond') {
    // Precision faceted luxury corner medallion
    ctx.fillStyle = theme.accentPrimary;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(44, 0);
    ctx.lineTo(24, 24);
    ctx.lineTo(0, 44);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = theme.accentSecondary;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(24, 24);
    ctx.lineTo(66, 24);
    ctx.moveTo(24, 24);
    ctx.lineTo(24, 66);
    ctx.stroke();

    if (theme.tierStyle === 'diamond') {
      // Crystal diamond facet lines
      ctx.fillStyle = theme.frameInner;
      ctx.beginPath();
      ctx.moveTo(46, 24);
      ctx.lineTo(58, 36);
      ctx.lineTo(46, 48);
      ctx.lineTo(34, 36);
      ctx.closePath();
      ctx.fill();
    }
  }

  ctx.restore();
}

function drawPrestigeSeal(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  levelNumber: number,
  editionName: string,
  theme: CertificateLevelTheme
): void {
  ctx.save();
  ctx.translate(cx, cy);

  // Scalloped rosette outer seal
  const spikes = theme.tierStyle === 'diamond' ? 28 : theme.tierStyle === 'luxury' ? 24 : 20;
  const outerR = 86;
  const innerR = 75;
  ctx.beginPath();
  for (let i = 0; i < spikes * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = (i * Math.PI) / spikes - Math.PI / 2;
    const x = Math.cos(angle) * r;
    const y = Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();

  const sealGrad = ctx.createLinearGradient(-outerR, -outerR, outerR, outerR);
  sealGrad.addColorStop(0, theme.sealRing);
  sealGrad.addColorStop(0.5, theme.sealBg);
  sealGrad.addColorStop(1, theme.frameOuter);
  ctx.fillStyle = sealGrad;
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = theme.sealRing;
  ctx.stroke();

  // Inner circle
  ctx.beginPath();
  ctx.arc(0, 0, 62, 0, Math.PI * 2);
  ctx.fillStyle = theme.sealBg;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = theme.sealRing;
  ctx.stroke();

  // Dashed fine ring
  ctx.save();
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.arc(0, 0, 54, 0, Math.PI * 2);
  ctx.strokeStyle = theme.sealRing;
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.restore();

  // Seal text
  ctx.fillStyle = theme.sealText;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.font = '700 13px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('OFFICIAL SEAL', 0, -28);

  ctx.font = '800 32px "Outfit", "Plus Jakarta Sans", sans-serif';
  ctx.fillText(`LVL ${levelNumber}`, 0, 2);

  ctx.font = '700 12px "Plus Jakarta Sans", sans-serif';
  const shortEdition = editionName.replace(' Certificate', '').toUpperCase();
  ctx.fillText(shortEdition, 0, 28);

  // Small star dots
  ctx.fillStyle = theme.sealRing;
  ctx.beginPath();
  ctx.arc(-40, 0, 3, 0, Math.PI * 2);
  ctx.arc(40, 0, 3, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

export async function renderCertificateCanvas(
  input: CertificateRenderInput
): Promise<HTMLCanvasElement> {
  // Wait for web fonts to load if available so serif & Devanagari render crisply
  if (typeof document !== 'undefined' && 'fonts' in document) {
    try {
      await Promise.race([
        document.fonts.ready,
        new Promise((r) => window.setTimeout(r, 900)),
      ]);
    } catch {
      // Ignore font wait failure
    }
  }

  const theme = getCertificateTheme(input.levelNumber);
  const settings: CertificateSettings = {
    ...DEFAULT_CERTIFICATE_SETTINGS,
    ...(input.settings || {}),
  };

  const canvas = document.createElement('canvas');
  canvas.width = CERT_WIDTH;
  canvas.height = CERT_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Unable to initialize certificate canvas.');
  }

  const qrDetails = {
    certificateId: input.certificateId,
    studentName: input.studentName.trim() || 'Student',
    classRole: input.classRole.trim() || 'Student',
    levelNumber: input.levelNumber,
    levelTitle: input.levelTitle,
    badgeName: input.badgeName,
    totalXp: input.totalXp,
    country: input.country.trim() || 'India',
    state: input.state.trim(),
    district: input.district.trim(),
    issueDateFormatted: input.issueDateFormatted,
    appName: settings.appName || APP_OFFICIAL_NAME,
  };
  const verifyUrl = buildCertificateVerificationUrl(input.certificateId, qrDetails);

  // Load assets in parallel: App Icon, High-Contrast Scannable QR Code, Cleaned Transparent Signature
  const [appIconImg, qrDataUrl, signatureCanvas] = await Promise.all([
    loadImage(OFFICIAL_APP_ICON_URL),
    QRCode.toDataURL(verifyUrl, {
      width: 512,
      margin: 3,
      color: {
        dark: '#000000',
        light: '#FFFFFF',
      },
      errorCorrectionLevel: 'L',
    }).catch(() => ''),
    loadCleanedSignatureCanvas(
      settings.founderSignatureImg || DEFAULT_CERTIFICATE_SETTINGS.founderSignatureImg,
      theme.signatureInkColor
    ),
  ]);

  const qrImg = qrDataUrl ? await loadImage(qrDataUrl) : null;

  // 1. Background Fill + Subtle Radial Prestige Illumination
  const bgGrad = ctx.createLinearGradient(0, 0, CERT_WIDTH, CERT_HEIGHT);
  bgGrad.addColorStop(0, theme.bgPrimary);
  bgGrad.addColorStop(0.5, theme.bgSecondary);
  bgGrad.addColorStop(1, theme.bgPrimary);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, CERT_WIDTH, CERT_HEIGHT);

  const radial = ctx.createRadialGradient(
    CERT_WIDTH / 2,
    CERT_HEIGHT * 0.42,
    60,
    CERT_WIDTH / 2,
    CERT_HEIGHT * 0.45,
    CERT_WIDTH * 0.56
  );
  radial.addColorStop(0, theme.bgRadialGlow);
  radial.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = radial;
  ctx.fillRect(0, 0, CERT_WIDTH, CERT_HEIGHT);

  // Subtle geometric watermark pattern tailored to tier
  ctx.save();
  ctx.strokeStyle = theme.isDark ? 'rgba(255,255,255,0.035)' : 'rgba(15,23,42,0.035)';
  ctx.lineWidth = 1.2;
  if (theme.tierStyle === 'diamond' || theme.tierStyle === 'luxury') {
    // Faceted diamond lattice watermark
    const step = 110;
    for (let x = -CERT_HEIGHT; x < CERT_WIDTH + CERT_HEIGHT; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + CERT_HEIGHT * 0.6, CERT_HEIGHT);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x, CERT_HEIGHT);
      ctx.lineTo(x + CERT_HEIGHT * 0.6, 0);
      ctx.stroke();
    }
  } else {
    // Subtle concentric academy crest watermark in center
    for (let r = 180; r <= 420; r += 60) {
      ctx.beginPath();
      ctx.arc(CERT_WIDTH / 2, CERT_HEIGHT * 0.48, r, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  ctx.restore();

  // 2. Multi-Layer Architectural Frame Borders
  const frameGrad = ctx.createLinearGradient(0, 0, CERT_WIDTH, CERT_HEIGHT);
  frameGrad.addColorStop(0, theme.frameOuter);
  frameGrad.addColorStop(0.5, theme.frameMid);
  frameGrad.addColorStop(1, theme.frameOuter);

  // Outer thick border
  ctx.strokeStyle = frameGrad;
  ctx.lineWidth = theme.tierStyle === 'clean' ? 14 : 18;
  ctx.strokeRect(42, 42, CERT_WIDTH - 84, CERT_HEIGHT - 84);

  // Middle accent border
  ctx.strokeStyle = theme.frameInner;
  ctx.lineWidth = 3;
  ctx.strokeRect(64, 64, CERT_WIDTH - 128, CERT_HEIGHT - 128);

  // Inner fine border
  ctx.strokeStyle = theme.frameMid;
  ctx.lineWidth = theme.tierStyle === 'ornamental' || theme.tierStyle === 'luxury' || theme.tierStyle === 'diamond' ? 2.5 : 1.5;
  ctx.strokeRect(78, 78, CERT_WIDTH - 156, CERT_HEIGHT - 156);

  // Corner Ornaments (all 4 corners)
  drawCornerOrnament(ctx, 90, 90, 1, 1, theme);
  drawCornerOrnament(ctx, CERT_WIDTH - 90, 90, -1, 1, theme);
  drawCornerOrnament(ctx, 90, CERT_HEIGHT - 90, 1, -1, theme);
  drawCornerOrnament(ctx, CERT_WIDTH - 90, CERT_HEIGHT - 90, -1, -1, theme);

  // 3. Top Header: Official NS App Icon + NIRAJ SmartStudy AI + Edition Badge
  const centerX = CERT_WIDTH / 2;

  // App Icon Crest + Brand Title centered neatly
  const brandTitle = settings.appName || APP_OFFICIAL_NAME;
  ctx.font = '800 34px "Outfit", "Plus Jakarta Sans", sans-serif';
  const brandTextWidth = ctx.measureText(brandTitle).width;
  const iconSize = 62;
  const headerGap = 18;
  const totalBrandW = iconSize + headerGap + brandTextWidth;
  const brandStartX = centerX - totalBrandW / 2;
  const brandCenterY = 152;

  // Draw circular NS app icon with crisp metallic ring
  ctx.save();
  ctx.beginPath();
  ctx.arc(brandStartX + iconSize / 2, brandCenterY, iconSize / 2 + 3, 0, Math.PI * 2);
  ctx.fillStyle = theme.frameMid;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(brandStartX + iconSize / 2, brandCenterY, iconSize / 2, 0, Math.PI * 2);
  ctx.clip();
  if (appIconImg) {
    ctx.drawImage(appIconImg, brandStartX, brandCenterY - iconSize / 2, iconSize, iconSize);
  } else {
    ctx.fillStyle = '#0B1224';
    ctx.fillRect(brandStartX, brandCenterY - iconSize / 2, iconSize, iconSize);
  }
  ctx.restore();

  ctx.fillStyle = theme.headingColor;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = '800 34px "Outfit", "Plus Jakarta Sans", sans-serif';
  ctx.fillText(brandTitle, brandStartX + iconSize + headerGap, brandCenterY - 4);

  ctx.font = '600 14px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = theme.mutedColor;
  ctx.fillText('OFFICIAL SMART LEARNING RECOGNITION PLATFORM', brandStartX + iconSize + headerGap, brandCenterY + 21);

  // Edition & Level ribbon pill on top-right/centered below header
  const congratsText = (settings.congratulationsLine || 'CONGRATULATIONS!').toUpperCase();
  const ribbonText = `★  ${congratsText}  ·  LEVEL ${input.levelNumber} ${theme.editionName.toUpperCase()}  ★`;
  ctx.font = '800 18px "Plus Jakarta Sans", sans-serif';
  const ribbonTextW = ctx.measureText(ribbonText).width;
  const ribbonW = Math.min(CERT_WIDTH - 360, ribbonTextW + 68);
  const ribbonH = 44;
  const ribbonY = 212;

  drawRoundedRect(ctx, centerX - ribbonW / 2, ribbonY, ribbonW, ribbonH, 22);
  ctx.fillStyle = theme.ribbonBg;
  ctx.fill();
  ctx.strokeStyle = theme.frameMid;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = theme.ribbonText;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(ribbonText, centerX, ribbonY + ribbonH / 2 + 1);

  // 4. Main Certificate Heading
  ctx.fillStyle = theme.headingColor;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '800 72px "Playfair Display", Georgia, serif';
  ctx.fillText('CERTIFICATE OF ACHIEVEMENT', centerX, 326);

  // Decorative divider below heading
  ctx.strokeStyle = theme.frameMid;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(centerX - 310, 374);
  ctx.lineTo(centerX - 24, 374);
  ctx.moveTo(centerX + 24, 374);
  ctx.lineTo(centerX + 310, 374);
  ctx.stroke();

  // Center diamond dot
  ctx.fillStyle = theme.accentSecondary;
  ctx.beginPath();
  ctx.moveTo(centerX, 364);
  ctx.lineTo(centerX + 12, 374);
  ctx.lineTo(centerX, 384);
  ctx.lineTo(centerX - 12, 374);
  ctx.closePath();
  ctx.fill();

  // 5. Presentation Subtitle & Student Full Name
  ctx.fillStyle = theme.mutedColor;
  ctx.font = '700 20px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('THIS CERTIFICATE IS PROUDLY PRESENTED TO', centerX, 426);

  // Auto-scale student name for English & Hindi Devanagari crisp rendering
  const safeStudentName = input.studentName.trim() || 'Student';
  let nameFontSize = 72;
  const maxNameWidth = CERT_WIDTH - 360;
  const isDevanagari = /[\u0900-\u097F]/.test(safeStudentName);
  const nameFontFamily = isDevanagari
    ? '"Noto Sans Devanagari", "Plus Jakarta Sans", sans-serif'
    : '"Playfair Display", "Noto Sans Devanagari", Georgia, serif';

  ctx.font = `700 ${nameFontSize}px ${nameFontFamily}`;
  while (ctx.measureText(safeStudentName).width > maxNameWidth && nameFontSize > 38) {
    nameFontSize -= 2;
    ctx.font = `700 ${nameFontSize}px ${nameFontFamily}`;
  }

  ctx.fillStyle = theme.nameColor;
  ctx.fillText(safeStudentName, centerX, 506);

  // Name underline accent
  const measuredNameW = Math.min(maxNameWidth, Math.max(460, ctx.measureText(safeStudentName).width + 80));
  const underlineGrad = ctx.createLinearGradient(
    centerX - measuredNameW / 2,
    0,
    centerX + measuredNameW / 2,
    0
  );
  underlineGrad.addColorStop(0, 'rgba(0,0,0,0)');
  underlineGrad.addColorStop(0.2, theme.frameMid);
  underlineGrad.addColorStop(0.5, theme.accentPrimary);
  underlineGrad.addColorStop(0.8, theme.frameMid);
  underlineGrad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.strokeStyle = underlineGrad;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(centerX - measuredNameW / 2, 558);
  ctx.lineTo(centerX + measuredNameW / 2, 558);
  ctx.stroke();

  // Student Class / Role & Location subtitle
  const locationParts = [input.district, input.state, input.country].filter(Boolean);
  const studentMetaLine = `${input.classRole}  •  ${locationParts.join(', ')}`;
  ctx.fillStyle = theme.accentPrimary;
  ctx.font = '700 22px "Plus Jakarta Sans", "Noto Sans Devanagari", sans-serif';
  ctx.fillText(studentMetaLine, centerX, 598);

  // 6. Official Certificate Recognition Message (Exact Requested Copy)
  const mainMessage = `This certificate is proudly presented to ${safeStudentName} in recognition of outstanding dedication, consistent learning, knowledge development and successful completion of Level ${input.levelNumber} in ${APP_OFFICIAL_NAME}.`;
  const closingMessage =
    settings.closingMotto ||
    'Your commitment to learning and continuous improvement is truly appreciated. Keep learning, keep growing and keep achieving!';

  ctx.fillStyle = theme.bodyColor;
  ctx.font = '500 25px "Plus Jakarta Sans", "Noto Sans Devanagari", sans-serif';
  const afterMainY = drawWrappedCenteredText(
    ctx,
    mainMessage,
    centerX,
    662,
    CERT_WIDTH - 400,
    39
  );

  ctx.fillStyle = theme.mutedColor;
  ctx.font = 'italic 600 22px "Playfair Display", "Noto Sans Devanagari", Georgia, serif';
  drawWrappedCenteredText(
    ctx,
    closingMessage,
    centerX,
    afterMainY + 14,
    CERT_WIDTH - 440,
    34
  );

  // 7. Achievement Details Strip (4 structured cards)
  const stripY = 858;
  const stripH = 114;
  const stripX = 160;
  const stripW = CERT_WIDTH - 320;
  const cardGap = 24;
  const cardW = (stripW - cardGap * 3) / 4;

  const metaCards = [
    {
      label: 'LEVEL ACHIEVED',
      value: `Level ${input.levelNumber} · ${input.levelTitle}`,
    },
    {
      label: 'BADGE EARNED',
      value: input.badgeName,
    },
    {
      label: 'TOTAL XP EARNED',
      value: `${Math.max(0, Math.floor(input.totalXp)).toLocaleString()} XP`,
    },
    {
      label: 'ISSUE DATE',
      value: input.issueDateFormatted,
    },
  ];

  metaCards.forEach((item, idx) => {
    const cx = stripX + idx * (cardW + cardGap);
    drawRoundedRect(ctx, cx, stripY, cardW, stripH, 16);
    ctx.fillStyle = theme.isDark ? 'rgba(255,255,255,0.06)' : 'rgba(255,255,255,0.78)';
    ctx.fill();
    ctx.strokeStyle = theme.isDark ? 'rgba(255,255,255,0.16)' : theme.frameInner;
    ctx.lineWidth = 1.8;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = theme.mutedColor;
    ctx.font = '700 14px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(item.label, cx + cardW / 2, stripY + 34);

    // Auto-fit card value font
    let valFont = 22;
    ctx.font = `800 ${valFont}px "Plus Jakarta Sans", "Noto Sans Devanagari", sans-serif`;
    while (ctx.measureText(item.value).width > cardW - 28 && valFont > 14) {
      valFont -= 1;
      ctx.font = `800 ${valFont}px "Plus Jakarta Sans", "Noto Sans Devanagari", sans-serif`;
    }
    ctx.fillStyle = theme.headingColor;
    ctx.fillText(item.value, cx + cardW / 2, stripY + 74);
  });

  // 8. Footer Section: Left = Large Scannable QR + Cert ID | Center = Prestige Seal | Right = Founder Signature
  const footerTopY = 1045;

  // --- LEFT: Large High-Contrast Detail-Matched QR Code + Certificate ID ---
  const qrSize = 216;
  const qrBoxX = 142;
  const qrBoxY = 1032;

  drawRoundedRect(ctx, qrBoxX - 12, qrBoxY - 12, qrSize + 24, qrSize + 24, 16);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = theme.frameMid;
  ctx.lineWidth = 2.5;
  ctx.stroke();

  if (qrImg) {
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(qrImg, qrBoxX, qrBoxY, qrSize, qrSize);
    ctx.restore();
  }

  const metaTextX = qrBoxX + qrSize + 30;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';

  ctx.fillStyle = theme.mutedColor;
  ctx.font = '700 14px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('VERIFIED CERTIFICATE ID', metaTextX, qrBoxY + 42);

  ctx.fillStyle = theme.headingColor;
  ctx.font = '800 26px "Outfit", monospace';
  ctx.fillText(input.certificateId, metaTextX, qrBoxY + 80);

  ctx.fillStyle = theme.mutedColor;
  ctx.font = '600 16px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Scan QR for details & download', metaTextX, qrBoxY + 122);

  ctx.fillStyle = theme.accentPrimary;
  ctx.font = '700 16px "Plus Jakarta Sans", sans-serif';
  const locLine = [input.district, input.state].filter(Boolean).join(', ') || input.country || 'India';
  ctx.fillText(locLine, metaTextX, qrBoxY + 158);

  ctx.fillStyle = theme.mutedColor;
  ctx.font = '600 13px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Official Online QR Verification', metaTextX, qrBoxY + 190);

  // --- CENTER: Official Prestige Level Seal ---
  drawPrestigeSeal(ctx, centerX, footerTopY + 96, input.levelNumber, theme.editionName, theme);

  // --- RIGHT: Founder Handwritten Signature + Official Designation ---
  const sigCenterX = CERT_WIDTH - 365;
  const sigLineY = footerTopY + 114;

  if (signatureCanvas) {
    const maxSigW = 310;
    const maxSigH = 108;
    const ratio = Math.min(maxSigW / signatureCanvas.width, maxSigH / signatureCanvas.height);
    const drawW = signatureCanvas.width * ratio;
    const drawH = signatureCanvas.height * ratio;
    ctx.drawImage(
      signatureCanvas,
      sigCenterX - drawW / 2,
      sigLineY - drawH - 6,
      drawW,
      drawH
    );
  }

  // Signature line
  ctx.strokeStyle = theme.frameMid;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(sigCenterX - 175, sigLineY);
  ctx.lineTo(sigCenterX + 175, sigLineY);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.fillStyle = theme.headingColor;
  ctx.font = '800 24px "Playfair Display", Georgia, serif';
  ctx.fillText(settings.founderName || FOUNDER_OFFICIAL_NAME, sigCenterX, sigLineY + 30);

  ctx.fillStyle = theme.accentPrimary;
  ctx.font = '700 16px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(settings.founderRole || FOUNDER_OFFICIAL_ROLE, sigCenterX, sigLineY + 58);

  ctx.fillStyle = theme.mutedColor;
  ctx.font = '800 15px "Outfit", "Plus Jakarta Sans", sans-serif';
  ctx.fillText(APP_OFFICIAL_NAME, sigCenterX, sigLineY + 84);

  // Bottom fine authenticity bar inside frame
  ctx.textAlign = 'center';
  ctx.fillStyle = theme.mutedColor;
  ctx.font = '600 13px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(
    `Issued officially by ${APP_OFFICIAL_NAME}  •  Digital Achievement Credential  •  Verify online with Certificate ID ${input.certificateId}`,
    centerX,
    CERT_HEIGHT - 108
  );

  return canvas;
}

export async function renderCertificateToDataUrl(
  input: CertificateRenderInput
): Promise<string> {
  const canvas = await renderCertificateCanvas(input);
  return canvas.toDataURL('image/png', 1.0);
}

/**
 * Generates a standalone high-contrast QR code data URL matching the exact certificate details.
 */
export async function generateCertificateQrDataUrl(
  input: Pick<
    CertificateRenderInput,
    | 'certificateId'
    | 'studentName'
    | 'classRole'
    | 'levelNumber'
    | 'levelTitle'
    | 'badgeName'
    | 'totalXp'
    | 'country'
    | 'state'
    | 'district'
    | 'issueDateFormatted'
  >
): Promise<string> {
  const verifyUrl = buildCertificateVerificationUrl(input.certificateId, {
    certificateId: input.certificateId,
    studentName: input.studentName,
    classRole: input.classRole,
    levelNumber: input.levelNumber,
    levelTitle: input.levelTitle,
    badgeName: input.badgeName,
    totalXp: input.totalXp,
    country: input.country,
    state: input.state,
    district: input.district,
    issueDateFormatted: input.issueDateFormatted,
  });
  return QRCode.toDataURL(verifyUrl, {
    width: 420,
    margin: 3,
    color: {
      dark: '#000000',
      light: '#FFFFFF',
    },
    errorCorrectionLevel: 'L',
  });
}

function buildSafeFilename(input: CertificateRenderInput, ext: 'png' | 'pdf'): string {
  const cleanName = (input.studentName || 'Student')
    .replace(/[^a-zA-Z0-9\u0900-\u097F]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 32);
  return `NIRAJ_SmartStudy_AI_Level${input.levelNumber}_${cleanName || 'Certificate'}_${input.certificateId}.${ext}`;
}

export async function downloadCertificatePng(input: CertificateRenderInput): Promise<void> {
  const dataUrl = await renderCertificateToDataUrl(input);
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = buildSafeFilename(input, 'png');
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

export async function downloadCertificatePdf(input: CertificateRenderInput): Promise<void> {
  const canvas = await renderCertificateCanvas(input);
  const imgData = canvas.toDataURL('image/jpeg', 0.96);

  // Print-quality A4 Landscape PDF (297mm x 210mm) — exact 1:1 match with zero clipping
  const pdf = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  pdf.addImage(imgData, 'JPEG', 0, 0, 297, 210, undefined, 'FAST');
  pdf.save(buildSafeFilename(input, 'pdf'));
}

export async function shareCertificate(
  input: CertificateRenderInput
): Promise<{ method: 'native' | 'clipboard'; message: string }> {
  const verifyUrl = buildCertificateVerificationUrl(input.certificateId, {
    certificateId: input.certificateId,
    studentName: input.studentName,
    classRole: input.classRole,
    levelNumber: input.levelNumber,
    levelTitle: input.levelTitle,
    badgeName: input.badgeName,
    totalXp: input.totalXp,
    country: input.country,
    state: input.state,
    district: input.district,
    issueDateFormatted: input.issueDateFormatted,
    appName: input.settings?.appName || APP_OFFICIAL_NAME,
  });
  const shareTitle = `${APP_OFFICIAL_NAME} — Level ${input.levelNumber} Certificate of Achievement`;
  const shareText = `I earned my Level ${input.levelNumber} (${input.levelTitle}) Certificate of Achievement on ${APP_OFFICIAL_NAME}! Verify & download ID ${input.certificateId}: ${verifyUrl}`;

  // Try native share with PNG image file when supported
  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      const canvas = await renderCertificateCanvas(input);
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), 'image/png', 1.0)
      );

      if (blob && typeof File !== 'undefined') {
        const file = new File([blob], buildSafeFilename(input, 'png'), { type: 'image/png' });
        const navWithCanShare = navigator as Navigator & {
          canShare?: (data: ShareData) => boolean;
        };
        if (navWithCanShare.canShare && navWithCanShare.canShare({ files: [file] })) {
          await navigator.share({
            title: shareTitle,
            text: shareText,
            files: [file],
          });
          return { method: 'native', message: 'Certificate shared successfully!' };
        }
      }

      await navigator.share({
        title: shareTitle,
        text: shareText,
        url: verifyUrl,
      });
      return { method: 'native', message: 'Verification link shared!' };
    } catch (err: any) {
      if (err?.name === 'AbortError') {
        return { method: 'native', message: 'Share cancelled.' };
      }
      // Fall through to clipboard
    }
  }

  // Reliable clipboard fallback
  try {
    await navigator.clipboard.writeText(verifyUrl);
    return {
      method: 'clipboard',
      message: 'Verification link copied to clipboard!',
    };
  } catch {
    return {
      method: 'clipboard',
      message: `Share link: ${verifyUrl}`,
    };
  }
}
