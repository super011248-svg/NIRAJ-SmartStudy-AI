import {
  DEFAULT_CERTIFICATE_SETTINGS,
  DEFAULT_FOUNDER_SIGNATURE_IMG,
} from './certificateConfig';
import { fetchCertificateSettings } from './certificateService';
import { loadCleanedSignatureCanvas } from './certificateRenderer';
import { BillingCycle, MembershipPlanId } from './membershipConfig';

export interface MembershipCertificateInput {
  memberName: string;
  memberEmail?: string;
  planId: MembershipPlanId;
  planName: string;
  billingCycle?: BillingCycle | 'none' | string;
  startsAt?: string;
  expiresAt?: string;
  remainingDays?: number;
  certificateId: string;
  paymentReference?: string;
}

export function formatMembershipDate(iso?: string, fallback = 'Active'): string {
  if (!iso) return fallback;
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return fallback;
  return parsed.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatMembershipDateTime(iso?: string): string {
  if (!iso) return 'Just now';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return 'Just now';
  return parsed.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatBillingCycleLabel(cycle?: string): string {
  if (!cycle || cycle === 'none') return 'Verified Access';
  const lower = cycle.toLowerCase();
  if (lower === 'weekly') return 'Weekly Plan';
  if (lower === 'monthly') return 'Monthly Plan';
  if (lower === 'yearly') return 'Yearly Plan';
  return `${cycle.charAt(0).toUpperCase()}${cycle.slice(1)} Plan`;
}

/**
 * Loads the live Founder/Developer signature image (cleaned of paper background and tinted
 * to rich gold ink) so it can be displayed inside the Membership Certificate preview modal.
 */
export async function loadFounderSignaturePreviewDataUrl(
  inkHexColor = '#FDE68A'
): Promise<string | null> {
  try {
    const settings = await fetchCertificateSettings().catch(
      () => DEFAULT_CERTIFICATE_SETTINGS
    );
    const sigSrc =
      settings.founderSignatureImg || DEFAULT_FOUNDER_SIGNATURE_IMG;
    const cleaned =
      (await loadCleanedSignatureCanvas(sigSrc, inkHexColor)) ||
      (sigSrc !== DEFAULT_FOUNDER_SIGNATURE_IMG
        ? await loadCleanedSignatureCanvas(
            DEFAULT_FOUNDER_SIGNATURE_IMG,
            inkHexColor
          )
        : null);
    if (!cleaned) return null;
    return cleaned.toDataURL('image/png');
  } catch {
    return null;
  }
}

function drawCornerOrnament(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  dx: number,
  dy: number,
  color: string
) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(x, y + dy * 38);
  ctx.lineTo(x, y);
  ctx.lineTo(x + dx * 38, y);
  ctx.stroke();

  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(x + dx * 9, y + dy * 26);
  ctx.lineTo(x + dx * 9, y + dy * 9);
  ctx.lineTo(x + dx * 26, y + dy * 9);
  ctx.stroke();

  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x + dx * 9, y + dy * 9, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawGoldSeal(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  accentHex: string
) {
  ctx.save();
  // Outer scalloped ring
  const points = 28;
  const outerR = 54;
  const innerR = 47;
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = (i * Math.PI) / points;
    const px = cx + Math.cos(angle) * r;
    const py = cy + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  const sealGrad = ctx.createRadialGradient(cx - 12, cy - 12, 8, cx, cy, outerR);
  sealGrad.addColorStop(0, '#FEF08A');
  sealGrad.addColorStop(0.55, accentHex);
  sealGrad.addColorStop(1, '#92400E');
  ctx.fillStyle = sealGrad;
  ctx.fill();

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(cx, cy, 40, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#0F172A';
  ctx.textAlign = 'center';
  ctx.font = '900 11px sans-serif';
  ctx.fillText('OFFICIAL', cx, cy - 7);
  ctx.font = '900 13px sans-serif';
  ctx.fillText('VERIFIED', cx, cy + 8);
  ctx.font = '700 9px sans-serif';
  ctx.fillText('MEMBER', cx, cy + 22);
  ctx.restore();
}

/**
 * Generates a high-resolution, luxury Membership Certificate PNG complete with
 * the Founder & Developer's official handwritten signature, validity dates, and gold seal.
 */
export async function renderLuxuryMembershipCertificatePng(
  input: MembershipCertificateInput
): Promise<string> {
  const settings = await fetchCertificateSettings().catch(
    () => DEFAULT_CERTIFICATE_SETTINGS
  );
  const sigSrc = settings.founderSignatureImg || DEFAULT_FOUNDER_SIGNATURE_IMG;

  const isPro = input.planId === 'pro';
  const primaryGold = isPro ? '#F59E0B' : '#10B981';
  const brightGold = isPro ? '#FDE68A' : '#A7F3D0';
  const sigInkColor = isPro ? '#FDE68A' : '#D1FAE5';

  const signatureCanvas =
    (await loadCleanedSignatureCanvas(sigSrc, sigInkColor)) ||
    (sigSrc !== DEFAULT_FOUNDER_SIGNATURE_IMG
      ? await loadCleanedSignatureCanvas(
          DEFAULT_FOUNDER_SIGNATURE_IMG,
          sigInkColor
        )
      : null);

  const W = 1600;
  const H = 1120;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Unable to initialize certificate canvas.');

  // Deep obsidian luxury background
  const bgGrad = ctx.createLinearGradient(0, 0, W, H);
  bgGrad.addColorStop(0, '#070B16');
  bgGrad.addColorStop(0.5, isPro ? '#11182C' : '#0A1E1E');
  bgGrad.addColorStop(1, '#060A14');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  // Subtle top radial glow
  const glowGrad = ctx.createRadialGradient(W / 2, 160, 40, W / 2, 160, 620);
  glowGrad.addColorStop(
    0,
    isPro ? 'rgba(245, 158, 11, 0.14)' : 'rgba(16, 185, 129, 0.14)'
  );
  glowGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = glowGrad;
  ctx.fillRect(0, 0, W, H);

  // Fine geometric frame borders
  const goldStroke = ctx.createLinearGradient(0, 0, W, H);
  goldStroke.addColorStop(0, '#FDE68A');
  goldStroke.addColorStop(0.5, primaryGold);
  goldStroke.addColorStop(1, '#B45309');

  ctx.strokeStyle = goldStroke;
  ctx.lineWidth = 6;
  ctx.strokeRect(36, 36, W - 72, H - 72);

  ctx.strokeStyle = isPro
    ? 'rgba(253, 230, 138, 0.35)'
    : 'rgba(167, 243, 208, 0.35)';
  ctx.lineWidth = 1.8;
  ctx.strokeRect(56, 56, W - 112, H - 112);

  // Ornamental luxury corners
  drawCornerOrnament(ctx, 74, 74, 1, 1, brightGold);
  drawCornerOrnament(ctx, W - 74, 74, -1, 1, brightGold);
  drawCornerOrnament(ctx, 74, H - 74, 1, -1, brightGold);
  drawCornerOrnament(ctx, W - 74, H - 74, -1, -1, brightGold);

  // Top Header Kicker
  ctx.textAlign = 'center';
  ctx.fillStyle = brightGold;
  ctx.font = '700 22px sans-serif';
  ctx.fillText(
    'NIRAJ SMARTSTUDY AI   ·   OFFICIAL VERIFIED MEMBERSHIP',
    W / 2,
    132
  );

  // Main Title
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 66px Georgia, serif';
  ctx.fillText('Certificate of Membership', W / 2, 218);

  // Decorative divider with center diamond
  ctx.strokeStyle = primaryGold;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(420, 252);
  ctx.lineTo(W / 2 - 20, 252);
  ctx.moveTo(W / 2 + 20, 252);
  ctx.lineTo(W - 420, 252);
  ctx.stroke();

  ctx.fillStyle = brightGold;
  ctx.beginPath();
  ctx.moveTo(W / 2, 242);
  ctx.lineTo(W / 2 + 10, 252);
  ctx.lineTo(W / 2, 262);
  ctx.lineTo(W / 2 - 10, 252);
  ctx.closePath();
  ctx.fill();

  // Recipient preamble
  ctx.fillStyle = '#CBD5E1';
  ctx.font = '400 26px Georgia, serif';
  ctx.fillText('This official credential certifies that', W / 2, 322);

  // Member Name
  const safeName = (input.memberName || 'Student Member').trim().slice(0, 48);
  ctx.fillStyle = brightGold;
  ctx.font = '700 58px Georgia, serif';
  ctx.fillText(safeName, W / 2, 404);

  if (input.memberEmail) {
    ctx.fillStyle = '#94A3B8';
    ctx.font = '500 22px sans-serif';
    ctx.fillText(input.memberEmail, W / 2, 446);
  }

  // Tier statement
  ctx.fillStyle = '#E2E8F0';
  ctx.font = '400 25px sans-serif';
  ctx.fillText(
    'holds active, verified premium membership privileges under the',
    W / 2,
    514
  );

  // Luxury Tier Plate
  const plateW = 660;
  const plateH = 74;
  const plateX = (W - plateW) / 2;
  const plateY = 544;
  const plateGrad = ctx.createLinearGradient(
    plateX,
    plateY,
    plateX + plateW,
    plateY + plateH
  );
  if (isPro) {
    plateGrad.addColorStop(0, '#92400E');
    plateGrad.addColorStop(0.5, '#D97706');
    plateGrad.addColorStop(1, '#92400E');
  } else {
    plateGrad.addColorStop(0, '#065F46');
    plateGrad.addColorStop(0.5, '#059669');
    plateGrad.addColorStop(1, '#065F46');
  }
  ctx.fillStyle = plateGrad;
  ctx.beginPath();
  ctx.roundRect(plateX, plateY, plateW, plateH, 14);
  ctx.fill();
  ctx.strokeStyle = brightGold;
  ctx.lineWidth = 1.6;
  ctx.stroke();

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 30px sans-serif';
  ctx.fillText(
    `${input.planName.toUpperCase()} MEMBERSHIP  ·  ${formatBillingCycleLabel(input.billingCycle).toUpperCase()}`,
    W / 2,
    plateY + 48
  );

  // Structured 3-column Validity Metadata Bar
  const startLabel = formatMembershipDate(input.startsAt, 'Verified Active');
  const expiryLabel = formatMembershipDate(
    input.expiresAt,
    'Lifetime / Admin Granted'
  );
  const remainLabel =
    typeof input.remainingDays === 'number' && input.remainingDays > 0
      ? `${input.remainingDays} Days Left`
      : input.expiresAt
        ? 'Active'
        : 'Unlimited';

  const boxX = 160;
  const boxY = 666;
  const boxW = W - 320;
  const boxH = 114;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
  ctx.beginPath();
  ctx.roundRect(boxX, boxY, boxW, boxH, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  const cols = [
    { label: 'ACTIVATED ON', value: startLabel },
    { label: 'VALID UNTIL', value: expiryLabel },
    { label: 'REMAINING VALIDITY', value: remainLabel },
  ];
  const colW = boxW / cols.length;
  cols.forEach((col, i) => {
    const cx = boxX + colW * i + colW / 2;
    if (i > 0) {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(boxX + colW * i, boxY + 22);
      ctx.lineTo(boxX + colW * i, boxY + boxH - 22);
      ctx.stroke();
    }
    ctx.textAlign = 'center';
    ctx.fillStyle = '#94A3B8';
    ctx.font = '700 16px sans-serif';
    ctx.fillText(col.label, cx, boxY + 42);
    ctx.fillStyle = i === 2 ? '#34D399' : '#FFFFFF';
    ctx.font = '700 26px sans-serif';
    ctx.fillText(col.value, cx, boxY + 84);
  });

  // Footer Section: Left = Certificate Metadata, Center = Official Seal, Right = Developer Handwritten Signature
  const footerBaseY = 986;

  // Left: Credential ID & Status
  ctx.textAlign = 'left';
  ctx.fillStyle = '#94A3B8';
  ctx.font = '600 17px sans-serif';
  ctx.fillText('MEMBERSHIP CREDENTIAL ID', 120, 888);

  ctx.fillStyle = brightGold;
  ctx.font = '700 24px monospace';
  ctx.fillText(input.certificateId, 120, 924);

  ctx.fillStyle = '#34D399';
  ctx.font = '700 19px sans-serif';
  ctx.fillText('STATUS: VERIFIED ACTIVE', 120, 960);

  if (input.paymentReference) {
    ctx.fillStyle = '#94A3B8';
    ctx.font = '500 16px monospace';
    ctx.fillText(`REF: ${input.paymentReference.slice(0, 28)}`, 120, 992);
  }

  // Center: Embossed Gold Seal
  drawGoldSeal(ctx, W / 2, 926, primaryGold);

  // Right: Official Developer Signature Block
  const sigCenterX = W - 300;
  const sigLineY = 934;

  if (signatureCanvas) {
    const maxSigW = 300;
    const maxSigH = 104;
    const ratio = Math.min(
      maxSigW / signatureCanvas.width,
      maxSigH / signatureCanvas.height
    );
    const drawW = signatureCanvas.width * ratio;
    const drawH = signatureCanvas.height * ratio;
    ctx.drawImage(
      signatureCanvas,
      sigCenterX - drawW / 2,
      sigLineY - drawH - 6,
      drawW,
      drawH
    );
  } else {
    // Elegant calligraphic fallback if signature image cannot be fetched offline
    ctx.save();
    ctx.textAlign = 'center';
    ctx.fillStyle = sigInkColor;
    ctx.font = 'italic 44px Georgia, serif';
    ctx.fillText('Niraj Kumar Kannaujiya', sigCenterX, sigLineY - 22);
    ctx.restore();
  }

  // Signature baseline rule
  ctx.strokeStyle = primaryGold;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(sigCenterX - 170, sigLineY);
  ctx.lineTo(sigCenterX + 170, sigLineY);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 24px Georgia, serif';
  ctx.fillText('Niraj Kumar Kannaujiya', sigCenterX, sigLineY + 34);

  ctx.fillStyle = '#94A3B8';
  ctx.font = '600 17px sans-serif';
  ctx.fillText(
    'Founder & Developer · NIRAJ SmartStudy AI',
    sigCenterX,
    footerBaseY + 12
  );

  return canvas.toDataURL('image/png');
}

export async function downloadLuxuryMembershipCertificate(
  input: MembershipCertificateInput
): Promise<void> {
  const dataUrl = await renderLuxuryMembershipCertificatePng(input);
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = `NIRAJ_Membership_Certificate_${input.planId.toUpperCase()}.png`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}
