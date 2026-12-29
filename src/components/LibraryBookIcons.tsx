import React from 'react';

export interface SubjectBookStyle {
  coverTop: string;
  coverBottom: string;
  spine: string;
  glow: string;
  glyph: string;
}

const SUBJECT_STYLES: Record<string, SubjectBookStyle> = {
  hindi: {
    coverTop: '#fde047',
    coverBottom: '#eab308',
    spine: '#ca8a04',
    glow: 'rgba(234,179,8,0.28)',
    glyph: 'अ',
  },
  english: {
    coverTop: '#2dd4bf',
    coverBottom: '#0d9488',
    spine: '#0f766e',
    glow: 'rgba(20,184,166,0.28)',
    glyph: 'Aa',
  },
  mathematics: {
    coverTop: '#60a5fa',
    coverBottom: '#2563eb',
    spine: '#1d4ed8',
    glow: 'rgba(59,130,246,0.32)',
    glyph: '∑',
  },
  science: {
    coverTop: '#34d399',
    coverBottom: '#059669',
    spine: '#047857',
    glow: 'rgba(16,185,129,0.28)',
    glyph: '⚗',
  },
  social_science: {
    coverTop: '#4ade80',
    coverBottom: '#16a34a',
    spine: '#15803d',
    glow: 'rgba(34,197,94,0.28)',
    glyph: '◎',
  },
  sanskrit: {
    coverTop: '#c084fc',
    coverBottom: '#9333ea',
    spine: '#7e22ce',
    glow: 'rgba(168,85,247,0.30)',
    glyph: 'ॐ',
  },
  computer: {
    coverTop: '#fcd34d',
    coverBottom: '#d97706',
    spine: '#b45309',
    glow: 'rgba(245,158,11,0.28)',
    glyph: '<>',
  },
  computer_science: {
    coverTop: '#fcd34d',
    coverBottom: '#d97706',
    spine: '#b45309',
    glow: 'rgba(245,158,11,0.28)',
    glyph: '<>',
  },
  physical_education: {
    coverTop: '#38bdf8',
    coverBottom: '#0284c7',
    spine: '#0369a1',
    glow: 'rgba(14,165,233,0.28)',
    glyph: '★',
  },
  physics: {
    coverTop: '#60a5fa',
    coverBottom: '#1d4ed8',
    spine: '#1e3a8a',
    glow: 'rgba(37,99,235,0.32)',
    glyph: 'Φ',
  },
  chemistry: {
    coverTop: '#2dd4bf',
    coverBottom: '#0f766e',
    spine: '#115e59',
    glow: 'rgba(15,118,110,0.30)',
    glyph: 'H₂',
  },
  biology: {
    coverTop: '#4ade80',
    coverBottom: '#15803d',
    spine: '#166534',
    glow: 'rgba(22,163,74,0.30)',
    glyph: '⌘',
  },
  economics: {
    coverTop: '#fbbf24',
    coverBottom: '#ea580c',
    spine: '#c2410c',
    glow: 'rgba(234,88,12,0.28)',
    glyph: '₹',
  },
  accountancy: {
    coverTop: '#fde047',
    coverBottom: '#b45309',
    spine: '#92400e',
    glow: 'rgba(180,83,9,0.28)',
    glyph: 'Dr',
  },
  business_studies: {
    coverTop: '#fb923c',
    coverBottom: '#c2410c',
    spine: '#9a3412',
    glow: 'rgba(234,88,12,0.28)',
    glyph: 'B',
  },
  history: {
    coverTop: '#d6a46c',
    coverBottom: '#92400e',
    spine: '#78350f',
    glow: 'rgba(146,64,14,0.28)',
    glyph: '⌛',
  },
  geography: {
    coverTop: '#22d3ee',
    coverBottom: '#0e7490',
    spine: '#155e75',
    glow: 'rgba(6,182,212,0.28)',
    glyph: '◈',
  },
  political_science: {
    coverTop: '#a78bfa',
    coverBottom: '#6d28d9',
    spine: '#5b21b6',
    glow: 'rgba(124,58,237,0.30)',
    glyph: '§',
  },
};

export function getSubjectBookStyle(subjectKey: string): SubjectBookStyle {
  return (
    SUBJECT_STYLES[subjectKey] || {
      coverTop: '#60a5fa',
      coverBottom: '#2563eb',
      spine: '#1d4ed8',
      glow: 'rgba(59,130,246,0.28)',
      glyph: 'B',
    }
  );
}

/** Crisp 3D-styled mini hardcover book icon in a unique color per subject. */
export const SubjectBookIcon: React.FC<{ subjectKey: string; size?: number }> = ({
  subjectKey,
  size = 44,
}) => {
  const s = getSubjectBookStyle(subjectKey);
  const gradId = `book_grad_${subjectKey}`;
  return (
    <div
      className="relative flex items-center justify-center rounded-xl shrink-0"
      style={{
        width: size,
        height: size,
        background: `radial-gradient(circle at 30% 25%, ${s.glow}, transparent 75%)`,
      }}
      aria-hidden="true"
    >
      <svg
        width={Math.round(size * 0.86)}
        height={Math.round(size * 0.86)}
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <linearGradient id={gradId} x1="6" y1="4" x2="34" y2="36" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={s.coverTop} />
            <stop offset="100%" stopColor={s.coverBottom} />
          </linearGradient>
        </defs>
        {/* Back cover depth */}
        <rect x="7" y="4" width="27" height="32" rx="4" fill={s.spine} />
        {/* Crisp white page block along right/bottom */}
        <path d="M11 32.5H33.5V35C33.5 35.8 32.8 36.5 32 36.5H10.5C9.4 36.5 8.5 35.6 8.5 34.5V33.5C8.5 32.9 9.6 32.5 11 32.5Z" fill="#f1f5f9" />
        <rect x="30.5" y="6" width="3" height="27" rx="1" fill="#e2e8f0" />
        {/* Main front cover */}
        <rect x="6" y="3.5" width="25.5" height="29.5" rx="3.5" fill={`url(#${gradId})`} />
        {/* Left spine crease */}
        <rect x="6" y="3.5" width="5.2" height="29.5" rx="2.5" fill={s.spine} fillOpacity="0.55" />
        <line x1="11.2" y1="4.5" x2="11.2" y2="32" stroke="rgba(255,255,255,0.28)" strokeWidth="0.9" />
        {/* Minimal cover emblem */}
        <rect x="14.5" y="10" width="13.5" height="13.5" rx="3" fill="rgba(255,255,255,0.22)" />
        <text
          x="21.25"
          y="20"
          textAnchor="middle"
          fontSize={s.glyph.length > 1 ? '8.5' : '11'}
          fontWeight="800"
          fill="#ffffff"
          fontFamily="Plus Jakarta Sans, system-ui, sans-serif"
        >
          {s.glyph}
        </text>
        {/* Subtle embossed bottom lines */}
        <rect x="15" y="26.5" width="12.5" height="1.8" rx="0.9" fill="rgba(255,255,255,0.45)" />
      </svg>
    </div>
  );
};
