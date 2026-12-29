import React, { useEffect, useMemo, useState } from 'react';
import type { VoiceCategory, VoiceGender } from '../lib/voiceCatalog';

export interface VoiceAvatarCircleProps {
  name: string;
  avatarUrl?: string;
  avatarZoom?: number;
  gender?: VoiceGender;
  category?: VoiceCategory;
  isFounder?: boolean;
  isKid?: boolean;
  isCartoon?: boolean;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  priority?: boolean;
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<VoiceAvatarCircleProps['size']>, string> = {
  xs: 'w-8 h-8 text-[10px]',
  sm: 'w-10 h-10 text-xs',
  md: 'w-12 h-12 text-sm',
  lg: 'w-14 h-14 text-base',
  xl: 'w-20 h-20 text-lg',
};

const CATEGORY_PALETTES: Array<{ bg: string; accent: string; glow: string }> = [
  { bg: 'from-slate-800 via-sky-950 to-slate-900', accent: '#38bdf8', glow: 'rgba(56,189,248,0.22)' },
  { bg: 'from-slate-800 via-indigo-950 to-slate-900', accent: '#818cf8', glow: 'rgba(129,140,248,0.22)' },
  { bg: 'from-slate-800 via-teal-950 to-slate-900', accent: '#2dd4bf', glow: 'rgba(45,212,191,0.22)' },
  { bg: 'from-slate-800 via-amber-950 to-slate-900', accent: '#f59e0b', glow: 'rgba(245,158,11,0.22)' },
  { bg: 'from-slate-800 via-rose-950 to-slate-900', accent: '#fb7185', glow: 'rgba(251,113,133,0.22)' },
  { bg: 'from-slate-800 via-emerald-950 to-slate-900', accent: '#34d399', glow: 'rgba(52,211,153,0.22)' },
];

function hashName(str: string): number {
  let h = 0;
  for (let i = 0; i < str.length; i++) {
    h = (h * 31 + str.charCodeAt(i)) >>> 0;
  }
  return h;
}

function getInitials(rawName: string): string {
  const cleaned = rawName
    .replace(/\b(Sir|Mam|AI|VOICE)\b/gi, '')
    .replace(/[^a-zA-Z0-9\s]/g, ' ')
    .trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return rawName.slice(0, 2).toUpperCase() || 'N';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export const VoiceAvatarCircle: React.FC<VoiceAvatarCircleProps> = ({
  name,
  avatarUrl,
  avatarZoom = 1,
  gender = 'Male',
  category = 'indian_teachers',
  isFounder = false,
  isKid = false,
  isCartoon = false,
  size = 'md',
  priority = false,
  className = '',
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    setImgFailed(false);
    setRetryCount(0);
  }, [avatarUrl]);

  useEffect(() => {
    if (!avatarUrl || !imgFailed) return;
    const handleOnline = () => {
      setImgFailed(false);
      setRetryCount((c) => c + 1);
    };
    window.addEventListener('online', handleOnline);
    return () => window.removeEventListener('online', handleOnline);
  }, [avatarUrl, imgFailed]);

  const palette = useMemo(() => {
    if (isFounder) {
      return { bg: 'from-slate-900 via-amber-950/60 to-slate-950', accent: '#facc15', glow: 'rgba(250,204,21,0.32)' };
    }
    if (isCartoon) {
      return { bg: 'from-indigo-950 via-blue-950 to-slate-900', accent: '#fb923c', glow: 'rgba(251,146,60,0.28)' };
    }
    if (isKid) {
      return { bg: 'from-sky-950 via-slate-900 to-amber-950/50', accent: '#fcd34d', glow: 'rgba(252,211,77,0.25)' };
    }
    if (category === 'girls_women') {
      return { bg: 'from-slate-900 via-rose-950/75 to-slate-950', accent: '#fda4af', glow: 'rgba(251,113,133,0.24)' };
    }
    const idx = hashName(name) % CATEGORY_PALETTES.length;
    return CATEGORY_PALETTES[idx];
  }, [name, category, isFounder, isKid, isCartoon]);

  const initials = useMemo(() => getInitials(name), [name]);
  const showBitmap = Boolean(avatarUrl) && !imgFailed;
  const ringCls = isFounder
    ? 'ring-2 ring-amber-400/90 shadow-[0_0_16px_rgba(250,204,21,0.28)]'
    : 'ring-1 ring-white/15';

  const resolvedSrc = useMemo(() => {
    if (!avatarUrl) return undefined;
    const sep = avatarUrl.includes('?') ? '&' : '?';
    if (retryCount === 0) return `${avatarUrl}${sep}v=3`;
    return `${avatarUrl}${sep}v=3&r=${retryCount}`;
  }, [avatarUrl, retryCount]);

  return (
    <div
      className={`relative rounded-full overflow-hidden shrink-0 select-none flex items-center justify-center bg-gradient-to-br ${palette.bg} ${ringCls} ${SIZE_CLASSES[size]} ${className}`}
      aria-label={name}
    >
      {showBitmap && resolvedSrc ? (
        <img
          src={resolvedSrc}
          alt={name}
          loading={priority ? 'eager' : 'lazy'}
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => {
            if (retryCount < 3) {
              const delayMs = retryCount === 0 ? 350 : retryCount === 1 ? 900 : 1800;
              window.setTimeout(() => {
                setRetryCount((c) => c + 1);
              }, delayMs);
            } else {
              setImgFailed(true);
            }
          }}
          style={avatarZoom > 1 ? { transform: `scale(${avatarZoom})` } : undefined}
          className={`w-full h-full object-cover ${avatarZoom > 1 ? 'object-center' : 'object-top'}`}
        />
      ) : (
        <div className="relative w-full h-full flex items-center justify-center">
          {/* Subtle role/gender/age portrait silhouette SVG */}
          <svg
            viewBox="0 0 80 80"
            className="w-full h-full opacity-90"
            aria-hidden="true"
          >
            <defs>
              <radialGradient id={`vg-${hashName(name)}`} cx="50%" cy="28%" r="72%">
                <stop offset="0%" stopColor={palette.accent} stopOpacity="0.32" />
                <stop offset="100%" stopColor={palette.accent} stopOpacity="0" />
              </radialGradient>
            </defs>
            <rect width="80" height="80" fill={`url(#vg-${hashName(name)})`} />
            {isCartoon ? (
              <>
                <circle cx="24" cy="24" r="8" fill={palette.accent} fillOpacity="0.55" />
                <circle cx="56" cy="24" r="8" fill={palette.accent} fillOpacity="0.55" />
                <circle cx="40" cy="34" r="15" fill="rgba(255,255,255,0.16)" />
                <path
                  d="M18 76 C18 55 62 55 62 76"
                  fill="rgba(255,255,255,0.14)"
                />
              </>
            ) : gender === 'Female' ? (
              <>
                <path
                  d="M24 38 C22 18 58 18 56 38 C56 44 54 48 51 50 L29 50 C26 48 24 44 24 38 Z"
                  fill="rgba(255,255,255,0.14)"
                />
                <circle cx="40" cy={isKid ? '35' : '32'} r={isKid ? '12.5' : '12'} fill="rgba(255,255,255,0.2)" />
                <path
                  d="M16 78 C18 54 62 54 64 78"
                  fill="rgba(255,255,255,0.15)"
                />
              </>
            ) : (
              <>
                <circle cx="40" cy={isKid ? '35' : '31'} r={isKid ? '12.5' : '13'} fill="rgba(255,255,255,0.19)" />
                <path
                  d="M14 78 C16 53 64 53 66 78"
                  fill="rgba(255,255,255,0.15)"
                />
              </>
            )}
          </svg>
          <span
            className="absolute inset-0 flex items-center justify-center font-bold tracking-tight text-white drop-shadow-[0_1px_3px_rgba(0,0,0,0.75)]"
            style={{ fontSize: size === 'xl' ? '1.35rem' : size === 'lg' ? '0.95rem' : size === 'xs' ? '0.62rem' : '0.75rem' }}
          >
            {initials}
          </span>
        </div>
      )}
    </div>
  );
};

export default VoiceAvatarCircle;
