import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import type {
  AvatarGestureCommand,
  AvatarGestureType,
  AvatarPoseCommand,
  AvatarReactionMood,
  UserLookTarget,
} from './TalkingAvatarCanvas';
import type { VoiceCategory, VoiceGender } from '../lib/voiceCatalog';
import { VoiceAvatarCircle } from './VoiceAvatarCircle';

const POSTER_SRC = '/assets/avatar/niraj_poster.jpg';

const FOUNDER_POSE_SRCS = {
  poster: POSTER_SRC,
  explain_one: '/assets/avatar/explain_one.jpg',
  explain_both: '/assets/avatar/explain_both.jpg',
  smile: '/assets/avatar/smile.jpg',
} as const;
type FounderTalkPoseKey = keyof typeof FOUNDER_POSE_SRCS;

const PRELOAD_TALK_SRCS = [
  FOUNDER_POSE_SRCS.explain_one,
  FOUNDER_POSE_SRCS.explain_both,
  FOUNDER_POSE_SRCS.smile,
];

const STATIC_SPECIAL_GESTURES: Partial<
  Record<Exclude<AvatarGestureType, 'none'>, { src: string; tilt: number; scale: number }>
> = {
  namaste: { src: '/assets/avatar/namaste.jpg', tilt: 0, scale: 1.02 },
  salute: { src: '/assets/avatar/salute.jpg', tilt: 0, scale: 1.02 },
  wave: { src: '/assets/avatar/wave.jpg', tilt: 1.4, scale: 1.02 },
  thumbs_up: { src: '/assets/avatar/thumbs_up.jpg', tilt: -0.8, scale: 1.02 },
  v_sign: { src: '/assets/avatar/v_sign.jpg', tilt: 1.0, scale: 1.02 },
  ok_sign: { src: '/assets/avatar/ok_sign.jpg', tilt: 0.6, scale: 1.02 },
  smile: { src: '/assets/avatar/smile.jpg', tilt: 0.4, scale: 1.01 },
  explain_one: { src: '/assets/avatar/explain_one.jpg', tilt: 0.5, scale: 1.01 },
  explain_both: { src: '/assets/avatar/explain_both.jpg', tilt: 0.4, scale: 1.01 },
};

const GESTURE_LABELS: Partial<Record<Exclude<AvatarGestureType, 'none'>, string>> = {
  namaste: '🙏 नमस्ते',
  wave: '👋 Hello',
  salute: '🫡 सैल्यूट',
  thumbs_up: '👍 शाबाश',
  v_sign: '✌️ Victory',
  ok_sign: '👌 OK',
};

interface LiveGlassAvatarProps {
  isSpeaking: boolean;
  audioLevel: number;
  userAudioLevel?: number;
  userLookTarget?: UserLookTarget;
  reactionMood?: AvatarReactionMood;
  poseCommand?: AvatarPoseCommand | null;
  gestureCommand?: AvatarGestureCommand | null;
  isFounderVoice?: boolean;
  speakerName?: string;
  avatarUrl?: string;
  avatarZoom?: number;
  gender?: VoiceGender;
  category?: VoiceCategory;
  isKid?: boolean;
  isCartoon?: boolean;
  shape?: 'circle' | 'classroom';
  pointingAtBoard?: boolean;
  customVideoUrl?: string | null;
  className?: string;
}

/**
 * Photorealistic Live Avatar for Voice Call & Fullscreen Smart Classroom Video Call.
 *
 * - For the official Founder voice ("NIRAJ AI"), plays hardware-accelerated H.264
 *   videos (idle, joined-hands Namaste, hand-talking) + static special gestures with
 *   zero ghosting or tearing.
 * - For every other Voice Studio speaker (Rahul Sir, Pooja Mam, Chotu, Tinku, etc.),
 *   renders that speaker's own portrait with smooth breathing, head-tilt tracking,
 *   audio-reactive motion, and subtle gesture cues.
 */
export const LiveGlassAvatar: React.FC<LiveGlassAvatarProps> = ({
  isSpeaking,
  audioLevel,
  userAudioLevel = 0,
  userLookTarget,
  reactionMood = 'neutral',
  poseCommand = null,
  gestureCommand = null,
  isFounderVoice = true,
  speakerName = 'NIRAJ AI',
  avatarUrl,
  avatarZoom = 1,
  gender = 'Male',
  category = 'indian_teachers',
  isKid = false,
  isCartoon = false,
  shape = 'circle',
  pointingAtBoard = false,
  customVideoUrl = null,
  className = '',
}) => {
  const talkingVideoRef = useRef<HTMLVideoElement | null>(null);
  const lastVoiceEnergyAtRef = useRef<number>(0);
  const [isVoiceActive, setIsVoiceActive] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);

  useEffect(() => {
    setVideoFailed(false);
  }, [customVideoUrl]);
  const [nowTick, setNowTick] = useState<number>(() => Date.now());
  const [customImgFailed, setCustomImgFailed] = useState(false);

  useEffect(() => {
    setCustomImgFailed(false);
  }, [avatarUrl]);

  useEffect(() => {
    const activeUntil = Math.max(
      poseCommand?.until ?? 0,
      gestureCommand?.until ?? 0
    );
    const remaining = activeUntil - Date.now();
    if (remaining <= 0) return;
    const timer = window.setTimeout(() => setNowTick(Date.now()), remaining + 40);
    return () => window.clearTimeout(timer);
  }, [poseCommand, gestureCommand]);

  // Smooth live-speech gate with a natural 750ms syllable-pause hangover:
  // Keeps hands & expressions fluid across normal pauses between words so gestures NEVER freeze/snap mid-sentence!
  useEffect(() => {
    if (!isSpeaking) {
      if (!isVoiceActive) return;
      const elapsed = Date.now() - lastVoiceEnergyAtRef.current;
      if (elapsed >= 600) {
        lastVoiceEnergyAtRef.current = 0;
        setIsVoiceActive(false);
        return;
      }
      const timer = window.setTimeout(() => {
        setIsVoiceActive(false);
      }, 610 - elapsed);
      return () => window.clearTimeout(timer);
    }

    if (audioLevel > 0.015) {
      lastVoiceEnergyAtRef.current = Date.now();
      if (!isVoiceActive) setIsVoiceActive(true);
      return;
    }

    const elapsedSinceEnergy = Date.now() - lastVoiceEnergyAtRef.current;
    if (lastVoiceEnergyAtRef.current === 0 || elapsedSinceEnergy >= 750) {
      setIsVoiceActive(false);
      return;
    }

    const timer = window.setTimeout(() => {
      if (Date.now() - lastVoiceEnergyAtRef.current >= 730) {
        setIsVoiceActive(false);
      }
    }, Math.max(40, 755 - elapsedSinceEnergy));
    return () => window.clearTimeout(timer);
  }, [isSpeaking, audioLevel, isVoiceActive]);

  const activeGesture = useMemo<Exclude<AvatarGestureType, 'none'> | null>(() => {
    if (gestureCommand && Math.max(Date.now(), nowTick) < gestureCommand.until) {
      return gestureCommand.gesture;
    }
    return null;
  }, [gestureCommand, nowTick]);

  const specialStaticGesture =
    isFounderVoice && activeGesture
      ? STATIC_SPECIAL_GESTURES[activeGesture] ?? null
      : null;

  const hasGeneratedVideo = Boolean(customVideoUrl && !videoFailed);

  // Stay smoothly active during speech & short natural pauses between words
  const isActuallySpeaking = (isSpeaking || isVoiceActive) && (isVoiceActive || audioLevel > 0.015);

  useEffect(() => {
    if (!isFounderVoice) return;
    PRELOAD_TALK_SRCS.forEach((src) => {
      const img = new Image();
      img.decoding = 'async';
      img.src = src;
    });
  }, [isFounderVoice]);

  // NO automatic raised hands while talking!
  // Hand gestures (namaste, salute, wave, thumbs_up, v_sign, ok_sign, explain_one, explain_both)
  // appear STRICTLY when the user explicitly commands them (via gestureCommand).

  useEffect(() => {
    if (!hasGeneratedVideo) return;
    const talkingV = talkingVideoRef.current;
    if (!talkingV) return;

    if (isActuallySpeaking) {
      talkingV.muted = true;
      const p = talkingV.play();
      if (p && typeof p.catch === 'function') {
        p.catch(() => {});
      }
    } else {
      const timer = window.setTimeout(() => {
        try {
          talkingV.pause();
        } catch {}
      }, 220);
      return () => window.clearTimeout(timer);
    }
  }, [hasGeneratedVideo, isActuallySpeaking]);

  // Sync talking lip/head video speed dynamically with the live voice volume & energy
  useEffect(() => {
    if (!hasGeneratedVideo) return;
    const talkingV = talkingVideoRef.current;
    if (!talkingV) return;
    if (!isActuallySpeaking) {
      talkingV.playbackRate = 0.85;
      return;
    }
    const clamped = Math.max(0, Math.min(1, audioLevel));
    talkingV.playbackRate = 0.82 + clamped * 0.36;
  }, [hasGeneratedVideo, isActuallySpeaking, audioLevel]);

  const glassTilt = useMemo(() => {
    const activePose =
      poseCommand && Math.max(Date.now(), nowTick) < poseCommand.until
        ? poseCommand.direction
        : null;

    if (pointingAtBoard) {
      return { rotateY: -9, rotateX: 1, x: -3, y: -1, scale: 1.01 };
    }
    if (activePose === 'right') return { rotateY: 12, rotateX: 0, x: 5, y: 0, scale: 0.99 };
    if (activePose === 'left') return { rotateY: -12, rotateX: 0, x: -5, y: 0, scale: 0.99 };
    if (activePose === 'up') return { rotateY: 0, rotateX: 7, x: 0, y: -3, scale: 0.99 };
    if (activePose === 'down') return { rotateY: 0, rotateX: -7, x: 0, y: 3, scale: 0.99 };
    if (activePose === 'center') return { rotateY: 0, rotateX: 0, x: 0, y: 0, scale: 1.0 };
    if (activePose === 'nod') return { rotateY: 0, rotateX: -4.5, x: 0, y: 2.5, scale: 1.0 };

    // Expressive subtle reaction tilt tied to spoken mood & active speech energy
    const speechEnergy = isActuallySpeaking ? Math.min(1, audioLevel * 1.4) : 0;
    const moodTilt =
      reactionMood === 'warm_smile'
        ? 1.8
        : reactionMood === 'attentive_tilt'
          ? 2.8
          : 0;
    const moodNodX = reactionMood === 'nodding' ? -2.8 : 0;
    const moodLiftY = reactionMood === 'listening' ? -1.4 : 0;

    if (userLookTarget?.active) {
      const lx = Math.max(-1, Math.min(1, userLookTarget.x));
      const ly = Math.max(-1, Math.min(1, userLookTarget.y));
      return {
        rotateY: lx * 6.5,
        rotateX: -ly * 4 + speechEnergy * 1.2 + moodNodX,
        x: lx * 3,
        y: -ly * 1.5 - speechEnergy * 2.2 + moodLiftY,
        scale: 0.99 + speechEnergy * 0.028,
      };
    }

    return {
      rotateY: moodTilt,
      rotateX: (isActuallySpeaking ? -speechEnergy * 1.5 : 0) + moodNodX,
      x: 0,
      y: isActuallySpeaking ? -speechEnergy * 2.5 : userAudioLevel > 0.14 ? -1.5 : moodLiftY,
      scale: 0.99 + speechEnergy * 0.032,
    };
  }, [
    poseCommand,
    nowTick,
    pointingAtBoard,
    userLookTarget,
    reactionMood,
    userAudioLevel,
    isActuallySpeaking,
    audioLevel,
  ]);

  const glassGlowColor = isActuallySpeaking
    ? 'rgba(56, 189, 248, 0.30)'
    : userAudioLevel > 0.12
      ? 'rgba(52, 211, 153, 0.22)'
      : 'rgba(250, 204, 21, 0.14)';

  const shapeRadius = shape === 'classroom' ? 'rounded-2xl' : 'rounded-full';
  const nonFounderGestureBadge =
    !isFounderVoice && activeGesture ? GESTURE_LABELS[activeGesture] ?? null : null;

  return (
    <div
      className={`relative w-full h-full overflow-hidden ${shapeRadius} bg-[#04070c] select-none ${className}`}
    >
      <motion.div
        animate={{
          x: glassTilt.x,
          y: glassTilt.y,
          scale: glassTilt.scale,
          rotate: glassTilt.rotateY * 0.22,
        }}
        transition={{ type: 'spring', stiffness: 105, damping: 22, mass: 0.9 }}
        className={`relative w-full h-full ${shapeRadius} overflow-hidden bg-[#04070c] will-change-transform`}
      >
        {/* Clean-shaven studio portrait base (or user's selected Voice Studio portrait) */}
        <motion.div
          className="w-full h-full relative will-change-transform"
          animate={
            hasGeneratedVideo && isActuallySpeaking
              ? { y: 0, scale: 1 }
              : {
                  y: isActuallySpeaking ? -Math.min(3, audioLevel * 3.8) : [0, -1.2, 0],
                  scale: isActuallySpeaking ? 1 + Math.min(0.02, audioLevel * 0.026) : [1, 1.01, 1],
                }
          }
          transition={
            isActuallySpeaking
              ? { duration: 0.18, ease: 'easeOut' }
              : { duration: 4.4, repeat: Infinity, ease: 'easeInOut' }
          }
        >
          {isFounderVoice ? (
            <div className="w-full h-full relative">
              <img
                src={POSTER_SRC}
                alt="NIRAJ AI"
                decoding="async"
                referrerPolicy="no-referrer"
                className="absolute inset-0 w-full h-full object-cover object-top pointer-events-none"
              />
            </div>
          ) : avatarUrl && !customImgFailed ? (
            <img
              src={avatarUrl}
              alt={speakerName}
              referrerPolicy="no-referrer"
              onError={() => setCustomImgFailed(true)}
              style={avatarZoom > 1 ? { transform: `scale(${avatarZoom})` } : undefined}
              className="w-full h-full object-cover object-top pointer-events-none"
            />
          ) : (
            <VoiceAvatarCircle
              name={speakerName}
              gender={gender}
              category={category}
              isKid={isKid}
              isCartoon={isCartoon}
              size="xl"
              className="!w-full !h-full !rounded-none !ring-0"
            />
          )}
        </motion.div>

        {/* Real AI-generated talking human video of this EXACT profile photo person */}
        {hasGeneratedVideo && customVideoUrl && (
          <video
            key={customVideoUrl}
            ref={talkingVideoRef}
            src={customVideoUrl}
            poster={isFounderVoice ? POSTER_SRC : avatarUrl}
            loop
            muted
            playsInline
            preload="auto"
            onError={() => setVideoFailed(true)}
            className={`absolute inset-0 w-full h-full object-cover object-top transition-opacity duration-200 ease-out pointer-events-none ${
              !specialStaticGesture && isActuallySpeaking ? 'opacity-100' : 'opacity-0'
            }`}
          />
        )}

        {/* Special static gesture cards for Founder voice */}
        {isFounderVoice && (
          <div
            className={`absolute inset-0 bg-[#05080d] transition-opacity duration-250 ease-out pointer-events-none ${
              specialStaticGesture ? 'opacity-100' : 'opacity-0'
            }`}
          >
            {specialStaticGesture && activeGesture && (
              <motion.img
                key={activeGesture}
                src={specialStaticGesture.src}
                alt={activeGesture}
                referrerPolicy="no-referrer"
                initial={{ opacity: 0.25, scale: specialStaticGesture.scale * 0.96 }}
                animate={{
                  opacity: 1,
                  scale: [
                    specialStaticGesture.scale,
                    specialStaticGesture.scale + 0.02,
                    specialStaticGesture.scale,
                  ],
                  rotate: [
                    -specialStaticGesture.tilt,
                    specialStaticGesture.tilt,
                    -specialStaticGesture.tilt,
                  ],
                }}
                transition={{
                  opacity: { duration: 0.22, ease: 'easeOut' },
                  scale: { duration: 2.6, repeat: Infinity, ease: 'easeInOut' },
                  rotate: { duration: 2.4, repeat: Infinity, ease: 'easeInOut' },
                }}
                className="w-full h-full object-cover object-center"
              />
            )}
          </div>
        )}
      </motion.div>

      {/* Live gesture indicator chip for non-founder voices */}
      {nonFounderGestureBadge && (
        <motion.div
          key={nonFounderGestureBadge}
          initial={{ opacity: 0, y: 6, scale: 0.92 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 px-2.5 py-1 rounded-full bg-slate-950/85 border border-amber-300/45 text-[11px] font-bold text-amber-100 whitespace-nowrap shadow-lg"
        >
          {nonFounderGestureBadge}
        </motion.div>
      )}

      {/* Recessed Glass Cavity Vignette */}
      <div
        aria-hidden="true"
        className={`absolute inset-0 ${shapeRadius} pointer-events-none`}
        style={{
          boxShadow:
            'inset 0 18px 36px rgba(0, 0, 0, 0.72), inset 0 -16px 30px rgba(0, 0, 0, 0.65)',
        }}
      />

      {/* Glossy Curved Reflection Sheen */}
      <div
        aria-hidden="true"
        className={`absolute inset-0 ${shapeRadius} pointer-events-none`}
        style={{
          background:
            'linear-gradient(138deg, rgba(255,255,255,0.14) 0%, rgba(255,255,255,0.04) 18%, rgba(255,255,255,0) 42%, rgba(255,255,255,0) 76%, rgba(56,189,248,0.06) 100%)',
        }}
      />

      {/* Audio-reactive bottom rim light */}
      <div
        aria-hidden="true"
        className={`absolute inset-x-0 bottom-0 h-[28%] pointer-events-none transition-opacity duration-300 ${
          shape === 'classroom' ? 'rounded-b-2xl' : 'rounded-b-full'
        }`}
        style={{
          background: `radial-gradient(ellipse at 50% 100%, ${glassGlowColor} 0%, rgba(0,0,0,0) 72%)`,
        }}
      />

      {/* Thin Warm-Gold Bezel */}
      <div
        aria-hidden="true"
        className={`absolute inset-[1px] ${shapeRadius} pointer-events-none border border-amber-300/65`}
      />
    </div>
  );
};
