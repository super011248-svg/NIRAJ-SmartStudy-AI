import React, { useId } from 'react';

interface StudyBadgeEmblemProps {
  level: number;
  size?: number;
  locked?: boolean;
  className?: string;
}

export const StudyBadgeEmblem: React.FC<StudyBadgeEmblemProps> = ({
  level,
  size = 48,
  locked = false,
  className = '',
}) => {
  const uid = useId().replace(/:/g, '');
  const g1 = `${uid}_g1`;
  const g2 = `${uid}_g2`;

  const wrapperClass = `inline-flex items-center justify-center shrink-0 transition-transform ${
    locked ? 'grayscale opacity-50' : ''
  } ${className}`;

  const renderSvg = () => {
    switch (level) {
      case 1:
        // Level 1: Bronze Shield Badge
        return (
          <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
            <defs>
              <linearGradient id={g1} x1="10" y1="6" x2="54" y2="58" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#E6A972" />
                <stop offset="50%" stopColor="#B86B35" />
                <stop offset="100%" stopColor="#7C3F18" />
              </linearGradient>
              <linearGradient id={g2} x1="18" y1="14" x2="46" y2="48" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#FDE2C4" stopOpacity="0.9" />
                <stop offset="100%" stopColor="#9A4F20" stopOpacity="0.4" />
              </linearGradient>
            </defs>
            <path
              d="M32 6L52 14V30C52 43.5 43.2 53.6 32 58C20.8 53.6 12 43.5 12 30V14L32 6Z"
              fill={`url(#${g1})`}
              stroke="#6B3410"
              strokeWidth="2.5"
            />
            <path
              d="M32 12L46 17.8V30C46 39.8 39.7 47.4 32 51.2C24.3 47.4 18 39.8 18 30V17.8L32 12Z"
              fill={`url(#${g2})`}
            />
            <path
              d="M32 20L35.2 26.8L42.5 27.6L37 32.6L38.5 40L32 36.2L25.5 40L27 32.6L21.5 27.6L28.8 26.8L32 20Z"
              fill="#FFF4E6"
            />
          </svg>
        );

      case 2:
        // Level 2: Silver Wing Badge
        return (
          <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
            <defs>
              <linearGradient id={g1} x1="8" y1="10" x2="56" y2="54" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#F8FAFC" />
                <stop offset="50%" stopColor="#CBD5E1" />
                <stop offset="100%" stopColor="#64748B" />
              </linearGradient>
              <linearGradient id={g2} x1="22" y1="18" x2="42" y2="48" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#E2E8F0" />
                <stop offset="100%" stopColor="#475569" />
              </linearGradient>
            </defs>
            <path
              d="M6 22C13 21 20 24 25 30L22 36C15 35 10 31 6 22Z"
              fill={`url(#${g1})`}
              stroke="#475569"
              strokeWidth="2"
              strokeLinejoin="round"
            />
            <path
              d="M10 33C16 33 21 35 25 39L22 44C16 43 12 39 10 33Z"
              fill={`url(#${g1})`}
              stroke="#475569"
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            <path
              d="M58 22C51 21 44 24 39 30L42 36C49 35 54 31 58 22Z"
              fill={`url(#${g1})`}
              stroke="#475569"
              strokeWidth="2"
              strokeLinejoin="round"
            />
            <path
              d="M54 33C48 33 43 35 39 39L42 44C48 43 52 39 54 33Z"
              fill={`url(#${g1})`}
              stroke="#475569"
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            <circle cx="32" cy="33" r="13" fill={`url(#${g2})`} stroke="#334155" strokeWidth="2.5" />
            <circle cx="32" cy="33" r="8" fill="#F8FAFC" />
            <path d="M32 27L34.4 31.8L39.5 32.5L35.7 36L36.7 41L32 38.4L27.3 41L28.3 36L24.5 32.5L29.6 31.8L32 27Z" fill="#64748B" />
          </svg>
        );

      case 3:
        // Level 3: Gold Star Badge
        return (
          <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
            <defs>
              <linearGradient id={g1} x1="10" y1="6" x2="54" y2="58" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#FEF08A" />
                <stop offset="48%" stopColor="#F59E0B" />
                <stop offset="100%" stopColor="#B45309" />
              </linearGradient>
              <linearGradient id={g2} x1="18" y1="14" x2="46" y2="48" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#FFFBEB" />
                <stop offset="100%" stopColor="#F59E0B" />
              </linearGradient>
            </defs>
            <circle cx="32" cy="32" r="24" fill={`url(#${g1})`} stroke="#92400E" strokeWidth="2.5" />
            <circle cx="32" cy="32" r="19" stroke="#FEF9C3" strokeWidth="1.5" strokeDasharray="3 3" />
            <path
              d="M32 13L37.4 24.4L50 26L40.8 34.7L43.2 47.2L32 41L20.8 47.2L23.2 34.7L14 26L26.6 24.4L32 13Z"
              fill={`url(#${g2})`}
              stroke="#92400E"
              strokeWidth="2"
              strokeLinejoin="round"
            />
          </svg>
        );

      case 4:
        // Level 4: Emerald Crest Badge
        return (
          <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
            <defs>
              <linearGradient id={g1} x1="12" y1="8" x2="52" y2="58" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#6EE7B7" />
                <stop offset="50%" stopColor="#10B981" />
                <stop offset="100%" stopColor="#047857" />
              </linearGradient>
            </defs>
            <path
              d="M32 6L52 16L48 44L32 58L16 44L12 16L32 6Z"
              fill={`url(#${g1})`}
              stroke="#065F46"
              strokeWidth="2.5"
              strokeLinejoin="round"
            />
            <path
              d="M32 14L44 21L41 40L32 49L23 40L20 21L32 14Z"
              fill="#D1FAE5"
              fillOpacity="0.3"
              stroke="#A7F3D0"
              strokeWidth="1.5"
            />
            <path d="M32 20L39 32L32 44L25 32L32 20Z" fill="#ECFDF5" />
          </svg>
        );

      case 5:
        // Level 5: Purple Crown Badge
        return (
          <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
            <defs>
              <linearGradient id={g1} x1="8" y1="12" x2="56" y2="52" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#D8B4FE" />
                <stop offset="50%" stopColor="#9333EA" />
                <stop offset="100%" stopColor="#581C87" />
              </linearGradient>
            </defs>
            <circle cx="32" cy="32" r="25" fill="#F3E8FF" stroke="#9333EA" strokeWidth="2.5" />
            <path
              d="M14 42L18 22L27 31L32 17L37 31L46 22L50 42H14Z"
              fill={`url(#${g1})`}
              stroke="#581C87"
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            <rect x="14" y="42" width="36" height="6" rx="2.5" fill="#581C87" />
            <circle cx="32" cy="15" r="3" fill="#FACC15" />
            <circle cx="17" cy="20" r="2.5" fill="#FACC15" />
            <circle cx="47" cy="20" r="2.5" fill="#FACC15" />
          </svg>
        );

      case 6:
        // Level 6: Magenta Gem Badge
        return (
          <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
            <defs>
              <linearGradient id={g1} x1="10" y1="10" x2="54" y2="56" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#F5D0FE" />
                <stop offset="45%" stopColor="#D946EF" />
                <stop offset="100%" stopColor="#86198F" />
              </linearGradient>
            </defs>
            <path
              d="M20 12H44L56 26L32 56L8 26L20 12Z"
              fill={`url(#${g1})`}
              stroke="#701A75"
              strokeWidth="2.5"
              strokeLinejoin="round"
            />
            <path d="M8 26H56" stroke="#FAE8FF" strokeWidth="1.8" />
            <path d="M20 12L24 26L32 56L40 26L44 12" stroke="#FAE8FF" strokeWidth="1.8" strokeLinejoin="round" />
            <polygon points="24,26 40,26 32,12" fill="#FFF0FF" fillOpacity="0.45" />
          </svg>
        );

      case 7:
        // Level 7: Royal Blue Medal Badge
        return (
          <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
            <defs>
              <linearGradient id={g1} x1="16" y1="20" x2="48" y2="56" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#60A5FA" />
                <stop offset="50%" stopColor="#2563EB" />
                <stop offset="100%" stopColor="#1E3A8A" />
              </linearGradient>
            </defs>
            <path d="M20 6H30L33 24H23L20 6Z" fill="#1D4ED8" stroke="#1E3A8A" strokeWidth="2" />
            <path d="M44 6H34L31 24H41L44 6Z" fill="#3B82F6" stroke="#1E3A8A" strokeWidth="2" />
            <circle cx="32" cy="40" r="18" fill={`url(#${g1})`} stroke="#1E3A8A" strokeWidth="2.5" />
            <circle cx="32" cy="40" r="13" stroke="#BFDBFE" strokeWidth="1.5" />
            <path
              d="M32 30L35 36.4L42 37.2L36.8 42L38.2 49L32 45.4L25.8 49L27.2 42L22 37.2L29 36.4L32 30Z"
              fill="#FDE047"
            />
          </svg>
        );

      case 8:
        // Level 8: Lime Champion Badge
        return (
          <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
            <defs>
              <linearGradient id={g1} x1="10" y1="8" x2="54" y2="56" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#BEF264" />
                <stop offset="50%" stopColor="#65A30D" />
                <stop offset="100%" stopColor="#365314" />
              </linearGradient>
            </defs>
            <path
              d="M32 6L40 12L50 12L52 22L58 30L52 38L50 48L40 48L32 56L24 48L14 48L12 38L6 30L12 22L14 12L24 12L32 6Z"
              fill={`url(#${g1})`}
              stroke="#365314"
              strokeWidth="2.3"
              strokeLinejoin="round"
            />
            <circle cx="32" cy="31" r="14" fill="#ECFCCB" stroke="#4D7C0F" strokeWidth="2" />
            <path
              d="M34 20L24 33H31L29 43L40 29H33L34 20Z"
              fill="#4D7C0F"
              stroke="#365314"
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
          </svg>
        );

      case 9:
        // Level 9: Diamond Halo Badge
        return (
          <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
            <defs>
              <linearGradient id={g1} x1="14" y1="18" x2="50" y2="56" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#ECFEFF" />
                <stop offset="45%" stopColor="#22D3EE" />
                <stop offset="100%" stopColor="#0E7490" />
              </linearGradient>
            </defs>
            <ellipse
              cx="32"
              cy="12"
              rx="17"
              ry="4.5"
              stroke="#38BDF8"
              strokeWidth="3"
              fill="#E0F2FE"
              fillOpacity="0.4"
            />
            <path
              d="M32 19L50 37L32 57L14 37L32 19Z"
              fill={`url(#${g1})`}
              stroke="#0E7490"
              strokeWidth="2.5"
              strokeLinejoin="round"
            />
            <path d="M32 19L39 37L32 57L25 37L32 19Z" fill="#FFFFFF" fillOpacity="0.45" />
            <path d="M14 37H50" stroke="#CFFAFE" strokeWidth="1.6" />
          </svg>
        );

      case 10:
      default:
        // Level 10: Golden Imperial Trophy Badge
        return (
          <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
            <defs>
              <linearGradient id={g1} x1="12" y1="8" x2="52" y2="58" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#FEF08A" />
                <stop offset="45%" stopColor="#F59E0B" />
                <stop offset="100%" stopColor="#B45309" />
              </linearGradient>
            </defs>
            <path
              d="M18 17H10C10 26 14 31 20 31"
              stroke="#D97706"
              strokeWidth="3.5"
              strokeLinecap="round"
            />
            <path
              d="M46 17H54C54 26 50 31 44 31"
              stroke="#D97706"
              strokeWidth="3.5"
              strokeLinecap="round"
            />
            <path
              d="M23 12L27 7L32 11L37 7L41 12H23Z"
              fill="#FACC15"
              stroke="#92400E"
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
            <path
              d="M18 14H46V27C46 35.8 39.8 42 32 42C24.2 42 18 35.8 18 27V14Z"
              fill={`url(#${g1})`}
              stroke="#92400E"
              strokeWidth="2.5"
            />
            <rect x="28" y="42" width="8" height="8" fill="#D97706" stroke="#92400E" strokeWidth="2" />
            <rect x="20" y="50" width="24" height="7" rx="3" fill="#B45309" stroke="#78350F" strokeWidth="2" />
            <path
              d="M32 20L34.3 25L39.5 25.6L35.6 29.1L36.7 34.2L32 31.5L27.3 34.2L28.4 29.1L24.5 25.6L29.7 25L32 20Z"
              fill="#FFFBEB"
            />
          </svg>
        );
    }
  };

  return <span className={wrapperClass}>{renderSvg()}</span>;
};
