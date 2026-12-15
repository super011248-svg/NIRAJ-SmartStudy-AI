import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { GraduationCap, Volume2, VolumeX } from 'lucide-react';
import {
  isSplashSoundEnabled,
  playSplashOpeningMusic,
  setSplashSoundEnabled,
  stopSplashOpeningMusic,
  unlockSplashAudioSynchronously,
} from '../lib/splashAudio';

export const APP_ICON_PATH =
  '/assets/aistudio/file_00000000e69c8211994bb8999ac2c98c_84f7485c.png';

interface SplashScreenProps {
  onComplete: () => void;
}

const STARLIGHT_PARTICLES = [
  { id: 1, x: '12%', y: '78%', size: 3, delay: 0.08, duration: 3.4, tone: 'blue' },
  { id: 2, x: '22%', y: '28%', size: 2, delay: 0.36, duration: 3.8, tone: 'blue' },
  { id: 3, x: '30%', y: '85%', size: 2.5, delay: 0.18, duration: 3.2, tone: 'gold' },
  { id: 4, x: '40%', y: '16%', size: 2.5, delay: 0.52, duration: 3.9, tone: 'blue' },
  { id: 5, x: '58%', y: '18%', size: 3, delay: 0.25, duration: 3.5, tone: 'gold' },
  { id: 6, x: '68%', y: '82%', size: 3, delay: 0.46, duration: 3.5, tone: 'gold' },
  { id: 7, x: '78%', y: '26%', size: 2.5, delay: 0.14, duration: 3.8, tone: 'gold' },
  { id: 8, x: '86%', y: '72%', size: 2.5, delay: 0.42, duration: 3.3, tone: 'gold' },
  { id: 9, x: '16%', y: '50%', size: 2, delay: 0.65, duration: 3.6, tone: 'blue' },
  { id: 10, x: '84%', y: '46%', size: 2, delay: 0.22, duration: 3.5, tone: 'gold' },
  { id: 11, x: '47%', y: '88%', size: 2, delay: 0.55, duration: 3.4, tone: 'blue' },
  { id: 12, x: '63%', y: '74%', size: 2, delay: 0.32, duration: 3.7, tone: 'blue' },
  { id: 13, x: '26%', y: '62%', size: 2, delay: 0.58, duration: 3.1, tone: 'gold' },
  { id: 14, x: '74%', y: '60%', size: 2.5, delay: 0.48, duration: 3.3, tone: 'blue' },
  { id: 15, x: '51%', y: '11%', size: 2, delay: 0.12, duration: 3.6, tone: 'gold' },
  { id: 16, x: '35%', y: '38%', size: 2, delay: 0.62, duration: 3.2, tone: 'blue' },
] as const;

const EQUALIZER_BARS = [
  { id: 0, idleH: 6, speakH: [6, 16, 8, 19, 6], duration: 0.72, delay: 0 },
  { id: 1, idleH: 9, speakH: [8, 22, 10, 15, 8], duration: 0.64, delay: 0.08 },
  { id: 2, idleH: 12, speakH: [10, 26, 12, 24, 10], duration: 0.58, delay: 0.14 },
  { id: 3, idleH: 9, speakH: [8, 20, 11, 22, 8], duration: 0.68, delay: 0.06 },
  { id: 4, idleH: 6, speakH: [6, 15, 7, 17, 6], duration: 0.74, delay: 0.12 },
] as const;

export const SplashScreen: React.FC<SplashScreenProps> = ({ onComplete }) => {
  const prefersReducedMotion = useReducedMotion();
  const [iconError, setIconError] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => isSplashSoundEnabled());
  const [audioState, setAudioState] = useState<'idle' | 'playing' | 'blocked'>('idle');
  const [voiceSpeaking, setVoiceSpeaking] = useState(false);
  const dismissTimerRef = useRef<number | null>(null);
  const mountedRef = useRef(true);
  const unlockingRef = useRef(false);

  const scheduleDismiss = useCallback(
    (delayMs: number) => {
      if (dismissTimerRef.current !== null) {
        window.clearTimeout(dismissTimerRef.current);
      }
      dismissTimerRef.current = window.setTimeout(() => {
        dismissTimerRef.current = null;
        onComplete();
      }, delayMs);
    },
    [onComplete]
  );

  useEffect(() => {
    mountedRef.current = true;
    scheduleDismiss(prefersReducedMotion ? 1100 : 4100);
    return () => {
      mountedRef.current = false;
      if (dismissTimerRef.current !== null) {
        window.clearTimeout(dismissTimerRef.current);
        dismissTimerRef.current = null;
      }
    };
  }, [prefersReducedMotion, scheduleDismiss]);

  const startPlaybackWithGesture = useCallback(() => {
    if (unlockingRef.current) return;
    unlockingRef.current = true;
    unlockSplashAudioSynchronously();
    void playSplashOpeningMusic({
      force: true,
      onVoiceStateChange: (speaking) => {
        if (mountedRef.current) setVoiceSpeaking(speaking);
      },
    }).then((res) => {
      unlockingRef.current = false;
      if (!mountedRef.current) return;
      if (res === 'playing') {
        setAudioState('playing');
        // Ensure the full 3.95s music + welcome voice plays cleanly after tap unlock
        scheduleDismiss(4150);
      }
    });
  }, [scheduleDismiss]);

  // Attempt automatic playback on mount; if mobile browser blocks autoplay before a user tap,
  // unlock synchronously on the very first touch/click/keypress anywhere on the splash screen.
  useEffect(() => {
    if (!soundEnabled) {
      setAudioState('idle');
      setVoiceSpeaking(false);
      return;
    }

    let active = true;

    const triggerAudio = async () => {
      const result = await playSplashOpeningMusic({
        onVoiceStateChange: (speaking) => {
          if (active && mountedRef.current) setVoiceSpeaking(speaking);
        },
      });
      if (!active) return;
      if (result === 'playing') {
        setAudioState('playing');
      } else if (result === 'blocked') {
        setAudioState('blocked');
      }
    };

    void triggerAudio();
    return () => {
      active = false;
      stopSplashOpeningMusic();
    };
  }, [soundEnabled]);

  const handleStageTapUnlock = () => {
    if (soundEnabled && audioState === 'blocked') {
      startPlaybackWithGesture();
    }
  };

  const handleToggleSound = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!soundEnabled) {
      setSplashSoundEnabled(true);
      setSoundEnabled(true);
      startPlaybackWithGesture();
    } else if (audioState === 'blocked') {
      startPlaybackWithGesture();
    } else {
      setSplashSoundEnabled(false);
      setSoundEnabled(false);
      setAudioState('idle');
      setVoiceSpeaking(false);
      stopSplashOpeningMusic();
    }
  };

  const handleSkip = (e: React.MouseEvent) => {
    e.stopPropagation();
    stopSplashOpeningMusic();
    onComplete();
  };

  return (
    <motion.div
      role="dialog"
      aria-label="NIRAJ SmartStudy AI Splash Screen"
      onPointerDown={handleStageTapUnlock}
      onClick={handleStageTapUnlock}
      initial={{ opacity: 1 }}
      exit={{ opacity: 0, scale: prefersReducedMotion ? 1 : 1.04 }}
      transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
      className="fixed inset-0 z-[100] flex flex-col items-center justify-between overflow-hidden bg-[#030612] text-white select-none px-6 py-8 sm:py-10"
    >
      {/* Background Stage: Radial Vignette + Perspective Blueprint Grid + Volumetric Light Rays + Dual Aura */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        {/* Deep obsidian radial vignette */}
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 50% 42%, rgba(15, 23, 42, 0.78) 0%, rgba(3, 6, 18, 0.97) 64%, #02040a 100%)',
          }}
        />

        {/* Subtle rotating volumetric royal light rays emanating behind the emblem */}
        {!prefersReducedMotion && (
          <motion.div
            initial={{ opacity: 0, scale: 0.85, rotate: 0 }}
            animate={{ opacity: [0, 0.22, 0.14, 0.2], scale: [0.88, 1.06, 1], rotate: 38 }}
            transition={{
              opacity: { duration: 3.6, times: [0, 0.22, 0.65, 1], ease: 'easeOut' },
              scale: { duration: 1.8, ease: [0.16, 1, 0.3, 1] },
              rotate: { duration: 24, repeat: Infinity, ease: 'linear' },
            }}
            className="absolute left-1/2 top-[41%] -translate-x-1/2 -translate-y-1/2 w-[560px] h-[560px] sm:w-[760px] sm:h-[760px] rounded-full"
            style={{
              background:
                'repeating-conic-gradient(from 0deg, rgba(56,189,248,0.16) 0deg 8deg, transparent 8deg 24deg, rgba(251,191,36,0.14) 24deg 32deg, transparent 32deg 48deg)',
              maskImage: 'radial-gradient(circle, #000 12%, transparent 66%)',
              WebkitMaskImage: 'radial-gradient(circle, #000 12%, transparent 66%)',
            }}
          />
        )}

        {/* Geometric math/blueprint grid fading smoothly toward edges */}
        <div
          className="absolute inset-0 opacity-[0.14]"
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(148, 163, 184, 0.16) 1px, transparent 1px), linear-gradient(to bottom, rgba(148, 163, 184, 0.16) 1px, transparent 1px)',
            backgroundSize: '48px 48px',
            maskImage: 'radial-gradient(ellipse 70% 62% at 50% 44%, #000 18%, transparent 78%)',
            WebkitMaskImage:
              'radial-gradient(ellipse 70% 62% at 50% 44%, #000 18%, transparent 78%)',
          }}
        />

        {/* Left Sapphire Ambient Aura */}
        <motion.div
          initial={{ opacity: 0, scale: 0.84 }}
          animate={
            prefersReducedMotion
              ? { opacity: 0.32, scale: 1 }
              : { opacity: [0.18, 0.48, 0.28], scale: [0.9, 1.12, 0.98] }
          }
          transition={{ duration: 3.4, ease: 'easeInOut', repeat: Infinity }}
          className="absolute left-1/2 top-[42%] -translate-x-[82%] -translate-y-1/2 w-[310px] h-[310px] sm:w-[450px] sm:h-[450px] rounded-full blur-[92px]"
          style={{ background: 'radial-gradient(circle, rgba(37, 99, 235, 0.58) 0%, transparent 72%)' }}
        />

        {/* Right Luminous Gold Ambient Aura */}
        <motion.div
          initial={{ opacity: 0, scale: 0.84 }}
          animate={
            prefersReducedMotion
              ? { opacity: 0.26, scale: 1 }
              : { opacity: [0.15, 0.42, 0.24], scale: [1.06, 0.94, 1.05] }
          }
          transition={{ duration: 3.6, ease: 'easeInOut', repeat: Infinity }}
          className="absolute left-1/2 top-[42%] -translate-x-[18%] -translate-y-1/2 w-[290px] h-[290px] sm:w-[430px] sm:h-[430px] rounded-full blur-[92px]"
          style={{ background: 'radial-gradient(circle, rgba(245, 158, 11, 0.52) 0%, transparent 72%)' }}
        />

        {/* 0.55s Royal VIP Flash Bloom behind center emblem */}
        {!prefersReducedMotion && (
          <motion.div
            initial={{ opacity: 0, scale: 0.4 }}
            animate={{ opacity: [0, 0.62, 0], scale: [0.45, 1.45, 1.7] }}
            transition={{ duration: 1.15, delay: 0.55, ease: [0.16, 1, 0.3, 1] }}
            className="absolute left-1/2 top-[41%] -translate-x-1/2 -translate-y-1/2 w-[280px] h-[280px] sm:w-[360px] sm:h-[360px] rounded-full blur-[54px]"
            style={{
              background:
                'radial-gradient(circle, rgba(251, 191, 36, 0.58) 0%, rgba(56, 189, 248, 0.32) 48%, transparent 72%)',
            }}
          />
        )}

        {/* Drifting Starlight Particles */}
        {!prefersReducedMotion &&
          STARLIGHT_PARTICLES.map((p) => (
            <motion.span
              key={p.id}
              initial={{ opacity: 0, y: 14, scale: 0.5 }}
              animate={{ opacity: [0, 0.85, 0], y: [-6, -48], scale: [0.65, 1.2, 0.55] }}
              transition={{
                duration: p.duration,
                delay: p.delay,
                repeat: Infinity,
                ease: 'easeOut',
              }}
              style={{
                left: p.x,
                top: p.y,
                width: p.size,
                height: p.size,
              }}
              className={`absolute rounded-full ${
                p.tone === 'gold'
                  ? 'bg-amber-300 shadow-[0_0_12px_rgba(251,191,36,0.95)]'
                  : 'bg-sky-400 shadow-[0_0_12px_rgba(56,189,248,0.95)]'
              }`}
            />
          ))}
      </div>

      {/* Top Row: Voice & Music Control + Accessible Skip Action */}
      <div className="relative z-20 w-full max-w-2xl flex items-center justify-between min-h-[44px]">
        <motion.button
          type="button"
          onClick={handleToggleSound}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.12, duration: 0.3 }}
          aria-label={soundEnabled ? 'Toggle intro voice and music' : 'Enable intro voice and music'}
          className="inline-flex items-center gap-2 px-3 py-2 text-xs font-medium tracking-wide text-slate-300 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {soundEnabled ? (
            <Volume2
              size={15}
              className={
                audioState === 'blocked'
                  ? 'text-amber-300 animate-pulse shrink-0'
                  : 'text-sky-300 shrink-0'
              }
            />
          ) : (
            <VolumeX size={15} className="text-slate-500 shrink-0" />
          )}
          <span>
            {!soundEnabled
              ? 'Sound Off'
              : audioState === 'blocked'
                ? 'Tap for Voice & Music'
                : 'Voice & Music'}
          </span>
        </motion.button>

        <motion.button
          type="button"
          onClick={handleSkip}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: prefersReducedMotion ? 0.1 : 0.75, duration: 0.35 }}
          className="px-4 py-2 text-xs font-medium tracking-wide text-slate-400 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          Skip
        </motion.button>
      </div>

      {/* Centerpiece: Multi-Ring Orbital Emblem + Choreographed Brand Typography + Audio Wave + Progress */}
      <div className="relative z-20 flex flex-col items-center justify-center w-full max-w-xl my-auto">
        {/* Icon Emblem & Triple-Layer Precision Orbital Architecture */}
        <div className="relative flex items-center justify-center w-56 h-56 sm:w-64 sm:h-64 md:w-72 md:h-72">
          {/* Expanding Sapphire Ignition Wave (0.14s — Arpeggio Spark) */}
          {!prefersReducedMotion && (
            <motion.div
              initial={{ scale: 0.7, opacity: 0.65 }}
              animate={{ scale: 1.44, opacity: 0 }}
              transition={{ duration: 1.25, delay: 0.14, ease: [0.16, 1, 0.3, 1] }}
              className="pointer-events-none absolute inset-4 rounded-full border border-sky-400/60"
            />
          )}

          {/* Golden VIP Entry Impact Shockwave Ring (0.55s — Grand VIP Bass Drop!) */}
          {!prefersReducedMotion && (
            <motion.div
              initial={{ scale: 0.76, opacity: 0 }}
              animate={{ scale: 1.68, opacity: [0, 0.92, 0] }}
              transition={{ duration: 1.38, delay: 0.55, ease: [0.16, 1, 0.3, 1] }}
              className="pointer-events-none absolute inset-3 rounded-full border-2 border-amber-300/80 shadow-[0_0_32px_rgba(251,191,36,0.62)]"
            />
          )}

          {/* Harmonic Welcome Ripple (1.45s — Voiceover Resonance) */}
          {!prefersReducedMotion && (
            <motion.div
              initial={{ scale: 0.85, opacity: 0 }}
              animate={{ scale: 1.5, opacity: [0, 0.45, 0] }}
              transition={{ duration: 1.4, delay: 1.45, ease: [0.16, 1, 0.3, 1] }}
              className="pointer-events-none absolute inset-4 rounded-full border border-sky-300/50"
            />
          )}

          {/* Outer Precision Split-Gradient Gyroscope Ring */}
          <motion.svg
            viewBox="0 0 280 280"
            aria-hidden="true"
            initial={{ opacity: 0, scale: 0.8, rotate: -35 }}
            animate={
              prefersReducedMotion
                ? { opacity: 0.75, scale: 1, rotate: 0 }
                : { opacity: 0.9, scale: 1, rotate: 325 }
            }
            transition={
              prefersReducedMotion
                ? { duration: 0.5 }
                : {
                    opacity: { duration: 0.65, ease: [0.16, 1, 0.3, 1] },
                    scale: { duration: 0.8, ease: [0.16, 1, 0.3, 1] },
                    rotate: { duration: 20, repeat: Infinity, ease: 'linear' },
                  }
            }
            className="pointer-events-none absolute inset-0 w-full h-full"
          >
            <defs>
              <linearGradient id="splashOuterRing" x1="0%" y1="50%" x2="100%" y2="50%">
                <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.92" />
                <stop offset="50%" stopColor="#818CF8" stopOpacity="0.28" />
                <stop offset="100%" stopColor="#FBBF24" stopOpacity="0.92" />
              </linearGradient>
            </defs>
            <circle
              cx="140"
              cy="140"
              r="134"
              fill="none"
              stroke="url(#splashOuterRing)"
              strokeWidth="1.4"
              strokeDasharray="116 24 44 24"
              strokeLinecap="round"
            />
            <circle cx="140" cy="6" r="3.4" fill="#38BDF8" />
            <circle cx="140" cy="274" r="3.4" fill="#FBBF24" />
          </motion.svg>

          {/* Counter-Rotating Middle Compass Orbital Ring */}
          <motion.svg
            viewBox="0 0 260 260"
            aria-hidden="true"
            initial={{ opacity: 0, scale: 0.86, rotate: 24 }}
            animate={
              prefersReducedMotion
                ? { opacity: 0.45, scale: 1, rotate: 0 }
                : { opacity: 0.6, scale: 1, rotate: -336 }
            }
            transition={
              prefersReducedMotion
                ? { duration: 0.5 }
                : {
                    opacity: { duration: 0.7, delay: 0.1 },
                    scale: { duration: 0.85, ease: [0.16, 1, 0.3, 1] },
                    rotate: { duration: 15, repeat: Infinity, ease: 'linear' },
                  }
            }
            className="pointer-events-none absolute inset-3 w-[calc(100%-24px)] h-[calc(100%-24px)]"
          >
            <circle
              cx="130"
              cy="130"
              r="125"
              fill="none"
              stroke="rgba(251, 191, 36, 0.34)"
              strokeWidth="1"
              strokeDasharray="4 10"
            />
          </motion.svg>

          {/* Inner Precision Halo Ring */}
          <motion.svg
            viewBox="0 0 240 240"
            aria-hidden="true"
            initial={{ opacity: 0, scale: 0.9, rotate: 0 }}
            animate={
              prefersReducedMotion
                ? { opacity: 0.32, scale: 1, rotate: 0 }
                : { opacity: 0.42, scale: 1, rotate: 360 }
            }
            transition={
              prefersReducedMotion
                ? { duration: 0.5 }
                : {
                    opacity: { duration: 0.7, delay: 0.22 },
                    scale: { duration: 0.85, ease: [0.16, 1, 0.3, 1] },
                    rotate: { duration: 28, repeat: Infinity, ease: 'linear' },
                  }
            }
            className="pointer-events-none absolute inset-6 w-[calc(100%-48px)] h-[calc(100%-48px)]"
          >
            <circle
              cx="120"
              cy="120"
              r="116"
              fill="none"
              stroke="rgba(56, 189, 248, 0.28)"
              strokeWidth="1"
              strokeDasharray="1 7"
            />
          </motion.svg>

          {/* Main Official App Icon Container */}
          <motion.div
            initial={{
              scale: prefersReducedMotion ? 0.96 : 0.58,
              opacity: 0,
              rotate: prefersReducedMotion ? 0 : -8,
            }}
            animate={{
              scale: 1,
              opacity: 1,
              rotate: 0,
              y: prefersReducedMotion ? 0 : [0, -6, 0],
            }}
            transition={{
              scale: { duration: 0.78, ease: [0.16, 1, 0.3, 1] },
              opacity: { duration: 0.55, ease: 'easeOut' },
              rotate: { duration: 0.82, ease: [0.16, 1, 0.3, 1] },
              y: { duration: 3.4, delay: 0.82, repeat: Infinity, ease: 'easeInOut' },
            }}
            className="relative w-44 h-44 sm:w-52 sm:h-52 md:w-56 md:h-56 rounded-full p-[3px] shadow-[0_0_62px_rgba(37,99,235,0.38),0_0_50px_rgba(245,158,11,0.28)]"
            style={{
              background:
                'linear-gradient(135deg, rgba(56,189,248,0.92) 0%, rgba(15,23,42,0.92) 50%, rgba(251,191,36,0.95) 100%)',
            }}
          >
            <div className="relative w-full h-full rounded-full overflow-hidden bg-[#050814] flex items-center justify-center">
              {!iconError ? (
                <img
                  src={APP_ICON_PATH}
                  alt="NIRAJ SmartStudy AI official app icon"
                  referrerPolicy="no-referrer"
                  onError={() => setIconError(true)}
                  className="w-full h-full object-cover scale-[1.015]"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-blue-700 via-slate-900 to-amber-600 text-white">
                  <GraduationCap size={64} />
                  <span className="mt-1 text-xs font-bold tracking-widest">NS AI</span>
                </div>
              )}

              {/* Primary Specular Metallic Light Sweep (Synced to 0.55s VIP Impact Drop) */}
              {!prefersReducedMotion && (
                <motion.div
                  aria-hidden="true"
                  initial={{ x: '-145%', opacity: 0 }}
                  animate={{ x: '165%', opacity: [0, 0.78, 0] }}
                  transition={{
                    duration: 1.05,
                    delay: 0.55,
                    ease: [0.22, 1, 0.36, 1],
                  }}
                  className="pointer-events-none absolute inset-y-0 w-1/2 -skew-x-12"
                  style={{
                    background:
                      'linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.48) 50%, transparent 100%)',
                  }}
                />
              )}

              {/* Golden Finale Light Sheen (Synced to 2.70s Royal Coda Swell) */}
              {!prefersReducedMotion && (
                <motion.div
                  aria-hidden="true"
                  initial={{ x: '-145%', opacity: 0 }}
                  animate={{ x: '165%', opacity: [0, 0.55, 0] }}
                  transition={{
                    duration: 0.95,
                    delay: 2.7,
                    ease: [0.22, 1, 0.36, 1],
                  }}
                  className="pointer-events-none absolute inset-y-0 w-2/5 -skew-x-12"
                  style={{
                    background:
                      'linear-gradient(90deg, transparent 0%, rgba(251,191,36,0.42) 50%, transparent 100%)',
                  }}
                />
              )}
            </div>
          </motion.div>
        </div>

        {/* Brand Typography Lockup (Synced to 0.55s Grand VIP Impact) */}
        <motion.div
          initial={{ y: 22, opacity: 0, scale: 0.95 }}
          animate={{ y: 0, opacity: 1, scale: 1 }}
          transition={{ duration: 0.62, delay: 0.55, ease: [0.16, 1, 0.3, 1] }}
          className="mt-7 text-center flex flex-col items-center"
        >
          <div className="relative overflow-hidden px-1">
            <h1
              data-no-translate="true"
              translate="no"
              className="notranslate text-3xl sm:text-4xl md:text-[2.7rem] font-extrabold tracking-tight leading-tight text-balance"
              style={{ fontFamily: "'Outfit', 'Plus Jakarta Sans', sans-serif" }}
            >
              <span className="bg-gradient-to-b from-white via-slate-100 to-slate-300 bg-clip-text text-transparent">
                NIRAJ{' '}
              </span>
              <span className="bg-gradient-to-r from-sky-400 via-blue-400 to-amber-300 bg-clip-text text-transparent">
                SmartStudy AI
              </span>
            </h1>

            {/* Metallic Light Sheen Gliding Across the Brand Title */}
            {!prefersReducedMotion && (
              <motion.div
                aria-hidden="true"
                initial={{ x: '-130%', opacity: 0 }}
                animate={{ x: '160%', opacity: [0, 0.65, 0] }}
                transition={{ duration: 1.0, delay: 1.15, ease: [0.22, 1, 0.36, 1] }}
                className="pointer-events-none absolute inset-y-0 w-1/3 -skew-x-12"
                style={{
                  background:
                    'linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.28) 50%, transparent 100%)',
                }}
              />
            )}
          </div>

          {/* Precision Split Sapphire-Gold Accent Beam (0.88s) */}
          <motion.div
            aria-hidden="true"
            initial={{ scaleX: 0, opacity: 0 }}
            animate={{ scaleX: 1, opacity: 1 }}
            transition={{ duration: 0.68, delay: 0.88, ease: [0.16, 1, 0.3, 1] }}
            className="mt-3.5 h-[1.5px] w-48 sm:w-56 origin-center rounded-full"
            style={{
              background:
                'linear-gradient(90deg, transparent 0%, #38BDF8 28%, #F8FAFC 50%, #FBBF24 72%, transparent 100%)',
            }}
          />

          {/* Staggered Kinetic Editorial Tagline (1.18s -> 1.54s) */}
          <div className="mt-3.5 flex items-center justify-center gap-2.5 text-xs sm:text-sm font-medium tracking-[0.2em] text-slate-300">
            <motion.span
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: prefersReducedMotion ? 0.15 : 1.18 }}
              className="text-sky-300"
            >
              Learn
            </motion.span>
            <motion.span
              aria-hidden="true"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.3, delay: prefersReducedMotion ? 0.18 : 1.32 }}
              className="text-slate-500"
            >
              ·
            </motion.span>
            <motion.span
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: prefersReducedMotion ? 0.2 : 1.36 }}
              className="text-slate-100"
            >
              Practice
            </motion.span>
            <motion.span
              aria-hidden="true"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.3, delay: prefersReducedMotion ? 0.22 : 1.5 }}
              className="text-slate-500"
            >
              ·
            </motion.span>
            <motion.span
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: prefersReducedMotion ? 0.24 : 1.54 }}
              className="text-amber-300"
            >
              Succeed
            </motion.span>
          </div>
        </motion.div>

        {/* Minimal Live Voice & Music Spectrum Equalizer (Responsive to Music & Spoken Welcome) */}
        <motion.div
          aria-hidden="true"
          initial={{ opacity: 0 }}
          animate={{ opacity: soundEnabled && audioState === 'playing' ? 1 : 0.28 }}
          transition={{ duration: 0.4, delay: 0.55 }}
          className="mt-6 h-7 flex items-center justify-center gap-1.5"
        >
          {EQUALIZER_BARS.map((bar, idx) => {
            const isActive = soundEnabled && audioState === 'playing' && !prefersReducedMotion;
            const heights = voiceSpeaking
              ? [...bar.speakH]
              : [bar.idleH * 0.65, bar.idleH * 1.35, bar.idleH * 0.85, bar.idleH * 1.15, bar.idleH * 0.65];

            return (
              <motion.span
                key={bar.id}
                animate={
                  isActive
                    ? { height: heights }
                    : { height: 4 }
                }
                transition={
                  isActive
                    ? {
                        duration: voiceSpeaking ? bar.duration * 0.82 : bar.duration * 1.35,
                        delay: bar.delay,
                        repeat: Infinity,
                        ease: 'easeInOut',
                      }
                    : { duration: 0.25 }
                }
                className="w-[3px] rounded-full"
                style={{
                  background:
                    idx < 2
                      ? 'linear-gradient(180deg, #38BDF8 0%, #2563EB 100%)'
                      : idx === 2
                        ? 'linear-gradient(180deg, #F8FAFC 0%, #38BDF8 50%, #FBBF24 100%)'
                        : 'linear-gradient(180deg, #FBBF24 0%, #F59E0B 100%)',
                }}
              />
            );
          })}
        </motion.div>

        {/* Sleek Compositor-Only Progress Beam */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.58, duration: 0.4 }}
          className="mt-4 w-52 sm:w-64"
          aria-hidden="true"
        >
          <div className="relative h-[3px] w-full overflow-hidden rounded-full bg-slate-800/90">
            <motion.div
              initial={{ scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{
                duration: prefersReducedMotion ? 0.85 : 3.12,
                delay: 0.55,
                ease: [0.22, 1, 0.36, 1],
              }}
              className="h-full w-full origin-left rounded-full"
              style={{
                background:
                  'linear-gradient(90deg, #2563EB 0%, #38BDF8 42%, #F8FAFC 68%, #FBBF24 100%)',
              }}
            />
          </div>
        </motion.div>

        {/* Interactive Tap-to-Hear Prompt when mobile browser autoplay requires a touch gesture */}
        {soundEnabled && audioState === 'blocked' && (
          <motion.button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              startPlaybackWithGesture();
            }}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25 }}
            className="mt-5 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/40 text-xs font-semibold tracking-wide text-sky-200 transition-colors cursor-pointer"
          >
            <Volume2 size={15} className="text-amber-300 animate-pulse shrink-0" />
            <span>Tap anywhere to play Voice &amp; Music</span>
          </motion.button>
        )}
      </div>

      {/* Bottom Attribution: Clean Editorial Typography */}
      <motion.footer
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, delay: 1.55, ease: 'easeOut' }}
        className="relative z-20 text-center space-y-1"
      >
        <p className="text-[11px] sm:text-xs font-medium tracking-wide text-slate-400">
          Crafted by{' '}
          <span
            data-no-translate="true"
            translate="no"
            className="font-semibold text-slate-100 notranslate"
          >
            Niraj Kumar Kannaujiya
          </span>
        </p>
        <p className="text-[10px] sm:text-[11px] font-semibold tracking-[0.18em] uppercase text-slate-500">
          Founder &amp; Developer · Smart AI Study
        </p>
      </motion.footer>
    </motion.div>
  );
};
