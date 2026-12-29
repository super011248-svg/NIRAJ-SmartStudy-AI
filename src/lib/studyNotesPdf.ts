import { jsPDF } from 'jspdf';

export function formatPdfBytes(bytes?: number): string {
  if (!bytes || !Number.isFinite(bytes) || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function wrapCanvasLine(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  if (!text) return [''];
  const words = text.split(' ');
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      if (ctx.measureText(word).width > maxWidth) {
        let chunk = '';
        for (const ch of word) {
          if (ctx.measureText(chunk + ch).width <= maxWidth) {
            chunk += ch;
          } else {
            if (chunk) lines.push(chunk);
            chunk = ch;
          }
        }
        current = chunk;
      } else {
        current = word;
      }
    }
  }
  if (current) lines.push(current);
  return lines.length > 0 ? lines : [''];
}

interface StyledLine {
  text: string;
  kind: 'title' | 'subtitle' | 'kp_header' | 'kp_bullet' | 'h2' | 'q_heading' | 'answer' | 'bullet' | 'body' | 'spacer';
}

/**
 * Generates a print-ready, crisp multi-page A4 PDF (210 × 297 mm)
 * with authentic Devanagari Hindi shaping, clean margins, shaded Key Points box,
 * bordered topper-style header, Q&A highlight bands, and Page X of Y footer.
 * Works 100% offline inside the browser.
 */
export async function downloadStudyContentAsPdf(params: {
  title: string;
  subtitle?: string;
  metaLine?: string;
  keyPoints?: string[];
  bodyText: string;
  fileName: string;
}): Promise<void> {
  // Exact A4 portrait aspect ratio (210mm x 297mm) at ~150 DPI for sharp printing
  const PAGE_W = 1240;
  const PAGE_H = 1754;
  const MARGIN_OUTER = 40;
  const PAD_X = 76;
  const CONTENT_W = PAGE_W - PAD_X * 2;
  const HEADER_BOTTOM = 192;
  const FOOTER_TOP = PAGE_H - 84;

  const fontStack = '"Noto Sans Devanagari", "Nirmala UI", "Mangal", "Segoe UI", Arial, sans-serif';

  // Wait briefly for web fonts if available
  if (typeof document !== 'undefined' && 'fonts' in document) {
    try {
      await Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 400))]);
    } catch {
      // continue safely
    }
  }

  const makePageCanvas = (): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } => {
    const canvas = document.createElement('canvas');
    canvas.width = PAGE_W;
    canvas.height = PAGE_H;
    const ctx = canvas.getContext('2d')!;
    // Pure white A4 sheet
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, PAGE_W, PAGE_H);

    // Clean subtle printable A4 border frame
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 2;
    ctx.strokeRect(MARGIN_OUTER, MARGIN_OUTER, PAGE_W - MARGIN_OUTER * 2, PAGE_H - MARGIN_OUTER * 2);

    // Top accent bar inside border
    ctx.fillStyle = '#1e3a8a';
    ctx.fillRect(MARGIN_OUTER, MARGIN_OUTER, PAGE_W - MARGIN_OUTER * 2, 12);

    return { canvas, ctx };
  };

  const drawHeader = (ctx: CanvasRenderingContext2D, pageNum: number, isFirstPage: boolean) => {
    // Brand line
    ctx.fillStyle = '#1e3a8a';
    ctx.font = `800 28px ${fontStack}`;
    ctx.fillText('NIRAJ SmartStudy AI', PAD_X, 94);

    ctx.fillStyle = '#64748b';
    ctx.font = `600 16px ${fontStack}`;
    ctx.fillText('A4 Print-Ready Study Notes & Board Revision Sheet', PAD_X, 122);

    // Right side A4 badge + Page marker
    const badgeText = `A4 · PAGE ${pageNum}`;
    ctx.font = `700 16px ${fontStack}`;
    const bw = ctx.measureText(badgeText).width + 26;
    const bx = PAGE_W - PAD_X - bw;
    ctx.fillStyle = '#eff6ff';
    ctx.strokeStyle = '#bfdbfe';
    ctx.lineWidth = 1.5;
    ctx.fillRect(bx, 68, bw, 34);
    ctx.strokeRect(bx, 68, bw, 34);
    ctx.fillStyle = '#1e40af';
    ctx.fillText(badgeText, bx + 13, 91);

    // Meta line strip
    if (isFirstPage && (params.metaLine || params.subtitle)) {
      const today = new Date().toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      });
      const meta = `${params.metaLine || params.subtitle || ''}   |   Date: ${today}`;
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(PAD_X, 136, CONTENT_W, 34);
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 1;
      ctx.strokeRect(PAD_X, 136, CONTENT_W, 34);
      ctx.fillStyle = '#334155';
      ctx.font = `600 15px ${fontStack}`;
      ctx.fillText(meta.slice(0, 108), PAD_X + 12, 159);
    } else {
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(PAD_X, 140);
      ctx.lineTo(PAGE_W - PAD_X, 140);
      ctx.stroke();

      ctx.fillStyle = '#475569';
      ctx.font = `600 15px ${fontStack}`;
      ctx.fillText(params.title.slice(0, 92), PAD_X, 166);
    }
  };

  const drawFooter = (ctx: CanvasRenderingContext2D, pageNum: number, totalPages: number) => {
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(PAD_X, FOOTER_TOP - 8);
    ctx.lineTo(PAGE_W - PAD_X, FOOTER_TOP - 8);
    ctx.stroke();

    ctx.fillStyle = '#64748b';
    ctx.font = `600 15px ${fontStack}`;
    ctx.fillText('NIRAJ SmartStudy AI · Study Notes & All-India Board PYQ Library', PAD_X, FOOTER_TOP + 20);

    const pLabel = `Page ${pageNum} of ${totalPages}`;
    ctx.font = `700 15px ${fontStack}`;
    ctx.fillStyle = '#1e3a8a';
    const pw = ctx.measureText(pLabel).width;
    ctx.fillText(pLabel, PAGE_W - PAD_X - pw, FOOTER_TOP + 20);
  };

  // Build styled logical lines
  const lines: StyledLine[] = [{ text: params.title, kind: 'title' }];
  if (params.subtitle) {
    lines.push({ text: params.subtitle, kind: 'subtitle' });
  }
  lines.push({ text: '', kind: 'spacer' });

  if (params.keyPoints && params.keyPoints.length > 0) {
    lines.push({ text: 'मुख्य बिंदु (Key Revision Points)', kind: 'kp_header' });
    for (const kp of params.keyPoints) {
      lines.push({ text: `• ${kp}`, kind: 'kp_bullet' });
    }
    lines.push({ text: '', kind: 'spacer' });
  }

  const rawLines = (params.bodyText || '').split(/\r?\n/);
  for (const raw of rawLines) {
    const trimmed = raw.trim();
    if (!trimmed) {
      lines.push({ text: '', kind: 'spacer' });
      continue;
    }
    const cleanBold = trimmed.replace(/\*\*/g, '');
    if (/^#{1,3}\s+Q\d+/i.test(cleanBold) || /^Q\d+[\.\)]\s+/i.test(cleanBold)) {
      lines.push({ text: cleanBold.replace(/^#{1,3}\s+/, ''), kind: 'q_heading' });
    } else if (/^#{1,3}\s+/.test(cleanBold)) {
      lines.push({ text: cleanBold.replace(/^#{1,3}\s+/, ''), kind: 'h2' });
    } else if (/^(उत्तर|हल|Answer|Solution)\s*[:：]/i.test(cleanBold)) {
      lines.push({ text: cleanBold, kind: 'answer' });
    } else if (/^[-*•]\s+/.test(cleanBold)) {
      lines.push({ text: `• ${cleanBold.replace(/^[-*•]\s+/, '')}`, kind: 'bullet' });
    } else {
      lines.push({ text: cleanBold, kind: 'body' });
    }
  }

  // First pass: lay out pages (we draw footers in second pass so we get exact "Page X of Y"!)
  const pages: Array<{ canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D }> = [];
  let pageNum = 1;
  let pageObj = makePageCanvas();
  drawHeader(pageObj.ctx, pageNum, true);
  let y = HEADER_BOTTOM + 22;

  const nextPage = () => {
    pages.push(pageObj);
    pageNum += 1;
    pageObj = makePageCanvas();
    drawHeader(pageObj.ctx, pageNum, false);
    y = HEADER_BOTTOM + 14;
  };

  for (const line of lines) {
    const ctx = pageObj.ctx;
    if (line.kind === 'spacer') {
      y += 14;
      if (y > FOOTER_TOP - 48) nextPage();
      continue;
    }

    if (line.kind === 'title') {
      ctx.font = `800 30px ${fontStack}`;
      const wrapped = wrapCanvasLine(ctx, line.text, CONTENT_W);
      for (const w of wrapped) {
        if (y + 44 > FOOTER_TOP - 28) nextPage();
        pageObj.ctx.font = `800 30px ${fontStack}`;
        pageObj.ctx.fillStyle = '#0f172a';
        pageObj.ctx.fillText(w, PAD_X, y);
        y += 42;
      }
      y += 4;
      continue;
    }

    if (line.kind === 'subtitle') {
      ctx.font = `600 19px ${fontStack}`;
      const wrapped = wrapCanvasLine(ctx, line.text, CONTENT_W);
      for (const w of wrapped) {
        if (y + 30 > FOOTER_TOP - 28) nextPage();
        pageObj.ctx.font = `600 19px ${fontStack}`;
        pageObj.ctx.fillStyle = '#475569';
        pageObj.ctx.fillText(w, PAD_X, y);
        y += 28;
      }
      // Divider under title block
      pageObj.ctx.strokeStyle = '#1e3a8a';
      pageObj.ctx.lineWidth = 2;
      pageObj.ctx.beginPath();
      pageObj.ctx.moveTo(PAD_X, y - 10);
      pageObj.ctx.lineTo(PAGE_W - PAD_X, y - 10);
      pageObj.ctx.stroke();
      y += 8;
      continue;
    }

    if (line.kind === 'kp_header') {
      if (y + 52 > FOOTER_TOP - 28) nextPage();
      pageObj.ctx.fillStyle = '#eef2ff';
      pageObj.ctx.fillRect(PAD_X, y - 24, CONTENT_W, 38);
      pageObj.ctx.fillStyle = '#4338ca';
      pageObj.ctx.fillRect(PAD_X, y - 24, 6, 38);
      pageObj.ctx.font = `800 21px ${fontStack}`;
      pageObj.ctx.fillStyle = '#312e81';
      pageObj.ctx.fillText(line.text, PAD_X + 18, y + 3);
      y += 28;
      continue;
    }

    if (line.kind === 'kp_bullet') {
      ctx.font = `500 19px ${fontStack}`;
      const wrapped = wrapCanvasLine(ctx, line.text, CONTENT_W - 36);
      for (const w of wrapped) {
        if (y + 30 > FOOTER_TOP - 28) nextPage();
        pageObj.ctx.fillStyle = '#f8faff';
        pageObj.ctx.fillRect(PAD_X, y - 21, CONTENT_W, 30);
        pageObj.ctx.fillStyle = '#4338ca';
        pageObj.ctx.fillRect(PAD_X, y - 21, 6, 30);
        pageObj.ctx.font = `500 19px ${fontStack}`;
        pageObj.ctx.fillStyle = '#1e1b4b';
        pageObj.ctx.fillText(w, PAD_X + 20, y);
        y += 30;
      }
      continue;
    }

    if (line.kind === 'h2') {
      y += 10;
      ctx.font = `800 23px ${fontStack}`;
      const wrapped = wrapCanvasLine(ctx, line.text, CONTENT_W - 14);
      for (const w of wrapped) {
        if (y + 36 > FOOTER_TOP - 28) nextPage();
        pageObj.ctx.fillStyle = '#eff6ff';
        pageObj.ctx.fillRect(PAD_X, y - 24, CONTENT_W, 36);
        pageObj.ctx.fillStyle = '#1d4ed8';
        pageObj.ctx.fillRect(PAD_X, y - 24, 5, 36);
        pageObj.ctx.font = `800 23px ${fontStack}`;
        pageObj.ctx.fillStyle = '#1e3a8a';
        pageObj.ctx.fillText(w, PAD_X + 14, y + 2);
        y += 38;
      }
      y += 4;
      continue;
    }

    if (line.kind === 'q_heading') {
      y += 8;
      ctx.font = `800 21px ${fontStack}`;
      const wrapped = wrapCanvasLine(ctx, line.text, CONTENT_W - 16);
      for (const w of wrapped) {
        if (y + 34 > FOOTER_TOP - 28) nextPage();
        pageObj.ctx.fillStyle = '#fff1f2';
        pageObj.ctx.fillRect(PAD_X, y - 22, CONTENT_W, 33);
        pageObj.ctx.fillStyle = '#e11d48';
        pageObj.ctx.fillRect(PAD_X, y - 22, 5, 33);
        pageObj.ctx.font = `800 21px ${fontStack}`;
        pageObj.ctx.fillStyle = '#881337';
        pageObj.ctx.fillText(w, PAD_X + 14, y + 2);
        y += 34;
      }
      y += 2;
      continue;
    }

    let font = `400 20px ${fontStack}`;
    let lineHeight = 32;
    let color = '#1e293b';
    let indent = 0;

    if (line.kind === 'answer') {
      font = `600 20px ${fontStack}`;
      lineHeight = 32;
      color = '#065f46';
      indent = 10;
    } else if (line.kind === 'bullet') {
      font = `500 19.5px ${fontStack}`;
      lineHeight = 31;
      color = '#0f172a';
      indent = 18;
    }

    ctx.font = font;
    const wrapped = wrapCanvasLine(ctx, line.text, CONTENT_W - indent);
    for (const wLine of wrapped) {
      if (y + lineHeight > FOOTER_TOP - 28) nextPage();
      pageObj.ctx.font = font;
      pageObj.ctx.fillStyle = color;
      pageObj.ctx.fillText(wLine, PAD_X + indent, y);
      y += lineHeight;
    }
  }

  pages.push(pageObj);
  const totalPages = pages.length;

  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  pages.forEach((pg, idx) => {
    drawFooter(pg.ctx, idx + 1, totalPages);
    if (idx > 0) pdf.addPage('a4', 'portrait');
    pdf.addImage(pg.canvas.toDataURL('image/jpeg', 0.93), 'JPEG', 0, 0, 210, 297);
  });

  const safeFile =
    params.fileName
      .replace(/\.pdf$/i, '')
      .replace(/[^a-zA-Z0-9_\-\u0900-\u097F]+/g, '_')
      .slice(0, 72) || 'NIRAJ_Study_Notes_A4';
  pdf.save(`${safeFile}_A4.pdf`);
}

export async function triggerDirectPdfDownload(pdfUrl: string, fileName?: string): Promise<void> {
  const sep = pdfUrl.includes('?') ? '&' : '?';
  const a = document.createElement('a');
  a.href = `${pdfUrl}${sep}download=1`;
  a.download = fileName || 'NIRAJ_Study_Notes.pdf';
  a.rel = 'noopener noreferrer';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

/**
 * Shares a PDF/note via the native Web Share API when supported,
 * falling back cleanly to copying the text/link to clipboard (never window.alert).
 */
export async function shareStudyItem(params: {
  title: string;
  text: string;
  url?: string;
  file?: File;
}): Promise<'shared' | 'copied' | 'failed'> {
  const fullUrl = params.url
    ? params.url.startsWith('http')
      ? params.url
      : `${window.location.origin}${params.url}`
    : undefined;

  try {
    if (navigator.share) {
      const shareData: ShareData = {
        title: params.title,
        text: params.text,
        ...(fullUrl ? { url: fullUrl } : {}),
      };
      if (
        params.file &&
        typeof navigator.canShare === 'function' &&
        navigator.canShare({ files: [params.file] })
      ) {
        await navigator.share({ title: params.title, text: params.text, files: [params.file] });
        return 'shared';
      }
      await navigator.share(shareData);
      return 'shared';
    }
  } catch (err: any) {
    if (err?.name === 'AbortError') return 'failed';
  }

  try {
    const clip = [params.title, params.text, fullUrl].filter(Boolean).join('\n\n');
    await navigator.clipboard.writeText(clip);
    return 'copied';
  } catch {
    return 'failed';
  }
}
