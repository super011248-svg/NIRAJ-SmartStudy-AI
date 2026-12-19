import React, { useEffect, useRef } from 'react';

interface LiveVoiceWaveCanvasProps {
  isSpeaking: boolean;
  aiAudioLevel: number;
  userAudioLevel: number;
  analyserNode?: AnalyserNode | null;
  className?: string;
}

interface SparkDot {
  x: number;
  yOffset: number;
  radius: number;
  speed: number;
  phase: number;
  color: string;
}

export const LiveVoiceWaveCanvas: React.FC<LiveVoiceWaveCanvasProps> = ({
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

    const dots: SparkDot[] = Array.from({ length: 28 }, (_, i) => ({
      x: (i + 0.5) / 28,
      yOffset: ((i * 37) % 100) / 100 - 0.5,
      radius: 1.0 + (i % 3) * 0.75,
      speed: 0.8 + (i % 5) * 0.35,
      phase: i * 1.15,
      color: i % 2 === 0 ? '103, 232, 249' : '253, 224, 71',
    }));

    let timeBuf: Uint8Array<ArrayBuffer> | null = null;
    let rafId = 0;
    let smoothEnergy = 0.04;
    let phase = 0;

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
        if (!timeBuf || timeBuf.length !== analyser.fftSize) {
          timeBuf = new Uint8Array(new ArrayBuffer(analyser.fftSize));
        }
        analyser.getByteTimeDomainData(timeBuf);
        let sumSq = 0;
        for (let i = 0; i < timeBuf.length; i++) {
          const v = (timeBuf[i] - 128) / 128;
          sumSq += v * v;
        }
        liveRms = Math.min(1, Math.sqrt(sumSq / timeBuf.length) * 5.0);
      }

      const fallbackAiPulse = speaking
        ? 0.45 + 0.28 * Math.abs(Math.sin(t * 7.2)) + 0.14 * Math.sin(t * 14.5)
        : 0;
      const targetEnergy = speaking
        ? Math.max(liveRms, aiLvl, fallbackAiPulse)
        : usrLvl > 0.09
          ? Math.min(1, usrLvl * 1.2)
          : 0.035;

      smoothEnergy += (targetEnergy - smoothEnergy) * 0.25;
      phase += 0.05 + smoothEnergy * 0.125;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cssW = canvas.clientWidth || 380;
      const cssH = canvas.clientHeight || 104;
      if (canvas.width !== Math.round(cssW * dpr) || canvas.height !== Math.round(cssH * dpr)) {
        canvas.width = Math.round(cssW * dpr);
        canvas.height = Math.round(cssH * dpr);
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, cssW, cssH);

      const midY = cssH * 0.5;
      // Dramatic full-height envelope when speaking, crisp thin laser beam when idle (matches VID_20261218_194036)
      const maxAmp = cssH * (0.015 + smoothEnergy * 0.43);

      const evalWaveY = (u: number, freq: number, spd: number, ampScale: number): number => {
        const envelope = Math.pow(Math.sin(u * Math.PI), 0.92);
        return (
          midY +
          Math.sin(u * Math.PI * freq + phase * spd) *
            Math.cos(u * Math.PI * 1.35 - phase * 0.58) *
            maxAmp *
            ampScale *
            envelope
        );
      };

      const drawWave = (
        freq: number,
        spd: number,
        ampScale: number,
        strokeGrad: CanvasGradient,
        glowColor: string,
        lineWidth: number
      ) => {
        ctx.save();
        ctx.beginPath();
        const steps = 96;
        for (let i = 0; i <= steps; i++) {
          const u = i / steps;
          const x = u * cssW;
          const y = evalWaveY(u, freq, spd, ampScale);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.shadowColor = glowColor;
        ctx.shadowBlur = 14 + smoothEnergy * 16;
        ctx.strokeStyle = strokeGrad;
        ctx.lineWidth = lineWidth;
        ctx.lineCap = 'round';
        ctx.stroke();
        ctx.restore();
      };

      const cyanGrad = ctx.createLinearGradient(0, 0, cssW, 0);
      cyanGrad.addColorStop(0, 'rgba(56, 189, 248, 0.08)');
      cyanGrad.addColorStop(0.18, 'rgba(56, 189, 248, 0.92)');
      cyanGrad.addColorStop(0.5, 'rgba(224, 242, 254, 1)');
      cyanGrad.addColorStop(0.82, 'rgba(56, 189, 248, 0.92)');
      cyanGrad.addColorStop(1, 'rgba(56, 189, 248, 0.08)');

      const goldGrad = ctx.createLinearGradient(0, 0, cssW, 0);
      goldGrad.addColorStop(0, 'rgba(250, 204, 21, 0.05)');
      goldGrad.addColorStop(0.22, 'rgba(251, 191, 36, 0.92)');
      goldGrad.addColorStop(0.5, speaking ? 'rgba(254, 249, 195, 1)' : 'rgba(110, 231, 183, 0.95)');
      goldGrad.addColorStop(0.78, 'rgba(251, 191, 36, 0.92)');
      goldGrad.addColorStop(1, 'rgba(250, 204, 21, 0.05)');

      // Crisp horizontal core laser beam (gives the glowing centerline in both idle & speaking states)
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(0, midY);
      ctx.lineTo(cssW, midY);
      ctx.strokeStyle = cyanGrad;
      ctx.globalAlpha = 0.28 + (1 - Math.min(1, smoothEnergy * 2)) * 0.55;
      ctx.shadowColor = 'rgba(103, 232, 249, 0.9)';
      ctx.shadowBlur = 10;
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.restore();

      // Secondary inner cyan harmonic ribbon
      drawWave(4.4, -1.1, 0.68, cyanGrad, 'rgba(56, 189, 248, 0.72)', 1.9);
      // Primary cyan energy ribbon
      drawWave(3.2, 1.38, 1.0, cyanGrad, 'rgba(56, 189, 248, 0.95)', 2.8);
      // Counter-harmonic gold / emerald ribbon
      drawWave(
        3.6,
        -1.52,
        0.92,
        goldGrad,
        speaking ? 'rgba(250, 204, 21, 0.95)' : 'rgba(52, 211, 153, 0.75)',
        2.4
      );

      // Glowing star-flare nodes along wave peaks/crossings (exact VID_20261218_194036 flare look)
      const flareUs = [0.24, 0.50, 0.76];
      for (let f = 0; f < flareUs.length; f++) {
        const u = flareUs[f];
        const fx = u * cssW;
        const fy =
          f % 2 === 0 ? evalWaveY(u, 3.2, 1.38, 1.0) : evalWaveY(u, 3.6, -1.52, 0.92);
        const flareR = 2.6 + smoothEnergy * 4.5;
        const flareGrad = ctx.createRadialGradient(fx, fy, 0, fx, fy, flareR * 3.2);
        flareGrad.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
        flareGrad.addColorStop(0.35, f === 1 ? 'rgba(125, 211, 252, 0.85)' : 'rgba(253, 224, 71, 0.80)');
        flareGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
        ctx.beginPath();
        ctx.arc(fx, fy, flareR * 3.2, 0, Math.PI * 2);
        ctx.fillStyle = flareGrad;
        ctx.fill();
      }

      // Ambient bokeh particles along the wave
      for (const dot of dots) {
        const px = ((dot.x + t * 0.045 * dot.speed) % 1) * cssW;
        const env = Math.sin((px / cssW) * Math.PI);
        const py =
          midY +
          dot.yOffset * cssH * (0.28 + smoothEnergy * 0.45) +
          Math.sin(t * dot.speed * 2 + dot.phase) * (2 + smoothEnergy * 9);
        const alpha = Math.max(0.08, env * (0.24 + smoothEnergy * 0.65));
        ctx.beginPath();
        ctx.arc(px, py, dot.radius * (0.85 + smoothEnergy * 0.55), 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${dot.color}, ${alpha.toFixed(3)})`;
        ctx.fill();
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
      className={`w-full h-24 sm:h-28 pointer-events-none ${className}`}
    />
  );
};
