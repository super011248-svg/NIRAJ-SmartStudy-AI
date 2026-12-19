import React, { useEffect, useRef } from 'react';

interface LiveAvatarHaloCanvasProps {
  isSpeaking: boolean;
  aiAudioLevel: number;
  userAudioLevel: number;
  analyserNode?: AnalyserNode | null;
  className?: string;
}

interface HaloParticle {
  angle: number;
  radialSpeed: number;
  orbitSpeed: number;
  progress: number;
  size: number;
  isGold: boolean;
  twinklePhase: number;
}

/**
 * Audio-reactive circular waveform ring, radiant aura beams ("rays"),
 * and floating cyan/gold bokeh stars surrounding NIRAJ AI's portrait circle,
 * matching VID_20261218_194036_6778f8b2.mp4.
 */
export const LiveAvatarHaloCanvas: React.FC<LiveAvatarHaloCanvasProps> = ({
  isSpeaking,
  aiAudioLevel,
  userAudioLevel,
  analyserNode = null,
  className = '',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const propsRef = useRef({
    isSpeaking,
    aiAudioLevel,
    userAudioLevel,
    analyserNode,
  });

  useEffect(() => {
    propsRef.current = { isSpeaking, aiAudioLevel, userAudioLevel, analyserNode };
  }, [isSpeaking, aiAudioLevel, userAudioLevel, analyserNode]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const particles: HaloParticle[] = Array.from({ length: 44 }, (_, i) => ({
      angle: (i / 44) * Math.PI * 2 + (i % 3) * 0.19,
      radialSpeed: 0.14 + (i % 7) * 0.045,
      orbitSpeed: (i % 2 === 0 ? 1 : -1) * (0.08 + (i % 5) * 0.03),
      progress: ((i * 29) % 100) / 100,
      size: 1.1 + (i % 4) * 0.65,
      isGold: i % 3 === 0,
      twinklePhase: i * 0.9,
    }));

    let freqBuf: Uint8Array<ArrayBuffer> | null = null;
    let timeBuf: Uint8Array<ArrayBuffer> | null = null;
    let smoothEnergy = 0.06;
    let smoothPulse = 0;
    let rafId = 0;

    const render = (now: number) => {
      const {
        isSpeaking: speaking,
        aiAudioLevel: aiLvl,
        userAudioLevel: usrLvl,
        analyserNode: analyser,
      } = propsRef.current;

      const t = now * 0.001;

      let liveRms = 0;
      if (analyser) {
        if (!freqBuf || freqBuf.length !== analyser.frequencyBinCount) {
          freqBuf = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));
        }
        if (!timeBuf || timeBuf.length !== analyser.fftSize) {
          timeBuf = new Uint8Array(new ArrayBuffer(analyser.fftSize));
        }
        analyser.getByteFrequencyData(freqBuf);
        analyser.getByteTimeDomainData(timeBuf);

        let sumSq = 0;
        for (let i = 0; i < timeBuf.length; i++) {
          const v = (timeBuf[i] - 128) / 128;
          sumSq += v * v;
        }
        liveRms = Math.min(1, Math.sqrt(sumSq / timeBuf.length) * 4.8);
      }

      const fallbackPulse = speaking
        ? 0.42 + 0.30 * Math.abs(Math.sin(t * 7.6)) + 0.16 * Math.sin(t * 15.2)
        : 0;
      const targetEnergy = speaking
        ? Math.max(liveRms, aiLvl, fallbackPulse)
        : usrLvl > 0.12
          ? Math.min(0.85, usrLvl * 1.1)
          : 0.06;

      smoothEnergy += (targetEnergy - smoothEnergy) * 0.24;
      const onset = Math.max(0, targetEnergy - smoothPulse);
      smoothPulse += (targetEnergy - smoothPulse) * 0.12;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cssW = canvas.clientWidth || 360;
      const cssH = canvas.clientHeight || 360;
      const targetW = Math.round(cssW * dpr);
      const targetH = Math.round(cssH * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, cssW, cssH);

      const cx = cssW * 0.5;
      const cy = cssH * 0.5;
      // Portrait ring sits at ~72% of halo box width (e.g., 256px inside 356px container)
      const ringR = Math.min(cssW, cssH) * 0.36;

      // 1. Radiant Outward Glow Beams / Rays ("Jo ray nikal raha hai")
      const rayCount = 16;
      const rayIntensity = 0.10 + smoothEnergy * 0.32 + onset * 0.18;
      for (let rIdx = 0; rIdx < rayCount; rIdx++) {
        const ang = (rIdx / rayCount) * Math.PI * 2 + t * 0.18;
        const bin = freqBuf ? freqBuf[(rIdx * 3) % Math.min(48, freqBuf.length)] / 255 : smoothEnergy;
        const rayLen = ringR * (1.16 + smoothEnergy * 0.26 + bin * 0.16);
        const spread = 0.095 + smoothEnergy * 0.04;
        const isGoldRay = rIdx % 2 === 1;

        const gx1 = cx + Math.cos(ang) * (ringR * 0.94);
        const gy1 = cy + Math.sin(ang) * (ringR * 0.94);
        const gx2 = cx + Math.cos(ang) * rayLen;
        const gy2 = cy + Math.sin(ang) * rayLen;

        const grad = ctx.createLinearGradient(gx1, gy1, gx2, gy2);
        const rgb = isGoldRay ? '250, 204, 21' : '56, 189, 248';
        grad.addColorStop(0, `rgba(${rgb}, ${(rayIntensity * (0.45 + bin * 0.55)).toFixed(3)})`);
        grad.addColorStop(1, `rgba(${rgb}, 0)`);

        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(ang - spread) * (ringR * 0.95), cy + Math.sin(ang - spread) * (ringR * 0.95));
        ctx.lineTo(cx + Math.cos(ang + spread) * (ringR * 0.95), cy + Math.sin(ang + spread) * (ringR * 0.95));
        ctx.lineTo(cx + Math.cos(ang + spread * 2.1) * rayLen, cy + Math.sin(ang + spread * 2.1) * rayLen);
        ctx.lineTo(cx + Math.cos(ang - spread * 2.1) * rayLen, cy + Math.sin(ang - spread * 2.1) * rayLen);
        ctx.closePath();
        ctx.fillStyle = grad;
        ctx.fill();
      }

      // 2. Two Dancing Polar Audio Wave Rings around the circle ("circle mein jo web nach raha hai")
      const drawPolarWave = (
        harmonics: [number, number, number],
        speed: number,
        ampPx: number,
        strokeColor: string,
        glowColor: string,
        lineWidth: number,
        phaseShift: number
      ) => {
        const pts = 120;
        ctx.save();
        ctx.beginPath();
        for (let i = 0; i <= pts; i++) {
          const theta = (i / pts) * Math.PI * 2;
          let spec = 0;
          if (freqBuf && freqBuf.length > 8) {
            const symIdx = i <= pts / 2 ? i : pts - i;
            const binIdx = Math.min(freqBuf.length - 1, Math.floor((symIdx / (pts / 2)) * 36) + 1);
            spec = (freqBuf[binIdx] / 255) * 0.85;
          }
          const wave =
            Math.sin(theta * harmonics[0] + t * speed + phaseShift) * 0.48 +
            Math.cos(theta * harmonics[1] - t * speed * 1.35 + phaseShift * 0.7) * 0.34 +
            Math.sin(theta * harmonics[2] + t * speed * 2.1) * 0.18;

          const radialOffset =
            (wave * 0.65 + spec * (0.45 + 0.55 * wave)) *
            ampPx *
            (0.18 + smoothEnergy * 0.92);

          const r = ringR + 2 + radialOffset;
          const x = cx + Math.cos(theta) * r;
          const y = cy + Math.sin(theta) * r;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.shadowColor = glowColor;
        ctx.shadowBlur = 14 + smoothEnergy * 16;
        ctx.strokeStyle = strokeColor;
        ctx.lineWidth = lineWidth;
        ctx.stroke();
        ctx.restore();
      };

      const maxWaveAmp = ringR * 0.145;
      // Primary bright cyan polar wave ring
      drawPolarWave(
        [4, 7, 11],
        3.6,
        maxWaveAmp,
        `rgba(103, 232, 249, ${(0.35 + smoothEnergy * 0.62).toFixed(3)})`,
        'rgba(56, 189, 248, 0.95)',
        2.3,
        0
      );

      // Counter-rotating warm gold polar wave ring
      drawPolarWave(
        [3, 6, 9],
        -3.1,
        maxWaveAmp * 0.92,
        `rgba(253, 224, 71, ${(0.28 + smoothEnergy * 0.58).toFixed(3)})`,
        'rgba(250, 204, 21, 0.9)',
        2.0,
        1.4
      );

      // 3. Radiating Bokeh Stars & Glowing Sparkles around the Circle
      const particleRate = 0.004 + smoothEnergy * 0.011;
      for (const p of particles) {
        p.progress = (p.progress + particleRate * p.radialSpeed * 2.2) % 1;
        const curAngle = p.angle + t * p.orbitSpeed;
        const dist = ringR * (0.98 + p.progress * (0.34 + smoothEnergy * 0.24));
        const px = cx + Math.cos(curAngle) * dist;
        const py = cy + Math.sin(curAngle) * dist;

        const lifeAlpha = Math.sin(p.progress * Math.PI);
        const twinkle = 0.55 + 0.45 * Math.sin(t * 5.2 + p.twinklePhase);
        const alpha = clampAlpha(lifeAlpha * twinkle * (0.28 + smoothEnergy * 0.72));
        const radius = p.size * (0.75 + smoothEnergy * 0.65);

        const rgb = p.isGold ? '253, 224, 71' : '125, 211, 252';
        ctx.save();
        ctx.shadowColor = `rgba(${rgb}, 0.9)`;
        ctx.shadowBlur = 8 + smoothEnergy * 8;
        ctx.beginPath();
        ctx.arc(px, py, radius, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${rgb}, ${alpha.toFixed(3)})`;
        ctx.fill();
        ctx.restore();
      }

      ctx.restore();
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none ${className}`}
    />
  );
};

function clampAlpha(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}
