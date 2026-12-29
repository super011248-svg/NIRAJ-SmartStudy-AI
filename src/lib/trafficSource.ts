export const TRAFFIC_SOURCE_STORAGE_KEY = 'niraj_traffic_source_v1';

export type TrafficSourceLabel =
  | 'Google Search'
  | 'AI Studio'
  | 'WhatsApp'
  | 'Telegram'
  | 'YouTube'
  | 'Instagram'
  | 'Facebook'
  | 'Twitter / X'
  | 'Direct Link'
  | 'Other Referral';

export interface TrafficSourceSnapshot {
  trafficSource: TrafficSourceLabel;
  referrerHost: string;
  utmSource: string;
  utmMedium: string;
  utmCampaign: string;
  entryPath: string;
  capturedAt: string;
}

const KNOWN_SOURCE_LABELS = new Set<string>([
  'Google Search',
  'AI Studio',
  'WhatsApp',
  'Telegram',
  'YouTube',
  'Instagram',
  'Facebook',
  'Twitter / X',
  'Direct Link',
  'Other Referral',
]);

function clampStr(val: unknown, max: number): string {
  if (typeof val !== 'string') return '';
  return val.trim().replace(/\s+/g, ' ').slice(0, max);
}

function classifyFromUtmAndReferrer(
  utmSource: string,
  referrerHost: string,
  ua: string
): TrafficSourceLabel {
  const s = `${utmSource} ${referrerHost}`.toLowerCase();

  if (/\b(google|gclid|google\.co|google\.com)\b/i.test(s) && !/aistudio\.google|accounts\.google|firebase/i.test(s)) {
    return 'Google Search';
  }
  if (/aistudio\.google|ai\.studio|makersuite\.google|run\.app/i.test(s)) {
    return 'AI Studio';
  }
  if (/whatsapp|wa\.me|com\.whatsapp/i.test(s) || /WhatsApp/i.test(ua)) {
    return 'WhatsApp';
  }
  if (/telegram|t\.me|tg\b/i.test(s) || /Telegram/i.test(ua)) {
    return 'Telegram';
  }
  if (/youtube|youtu\.be|yt\b/i.test(s)) {
    return 'YouTube';
  }
  if (/instagram|ig\b|l\.instagram/i.test(s) || /Instagram/i.test(ua)) {
    return 'Instagram';
  }
  if (/facebook|fb\.com|fbclid|l\.facebook|m\.facebook/i.test(s) || /FBAN|FBAV/i.test(ua)) {
    return 'Facebook';
  }
  if (/twitter|t\.co|x\.com/i.test(s)) {
    return 'Twitter / X';
  }

  if (referrerHost) {
    return 'Other Referral';
  }
  if (utmSource) {
    return 'Other Referral';
  }
  return 'Direct Link';
}

function parseReferrerHost(rawReferrer: string, currentHost: string): string {
  if (!rawReferrer) return '';
  try {
    const u = new URL(rawReferrer);
    const host = u.hostname.replace(/^www\./i, '').toLowerCase();
    const selfHost = currentHost.replace(/^www\./i, '').toLowerCase();
    if (!host || host === selfHost) return '';
    // Ignore internal OAuth bounceback so Google Sign-In redirect isn't mislabeled as Google Search
    if (host === 'accounts.google.com' || host.endsWith('.firebaseapp.com')) {
      return '';
    }
    return clampStr(host, 80);
  } catch {
    return '';
  }
}

function readStoredSnapshot(): TrafficSourceSnapshot | null {
  try {
    const raw = localStorage.getItem(TRAFFIC_SOURCE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<TrafficSourceSnapshot>;
    if (!parsed || typeof parsed.trafficSource !== 'string') return null;
    if (!KNOWN_SOURCE_LABELS.has(parsed.trafficSource)) return null;
    return {
      trafficSource: parsed.trafficSource as TrafficSourceLabel,
      referrerHost: clampStr(parsed.referrerHost, 80),
      utmSource: clampStr(parsed.utmSource, 60),
      utmMedium: clampStr(parsed.utmMedium, 60),
      utmCampaign: clampStr(parsed.utmCampaign, 80),
      entryPath: clampStr(parsed.entryPath, 120) || '/',
      capturedAt:
        typeof parsed.capturedAt === 'string' && Number.isFinite(Date.parse(parsed.capturedAt))
          ? parsed.capturedAt
          : new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

/**
 * First-touch traffic attribution. Captured once on initial landing and preserved
 * in localStorage so internal page navigation or OAuth sign-in never overwrites it.
 */
export function captureFirstTouchTrafficSource(): TrafficSourceSnapshot {
  const fallback: TrafficSourceSnapshot = {
    trafficSource: 'Direct Link',
    referrerHost: '',
    utmSource: '',
    utmMedium: '',
    utmCampaign: '',
    entryPath: '/',
    capturedAt: new Date().toISOString(),
  };

  if (typeof window === 'undefined') return fallback;

  const existing = readStoredSnapshot();
  const params = new URLSearchParams(window.location.search || '');
  const utmSource = clampStr(
    params.get('utm_source') || params.get('ref') || params.get('source') || '',
    60
  );
  const utmMedium = clampStr(params.get('utm_medium') || '', 60);
  const utmCampaign = clampStr(params.get('utm_campaign') || '', 80);
  const currentHost = window.location.hostname || '';
  const referrerHost = parseReferrerHost(document.referrer || '', currentHost);
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';

  // Keep existing attributed source unless user previously had bare "Direct Link" and now arrives with explicit UTM/referrer
  if (existing) {
    const hasNewSignal = Boolean(utmSource || referrerHost);
    if (existing.trafficSource !== 'Direct Link' || !hasNewSignal) {
      return existing;
    }
  }

  const trafficSource = classifyFromUtmAndReferrer(utmSource, referrerHost, ua);
  const entryPath = clampStr(`${window.location.pathname || '/'}`.slice(0, 120), 120) || '/';

  const snapshot: TrafficSourceSnapshot = {
    trafficSource,
    referrerHost,
    utmSource,
    utmMedium,
    utmCampaign,
    entryPath,
    capturedAt: existing?.capturedAt || new Date().toISOString(),
  };

  try {
    localStorage.setItem(TRAFFIC_SOURCE_STORAGE_KEY, JSON.stringify(snapshot));
  } catch {
    // Ignore storage quota errors
  }

  return snapshot;
}

export function getTrafficSourceSnapshot(): TrafficSourceSnapshot {
  return readStoredSnapshot() || captureFirstTouchTrafficSource();
}

/**
 * Detects automated crawlers, headless preview renderers, link-preview bots,
 * and uptime probes so they do NOT pollute guestSessions in Firestore.
 */
export function isLikelyBotUserAgent(): boolean {
  if (typeof navigator === 'undefined') return true;
  const ua = (navigator.userAgent || '').trim();
  if (!ua || ua.length < 15) return true;
  if (navigator.webdriver === true) return true;

  const botPattern =
    /bot|crawler|spider|slurp|mediapartners|adsbot|lighthouse|pagespeed|headlesschrome|phantomjs|puppeteer|playwright|selenium|curl\/|wget\/|python-requests|go-http-client|axios\/|node-fetch|uptime|pingdom|statuscake|googlehc|stackdriver|cloudscheduler|facebookexternalhit|twitterbot|whatsapp\/[\d.]+\s*preview|telegrambot|slackbot|discordbot|linkedinbot|embedly|quora link preview|outbrain|pinterest|vkshare|w3c_validator|applebot|bingpreview|duckduckbot|yandex|baiduspider|semrush|ahrefs|mj12bot|dotbot|petalbot/i;

  return botPattern.test(ua);
}
