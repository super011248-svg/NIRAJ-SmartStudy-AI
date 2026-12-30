import React, { useEffect, useRef } from 'react';

/**
 * Built-in instant Hindi UI translations for high-visibility headings, tables,
 * navigation, Leaderboard, Benefits, About, and Payment modals so switching to
 * Hindi renders key labels at 0ms even before the background batch cache loads.
 */
const INSTANT_HI_DICT: Record<string, string> = {
  'Benefits & Rules': 'लाभ और नियम',
  'Reward Benefits': 'रिवॉर्ड लाभ',
  'View Reward Benefits': 'रिवॉर्ड लाभ देखें',
  'About & Rewards': 'परिचय और रिवॉर्ड्स',
  'About NIRAJ SmartStudy AI': 'NIRAJ SmartStudy AI के बारे में',
  'About NIRAJ XP Leaderboard & Automatic Membership Rewards':
    'NIRAJ XP लीडरबोर्ड और ऑटोमैटिक मेंबरशिप रिवॉर्ड्स के बारे में',
  'Official Rules & Automatic Protection': 'आधिकारिक नियम और ऑटोमैटिक सुरक्षा',
  'Automatic Membership Reward Benefits': 'ऑटोमैटिक मेंबरशिप रिवॉर्ड लाभ',
  'Weekly, Monthly & Overall Lifetime Rewards': 'साप्ताहिक, मासिक और ओवरऑल लाइफटाइम रिवॉर्ड्स',
  'Weekly Top 3 — Automatic Membership Table': 'साप्ताहिक टॉप 3 — ऑटोमैटिक मेंबरशिप तालिका',
  'Monthly Top 10 — Automatic Membership Table': 'मासिक टॉप 10 — ऑटोमैटिक मेंबरशिप तालिका',
  'Overall Lifetime Top 10 — Simultaneous Dual Membership Table':
    'ओवरऑल लाइफटाइम टॉप 10 — एक साथ डुअल मेंबरशिप तालिका',
  'Overall Lifetime Top 10 — Simultaneous Dual Membership (PRO + PLUS)':
    'ओवरऑल लाइफटाइम टॉप 10 — एक साथ डुअल मेंबरशिप (PRO + PLUS)',
  'Weekly Top 3 Rewards': 'साप्ताहिक टॉप 3 रिवॉर्ड्स',
  'Monthly Top 10 Rewards': 'मासिक टॉप 10 रिवॉर्ड्स',
  'Rank': 'रैंक',
  'Overall Rank': 'ओवरऑल रैंक',
  'Membership': 'मेंबरशिप',
  'Duration': 'अवधि',
  'PRO Membership': 'PRO मेंबरशिप',
  'PLUS Membership': 'PLUS मेंबरशिप',
  'Not Applicable': 'लागू नहीं',
  '10 Days': '10 दिन',
  '7 Days': '7 दिन',
  '2 Days': '2 दिन',
  '2 Days (48 Hours)': '2 दिन (48 घंटे)',
  '48 Hours (2 Days)': '48 घंटे (2 दिन)',
  'How Study XP Is Calculated': 'स्टडी XP की गणना कैसे होती है',
  'Paid Membership Protection Guarantee': 'पेड मेंबरशिप सुरक्षा गारंटी',
  'Paid Membership Protection Active': 'पेड मेंबरशिप सुरक्षा सक्रिय',
  'Back to Rankings': 'रैंकिंग पर वापस जाएं',
  'Weekly': 'साप्ताहिक',
  'Monthly': 'मासिक',
  'Overall Lifetime': 'ओवरऑल लाइफटाइम',
  'Hall of Fame': 'हॉल ऑफ फ़ेम',
  'Past Winners': 'पिछले विजेता',
  'Certificates': 'प्रमाण-पत्र',
  'Refresh': 'रिफ्रेश',
  'Learner': 'विद्यार्थी',
  'Study XP': 'स्टडी XP',
  'Lifetime Study XP': 'लाइफटाइम स्टडी XP',
  'Effective Membership': 'सक्रिय मेंबरशिप',
  'IST Cycle Reset': 'IST साइकिल रीसेट',
  'Meet the Creator': 'निर्माता से मिलें',
  'Founder & Developer of NIRAJ SmartStudy AI': 'NIRAJ SmartStudy AI के संस्थापक और डेवलपर',
  'About NIRAJ': 'नीरज के बारे में',
  'Achievements & Sports': 'उपलब्धियां और खेल',
  'Vision & Mission': 'दृष्टिकोण और उद्देश्य',
  'A Message from the Creator': 'निर्माता का संदेश',
  'App Features & Newly Added Tools': 'ऐप की विशेषताएं और नए टूल्स',
  'Why Choose NIRAJ SmartStudy AI?': 'NIRAJ SmartStudy AI क्यों चुनें?',
  'Contact & Support Gmail': 'संपर्क और सहायता जीमेल',
  'Tap to Zoom': 'ज़ूम करने के लिए टैप करें',
  'UTR / UPI Ref No. kaha milega? (Demo Guide)': 'UTR / UPI Ref No. कहाँ मिलेगा? (डेमो गाइड)',
  'Payment Date *': 'भुगतान की तारीख *',
  'Submit Payment for Verification': 'सत्यापन के लिए भुगतान सबमिट करें',
  'ADVANCED GK & LIVE CURRENT AFFAIRS HUB': 'एडवांस्ड GK और लाइव करेंट अफेयर्स हब',
  'Current Affairs, 21 GK Topics & Indian Leaders DB': 'करेंट अफेयर्स, 21 GK टॉपिक्स और भारतीय नेता डेटाबेस',
  'PIB, RBI, ISRO, ECI, Parliament aur verified sources par aadharit Daily Current Affairs, 21 GK categories, aur Bharat ke sabhi PM, Rashtrapati aur Rajyon ke Purv Mukhyamantriyon ka poora itihaas.':
    'PIB, RBI, ISRO, ECI, संसद और सत्यापित स्रोतों पर आधारित दैनिक करेंट अफेयर्स, 21 GK श्रेणियां, और भारत के सभी प्रधानमंत्री, राष्ट्रपति व राज्यों के पूर्व मुख्यमंत्रियों का पूरा इतिहास।',
  'Tap "Fetch Live Verified"': '"लाइव वेरीफाइड फेच करें" पर टैप करें',
  "to pull today's fresh Current Affairs directly from verified sources, or practice our verified built-in exam GK questions below (works 100% offline!).":
    'ताकि आज के ताज़ा करेंट अफेयर्स सीधे सत्यापित स्रोतों से लोड हों, या नीचे हमारे सत्यापित परीक्षा GK प्रश्नों का अभ्यास करें (100% ऑफ़लाइन काम करता है!)।',
};

const SKIP_TAGS = new Set([
  'SCRIPT',
  'STYLE',
  'NOSCRIPT',
  'CODE',
  'PRE',
  'SVG',
  'PATH',
  'TEXTAREA',
  'INPUT',
  'MATH',
  'KBD',
  'SAMP',
]);

const BRAND_ONLY_RE =
  /^(NIRAJ\s*SmartStudy\s*AI|NIRAJ\s*AI|PRO|PLUS|FREE|XP|QR|UPI|UTR|IST|AI|PDF|2D|3D|GK|MCQ|OK|ID)$/i;

function isNonTranslatableToken(raw: string): boolean {
  const s = raw.trim();
  if (s.length < 2) return true;
  if (s.length > 900) return true;
  if (BRAND_ONLY_RE.test(s)) return true;
  // Never translate 2-3 uppercase letter avatar initials or short codes (e.g., GU, NK, UP, MP)
  if (/^[A-Z]{2,3}$/.test(s)) return true;
  // Pure numbers, ranks, currency, punctuation, percentages, times
  if (/^[₹$€£¥#+\-.,:/()%•·\s\d|—–]+$/u.test(s)) return true;
  // Emails, URLs, or Firebase-like IDs
  if (/@[a-z0-9.-]+\.[a-z]{2,}/i.test(s)) return true;
  if (/^https?:\/\//i.test(s)) return true;
  if (/^[A-Za-z0-9_-]{18,}$/.test(s)) return true;
  // Guest usernames like Guest_RPSPD
  if (/^Guest_[A-Z0-9]{3,12}$/i.test(s)) return true;
  // Short numeric tokens like "8d", "48h", "10d", "Lv.10", "25,510 XP"
  if (/^(Lv\.\d+|\d+[dhms]|#\d+|[\d,.]+\s*XP)$/i.test(s)) return true;
  return false;
}

function hasLatinLetters(s: string): boolean {
  return /[A-Za-z]{2,}/.test(s);
}

function hasDevanagari(s: string): boolean {
  return /[\u0900-\u097F]/.test(s);
}

const PROTECTED_NAME_KEYS_PREFIX = 'niraj_google_display_name_v1_';
const GUEST_IDENTITY_KEY = 'niraj_guest_identity_v1';
const RECENT_ACCOUNTS_KEY = 'niraj_recent_google_accounts_v1';

/**
 * Collects all known user display names / guest usernames stored on this device
 * (full name + first name) so the UI translator NEVER translates a user's name
 * (e.g., "KING" must stay "KING" even when app language is Hindi — never "राजा").
 */
function collectProtectedUserNames(): Set<string> {
  const names = new Set<string>();
  const addName = (raw: unknown) => {
    if (typeof raw !== 'string') return;
    const cleaned = raw.trim();
    if (!cleaned || cleaned.length < 2) return;
    names.add(cleaned.toLowerCase());
    const firstWord = cleaned.split(/\s+/)[0]?.trim();
    if (firstWord && firstWord.length >= 2) {
      names.add(firstWord.toLowerCase());
    }
  };

  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith(PROTECTED_NAME_KEYS_PREFIX)) {
        addName(localStorage.getItem(k));
      }
    }

    const guestRaw = localStorage.getItem(GUEST_IDENTITY_KEY);
    if (guestRaw) {
      const guestObj = JSON.parse(guestRaw);
      addName(guestObj?.username);
    }

    const recentRaw = localStorage.getItem(RECENT_ACCOUNTS_KEY);
    if (recentRaw) {
      const recentList = JSON.parse(recentRaw);
      if (Array.isArray(recentList)) {
        recentList.forEach((acc) => addName(acc?.displayName));
      }
    }
  } catch {
    // Ignore storage read errors
  }

  return names;
}

function isProtectedUserNameText(raw: string, protectedNames: Set<string>): boolean {
  if (protectedNames.size === 0) return false;
  const normalized = raw.trim().toLowerCase();
  if (!normalized) return false;
  if (protectedNames.has(normalized)) return true;
  // Also protect standalone name with trailing punctuation (e.g. "KING!" or "#1 KING")
  const stripped = normalized.replace(/^[#\d.\s]+|[!.,:;?👋🔥👑⭐\s]+$/gu, '').trim();
  if (stripped && protectedNames.has(stripped)) return true;
  return false;
}

function needsTranslationForLanguage(
  original: string,
  targetLanguage: string,
  protectedNames?: Set<string>
): boolean {
  const trimmed = original.trim();
  if (isNonTranslatableToken(trimmed)) return false;
  if (protectedNames && isProtectedUserNameText(trimmed, protectedNames)) return false;

  const lower = targetLanguage.toLowerCase();
  if (lower === 'english') {
    // When English is selected, translate non-Latin UI blocks (e.g. Hindi paragraphs in About App) to English
    return /[^\u0000-\u024F\s₹•·—–…“”‘’→←✓✅⚠️🔥⚡👑🏆⭐]/.test(trimmed);
  }
  if (lower === 'hindi') {
    // If already purely Devanagari (no significant English UI words besides brand/plan tokens), skip!
    const withoutBrands = trimmed.replace(
      /\b(NIRAJ SmartStudy AI|NIRAJ AI|PRO|PLUS|FREE|XP|UPI|UTR|QR|IST|AI|PDF|2D|3D|GK|CM|DM|PM|App|UI|PhonePe|Google Pay|GPay|Paytm|BHIM|Gmail|Google|Guest|Dark Mode|Hall of Fame|Level|Lv)\b/gi,
      ''
    );
    if (hasDevanagari(trimmed) && !hasLatinLetters(withoutBrands)) {
      return false;
    }
    return true;
  }
  return true;
}

function isInsideSkippedElement(node: Node): boolean {
  let el: HTMLElement | null =
    node.nodeType === Node.ELEMENT_NODE ? (node as HTMLElement) : node.parentElement;
  while (el) {
    if (SKIP_TAGS.has(el.tagName)) return true;
    if (
      el.dataset?.noTranslate === 'true' ||
      el.getAttribute('translate') === 'no' ||
      el.classList?.contains('notranslate')
    ) {
      return true;
    }
    if (el.isContentEditable) return true;
    el = el.parentElement;
  }
  return false;
}

function getCacheKey(lang: string): string {
  return `niraj_ui_i18n_v3_${lang.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`;
}

function purgeLegacyCaches(): void {
  try {
    const toRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && (k.startsWith('niraj_ui_i18n_v1_') || k.startsWith('niraj_ui_i18n_v2_'))) {
        toRemove.push(k);
      }
    }
    toRemove.forEach((k) => localStorage.removeItem(k));
  } catch {
    // Ignore storage errors
  }
}

function loadLangCache(lang: string): Record<string, string> {
  purgeLegacyCaches();
  const base: Record<string, string> =
    lang.toLowerCase() === 'hindi' ? { ...INSTANT_HI_DICT } : {};
  try {
    const raw = localStorage.getItem(getCacheKey(lang));
    if (!raw) return base;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      return { ...base, ...parsed };
    }
  } catch {
    // ignore storage errors
  }
  return base;
}

function saveLangCache(lang: string, cache: Record<string, string>): void {
  try {
    const entries = Object.entries(cache);
    const trimmed =
      entries.length > 1400 ? Object.fromEntries(entries.slice(-1400)) : cache;
    localStorage.setItem(getCacheKey(lang), JSON.stringify(trimmed));
  } catch {
    // ignore quota errors
  }
}

function applyWithWhitespace(original: string, translated: string): string {
  const lead = original.match(/^\s*/)?.[0] || '';
  const trail = original.match(/\s*$/)?.[0] || '';
  return `${lead}${translated}${trail}`;
}

interface GlobalUiTranslatorProps {
  language: string;
}

/**
 * React-safe app-wide UI translator.
 *
 * Updates only existing DOM Text nodes (never wrapping or altering DOM structure),
 * preserving React reconciliation 100%, with 0ms local dictionary + localStorage
 * caching and fast batched server translation for all 100+ Indian & Global languages.
 */
export const GlobalUiTranslator: React.FC<GlobalUiTranslatorProps> = ({ language }) => {
  const originalTextMapRef = useRef<WeakMap<Text, string>>(new WeakMap());
  const lastAppliedMapRef = useRef<WeakMap<Text, string>>(new WeakMap());
  const originalPlaceholderMapRef = useRef<WeakMap<HTMLElement, string>>(new WeakMap());
  const lastAppliedPlaceholderMapRef = useRef<WeakMap<HTMLElement, string>>(new WeakMap());
  const inFlightKeysRef = useRef<Set<string>>(new Set());
  const activeLangRef = useRef<string>(language);
  const cacheRef = useRef<Record<string, string>>({});

  useEffect(() => {
    if (typeof document === 'undefined') return;

    activeLangRef.current = language;
    cacheRef.current = loadLangCache(language);
    inFlightKeysRef.current.clear();

    const originalTextMap = originalTextMapRef.current;
    const lastAppliedMap = lastAppliedMapRef.current;
    const originalPlaceholderMap = originalPlaceholderMapRef.current;
    const lastAppliedPlaceholderMap = lastAppliedPlaceholderMapRef.current;

    let debounceTimer: number | null = null;
    let isMutating = false;
    let cancelled = false;

    const collectAndTranslate = () => {
      if (cancelled) return;
      const root = document.getElementById('root');
      if (!root) return;

      const targetLang = activeLangRef.current;
      const cache = cacheRef.current;
      const protectedNames = collectProtectedUserNames();
      const missingSet = new Set<string>();
      const pendingTextNodes: Array<{
        node: Text;
        original: string;
        expectedCurrent: string;
        key: string;
      }> = [];
      const pendingPlaceholders: Array<{
        el: HTMLInputElement | HTMLTextAreaElement;
        original: string;
        expectedCurrent: string;
        key: string;
      }> = [];

      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      let current: Node | null = walker.nextNode();
      while (current) {
        const textNode = current as Text;
        const currentVal = textNode.nodeValue || '';
        const prevApplied = lastAppliedMap.get(textNode);

        // If React updated a previously-translated node independently, discard stale tracking
        if (prevApplied !== undefined && currentVal !== prevApplied) {
          originalTextMap.delete(textNode);
          lastAppliedMap.delete(textNode);
        }

        if (currentVal.trim().length >= 2 && !isInsideSkippedElement(textNode)) {
          const isManaged = lastAppliedMap.has(textNode);
          const original = isManaged ? (originalTextMap.get(textNode) ?? currentVal) : currentVal;
          const key = original.trim();

          if (!needsTranslationForLanguage(original, targetLang, protectedNames)) {
            // Only restore if GlobalUiTranslator had actually mutated this node earlier
            if (isManaged) {
              if (currentVal !== original) {
                isMutating = true;
                textNode.nodeValue = original;
                isMutating = false;
              }
              originalTextMap.delete(textNode);
              lastAppliedMap.delete(textNode);
            }
          } else if (cache[key]) {
            const nextVal = applyWithWhitespace(original, cache[key]);
            if (nextVal !== original) {
              originalTextMap.set(textNode, original);
              if (currentVal !== nextVal) {
                isMutating = true;
                textNode.nodeValue = nextVal;
                isMutating = false;
              }
              lastAppliedMap.set(textNode, nextVal);
            } else if (isManaged) {
              originalTextMap.delete(textNode);
              lastAppliedMap.delete(textNode);
            }
          } else {
            pendingTextNodes.push({ node: textNode, original, expectedCurrent: currentVal, key });
            if (!inFlightKeysRef.current.has(`${targetLang}::${key}`)) {
              missingSet.add(key);
            }
          }
        }
        current = walker.nextNode();
      }

      // Also translate input/textarea placeholders
      const inputs = root.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>(
        'input[placeholder], textarea[placeholder]'
      );
      inputs.forEach((el) => {
        if (
          el.dataset?.noTranslate === 'true' ||
          el.getAttribute('translate') === 'no' ||
          el.classList?.contains('notranslate')
        ) {
          return;
        }
        const currentPh = el.placeholder || '';
        const prevApplied = lastAppliedPlaceholderMap.get(el);
        if (prevApplied !== undefined && currentPh !== prevApplied) {
          originalPlaceholderMap.delete(el);
          lastAppliedPlaceholderMap.delete(el);
        }
        if (!currentPh.trim()) return;

        const isManaged = lastAppliedPlaceholderMap.has(el);
        const original = isManaged ? (originalPlaceholderMap.get(el) ?? currentPh) : currentPh;
        const key = original.trim();

        if (!needsTranslationForLanguage(original, targetLang, protectedNames)) {
          if (isManaged) {
            if (currentPh !== original) {
              isMutating = true;
              el.placeholder = original;
              isMutating = false;
            }
            originalPlaceholderMap.delete(el);
            lastAppliedPlaceholderMap.delete(el);
          }
        } else if (cache[key]) {
          if (cache[key] !== original) {
            originalPlaceholderMap.set(el, original);
            if (currentPh !== cache[key]) {
              isMutating = true;
              el.placeholder = cache[key];
              isMutating = false;
            }
            lastAppliedPlaceholderMap.set(el, cache[key]);
          } else if (isManaged) {
            originalPlaceholderMap.delete(el);
            lastAppliedPlaceholderMap.delete(el);
          }
        } else {
          pendingPlaceholders.push({ el, original, expectedCurrent: currentPh, key });
          if (!inFlightKeysRef.current.has(`${targetLang}::${key}`)) {
            missingSet.add(key);
          }
        }
      });

      const missingList = Array.from(missingSet);
      if (missingList.length === 0) return;
      if (typeof navigator !== 'undefined' && !navigator.onLine) return;

      // Dispatch fast, high-reliability chunks (20 strings per request, up to 6 parallel)
      const chunks: string[][] = [];
      for (let i = 0; i < missingList.length; i += 20) {
        chunks.push(missingList.slice(i, i + 20));
      }

      const activeBatchSlice = chunks.slice(0, 6);
      const hasMoreChunks = chunks.length > activeBatchSlice.length;
      let completedInWave = 0;

      activeBatchSlice.forEach((batch) => {
        batch.forEach((k) => inFlightKeysRef.current.add(`${targetLang}::${k}`));
        fetch('/api/ui/translate-batch', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ targetLanguage: targetLang, texts: batch }),
        })
          .then((r) => (r.ok ? r.json() : null))
          .then((data: { translations?: string[] } | null) => {
            if (cancelled || activeLangRef.current !== targetLang) return;
            const list = Array.isArray(data?.translations) ? data!.translations : [];
            if (!list.length) return;
            let updated = false;
            for (let i = 0; i < batch.length; i++) {
              const src = batch[i];
              const tr = typeof list[i] === 'string' ? list[i].trim() : '';
              if (tr) {
                cacheRef.current[src] = tr;
                updated = true;
              }
            }
            if (updated) {
              saveLangCache(targetLang, cacheRef.current);
              isMutating = true;
              for (const item of pendingTextNodes) {
                const tr = cacheRef.current[item.key];
                // Never overwrite if React changed the DOM text while translation was in flight
                if (tr && item.node.isConnected && item.node.nodeValue === item.expectedCurrent) {
                  const nextVal = applyWithWhitespace(item.original, tr);
                  if (nextVal !== item.original) {
                    originalTextMap.set(item.node, item.original);
                    item.node.nodeValue = nextVal;
                    lastAppliedMap.set(item.node, nextVal);
                  }
                }
              }
              for (const item of pendingPlaceholders) {
                const tr = cacheRef.current[item.key];
                if (tr && item.el.isConnected && item.el.placeholder === item.expectedCurrent) {
                  if (tr !== item.original) {
                    originalPlaceholderMap.set(item.el, item.original);
                    item.el.placeholder = tr;
                    lastAppliedPlaceholderMap.set(item.el, tr);
                  }
                }
              }
              isMutating = false;
              // Re-apply to any newly re-rendered DOM nodes that replaced pendingTextNodes
              scheduleScan(60);
            }
          })
          .catch(() => {
            // Offline or transient network error — graceful fallback
          })
          .finally(() => {
            batch.forEach((k) => inFlightKeysRef.current.delete(`${targetLang}::${k}`));
            completedInWave += 1;
            if (hasMoreChunks && completedInWave === activeBatchSlice.length && !cancelled) {
              scheduleScan(90);
            }
          });
      });
    };

    const scheduleScan = (delay = 90) => {
      if (cancelled) return;
      if (debounceTimer !== null) window.clearTimeout(debounceTimer);
      debounceTimer = window.setTimeout(() => {
        debounceTimer = null;
        collectAndTranslate();
      }, delay);
    };

    // Immediate scan on language change / mount
    scheduleScan(30);

    const root = document.getElementById('root');
    const observer = new MutationObserver(() => {
      if (isMutating || cancelled) return;
      scheduleScan(110);
    });
    if (root) {
      observer.observe(root, {
        childList: true,
        subtree: true,
        characterData: true,
      });
    }

    return () => {
      cancelled = true;
      if (debounceTimer !== null) window.clearTimeout(debounceTimer);
      observer.disconnect();
    };
  }, [language]);

  return null;
};
