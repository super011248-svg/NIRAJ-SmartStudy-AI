import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  type AvatarGestureCommand,
  type AvatarGestureType,
  type LoadedGestureAsset,
  preloadGestureAssets,
  renderGesturePoseFrame,
} from './avatarGestureLayer';

export type { AvatarGestureCommand, AvatarGestureType };

export type AvatarReactionMood =
  | 'neutral'
  | 'listening'
  | 'warm_smile'
  | 'attentive_tilt'
  | 'nodding';

export interface UserLookTarget {
  x: number; // -1 (user is/looks left) .. 0 (center) .. +1 (user is/looks right)
  y: number; // -1 (down) .. 0 (eye-level) .. +1 (up)
  active: boolean;
}

export interface AvatarPoseCommand {
  direction: 'left' | 'right' | 'center' | 'up' | 'down' | 'nod' | 'smile';
  until: number;
  seq: number;
}

interface TalkingAvatarCanvasProps {
  imageUrl: string;
  isSpeaking: boolean;
  audioLevel: number; // 0..1 fallback/external playback RMS
  userAudioLevel?: number; // 0..1 user voice activity when listening
  analyserNode?: AnalyserNode | null; // Direct 60fps audio spectrum analyser
  userLookTarget?: UserLookTarget; // User camera face/gaze target for 3D eye-to-eye tracking
  reactionMood?: AvatarReactionMood; // Real human reaction mode
  poseCommand?: AvatarPoseCommand | null; // Explicit voice-driven 3D head turn / gesture
  gestureCommand?: AvatarGestureCommand | null; // Explicit in-frame hand gesture (namaste, wave, salute, etc.)
  autoTalkGestures?: boolean; // Automatically use conversational hand gestures while speaking
  enable3D?: boolean; // Full Three.js 3D sculpted head & neck turns (true in Live Call)
  className?: string;
}

const WORK_SIZE = 512;
const MESH_SEGMENTS = 64;

// Exact concentric framing matching VID_20261218_194036 (preserves full thin inner gold circle centered in dark bezel)
const CROP = {
  scale: 0.90,
  offsetX: 0.038,
  offsetY: 0.004,
};

// Gentle upright balance while keeping inner gold circle dead-concentric
const LEVEL_ROTATE_RAD = -0.022;
const LEVEL_PIVOT_X = 0.488;
const LEVEL_PIVOT_Y = 0.454;

// Exact anatomical landmarks in normalized post-level PNG coordinates (0..1)
const SRC_LANDMARKS = {
  mouthX: 0.520,
  mouthY: 0.453,
  mouthHalfW: 0.062,
  jawHalfW: 0.128,
  chinEndY: 0.610,
  leftEyeX: 0.451,
  leftEyeY: 0.328,
  rightEyeX: 0.594,
  rightEyeY: 0.328,
  eyelidSampleX: 0.450,
  eyelidSampleY: 0.308,
  eyeRx: 0.032,
  eyeRy: 0.014,
  // 3D depth centers (in source PNG normalized space)
  headCenterX: 0.515,
  headCenterY: 0.340,
  noseTipX: 0.525,
  noseTipY: 0.402,
  neckCenterX: 0.513,
  neckStartY: 0.556,
};

function toWorkCoord(nx: number, offset: number): number {
  return ((nx - offset) / CROP.scale) * WORK_SIZE;
}

function toWorkLen(nLen: number): number {
  return (nLen / CROP.scale) * WORK_SIZE;
}

function toCropNorm(nx: number, offset: number): number {
  return (nx - offset) / CROP.scale;
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / Math.max(1e-5, edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function sampleAvgRgb(
  data: Uint8ClampedArray,
  size: number,
  cx: number,
  cy: number,
  radius: number
): [number, number, number] {
  let r = 0;
  let g = 0;
  let b = 0;
  let count = 0;
  const x0 = Math.max(0, Math.floor(cx - radius));
  const x1 = Math.min(size - 1, Math.ceil(cx + radius));
  const y0 = Math.max(0, Math.floor(cy - radius));
  const y1 = Math.min(size - 1, Math.ceil(cy + radius));
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const idx = (y * size + x) * 4;
      r += data[idx];
      g += data[idx + 1];
      b += data[idx + 2];
      count++;
    }
  }
  if (!count) return [160, 101, 64];
  return [Math.round(r / count), Math.round(g / count), Math.round(b / count)];
}

/**
 * Computes anatomical 3D sculpted depth (Z), articulated head/neck rotation weight,
 * and 3D chin-jaw hinge weight for each mesh vertex UV (u, v in [0..1]).
 */
function computeFacial3DWeights(u: number, v: number): {
  zDepth: number;
  headWeight: number;
  jawWeight: number;
} {
  const headU = toCropNorm(SRC_LANDMARKS.headCenterX, CROP.offsetX); // ~0.532
  const headV = toCropNorm(SRC_LANDMARKS.headCenterY, CROP.offsetY); // ~0.314
  const noseU = toCropNorm(SRC_LANDMARKS.noseTipX, CROP.offsetX); // ~0.541
  const noseV = toCropNorm(SRC_LANDMARKS.noseTipY, CROP.offsetY); // ~0.394
  const mouthU = toCropNorm(SRC_LANDMARKS.mouthX, CROP.offsetX); // ~0.532
  const mouthV = toCropNorm(SRC_LANDMARKS.mouthY, CROP.offsetY); // ~0.459
  const leftEyeU = toCropNorm(SRC_LANDMARKS.leftEyeX, CROP.offsetX);
  const leftEyeV = toCropNorm(SRC_LANDMARKS.leftEyeY, CROP.offsetY);
  const rightEyeU = toCropNorm(SRC_LANDMARKS.rightEyeX, CROP.offsetX);
  const rightEyeV = toCropNorm(SRC_LANDMARKS.rightEyeY, CROP.offsetY);

  // Cranium & face ellipsoid
  const duH = (u - headU) / 0.275;
  const dvH = (v - headV) / 0.305;
  const dHeadSq = duH * duH + dvH * dvH;
  const headDome = dHeadSq < 1 ? Math.sqrt(Math.max(0, 1 - dHeadSq)) * 0.21 : 0;

  // Sculpted nasal bridge & tip protruding forward for realistic 3D parallax
  const duN = (u - noseU) / 0.055;
  const dvN = (v - (noseV - 0.03)) / 0.095;
  const noseRidge = Math.exp(-(duN * duN * 1.4 + dvN * dvN)) * 0.085;
  const duTip = (u - noseU) / 0.042;
  const dvTip = (v - noseV) / 0.036;
  const noseTip = Math.exp(-(duTip * duTip + dvTip * dvTip)) * 0.058;

  // Cheekbones / malar fullness
  const duCL = (u - (headU - 0.135)) / 0.095;
  const dvCL = (v - 0.39) / 0.09;
  const duCR = (u - (headU + 0.135)) / 0.095;
  const dvCR = (v - 0.39) / 0.09;
  const cheeks =
    (Math.exp(-(duCL * duCL + dvCL * dvCL)) + Math.exp(-(duCR * duCR + dvCR * dvCR))) * 0.042;

  // Subtle orbital eye socket concavity so eyes sit naturally inside the skull
  const dEyeL = Math.hypot((u - leftEyeU) / 0.055, (v - leftEyeV) / 0.032);
  const dEyeR = Math.hypot((u - rightEyeU) / 0.055, (v - rightEyeV) / 0.032);
  const eyeSocket =
    (Math.exp(-dEyeL * dEyeL * 1.8) + Math.exp(-dEyeR * dEyeR * 1.8)) * -0.022;

  // Lip & Chin 3D protrusion
  const duM = (u - mouthU) / 0.08;
  const dvM = (v - (mouthV + 0.01)) / 0.055;
  const lipMound = Math.exp(-(duM * duM + dvM * dvM)) * 0.038;
  const duChin = (u - mouthU) / 0.09;
  const dvChin = (v - 0.56) / 0.065;
  const chinBump = Math.exp(-(duChin * duChin + dvChin * dvChin)) * 0.042;

  const neckU = toCropNorm(SRC_LANDMARKS.neckCenterX, CROP.offsetX);
  const duNeck = (u - neckU) / 0.19;
  const neckDepth =
    v > 0.48 && v < 0.88 && Math.abs(duNeck) < 1
      ? Math.sqrt(Math.max(0, 1 - duNeck * duNeck)) *
        0.11 *
        smoothstep(0.48, 0.58, v) *
        (1 - smoothstep(0.76, 0.94, v))
      : 0;

  const duTorso = (u - 0.50) / 0.54;
  const torsoDepth =
    v > 0.68 && Math.abs(duTorso) < 1
      ? Math.sqrt(Math.max(0, 1 - duTorso * duTorso)) *
        0.11 *
        smoothstep(0.68, 0.82, v)
      : 0;

  // Anchor inner gold ring (r ~ 0.450) & outer edge so head/neck turn naturally INSIDE the steady circular frame
  const distFromRingCenter = Math.hypot(u - 0.5, v - 0.5);
  const insideGoldRing = 1 - smoothstep(0.355, 0.432, distFromRingCenter);
  const edgeSafety =
    smoothstep(0.01, 0.10, u) *
    (1 - smoothstep(0.90, 0.99, u)) *
    smoothstep(0.01, 0.08, v) *
    insideGoldRing;

  const zDepth =
    Math.max(0, headDome + noseRidge + noseTip + cheeks + eyeSocket + lipMound + chinBump + neckDepth + torsoDepth) *
    edgeSafety;

  // Head turns strongly (1.0) -> twists naturally through neck -> inner shoulders sway subtly -> gold circle stays fixed
  const inHeadMask = 1 - smoothstep(0.72, 1.05, Math.sqrt(dHeadSq));
  const neckBlend =
    (1 - smoothstep(0.54, 0.80, v)) * (1 - smoothstep(0.18, 0.36, Math.abs(u - neckU)));
  const torsoSubtleTurn = smoothstep(0.66, 0.90, v) * 0.12;
  const headWeight = clamp(
    Math.max(inHeadMask, neckBlend * 0.85, torsoSubtleTurn) * edgeSafety,
    0,
    1
  );

  // Lower jaw 3D hinge weight (moves chin vertices smoothly down & slightly back during speech)
  const duJ = (u - mouthU) / 0.15;
  const dvJ = (v - (mouthV + 0.075)) / 0.09;
  const dJSq = duJ * duJ + dvJ * dvJ;
  const jawWeight =
    v > mouthV && dJSq < 1
      ? Math.pow(1 - dJSq, 1.4) * smoothstep(mouthV, mouthV + 0.04, v) * edgeSafety
      : 0;

  return { zDepth, headWeight, jawWeight };
}

/**
 * 3D Sculpted Talking Human Avatar Canvas (Three.js WebGL + 60fps Audio Formant Lip-Sync).
 * - True 3D facial depth mesh (nose parallax, cheekbones, brow, chin jaw-hinge, poised torso)
 * - Real-time user face/eye tracking: turns head on neck + glides real iris pixels for eye-to-eye contact
 * - Real-time F1/F2 vocal spectrum lip-sync (both upper & lower lips + teeth + silence-gated pauses)
 * - Organic human reactions (warm smile, attentive tilt, friendly nods) + graceful 2D fallback
 */
export const TalkingAvatarCanvas: React.FC<TalkingAvatarCanvasProps> = ({
  imageUrl,
  isSpeaking,
  audioLevel,
  userAudioLevel = 0,
  analyserNode = null,
  userLookTarget,
  reactionMood = 'neutral',
  poseCommand = null,
  gestureCommand = null,
  autoTalkGestures,
  enable3D = true,
  className = '',
}) => {
  const glHostRef = useRef<HTMLDivElement | null>(null);
  const displayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const gestureOverlayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const gestureAssetsRef = useRef<Partial<Record<Exclude<AvatarGestureType, 'none'>, LoadedGestureAsset>>>({});
  const basePixelsRef = useRef<Uint8ClampedArray | null>(null);
  const workCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const workImageDataRef = useRef<ImageData | null>(null);
  const eyelidRgbRef = useRef<[number, number, number]>([160, 101, 64]);

  const [loadFailed, setLoadFailed] = useState(false);
  const [imageReady, setImageReady] = useState(false);
  const [webglReady, setWebglReady] = useState(false);

  const effectiveAutoTalk = autoTalkGestures ?? enable3D;

  const stateRef = useRef({
    isSpeaking,
    audioLevel,
    userAudioLevel,
    analyserNode,
    userLookTarget,
    reactionMood,
    poseCommand,
    gestureCommand,
    autoTalkGestures: effectiveAutoTalk,
  });
  stateRef.current = {
    isSpeaking,
    audioLevel,
    userAudioLevel,
    analyserNode,
    userLookTarget,
    reactionMood,
    poseCommand,
    gestureCommand,
    autoTalkGestures: effectiveAutoTalk,
  };

  // Preload photorealistic matching hand-gesture portraits for live call
  useEffect(() => {
    if (!enable3D) return;
    const loader = preloadGestureAssets((gestureKey, asset) => {
      gestureAssetsRef.current[gestureKey] = asset;
    });
    return () => {
      loader.dispose();
      gestureAssetsRef.current = {};
    };
  }, [enable3D]);

  // Load & prepare crisp cropped base pixel buffer
  useEffect(() => {
    let cancelled = false;
    setLoadFailed(false);
    setImageReady(false);

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.referrerPolicy = 'no-referrer';
    img.onload = () => {
      if (cancelled) return;
      const srcW = img.naturalWidth || 512;
      const srcH = img.naturalHeight || 512;

      // Step 1: Level the portrait upright (-2.1 deg) on an intermediate canvas so eyes & shoulders are straight ahead
      const levelCanvas = document.createElement('canvas');
      levelCanvas.width = srcW;
      levelCanvas.height = srcH;
      const lCtx = levelCanvas.getContext('2d');
      if (lCtx) {
        lCtx.fillStyle = '#000000';
        lCtx.fillRect(0, 0, srcW, srcH);
        lCtx.save();
        lCtx.translate(srcW * LEVEL_PIVOT_X, srcH * LEVEL_PIVOT_Y);
        lCtx.rotate(LEVEL_ROTATE_RAD);
        lCtx.translate(-srcW * LEVEL_PIVOT_X, -srcH * LEVEL_PIVOT_Y);
        lCtx.drawImage(img, 0, 0, srcW, srcH);
        lCtx.restore();
      }

      const work = document.createElement('canvas');
      work.width = WORK_SIZE;
      work.height = WORK_SIZE;
      const wCtx = work.getContext('2d', { willReadFrequently: true });
      if (!wCtx) return;

      const sSide = Math.min(srcW, srcH) * CROP.scale;
      const sx0 = srcW * CROP.offsetX;
      const sy0 = srcH * CROP.offsetY;
      wCtx.fillStyle = '#000000';
      wCtx.fillRect(0, 0, WORK_SIZE, WORK_SIZE);
      wCtx.imageSmoothingEnabled = true;
      wCtx.imageSmoothingQuality = 'high';
      wCtx.drawImage(lCtx ? levelCanvas : img, sx0, sy0, sSide, sSide, 0, 0, WORK_SIZE, WORK_SIZE);

      try {
        const imgData = wCtx.getImageData(0, 0, WORK_SIZE, WORK_SIZE);
        const srcCopy = new Uint8ClampedArray(imgData.data);
        const dstData = imgData.data;

        // Subtle HD edge-aware unsharp mask so eyes, eyebrows, hair strands & collar stay crisp
        const amount = 0.30;
        for (let y = 1; y < WORK_SIZE - 1; y++) {
          for (let x = 1; x < WORK_SIZE - 1; x++) {
            const idx = (y * WORK_SIZE + x) * 4;
            const up = ((y - 1) * WORK_SIZE + x) * 4;
            const dn = ((y + 1) * WORK_SIZE + x) * 4;
            const lt = (y * WORK_SIZE + (x - 1)) * 4;
            const rt = (y * WORK_SIZE + (x + 1)) * 4;
            for (let c = 0; c < 3; c++) {
              const center = srcCopy[idx + c];
              const blur =
                (srcCopy[up + c] + srcCopy[dn + c] + srcCopy[lt + c] + srcCopy[rt + c]) * 0.25;
              const diff = center - blur;
              // Threshold flat noise (< 3) while sharpening genuine facial & hair detail
              const sharp = Math.abs(diff) > 3 ? center + diff * amount : center;
              dstData[idx + c] = sharp < 0 ? 0 : sharp > 255 ? 255 : Math.round(sharp);
            }
          }
        }
        wCtx.putImageData(imgData, 0, 0);

        basePixelsRef.current = new Uint8ClampedArray(imgData.data);
        workImageDataRef.current = wCtx.createImageData(WORK_SIZE, WORK_SIZE);
        workImageDataRef.current.data.set(imgData.data);

        const ex = toWorkCoord(SRC_LANDMARKS.eyelidSampleX, CROP.offsetX);
        const ey = toWorkCoord(SRC_LANDMARKS.eyelidSampleY, CROP.offsetY);
        eyelidRgbRef.current = sampleAvgRgb(imgData.data, WORK_SIZE, ex, ey, 2);
      } catch {
        basePixelsRef.current = null;
      }

      workCanvasRef.current = work;
      setImageReady(true);
    };
    img.onerror = () => {
      if (!cancelled) setLoadFailed(true);
    };
    img.src = imageUrl;

    return () => {
      cancelled = true;
    };
  }, [imageUrl]);

  useEffect(() => {
    if (!imageReady || loadFailed) return;
    const container = glHostRef.current;
    const fallbackCanvas = displayCanvasRef.current;
    const workCanvas = workCanvasRef.current;
    if (!container || !workCanvas) return;
    const wCtx = workCanvas.getContext('2d');
    if (!wCtx) return;

    // --- Setup Three.js 3D Sculpted Mesh Renderer (with transparent 2D fallback) ---
    let renderer: THREE.WebGLRenderer | null = null;
    let scene: THREE.Scene | null = null;
    let camera: THREE.PerspectiveCamera | null = null;
    let geometry: THREE.PlaneGeometry | null = null;
    let material: THREE.ShaderMaterial | null = null;
    let bgGeometry: THREE.PlaneGeometry | null = null;
    let bgMaterial: THREE.ShaderMaterial | null = null;
    let bgMesh: THREE.Mesh | null = null;
    let texture: THREE.CanvasTexture | null = null;
    let headMesh: THREE.Mesh | null = null;

    // Precomputed per-vertex arrays for blazing-fast <0.25ms 3D deformation
    let basePos: Float32Array | null = null;
    let vertHeadWeight: Float32Array | null = null;
    let vertJawWeight: Float32Array | null = null;
    let uvCoords: Float32Array | null = null;
    let vertCount = 0;

    if (enable3D) {
      try {
        renderer = new THREE.WebGLRenderer({
          alpha: true,
          antialias: true,
          powerPreference: 'high-performance',
        });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.setClearColor(0x000000, 0);
        renderer.domElement.style.width = '100%';
        renderer.domElement.style.height = '100%';
        renderer.domElement.style.display = 'block';
        renderer.domElement.setAttribute('aria-label', 'NIRAJ AI 3D Live Talking Human Avatar');

        container.innerHTML = '';
        container.appendChild(renderer.domElement);
        setWebglReady(true);

        scene = new THREE.Scene();
        camera = new THREE.PerspectiveCamera(28, 1, 0.1, 20);
        camera.position.set(0, 0, 4.18);

        // 1. Separate 3D Lit Studio Room Backdrop (moves subtly behind NIRAJ AI inside the dark bezel)
        bgGeometry = new THREE.PlaneGeometry(3.2, 3.2, 1, 1);
        bgMaterial = new THREE.ShaderMaterial({
          uniforms: {
            uParallax: { value: new THREE.Vector2(0, 0) },
            uSpeakGlow: { value: 0.0 },
          },
          depthWrite: false,
          vertexShader: `
            varying vec2 vBgUv;
            void main() {
              vBgUv = uv;
              gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
          `,
          fragmentShader: `
            uniform vec2 uParallax;
            uniform float uSpeakGlow;
            varying vec2 vBgUv;
            void main() {
              vec2 p = vBgUv + uParallax;
              // Pure deep obsidian studio backdrop matching VID_20261218_194036
              vec3 roomOuter = vec3(0.0, 0.0, 0.0);
              vec3 roomWarm = vec3(0.036, 0.028, 0.020);
              float dCenter = length((p - vec2(0.5, 0.50)) * vec2(1.0, 1.05));
              float halo = smoothstep(0.44, 0.05, dCenter);
              vec3 col = mix(roomOuter, roomWarm, halo * (0.30 + uSpeakGlow * 0.12));
              gl_FragColor = vec4(col, 1.0);
            }
          `,
        });
        bgMesh = new THREE.Mesh(bgGeometry, bgMaterial);
        bgMesh.position.set(0, 0, -0.55);
        scene.add(bgMesh);

        // 2. Sculpted Foreground Person Mesh (fits completely inside camera frustum with symmetric bezel margin)
        geometry = new THREE.PlaneGeometry(1.98, 1.98, MESH_SEGMENTS, MESH_SEGMENTS);
        const posAttr = geometry.attributes.position as THREE.BufferAttribute;
        const uvAttr = geometry.attributes.uv as THREE.BufferAttribute;
        vertCount = posAttr.count;

        basePos = new Float32Array(vertCount * 3);
        vertHeadWeight = new Float32Array(vertCount);
        vertJawWeight = new Float32Array(vertCount);
        uvCoords = new Float32Array(vertCount * 2);

        for (let i = 0; i < vertCount; i++) {
          const x = posAttr.getX(i);
          const y = posAttr.getY(i);
          const u = uvAttr.getX(i);
          const vImg = 1 - uvAttr.getY(i);

          const { zDepth, headWeight, jawWeight } = computeFacial3DWeights(u, vImg);
          posAttr.setZ(i, zDepth);

          basePos[i * 3] = x;
          basePos[i * 3 + 1] = y;
          basePos[i * 3 + 2] = zDepth;
          vertHeadWeight[i] = headWeight;
          vertJawWeight[i] = jawWeight;
          uvCoords[i * 2] = u;
          uvCoords[i * 2 + 1] = uvAttr.getY(i);
        }
        geometry.computeVertexNormals();

        // Keep raw sRGB sampling (do NOT set SRGBColorSpace without <colorspace_fragment>, which caused double-darkening!)
        texture = new THREE.CanvasTexture(workCanvas);
        texture.minFilter = THREE.LinearFilter;
        texture.magFilter = THREE.LinearFilter;
        texture.generateMipmaps = false;

        // Clean, hair-safe bright studio shader (ZERO jagged luma holes in hair, ZERO gold circle ring arcs!)
        material = new THREE.ShaderMaterial({
          transparent: true,
          uniforms: {
            uMap: { value: texture },
            uKeyDir: { value: new THREE.Vector3(0.22, 0.30, 0.93).normalize() },
            uRimColor: { value: new THREE.Vector3(1.0, 0.92, 0.76) },
            uSpeakGlow: { value: 0.0 },
          },
          vertexShader: `
            varying vec2 vUv;
            varying vec3 vNormalView;
            varying vec3 vViewPos;
            void main() {
              vUv = uv;
              vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
              vViewPos = -mvPos.xyz;
              vNormalView = normalize(normalMatrix * normal);
              gl_Position = projectionMatrix * mvPos;
            }
          `,
          fragmentShader: `
            uniform sampler2D uMap;
            uniform vec3 uKeyDir;
            uniform vec3 uRimColor;
            uniform float uSpeakGlow;
            varying vec2 vUv;
            varying vec3 vNormalView;
            varying vec3 vViewPos;
            void main() {
              vec4 texel = texture2D(uMap, vUv);
              vec3 n = normalize(vNormalView);
              vec3 v = normalize(vViewPos);

              // Preserve full concentric thin inner gold ring + natural balanced skin tone matching VID_20261218_194036
              float luma = dot(texel.rgb, vec3(0.299, 0.587, 0.114));
              float ndotl = clamp(dot(n, uKeyDir), 0.0, 1.0);
              float contourShade = 0.97 + 0.06 * ndotl;
              vec3 col = texel.rgb * contourShade;
              // Very subtle natural depth fill (keeps skin faithful without orange cast or dark hair clipping)
              float skinMid = smoothstep(0.18, 0.44, luma) * (1.0 - smoothstep(0.56, 0.88, luma));
              col += vec3(0.015, 0.012, 0.010) * skinMid;
              col = clamp(col, 0.0, 1.0);

              float fresnel = pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 3.2);
              vec3 rim = uRimColor * fresnel * (0.04 + uSpeakGlow * 0.04);

              // Smooth blend at outer perimeter into the pure black bezel
              float distCenter = length(vUv - vec2(0.5, 0.5));
              float edgeAlpha = 1.0 - smoothstep(0.470, 0.495, distCenter);
              gl_FragColor = vec4(clamp(col + rim, 0.0, 1.0), texel.a * edgeAlpha);
            }
          `,
        });

        headMesh = new THREE.Mesh(geometry, material);
        scene.add(headMesh);
      } catch {
        renderer?.dispose();
        renderer = null;
        setWebglReady(false);
      }
    } else {
      setWebglReady(false);
    }

    // --- Anatomical Landmarks in WORK_SIZE pixels ---
    const mouthCx = toWorkCoord(SRC_LANDMARKS.mouthX, CROP.offsetX);
    const mouthCy = toWorkCoord(SRC_LANDMARKS.mouthY, CROP.offsetY);
    const mouthHalfW = toWorkLen(SRC_LANDMARKS.mouthHalfW);
    const jawHalfW = toWorkLen(SRC_LANDMARKS.jawHalfW);
    const chinEndY = toWorkCoord(SRC_LANDMARKS.chinEndY, CROP.offsetY);

    const leftEyeX = toWorkCoord(SRC_LANDMARKS.leftEyeX, CROP.offsetX);
    const leftEyeY = toWorkCoord(SRC_LANDMARKS.leftEyeY, CROP.offsetY);
    const rightEyeX = toWorkCoord(SRC_LANDMARKS.rightEyeX, CROP.offsetX);
    const rightEyeY = toWorkCoord(SRC_LANDMARKS.rightEyeY, CROP.offsetY);
    const eyeRx = toWorkLen(SRC_LANDMARKS.eyeRx);
    const eyeRy = toWorkLen(SRC_LANDMARKS.eyeRy);

    // Compact warp bounding boxes
    const upperAnchorSpan = 10;
    const bx0 = Math.max(0, Math.floor(mouthCx - jawHalfW - 4));
    const bx1 = Math.min(WORK_SIZE - 1, Math.ceil(mouthCx + jawHalfW + 4));
    const by0 = Math.max(0, Math.floor(mouthCy - upperAnchorSpan - 2));
    const by1 = Math.min(WORK_SIZE - 1, Math.ceil(chinEndY + 2));

    const browY0 = Math.max(0, Math.floor(Math.min(leftEyeY, rightEyeY) - 20));
    const browY1 = Math.max(0, Math.floor(Math.min(leftEyeY, rightEyeY) - 6));
    const browX0 = Math.max(0, Math.floor(leftEyeX - eyeRx - 8));
    const browX1 = Math.min(WORK_SIZE - 1, Math.ceil(rightEyeX + eyeRx + 8));

    // Gaze warp eye socket bounding boxes
    const eyeHalfWarpW = Math.ceil(eyeRx * 1.45);
    const eyeHalfWarpH = Math.ceil(eyeRy * 1.65);

    let rafId = 0;
    let smoothOpen = 0;
    let smoothSpread = 0;
    let smoothBrow = 0;
    let smoothSmile = 0;
    let slowRms = 0;

    // 3D Head & Eye-to-Eye Gaze spring states
    let smoothYaw = 0;
    let smoothPitch = 0;
    let smoothRoll = 0;
    let smoothGazeX = 0;
    let smoothGazeY = 0;
    let nodImpulse = 0;
    let wasUserSpeaking = false;
    let prevMood: AvatarReactionMood = 'neutral';

    // Natural human blink cycle
    let smoothBlink = 0;
    let nextBlinkAt = performance.now() + 2500;
    let blinkStartAt = -1;
    const BLINK_DURATION_MS = 148;

    let timeBuf: Uint8Array<ArrayBuffer> | null = null;
    let freqBuf: Uint8Array<ArrayBuffer> | null = null;

    const headPivotY = (1 - toCropNorm(SRC_LANDMARKS.headCenterY, CROP.offsetY) - 0.5) * 1.98;
    const headPivotZ = 0.08;
    const rendererSizeVec = new THREE.Vector2();

    let lastPoseSeq = 0;
    let lastGestureSeq = 0;

    // Conversational talking hand gesture choreographer (matches user video cadence)
    const TALK_GESTURE_CYCLE: Array<{ gesture: AvatarGestureType; durationMs: number }> = [
      { gesture: 'explain_one', durationMs: 2600 },
      { gesture: 'explain_both', durationMs: 2400 },
      { gesture: 'smile', durationMs: 1850 },
      { gesture: 'explain_one', durationMs: 2500 },
      { gesture: 'none', durationMs: 1950 },
    ];
    let talkCycleIdx = 0;
    let talkCycleUntil = 0;
    let wasAiSpeakingForGestures = false;

    // Smooth cross-fade state for active & outgoing hand gesture poses
    let currentGesture: AvatarGestureType = 'none';
    let previousGesture: AvatarGestureType = 'none';
    let gestureFade = 0; // 0 = previous, 1 = current

    const gestureScratchA = document.createElement('canvas');
    gestureScratchA.width = 512;
    gestureScratchA.height = 512;
    const gestureScratchDataA = gestureScratchA.getContext('2d')?.createImageData(512, 512) ?? null;

    const gestureScratchB = document.createElement('canvas');
    gestureScratchB.width = 512;
    gestureScratchB.height = 512;
    const gestureScratchDataB = gestureScratchB.getContext('2d')?.createImageData(512, 512) ?? null;

    const renderFrame = (now: number) => {
      const {
        isSpeaking: speaking,
        audioLevel: rawLevel,
        userAudioLevel: userLevel,
        analyserNode: analyser,
        userLookTarget: lookTarget,
        reactionMood: curMood,
        poseCommand: activePoseCmd,
        gestureCommand: activeGestureCmd,
        autoTalkGestures: allowAutoTalk,
      } = stateRef.current;

      const t = now * 0.001;

      if (activePoseCmd && activePoseCmd.seq !== lastPoseSeq) {
        lastPoseSeq = activePoseCmd.seq;
        if (activePoseCmd.direction === 'nod') {
          nodImpulse = 1.25;
        }
      }

      if (activeGestureCmd && activeGestureCmd.seq !== lastGestureSeq) {
        lastGestureSeq = activeGestureCmd.seq;
        nodImpulse = Math.max(nodImpulse, activeGestureCmd.gesture === 'namaste' ? 1.15 : 0.8);
      }

      // Trigger subtle empathetic nod when user pauses after speaking or reactionMood shifts to friendly smile/nod
      const userNowSpeaking = userLevel > 0.14;
      if (wasUserSpeaking && !userNowSpeaking) {
        nodImpulse = 0.85;
      }
      wasUserSpeaking = userNowSpeaking;
      if (curMood !== prevMood) {
        if (curMood === 'warm_smile' || curMood === 'nodding') {
          nodImpulse = 1.0;
        }
        prevMood = curMood;
      }
      nodImpulse *= 0.92;

      // --- 1. 60fps Audio Spectrum Formant Extraction ---
      let targetOpen = 0;
      let targetSpread = 0;
      let targetBrow = 0;

      if (analyser) {
        if (!timeBuf || timeBuf.length !== analyser.fftSize) {
          timeBuf = new Uint8Array(new ArrayBuffer(analyser.fftSize));
        }
        if (!freqBuf || freqBuf.length !== analyser.frequencyBinCount) {
          freqBuf = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));
        }
        analyser.getByteTimeDomainData(timeBuf);
        analyser.getByteFrequencyData(freqBuf);

        let sumSq = 0;
        for (let i = 0; i < timeBuf.length; i++) {
          const v = (timeBuf[i] - 128) / 128;
          sumSq += v * v;
        }
        const rms = Math.sqrt(sumSq / timeBuf.length);

        const nyquist = (analyser.context?.sampleRate || 48000) * 0.5;
        const binHz = nyquist / freqBuf.length;
        const bLow0 = Math.max(1, Math.floor(220 / binHz));
        const bLow1 = Math.min(freqBuf.length - 1, Math.ceil(1050 / binHz));
        const bHigh0 = Math.min(freqBuf.length - 1, Math.floor(1350 / binHz));
        const bHigh1 = Math.min(freqBuf.length - 1, Math.ceil(4500 / binHz));

        let lowSum = 0;
        for (let i = bLow0; i <= bLow1; i++) lowSum += freqBuf[i];
        const f1Energy = lowSum / Math.max(1, bLow1 - bLow0 + 1) / 255;

        let highSum = 0;
        for (let i = bHigh0; i <= bHigh1; i++) highSum += freqBuf[i];
        const f2Energy = highSum / Math.max(1, bHigh1 - bHigh0 + 1) / 255;

        slowRms += (rms - slowRms) * 0.08;
        const onset = Math.max(0, rms - slowRms);

        // Balanced natural human speech dynamics + vocal stress micro-nods (matches VID_20261218_194036)
        if (rms > 0.008 || (speaking && f1Energy > 0.06)) {
          const loudness = clamp(rms * 5.8 + onset * 3.0, 0, 1);
          const vowelRatio = clamp(f1Energy * 1.45, 0.22, 1);
          const rawOpen = Math.max(loudness * (0.42 + 0.58 * vowelRatio), f1Energy * 0.90);
          targetOpen = clamp(speaking ? Math.max(0.08, rawOpen) : rawOpen, 0.02, 0.95);
          targetSpread = clamp((f2Energy * 1.38 - f1Energy * 0.65) * 1.28, -0.55, 0.78);
          targetBrow = clamp((loudness - 0.22) * 0.95, 0, 0.85);
          if (speaking && onset > 0.055) {
            nodImpulse = Math.max(nodImpulse, clamp(onset * 3.2, 0, 0.55));
          }
        }
      } else if (speaking) {
        const phrasePause = Math.sin(t * 2.1 + Math.sin(t * 0.85)) > -0.58 ? 1 : 0.06;
        const cadence =
          (0.48 + 0.26 * Math.sin(t * 9.4) + 0.16 * Math.cos(t * 15.1 + 1.2)) * phrasePause;
        const env = rawLevel > 0.03 ? clamp(rawLevel * 1.20, 0.30, 0.90) : 0.62;
        targetOpen = clamp(env * cadence, 0, 0.90);
        targetSpread = Math.sin(t * 4.3) * 0.38 * phrasePause;
        targetBrow = clamp(targetOpen * 0.55, 0, 0.65);
      }

      const poseValid = Boolean(activePoseCmd && Date.now() < activePoseCmd.until);
      const poseDir = poseValid ? activePoseCmd!.direction : null;

      const targetSmile =
        poseDir === 'smile'
          ? 0.96
          : curMood === 'warm_smile'
            ? 0.94
            : userNowSpeaking
              ? 0.68
              : speaking
                ? 0.64
                : 0.54;

      const openRate = targetOpen > smoothOpen ? 0.58 : 0.45;
      smoothOpen += (targetOpen - smoothOpen) * openRate;
      smoothSpread += (targetSpread - smoothSpread) * 0.30;
      smoothBrow += (targetBrow - smoothBrow) * 0.18;
      smoothSmile += (targetSmile - smoothSmile) * 0.09;

      // --- 2. 3D Head-Pose & Expressive Body Language (matches VID_20261218_194036) ---
      const organicYaw = speaking
        ? Math.sin(t * 1.50) * 0.092 + Math.cos(t * 0.78) * 0.038
        : Math.sin(t * 0.8) * 0.028;
      const organicPitch = speaking
        ? Math.sin(t * 2.30) * 0.044 + smoothOpen * 0.056
        : Math.sin(t * 1.05) * 0.018;
      const organicRoll =
        curMood === 'attentive_tilt'
          ? 0.072
          : speaking
            ? Math.sin(t * 1.12) * 0.040
            : userNowSpeaking
              ? 0.030
              : Math.sin(t * 0.75) * 0.014;

      const nodPitch = Math.sin(nodImpulse * Math.PI * 1.8) * nodImpulse * 0.11;

      let camYaw = 0;
      let camPitch = 0;
      let eyeTargetX = 0;
      let eyeTargetY = 0;

      if (poseDir === 'right') {
        camYaw = 0.42; // Crisp ~24 deg 3D head turn right
        camPitch = -0.02;
        eyeTargetX = 0.82;
      } else if (poseDir === 'left') {
        camYaw = -0.42; // Crisp ~24 deg 3D head turn left
        camPitch = -0.02;
        eyeTargetX = -0.82;
      } else if (poseDir === 'up') {
        camPitch = -0.20;
        eyeTargetY = 0.78;
      } else if (poseDir === 'down') {
        camPitch = 0.18;
        eyeTargetY = -0.78;
      } else if (poseDir === 'center') {
        camYaw = 0;
        camPitch = 0;
        eyeTargetX = 0;
        eyeTargetY = 0;
      } else if (lookTarget?.active) {
        // Turn head & eyes toward the user's position on Video Call to maintain natural eye-to-eye contact!
        const lx = clamp(lookTarget.x, -1, 1);
        const ly = clamp(lookTarget.y, -1, 1);
        camYaw = lx * 0.24; // up to ~14 deg smooth head turn on neck
        camPitch = -ly * 0.14; // up to ~8 deg pitch tracking
        eyeTargetX = lx;
        eyeTargetY = -ly;
      } else if (speaking) {
        // Subtle natural conversational eye life while keeping direct eye contact
        eyeTargetX = Math.sin(t * 0.9) * 0.18;
        eyeTargetY = Math.cos(t * 1.2) * 0.10;
      }

      const targetYaw = camYaw + (poseDir ? organicYaw * 0.35 : organicYaw);
      const targetPitch = camPitch + organicPitch + nodPitch;
      const targetRoll = organicRoll + camYaw * 0.10;

      smoothYaw += (targetYaw - smoothYaw) * (poseDir ? 0.12 : 0.09);
      smoothPitch += (targetPitch - smoothPitch) * 0.10;
      smoothRoll += (targetRoll - smoothRoll) * 0.08;
      smoothGazeX += (eyeTargetX - smoothGazeX) * 0.16;
      smoothGazeY += (eyeTargetY - smoothGazeY) * 0.16;

      // --- 3. Natural Blink Cycle ---
      if (now >= nextBlinkAt && blinkStartAt < 0) {
        blinkStartAt = now;
        nextBlinkAt = now + 3200 + Math.random() * 2800;
      }
      if (blinkStartAt >= 0) {
        const elapsed = now - blinkStartAt;
        if (elapsed >= BLINK_DURATION_MS) {
          blinkStartAt = -1;
          smoothBlink = 0;
        } else {
          const u = elapsed / BLINK_DURATION_MS;
          smoothBlink = Math.pow(Math.sin(u * Math.PI), 0.78);
        }
      }

      // --- 4. Update 2D Facial Expression & Lip-Sync Texture Pixels ---
      const base = basePixelsRef.current;
      const workImg = workImageDataRef.current;
      const maxJawDrop = WORK_SIZE * 0.035;
      const jawDrop = smoothOpen * maxJawDrop;
      const browLiftPx = smoothBrow * 1.8 + (curMood === 'warm_smile' ? 0.85 : 0);

      if (base && workImg) {
        const dst = workImg.data;

        // Restore untouched original pixels in eye sockets, brows, and mouth/jaw
        for (const eye of [
          { ex: leftEyeX, ey: leftEyeY },
          { ex: rightEyeX, ey: rightEyeY },
        ]) {
          const ex0 = Math.max(0, Math.floor(eye.ex - eyeHalfWarpW));
          const ex1 = Math.min(WORK_SIZE - 1, Math.ceil(eye.ex + eyeHalfWarpW));
          const ey0 = Math.max(0, Math.floor(eye.ey - eyeHalfWarpH));
          const ey1 = Math.min(WORK_SIZE - 1, Math.ceil(eye.ey + eyeHalfWarpH));
          for (let y = ey0; y <= ey1; y++) {
            const rowStart = (y * WORK_SIZE + ex0) * 4;
            const rowEnd = (y * WORK_SIZE + ex1 + 1) * 4;
            dst.set(base.subarray(rowStart, rowEnd), rowStart);
          }
        }
        for (let y = browY0; y <= browY1; y++) {
          const rowStart = (y * WORK_SIZE + browX0) * 4;
          const rowEnd = (y * WORK_SIZE + browX1 + 1) * 4;
          dst.set(base.subarray(rowStart, rowEnd), rowStart);
        }
        for (let y = by0; y <= by1; y++) {
          const rowStart = (y * WORK_SIZE + bx0) * 4;
          const rowEnd = (y * WORK_SIZE + bx1 + 1) * 4;
          dst.set(base.subarray(rowStart, rowEnd), rowStart);
        }

        // Real-Pixel Iris Eye-to-Eye Gaze Shift (preserves authentic human eye & catchlight!)
        if (Math.abs(smoothGazeX) > 0.03 || Math.abs(smoothGazeY) > 0.03) {
          const gxPx = clamp(smoothGazeX * 1.75, -1.8, 1.8);
          const gyPx = clamp(smoothGazeY * 0.85, -0.9, 0.9);
          for (const eye of [
            { ex: leftEyeX, ey: leftEyeY },
            { ex: rightEyeX, ey: rightEyeY },
          ]) {
            const ex0 = Math.max(0, Math.floor(eye.ex - eyeHalfWarpW));
            const ex1 = Math.min(WORK_SIZE - 1, Math.ceil(eye.ex + eyeHalfWarpW));
            const ey0 = Math.max(0, Math.floor(eye.ey - eyeHalfWarpH));
            const ey1 = Math.min(WORK_SIZE - 1, Math.ceil(eye.ey + eyeHalfWarpH));
            for (let y = ey0; y <= ey1; y++) {
              const dyE = Math.abs(y - eye.ey) / eyeHalfWarpH;
              if (dyE >= 1) continue;
              const wyE = Math.pow(0.5 * (1 + Math.cos(Math.PI * dyE)), 1.35);
              for (let x = ex0; x <= ex1; x++) {
                const dxE = Math.abs(x - eye.ex) / eyeHalfWarpW;
                if (dxE >= 1) continue;
                const wxE = Math.pow(0.5 * (1 + Math.cos(Math.PI * dxE)), 1.25);
                const wGaze = wxE * wyE;
                const srcX = clamp(x - gxPx * wGaze, 0, WORK_SIZE - 1.001);
                const srcY = clamp(y - gyPx * wGaze, 0, WORK_SIZE - 1.001);
                const sx0 = Math.floor(srcX);
                const sx1 = Math.min(WORK_SIZE - 1, sx0 + 1);
                const fx = srcX - sx0;
                const sy0 = Math.floor(srcY);
                const sy1 = Math.min(WORK_SIZE - 1, sy0 + 1);
                const fy = srcY - sy0;
                const outIdx = (y * WORK_SIZE + x) * 4;
                const i00 = (sy0 * WORK_SIZE + sx0) * 4;
                const i10 = (sy0 * WORK_SIZE + sx1) * 4;
                const i01 = (sy1 * WORK_SIZE + sx0) * 4;
                const i11 = (sy1 * WORK_SIZE + sx1) * 4;
                dst[outIdx] = Math.round(
                  (base[i00] * (1 - fx) + base[i10] * fx) * (1 - fy) +
                    (base[i01] * (1 - fx) + base[i11] * fx) * fy
                );
                dst[outIdx + 1] = Math.round(
                  (base[i00 + 1] * (1 - fx) + base[i10 + 1] * fx) * (1 - fy) +
                    (base[i01 + 1] * (1 - fx) + base[i11 + 1] * fx) * fy
                );
                dst[outIdx + 2] = Math.round(
                  (base[i00 + 2] * (1 - fx) + base[i10 + 2] * fx) * (1 - fy) +
                    (base[i01 + 2] * (1 - fx) + base[i11 + 2] * fx) * fy
                );
              }
            }
          }
        }

        // Expressive Eyebrow Micro-Lift
        if (browLiftPx > 0.12) {
          const browSpan = Math.max(4, browY1 - browY0);
          const browHalfW = Math.max(10, (browX1 - browX0) * 0.5);
          const browCx = (browX0 + browX1) * 0.5;
          for (let x = browX0; x <= browX1; x++) {
            const dxB = Math.abs(x - browCx) / browHalfW;
            if (dxB >= 1) continue;
            const wxB = 0.5 * (1 + Math.cos(Math.PI * dxB));
            for (let y = browY0; y <= browY1; y++) {
              const dyB = Math.abs(y - (browY0 + browSpan * 0.5)) / (browSpan * 0.5);
              if (dyB >= 1) continue;
              const wyB = 0.5 * (1 + Math.cos(Math.PI * dyB));
              const srcY = clamp(y + browLiftPx * wxB * wyB, 0, WORK_SIZE - 1.001);
              const sy0 = Math.floor(srcY);
              const sy1 = Math.min(WORK_SIZE - 1, sy0 + 1);
              const fy = srcY - sy0;
              const outIdx = (y * WORK_SIZE + x) * 4;
              const i0 = (sy0 * WORK_SIZE + x) * 4;
              const i1 = (sy1 * WORK_SIZE + x) * 4;
              dst[outIdx] = Math.round(base[i0] * (1 - fy) + base[i1] * fy);
              dst[outIdx + 1] = Math.round(base[i0 + 1] * (1 - fy) + base[i1 + 1] * fy);
              dst[outIdx + 2] = Math.round(base[i0 + 2] * (1 - fy) + base[i1 + 2] * fy);
            }
          }
        }

        // 2D Natural Human Lip Motion, Shaded Ivory Upper Teeth & Warm Smile (matches VID_20261218_194036)
        const smilePartH = Math.max(0, smoothSmile - 0.52) * 3.8;
        if (jawDrop > 0.18 || smilePartH > 0.22 || Math.abs(smoothSpread) > 0.08 || smoothSmile > 0.48) {
          const chinSpan = Math.max(4, chinEndY - mouthCy);
          const cornerShiftMax = smoothSpread * 1.6 + Math.max(0, smoothSmile - 0.42) * 2.0;
          const activeMouthHalfW = mouthHalfW + cornerShiftMax * 0.50;

          for (let x = bx0; x <= bx1; x++) {
            const dxJaw = Math.abs(x - mouthCx) / jawHalfW;
            if (dxJaw >= 1) continue;
            const wx = Math.pow(0.5 * (1 + Math.cos(Math.PI * dxJaw)), 1.15);

            const dxMouth = Math.abs(x - mouthCx) / Math.max(6, activeMouthHalfW);
            let lipShape = 0;
            let cupidsArch = 1;
            if (dxMouth < 1) {
              // Natural wide elliptical U-curve (avoids sharp pointed V distortion)
              lipShape = Math.pow(Math.max(0, 1 - dxMouth * dxMouth), 0.72);
              cupidsArch = 0.96 + 0.08 * Math.sin(dxMouth * Math.PI);
            }

            // Upper lip stays anchored under mustache; lower jaw carries primary opening
            const liftH = (jawDrop * 0.14 + smilePartH * 0.18) * lipShape * cupidsArch;
            const dropH = (jawDrop * 0.86 + smilePartH * 0.82) * lipShape;
            const openH = liftH + dropH;

            const cornerLift =
              (Math.max(0, smoothSpread) * 0.45 + Math.max(0, smoothSmile - 0.45) * 1.55) *
              clamp(dxMouth, 0, 1.05) *
              wx;
            const topLipY = mouthCy - liftH - cornerLift;
            const botLipY = mouthCy + dropH - cornerLift;
            const warpedChinSpan = Math.max(3, chinEndY - botLipY);

            const signedX = x - mouthCx;
            const xNorm = dxMouth < 1.35 ? clamp(dxMouth / 1.35, 0, 1) : 1;
            const xShiftEnvelope = xNorm < 1 ? Math.sin(xNorm * Math.PI) * wx : 0;
            const shiftX = (signedX >= 0 ? 1 : -1) * cornerShiftMax * xShiftEnvelope;

            for (let y = by0; y <= by1; y++) {
              const outIdx = (y * WORK_SIZE + x) * 4;

              if (y >= topLipY && y <= botLipY && openH > 0.75) {
                const v = (y - topLipY) / Math.max(0.5, botLipY - topLipY);
                const distTop = y - topLipY;
                const distBot = botLipY - y;
                const edgeFeather = clamp(Math.min(distTop, distBot) / 1.35, 0, 1);

                // Deep recessed oral cavity base
                let cavR = 26;
                let cavG = 10;
                let cavB = 12;

                // Subtle upper-lip underside shadow recess (never paints white pixels at topLipY!)
                if (v < 0.22) {
                  const recessAlpha = (1 - smoothstep(0.08, 0.22, v)) * 0.45;
                  cavR = cavR + (64 - cavR) * recessAlpha;
                  cavG = cavG + (28 - cavG) * recessAlpha;
                  cavB = cavB + (28 - cavB) * recessAlpha;
                }

                // Natural soft-shaded ivory upper teeth (recessed behind upper lip shadow, fades at corners)
                if (openH > 1.8 && v >= 0.15 && v <= 0.50 && dxMouth < 0.78) {
                  const topLipShadow = smoothstep(0.15, 0.26, v);
                  const botFade = 1 - smoothstep(0.38, 0.50, v);
                  const cornerShade = 1 - Math.pow(dxMouth / 0.80, 2.0) * 0.38;
                  const toothTexture = 0.94 + 0.06 * Math.cos(dxMouth * 16.0);
                  const teethAlpha =
                    topLipShadow *
                    botFade *
                    clamp((openH - 1.8) / 3.0, 0, 0.88);
                  const tR = 204 * cornerShade * toothTexture;
                  const tG = 192 * cornerShade * toothTexture;
                  const tB = 182 * cornerShade * toothTexture;
                  cavR = cavR + (tR - cavR) * teethAlpha;
                  cavG = cavG + (tG - cavG) * teethAlpha;
                  cavB = cavB + (tB - cavB) * teethAlpha;
                } else if (openH > 4.0 && v >= 0.58 && dxMouth < 0.62) {
                  // Subtle natural tongue inside open mouth
                  const tongueShade = 1 - dxMouth * 0.48;
                  const tongueAlpha =
                    smoothstep(0.56, 0.84, v) *
                    clamp((openH - 4.0) / 4.5, 0, 0.54) *
                    tongueShade;
                  cavR = cavR + (142 - cavR) * tongueAlpha;
                  cavG = cavG + (66 - cavG) * tongueAlpha;
                  cavB = cavB + (68 - cavB) * tongueAlpha;
                }

                // Sample true upper or lower lip pixel with soft inner border shading
                const lipSampleY =
                  distTop <= distBot
                    ? Math.max(0, mouthCy - 2.2)
                    : Math.min(WORK_SIZE - 1.001, mouthCy + 3.0);
                const srcLipX = clamp(x - shiftX * 0.5, 0, WORK_SIZE - 1.001);
                const sx0 = Math.floor(srcLipX);
                const sx1 = Math.min(WORK_SIZE - 1, sx0 + 1);
                const fx = srcLipX - sx0;
                const sy0 = Math.floor(lipSampleY);
                const sy1 = Math.min(WORK_SIZE - 1, sy0 + 1);
                const fy = lipSampleY - sy0;

                const i00 = (sy0 * WORK_SIZE + sx0) * 4;
                const i10 = (sy0 * WORK_SIZE + sx1) * 4;
                const i01 = (sy1 * WORK_SIZE + sx0) * 4;
                const i11 = (sy1 * WORK_SIZE + sx1) * 4;

                const lipR =
                  ((base[i00] * (1 - fx) + base[i10] * fx) * (1 - fy) +
                    (base[i01] * (1 - fx) + base[i11] * fx) * fy) * 0.86;
                const lipG =
                  ((base[i00 + 1] * (1 - fx) + base[i10 + 1] * fx) * (1 - fy) +
                    (base[i01 + 1] * (1 - fx) + base[i11 + 1] * fx) * fy) * 0.86;
                const lipB =
                  ((base[i00 + 2] * (1 - fx) + base[i10 + 2] * fx) * (1 - fy) +
                    (base[i01 + 2] * (1 - fx) + base[i11 + 2] * fx) * fy) * 0.86;

                dst[outIdx] = Math.round(lipR + (cavR - lipR) * edgeFeather);
                dst[outIdx + 1] = Math.round(lipG + (cavG - lipG) * edgeFeather);
                dst[outIdx + 2] = Math.round(lipB + (cavB - lipB) * edgeFeather);
              } else {
                let srcY = y;
                const verticalSpanWeight =
                  y < topLipY
                    ? clamp(1 - (topLipY - y) / upperAnchorSpan, 0, 1)
                    : clamp(1 - (y - botLipY) / Math.max(4, chinEndY - botLipY), 0, 1);

                if (y < topLipY) {
                  const upDist = topLipY - y;
                  if (upDist < upperAnchorSpan) {
                    const tUp = upDist / upperAnchorSpan;
                    const wu = 0.5 * (1 + Math.cos(Math.PI * tUp));
                    srcY = y + (liftH + cornerLift) * wu;
                  }
                } else if (y > botLipY && y < chinEndY) {
                  const tChin = (y - botLipY) / warpedChinSpan;
                  const targetSrcY = mouthCy + tChin * chinSpan;
                  srcY = y + (targetSrcY - y) * wx;
                }

                const srcX = clamp(
                  x - shiftX * (0.35 + 0.65 * verticalSpanWeight),
                  0,
                  WORK_SIZE - 1.001
                );
                srcY = clamp(srcY, 0, WORK_SIZE - 1.001);

                const sx0 = Math.floor(srcX);
                const sx1 = Math.min(WORK_SIZE - 1, sx0 + 1);
                const fx = srcX - sx0;
                const sy0 = Math.floor(srcY);
                const sy1 = Math.min(WORK_SIZE - 1, sy0 + 1);
                const fy = srcY - sy0;

                const i00 = (sy0 * WORK_SIZE + sx0) * 4;
                const i10 = (sy0 * WORK_SIZE + sx1) * 4;
                const i01 = (sy1 * WORK_SIZE + sx0) * 4;
                const i11 = (sy1 * WORK_SIZE + sx1) * 4;

                dst[outIdx] = Math.round(
                  (base[i00] * (1 - fx) + base[i10] * fx) * (1 - fy) +
                    (base[i01] * (1 - fx) + base[i11] * fx) * fy
                );
                dst[outIdx + 1] = Math.round(
                  (base[i00 + 1] * (1 - fx) + base[i10 + 1] * fx) * (1 - fy) +
                    (base[i01 + 1] * (1 - fx) + base[i11 + 1] * fx) * fy
                );
                dst[outIdx + 2] = Math.round(
                  (base[i00 + 2] * (1 - fx) + base[i10 + 2] * fx) * (1 - fy) +
                    (base[i01 + 2] * (1 - fx) + base[i11 + 2] * fx) * fy
                );
              }
            }
          }
        }

        wCtx.putImageData(workImg, 0, 0);
      }

      // Soft feathered warm-skin upper-eyelid blink (blends seamlessly into natural eye socket skin)
      if (smoothBlink > 0.04) {
        const [er, eg, eb] = eyelidRgbRef.current;
        for (const eye of [
          { ex: leftEyeX, ey: leftEyeY },
          { ex: rightEyeX, ey: rightEyeY },
        ]) {
          const curRy = eyeRy * 1.18 * smoothBlink;
          const lidCy = eye.ey - eyeRy * 0.26 * (1 - smoothBlink);
          wCtx.save();
          wCtx.translate(eye.ex, lidCy);
          wCtx.scale(eyeRx * 1.08, Math.max(0.5, curRy));
          const grad = wCtx.createRadialGradient(0, 0, 0.2, 0, 0, 1);
          grad.addColorStop(0, `rgba(${er}, ${eg}, ${eb}, ${(0.96 * smoothBlink).toFixed(3)})`);
          grad.addColorStop(0.68, `rgba(${er}, ${eg}, ${eb}, ${(0.76 * smoothBlink).toFixed(3)})`);
          grad.addColorStop(1, `rgba(${er}, ${eg}, ${eb}, 0)`);
          wCtx.beginPath();
          wCtx.arc(0, 0, 1, 0, Math.PI * 2);
          wCtx.fillStyle = grad;
          wCtx.fill();
          wCtx.restore();

          if (smoothBlink > 0.58) {
            wCtx.save();
            wCtx.beginPath();
            wCtx.moveTo(eye.ex - eyeRx * 0.84, eye.ey + curRy * 0.08);
            wCtx.quadraticCurveTo(
              eye.ex,
              eye.ey + curRy * 0.42,
              eye.ex + eyeRx * 0.84,
              eye.ey + curRy * 0.08
            );
            wCtx.strokeStyle = `rgba(34, 20, 14, ${(0.68 * smoothBlink).toFixed(3)})`;
            wCtx.lineWidth = 1.15;
            wCtx.stroke();
            wCtx.restore();
          }
        }
      }

      // --- 5. Render True 3D Sculpted Mesh (or 2D fallback) ---
      if (
        renderer &&
        scene &&
        camera &&
        geometry &&
        texture &&
        material &&
        basePos &&
        vertHeadWeight &&
        vertJawWeight &&
        uvCoords
      ) {
        texture.needsUpdate = true;
        material.uniforms.uSpeakGlow.value = speaking ? clamp(smoothOpen * 1.2, 0.2, 1) : 0;

        const posAttr = geometry.attributes.position as THREE.BufferAttribute;
        const arr = posAttr.array as Float32Array;
        const jaw3dDrop = smoothOpen * 0.022;
        const bodySwayX = speaking ? Math.sin(t * 0.95) * 0.008 : 0;
        const bodySwayY = (speaking ? Math.sin(t * 2.1) * 0.010 : Math.sin(t * 1.2) * 0.004) + Math.sin(t * 1.55) * 0.004;

        for (let i = 0; i < vertCount; i++) {
          const idx3 = i * 3;
          const hw = vertHeadWeight[i];
          const jw = vertJawWeight[i];
          const u = uvCoords[i * 2];
          const vImg = 1 - uvCoords[i * 2 + 1];
          const distCenter = Math.hypot(u - 0.5, vImg - 0.5);
          const insideMask = 1 - smoothstep(0.355, 0.432, distCenter);

          const x0 = basePos[idx3] + bodySwayX * insideMask;
          const y0 = basePos[idx3 + 1] - jaw3dDrop * jw + bodySwayY * insideMask;
          const z0 = basePos[idx3 + 2] - jaw3dDrop * 0.35 * jw;

          if (hw > 0.002) {
            const yaw = smoothYaw * hw;
            const pitch = smoothPitch * hw;
            const roll = smoothRoll * hw;

            const cy = Math.cos(yaw);
            const sy = Math.sin(yaw);
            const cp = Math.cos(pitch);
            const sp = Math.sin(pitch);
            const cr = Math.cos(roll);
            const sr = Math.sin(roll);

            // Pivot around neck/head center so head turns cleanly on neck while inner gold ring stays rock-steady
            const px = x0;
            const py = y0 - headPivotY;
            const pz = z0 - headPivotZ;

            // Roll (Z) -> Pitch (X) -> Yaw (Y)
            const rx1 = px * cr - py * sr;
            const ry1 = px * sr + py * cr;
            const rz1 = pz;

            const ry2 = ry1 * cp - rz1 * sp;
            const rz2 = ry1 * sp + rz1 * cp;
            const rx2 = rx1;

            const rx3 = rx2 * cy + rz2 * sy;
            const rz3 = -rx2 * sy + rz2 * cy;
            const ry3 = ry2;

            arr[idx3] = rx3;
            arr[idx3 + 1] = ry3 + headPivotY;
            arr[idx3 + 2] = rz3 + headPivotZ;
          } else {
            arr[idx3] = x0;
            arr[idx3 + 1] = y0;
            arr[idx3 + 2] = z0;
          }
        }
        posAttr.needsUpdate = true;
        geometry.computeVertexNormals();

        const rect = container.getBoundingClientRect();
        const targetW = Math.max(120, Math.round(rect.width));
        const targetH = Math.max(120, Math.round(rect.height));
        const curSize = renderer.getSize(rendererSizeVec);
        if (curSize.x !== targetW || curSize.y !== targetH) {
          renderer.setSize(targetW, targetH, false);
          camera.aspect = targetW / targetH;
          camera.updateProjectionMatrix();
        }

        // Keep headMesh fixed so the concentric thin inner gold ring stays 100% centered and steady
        if (headMesh) {
          headMesh.scale.set(1, 1, 1);
          headMesh.position.set(0, 0, 0);
          headMesh.rotation.set(0, 0, 0);
        }
        if (bgMaterial) {
          bgMaterial.uniforms.uParallax.value.set(-smoothYaw * 0.14, smoothPitch * 0.10);
          bgMaterial.uniforms.uSpeakGlow.value = speaking ? clamp(smoothOpen * 1.2, 0.25, 1) : 0;
        }

        renderer.render(scene, camera);
      } else if (fallbackCanvas) {
        const rect = fallbackCanvas.getBoundingClientRect();
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const targetW = Math.max(120, Math.round(rect.width * dpr));
        const targetH = Math.max(120, Math.round(rect.height * dpr));
        if (fallbackCanvas.width !== targetW || fallbackCanvas.height !== targetH) {
          fallbackCanvas.width = targetW;
          fallbackCanvas.height = targetH;
        }
        const dCtx = fallbackCanvas.getContext('2d');
        if (dCtx) {
          dCtx.imageSmoothingEnabled = true;
          dCtx.imageSmoothingQuality = 'high';
          dCtx.clearRect(0, 0, targetW, targetH);
          dCtx.drawImage(workCanvas, 0, 0, targetW, targetH);
        }
      }

      // Gesture poses are now rendered cleanly via LiveGlassAvatar real H.264 video loops
      rafId = requestAnimationFrame(renderFrame);
    };

    rafId = requestAnimationFrame(renderFrame);
    return () => {
      cancelAnimationFrame(rafId);
      if (renderer) {
        geometry?.dispose();
        material?.dispose();
        bgGeometry?.dispose();
        bgMaterial?.dispose();
        texture?.dispose();
        renderer.dispose();
        if (renderer.domElement.parentNode === container) {
          container.removeChild(renderer.domElement);
        }
      }
    };
  }, [imageReady, loadFailed, enable3D]);

  if (loadFailed) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-slate-800 to-indigo-950 text-amber-300 font-black text-4xl">
        N
      </div>
    );
  }

  return (
    <div className={`w-full h-full relative ${className}`}>
      <div
        ref={glHostRef}
        className={`w-full h-full ${webglReady ? 'block' : 'hidden'}`}
      />
      <canvas
        ref={displayCanvasRef}
        aria-label="NIRAJ AI Live Talking Avatar"
        className={`w-full h-full block ${webglReady ? 'hidden' : ''}`}
      />
      <canvas
        ref={gestureOverlayCanvasRef}
        aria-hidden="true"
        className="absolute inset-0 w-full h-full pointer-events-none block"
      />
    </div>
  );
};
