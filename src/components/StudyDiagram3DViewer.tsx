import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  RotateCcw,
  Camera,
  Layers,
  Tag,
  Play,
  Pause,
  ChevronDown,
  ChevronUp,
  X,
  Box as BoxIcon,
  Maximize2,
  Minimize2,
} from 'lucide-react';
import type { Study3DPartSpec, Study3DSceneSpec } from '../lib/gemini';

interface StudyDiagram3DViewerProps {
  title: string;
  sceneSpec: Study3DSceneSpec;
  selectedPartId?: string | null;
  onSelectPart?: (part: Study3DPartSpec | null) => void;
  onRegisterDownload?: (fn: (() => void) | null) => void;
}

// Reusable scratch objects at module scope (zero GC allocations inside render/projection loops)
const _tmpVec = new THREE.Vector3();
const _tmpDir = new THREE.Vector3();
const _tmpFrom = new THREE.Vector3();
const _tmpTo = new THREE.Vector3();
const _tmpMid = new THREE.Vector3();
const _tmpQuat = new THREE.Quaternion();
const _upVec = new THREE.Vector3(0, 1, 0);

const MOOD_PALETTES: Record<
  Study3DSceneSpec['backgroundMood'],
  { bg: number; fog: number; hemiSky: number; hemiGround: number; pedestal: number; ring: number }
> = {
  'studio-slate': {
    bg: 0x0f172a,
    fog: 0x0f172a,
    hemiSky: 0xdbeafe,
    hemiGround: 0x1e293b,
    pedestal: 0x1e293b,
    ring: 0x38bdf8,
  },
  'deep-space': {
    bg: 0x050816,
    fog: 0x050816,
    hemiSky: 0x93c5fd,
    hemiGround: 0x0f172a,
    pedestal: 0x0f172a,
    ring: 0x818cf8,
  },
  'bio-lab': {
    bg: 0x0b1622,
    fog: 0x0b1622,
    hemiSky: 0xd1fae5,
    hemiGround: 0x1e293b,
    pedestal: 0x162436,
    ring: 0x34d399,
  },
  'physics-lab': {
    bg: 0x101828,
    fog: 0x101828,
    hemiSky: 0xe0e7ff,
    hemiGround: 0x1e1b4b,
    pedestal: 0x1d2939,
    ring: 0xf59e0b,
  },
  'earth-sky': {
    bg: 0x0f2537,
    fog: 0x0f2537,
    hemiSky: 0xbae6fd,
    hemiGround: 0x1e3a2f,
    pedestal: 0x1c3447,
    ring: 0x38bdf8,
  },
};

function detectSoftwareWebGL(): boolean {
  try {
    const testCanvas = document.createElement('canvas');
    const gl = testCanvas.getContext('webgl2') || testCanvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const rendererStr = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(rendererStr);
  } catch {
    return false;
  }
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(size / 2, size / 2, 8, size / 2, size / 2, size / 2);
    grad.addColorStop(0, 'rgba(0,0,0,0.62)');
    grad.addColorStop(0.55, 'rgba(0,0,0,0.22)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSubtleGrainBumpTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const img = ctx.createImageData(size, size);
    for (let i = 0; i < img.data.length; i += 4) {
      const v = 115 + Math.floor(Math.random() * 28);
      img.data[i] = v;
      img.data[i + 1] = v;
      img.data[i + 2] = v;
      img.data[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  return tex;
}

function buildGeometryForPart(part: Study3DPartSpec): THREE.BufferGeometry {
  switch (part.geometry) {
    case 'sphere':
    case 'ellipsoid':
      return new THREE.SphereGeometry(0.65, 32, 24);
    case 'cylinder':
      return new THREE.CylinderGeometry(0.5, 0.5, 1.2, 28);
    case 'cone':
      return new THREE.ConeGeometry(0.6, 1.3, 28);
    case 'box':
      return new THREE.BoxGeometry(1.1, 1.1, 1.1, 2, 2, 2);
    case 'torus':
      return new THREE.TorusGeometry(0.75, 0.14, 18, 42);
    case 'capsule':
      return new THREE.CapsuleGeometry(0.38, 0.72, 10, 20);
    case 'ring':
      return new THREE.TorusGeometry(1.0, 0.032, 12, 56);
    case 'octahedron':
      return new THREE.OctahedronGeometry(0.7, 0);
    case 'dodecahedron':
      return new THREE.DodecahedronGeometry(0.68, 0);
    case 'tube': {
      const pts =
        part.curvePoints && part.curvePoints.length >= 2
          ? part.curvePoints.map(([x, y, z]) => new THREE.Vector3(x, y, z))
          : [new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0.8, 1.4, 0)];
      const curve = new THREE.CatmullRomCurve3(pts);
      return new THREE.TubeGeometry(curve, 32, part.tubeRadius ?? 0.14, 14, false);
    }
    default:
      return new THREE.SphereGeometry(0.65, 28, 22);
  }
}

function buildMaterialForPart(
  part: Study3DPartSpec,
  bumpTex: THREE.CanvasTexture,
  isSoftwareGl: boolean
): THREE.MeshPhysicalMaterial {
  const baseColor = new THREE.Color(part.color || '#3b82f6');
  const opacity = typeof part.opacity === 'number' ? Math.max(0.18, Math.min(1, part.opacity)) : 1;
  const isTransparent = opacity < 0.98 || part.materialType === 'glass';

  switch (part.materialType) {
    case 'metallic':
      return new THREE.MeshPhysicalMaterial({
        color: baseColor,
        metalness: 0.86,
        roughness: 0.22,
        clearcoat: 0.3,
        transparent: isTransparent,
        opacity,
      });
    case 'glass':
      return new THREE.MeshPhysicalMaterial({
        color: baseColor,
        metalness: 0.05,
        roughness: 0.12,
        clearcoat: 0.9,
        clearcoatRoughness: 0.08,
        transmission: isSoftwareGl ? 0 : 0.4,
        thickness: 0.6,
        transparent: true,
        opacity: Math.min(opacity, 0.48),
        depthWrite: false,
      });
    case 'emissive':
      return new THREE.MeshPhysicalMaterial({
        color: baseColor,
        emissive: baseColor,
        emissiveIntensity: 0.85,
        metalness: 0.1,
        roughness: 0.25,
        transparent: isTransparent,
        opacity,
      });
    case 'organic':
      return new THREE.MeshPhysicalMaterial({
        color: baseColor,
        metalness: 0.02,
        roughness: 0.46,
        clearcoat: 0.35,
        clearcoatRoughness: 0.35,
        bumpMap: bumpTex,
        bumpScale: 0.018,
        transparent: isTransparent,
        opacity,
      });
    case 'matte':
      return new THREE.MeshPhysicalMaterial({
        color: baseColor,
        metalness: 0.02,
        roughness: 0.82,
        bumpMap: bumpTex,
        bumpScale: 0.022,
        transparent: isTransparent,
        opacity,
      });
    case 'glossy':
    default:
      return new THREE.MeshPhysicalMaterial({
        color: baseColor,
        metalness: 0.12,
        roughness: 0.22,
        clearcoat: 0.65,
        clearcoatRoughness: 0.18,
        transparent: isTransparent,
        opacity,
      });
  }
}

export const StudyDiagram3DViewer: React.FC<StudyDiagram3DViewerProps> = ({
  title,
  sceneSpec,
  selectedPartId,
  onSelectPart,
  onRegisterDownload,
}) => {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const mountRef = useRef<HTMLDivElement | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const requestRenderRef = useRef<() => void>(() => {});
  const resetCameraRef = useRef<() => void>(() => {});
  const resizeNowRef = useRef<() => void>(() => {});
  const pinElMapRef = useRef<Map<string, HTMLButtonElement>>(new Map());

  const [explodeTarget, setExplodeTarget] = useState(0);
  const explodeTargetRef = useRef(0);
  const [showLabels, setShowLabels] = useState(true);
  const showLabelsRef = useRef(true);
  const [autoRotate, setAutoRotate] = useState(false);
  const autoRotateRef = useRef(false);
  const [dockOpen, setDockOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [internalSelectedId, setInternalSelectedId] = useState<string | null>(null);
  const [webglError, setWebglError] = useState<string | null>(null);

  const activeSelectedId = selectedPartId !== undefined ? selectedPartId : internalSelectedId;
  const activeSelectedIdRef = useRef<string | null>(activeSelectedId);

  const calloutParts = useMemo(() => {
    const items: Array<{ part: Study3DPartSpec; index: number }> = [];
    let idx = 1;
    for (const p of sceneSpec.parts) {
      if (p.callout === false) continue;
      items.push({ part: p, index: idx++ });
    }
    return items;
  }, [sceneSpec.parts]);

  const selectedPart = useMemo(
    () => sceneSpec.parts.find((p) => p.id === activeSelectedId) || null,
    [sceneSpec.parts, activeSelectedId]
  );

  const selectPart = useCallback(
    (part: Study3DPartSpec | null) => {
      setInternalSelectedId(part ? part.id : null);
      onSelectPart?.(part);
    },
    [onSelectPart]
  );

  const enteredNativeFsRef = useRef(false);

  const toggleFullscreen = useCallback(async () => {
    const next = !isFullscreen;
    setIsFullscreen(next);
    try {
      if (next) {
        if (wrapperRef.current?.requestFullscreen && !document.fullscreenElement) {
          await wrapperRef.current.requestFullscreen();
          enteredNativeFsRef.current = true;
        }
      } else {
        enteredNativeFsRef.current = false;
        if (document.fullscreenElement) {
          await document.exitFullscreen();
        }
      }
    } catch {
      enteredNativeFsRef.current = false;
      // Fallback CSS fixed fullscreen overlay already handles iframe/iOS smoothly
    }
  }, [isFullscreen]);

  // Sync Escape key & native fullscreen exit
  useEffect(() => {
    const onFsChange = () => {
      if (document.fullscreenElement) {
        enteredNativeFsRef.current = true;
      } else if (enteredNativeFsRef.current) {
        enteredNativeFsRef.current = false;
        setIsFullscreen(false);
      }
      window.setTimeout(() => resizeNowRef.current(), 60);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isFullscreen) {
        enteredNativeFsRef.current = false;
        setIsFullscreen(false);
      }
    };
    document.addEventListener('fullscreenchange', onFsChange);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('fullscreenchange', onFsChange);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isFullscreen]);

  // Lock page scroll and immediately resize renderer on fullscreen toggle
  useEffect(() => {
    if (isFullscreen) {
      const prevOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      const t1 = window.setTimeout(() => resizeNowRef.current(), 30);
      const t2 = window.setTimeout(() => resizeNowRef.current(), 180);
      return () => {
        document.body.style.overflow = prevOverflow;
        window.clearTimeout(t1);
        window.clearTimeout(t2);
      };
    }
    const t = window.setTimeout(() => resizeNowRef.current(), 50);
    return () => window.clearTimeout(t);
  }, [isFullscreen]);

  useEffect(() => {
    activeSelectedIdRef.current = activeSelectedId;
    requestRenderRef.current();
  }, [activeSelectedId]);

  useEffect(() => {
    explodeTargetRef.current = explodeTarget;
    requestRenderRef.current();
  }, [explodeTarget]);

  useEffect(() => {
    showLabelsRef.current = showLabels;
    requestRenderRef.current();
  }, [showLabels]);

  useEffect(() => {
    autoRotateRef.current = autoRotate;
    if (controlsRef.current) {
      controlsRef.current.autoRotate = autoRotate;
    }
    requestRenderRef.current();
  }, [autoRotate]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    setWebglError(null);
    const isSoftwareGl = detectSoftwareWebGL();
    if (!isSoftwareGl) {
      setAutoRotate(true);
      autoRotateRef.current = true;
    } else {
      setAutoRotate(false);
      autoRotateRef.current = false;
    }

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
        alpha: false,
        preserveDrawingBuffer: false,
      });
    } catch {
      setWebglError('WebGL 3D rendering is not supported on this browser.');
      return;
    }

    const width = Math.max(container.clientWidth, 320);
    const height = Math.max(container.clientHeight, 360);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isSoftwareGl ? 1 : 1.75));
    renderer.setSize(width, height, false);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.touchAction = 'none';
    container.innerHTML = '';
    container.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    const palette = MOOD_PALETTES[sceneSpec.backgroundMood] || MOOD_PALETTES['studio-slate'];
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(palette.bg);
    scene.fog = new THREE.FogExp2(palette.fog, 0.02);
    sceneRef.current = scene;

    // Studio Environment Lighting (RoomEnvironment + PMREMGenerator on every device)
    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envRT = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envRT.texture;
    roomEnv.dispose();
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 120);
    cameraRef.current = camera;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.065;
    controls.rotateSpeed = 0.85;
    controls.zoomSpeed = 0.9;
    controls.panSpeed = 0.7;
    controls.minDistance = 2.2;
    controls.maxDistance = 22;
    controls.maxPolarAngle = Math.PI * 0.49;
    controls.autoRotate = autoRotateRef.current;
    controls.autoRotateSpeed = 0.85;
    controlsRef.current = controls;

    // 3-Point Studio Lighting
    const hemiLight = new THREE.HemisphereLight(palette.hemiSky, palette.hemiGround, 0.85);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff5e4, 1.85);
    keyLight.position.set(6, 10, 7);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
      keyLight.shadow.camera.near = 1;
      keyLight.shadow.camera.far = 30;
      keyLight.shadow.camera.left = -7;
      keyLight.shadow.camera.right = 7;
      keyLight.shadow.camera.top = 7;
      keyLight.shadow.camera.bottom = -7;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x7dd3fc, 0.85);
    rimLight.position.set(-7, 5, -6);
    scene.add(rimLight);

    // Disposable resource registry
    const geometries: THREE.BufferGeometry[] = [];
    const materials: THREE.Material[] = [];
    const textures: THREE.Texture[] = [];

    const bumpTex = createSubtleGrainBumpTexture();
    const contactShadowTex = createContactShadowTexture();
    textures.push(bumpTex, contactShadowTex);

    // Grounded Studio Pedestal & Subtle Contact Shadow
    const pedestalGeo = new THREE.CylinderGeometry(3.8, 4.1, 0.24, 56);
    const pedestalMat = new THREE.MeshStandardMaterial({
      color: palette.pedestal,
      metalness: 0.32,
      roughness: 0.55,
    });
    const pedestal = new THREE.Mesh(pedestalGeo, pedestalMat);
    pedestal.position.y = -0.14;
    pedestal.receiveShadow = !isSoftwareGl;
    scene.add(pedestal);
    geometries.push(pedestalGeo);
    materials.push(pedestalMat);

    const accentRingGeo = new THREE.TorusGeometry(3.85, 0.025, 12, 64);
    const accentRingMat = new THREE.MeshStandardMaterial({
      color: palette.ring,
      emissive: palette.ring,
      emissiveIntensity: 0.45,
      metalness: 0.5,
      roughness: 0.3,
    });
    const accentRing = new THREE.Mesh(accentRingGeo, accentRingMat);
    accentRing.rotation.x = Math.PI / 2;
    accentRing.position.y = -0.02;
    scene.add(accentRing);
    geometries.push(accentRingGeo);
    materials.push(accentRingMat);

    const shadowPlaneGeo = new THREE.PlaneGeometry(6.8, 6.8);
    const shadowPlaneMat = new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      depthWrite: false,
    });
    const shadowPlane = new THREE.Mesh(shadowPlaneGeo, shadowPlaneMat);
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = 0.005;
    scene.add(shadowPlane);
    geometries.push(shadowPlaneGeo);
    materials.push(shadowPlaneMat);

    if (sceneSpec.backgroundMood === 'deep-space') {
      const starPositions = new Float32Array(220 * 3);
      for (let i = 0; i < 220; i++) {
        const radius = 14 + Math.random() * 20;
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        starPositions[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
        starPositions[i * 3 + 1] = Math.abs(radius * Math.cos(phi)) + 1;
        starPositions[i * 3 + 2] = radius * Math.sin(phi) * Math.sin(theta);
      }
      const starGeo = new THREE.BufferGeometry();
      starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
      const starMat = new THREE.PointsMaterial({ color: 0xe2e8f0, size: 0.09, transparent: true, opacity: 0.72 });
      const stars = new THREE.Points(starGeo, starMat);
      scene.add(stars);
      geometries.push(starGeo);
      materials.push(starMat);
    }

    // Build Model Assembly Group
    const modelGroup = new THREE.Group();
    scene.add(modelGroup);

    interface PartEntry {
      part: Study3DPartSpec;
      mesh: THREE.Mesh;
      material: THREE.MeshPhysicalMaterial;
      basePos: THREE.Vector3;
      explodeVec: THREE.Vector3;
      baseEmissiveIntensity: number;
      anchorLocal: THREE.Vector3;
    }

    const partEntries: PartEntry[] = [];
    const pickableMeshes: THREE.Mesh[] = [];

    sceneSpec.parts.forEach((part) => {
      const geo = buildGeometryForPart(part);
      const mat = buildMaterialForPart(part, bumpTex, isSoftwareGl);
      const mesh = new THREE.Mesh(geo, mat);

      if (part.geometry === 'tube') {
        mesh.position.set(0, 0, 0);
        mesh.rotation.set(0, 0, 0);
        mesh.scale.set(1, 1, 1);
      } else {
        mesh.position.set(part.position[0], part.position[1], part.position[2]);
        mesh.rotation.set(part.rotation[0], part.rotation[1], part.rotation[2]);
        mesh.scale.set(part.scale[0], part.scale[1], part.scale[2]);
      }

      mesh.castShadow = !isSoftwareGl && part.materialType !== 'glass';
      mesh.receiveShadow = !isSoftwareGl;
      mesh.userData.partId = part.id;
      modelGroup.add(mesh);

      geo.computeBoundingBox();
      const localCenter = new THREE.Vector3();
      if (geo.boundingBox) {
        geo.boundingBox.getCenter(localCenter);
      }

      geometries.push(geo);
      materials.push(mat);
      pickableMeshes.push(mesh);

      partEntries.push({
        part,
        mesh,
        material: mat,
        basePos: mesh.position.clone(),
        explodeVec: new THREE.Vector3(part.explodeOffset[0], part.explodeOffset[1], part.explodeOffset[2]),
        baseEmissiveIntensity: part.materialType === 'emissive' ? 0.85 : 0,
        anchorLocal: localCenter,
      });
    });

    (sceneSpec.connections || []).forEach((conn) => {
      _tmpFrom.set(conn.from[0], conn.from[1], conn.from[2]);
      _tmpTo.set(conn.to[0], conn.to[1], conn.to[2]);
      _tmpDir.subVectors(_tmpTo, _tmpFrom);
      const length = _tmpDir.length();
      if (length < 0.05) return;

      const geo = new THREE.CylinderGeometry(conn.radius ?? 0.045, conn.radius ?? 0.045, length, 12);
      const mat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(conn.color || '#94a3b8'),
        metalness: 0.4,
        roughness: 0.35,
      });
      const mesh = new THREE.Mesh(geo, mat);
      _tmpMid.addVectors(_tmpFrom, _tmpTo).multiplyScalar(0.5);
      mesh.position.copy(_tmpMid);
      _tmpQuat.setFromUnitVectors(_upVec, _tmpDir.normalize());
      mesh.quaternion.copy(_tmpQuat);
      modelGroup.add(mesh);
      geometries.push(geo);
      materials.push(mat);
    });

    const box = new THREE.Box3().setFromObject(modelGroup);
    if (!box.isEmpty()) {
      const size = box.getSize(new THREE.Vector3());
      const center = box.getCenter(new THREE.Vector3());
      const maxDim = Math.max(size.x, size.y, size.z, 1);
      const targetSpan = 4.6;
      const scaleFactor = maxDim > 7.5 || maxDim < 2.2 ? targetSpan / maxDim : 1;
      modelGroup.scale.setScalar(scaleFactor);
      modelGroup.position.set(
        -center.x * scaleFactor,
        0.28 - box.min.y * scaleFactor,
        -center.z * scaleFactor
      );
    }

    const fittedBox = new THREE.Box3().setFromObject(modelGroup);
    const fittedCenter = fittedBox.isEmpty()
      ? new THREE.Vector3(0, 1.5, 0)
      : fittedBox.getCenter(new THREE.Vector3());
    const fittedSize = fittedBox.isEmpty()
      ? new THREE.Vector3(3, 3, 3)
      : fittedBox.getSize(new THREE.Vector3());
    const radius = Math.max(fittedSize.length() * 0.5, 1.8);
    const fitDistance = Math.min(13, Math.max(5.5, radius * 2.15));

    const defaultCamPos = new THREE.Vector3(
      fittedCenter.x + fitDistance * 0.72,
      fittedCenter.y + fitDistance * 0.45,
      fittedCenter.z + fitDistance * 0.78
    );

    let cameraResetting = false;

    const resetCamera = () => {
      if (isSoftwareGl) {
        camera.position.copy(defaultCamPos);
        controls.target.copy(fittedCenter);
        controls.update();
        requestRender();
      } else {
        cameraResetting = true;
        requestRender();
      }
    };
    resetCameraRef.current = resetCamera;
    camera.position.copy(defaultCamPos);
    controls.target.copy(fittedCenter);
    controls.update();

    // Pre-compile shaders on hardware GPUs to eliminate first-drag stutter
    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    let currentExplode = 0;
    let rafId = 0;
    let timerId = 0;
    let lastTime = performance.now();
    let disposed = false;
    let renderBusy = false;
    let renderDirty = false;

    // Direct DOM pin projection (0 React state re-renders during 60fps orbit/zoom/explode!)
    const projectCalloutPinsDirect = () => {
      const visibleEnabled = showLabelsRef.current;
      const w = container.clientWidth;
      const h = container.clientHeight;
      for (const entry of partEntries) {
        if (entry.part.callout === false) continue;
        const el = pinElMapRef.current.get(entry.part.id);
        if (!el) continue;
        if (!visibleEnabled) {
          el.style.opacity = '0';
          el.style.pointerEvents = 'none';
          continue;
        }
        _tmpVec.copy(entry.anchorLocal);
        entry.mesh.localToWorld(_tmpVec);
        _tmpVec.project(camera);
        const inFront = _tmpVec.z >= -1 && _tmpVec.z <= 1;
        const px = (_tmpVec.x * 0.5 + 0.5) * w;
        const py = (-_tmpVec.y * 0.5 + 0.5) * h;
        const inBounds = px > 24 && px < w - 24 && py > 28 && py < h - 64;
        if (inFront && inBounds) {
          el.style.transform = `translate3d(${Math.round(px)}px, ${Math.round(py)}px, 0) translate(-50%, -50%)`;
          el.style.opacity = '1';
          el.style.pointerEvents = 'auto';
        } else {
          el.style.opacity = '0';
          el.style.pointerEvents = 'none';
        }
      }
    };

    const afterSoftwareDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || !('fenceSync' in gl)) {
        timerId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          timerId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          timerId = window.setTimeout(cb, 80);
        }
      };
      timerId = window.setTimeout(poll, 5);
    };

    const renderFrame = (now: number) => {
      rafId = 0;
      if (disposed) return;

      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      // Silky exponential damping for Exploded View
      const targetExplode = explodeTargetRef.current;
      const explodeDelta = targetExplode - currentExplode;
      const explodeMoving = Math.abs(explodeDelta) > 0.0015;
      if (explodeMoving) {
        currentExplode = THREE.MathUtils.damp(currentExplode, targetExplode, 9, dt);
      } else {
        currentExplode = targetExplode;
      }

      // Smooth damped camera reset (cancels immediately on user drag)
      if (cameraResetting) {
        const lerpAlpha = 1 - Math.exp(-8 * dt);
        camera.position.lerp(defaultCamPos, lerpAlpha);
        controls.target.lerp(fittedCenter, lerpAlpha);
        if (
          camera.position.distanceTo(defaultCamPos) < 0.03 &&
          controls.target.distanceTo(fittedCenter) < 0.03
        ) {
          camera.position.copy(defaultCamPos);
          controls.target.copy(fittedCenter);
          cameraResetting = false;
        }
      }

      const selId = activeSelectedIdRef.current;
      for (const entry of partEntries) {
        entry.mesh.position.set(
          entry.basePos.x + entry.explodeVec.x * currentExplode,
          entry.basePos.y + entry.explodeVec.y * currentExplode,
          entry.basePos.z + entry.explodeVec.z * currentExplode
        );

        const isSelected = selId === entry.part.id;
        if (isSelected) {
          entry.material.emissive.set(entry.part.color || '#38bdf8');
          entry.material.emissiveIntensity = Math.max(entry.baseEmissiveIntensity, 0.55);
        } else if (entry.baseEmissiveIntensity > 0) {
          entry.material.emissive.set(entry.part.color || '#ffffff');
          entry.material.emissiveIntensity = entry.baseEmissiveIntensity;
        } else {
          entry.material.emissiveIntensity = 0;
        }
      }

      const controlsChanged = controls.update();
      renderer.render(scene, camera);
      projectCalloutPinsDirect();

      const needsAnotherFrame =
        Boolean(controlsChanged) || explodeMoving || cameraResetting || autoRotateRef.current;

      const finish = () => {
        renderBusy = false;
        if (disposed) return;
        if (renderDirty || needsAnotherFrame) {
          renderDirty = false;
          requestRender();
        }
      };

      if (isSoftwareGl) {
        afterSoftwareDraw(finish);
      } else {
        finish();
      }
    };

    const requestRender = () => {
      if (disposed) return;
      if (renderBusy || rafId) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      lastTime = performance.now();
      rafId = requestAnimationFrame(renderFrame);
    };
    requestRenderRef.current = requestRender;

    const onControlsStart = () => {
      cameraResetting = false;
    };
    controls.addEventListener('start', onControlsStart);
    controls.addEventListener('change', requestRender);

    // Raycast click-to-inspect directly on 3D meshes
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downX = 0;
    let downY = 0;

    const onPointerDown = (e: PointerEvent) => {
      downX = e.clientX;
      downY = e.clientY;
    };

    const onPointerUp = (e: PointerEvent) => {
      const dist = Math.hypot(e.clientX - downX, e.clientY - downY);
      if (dist > 6) return;
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(pickableMeshes, false);
      if (hits.length > 0) {
        const partId = hits[0].object.userData.partId as string | undefined;
        const found = sceneSpec.parts.find((p) => p.id === partId) || null;
        selectPart(found);
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    const handleResize = () => {
      if (disposed) return;
      const w = Math.max(container.clientWidth, 280);
      const h = Math.max(container.clientHeight, 320);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
      requestRender();
    };
    resizeNowRef.current = handleResize;

    const ro = new ResizeObserver(handleResize);
    ro.observe(container);

    requestRender();

    return () => {
      disposed = true;
      if (rafId) cancelAnimationFrame(rafId);
      if (timerId) window.clearTimeout(timerId);
      ro.disconnect();
      controls.removeEventListener('start', onControlsStart);
      controls.removeEventListener('change', requestRender);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      controls.dispose();
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
      envRT.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      rendererRef.current = null;
      sceneRef.current = null;
      cameraRef.current = null;
      controlsRef.current = null;
    };
  }, [sceneSpec, selectPart]);

  const handleDownloadSnapshot = useCallback(() => {
    const renderer = rendererRef.current;
    const scene = sceneRef.current;
    const camera = cameraRef.current;
    if (!renderer || !scene || !camera) return;
    // Render synchronously right before reading drawing buffer for crisp PNG export
    renderer.render(scene, camera);
    const dataUrl = renderer.domElement.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `niraj-3d-${title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40)}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  }, [title]);

  useEffect(() => {
    if (!onRegisterDownload) return;
    onRegisterDownload(handleDownloadSnapshot);
    return () => onRegisterDownload(null);
  }, [onRegisterDownload, handleDownloadSnapshot]);

  if (webglError) {
    return (
      <div className="w-full h-[420px] rounded-2xl bg-slate-900 text-slate-200 flex flex-col items-center justify-center p-6 text-center gap-3 border border-slate-700">
        <BoxIcon size={36} className="text-sky-400" />
        <p className="font-bold text-base">{webglError}</p>
        <p className="text-xs text-slate-400 max-w-sm">
          You can still view the Textbook 2D and Handwritten Notebook diagrams smoothly on this device.
        </p>
      </div>
    );
  }

  return (
    <div
      ref={wrapperRef}
      className={
        isFullscreen
          ? 'fixed inset-0 z-[9999] w-screen h-[100dvh] bg-slate-950 select-none overflow-hidden'
          : 'relative w-full h-[460px] sm:h-[540px] rounded-2xl overflow-hidden bg-slate-950 border border-slate-800 select-none'
      }
    >
      {/* Isolated WebGL Mount — strictly empty container */}
      <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

      {/* Top-Left Title Overlay (solid dark surface, zero backdrop-filter over WebGL) */}
      <div className="pointer-events-none absolute top-3 left-3 max-w-[66%] bg-slate-900/95 border border-slate-700/80 rounded-xl px-3.5 py-2 shadow-lg z-20">
        <p className="text-[10px] font-bold uppercase tracking-wider text-sky-400">
          Interactive 3D Model · Drag to Rotate
        </p>
        <h3 className="text-sm font-black text-white truncate">{title}</h3>
      </div>

      {/* Top-Right Fullscreen Toggle Button (always visible & responsive!) */}
      <button
        type="button"
        onClick={() => void toggleFullscreen()}
        className="absolute top-3 right-3 z-30 flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900/95 hover:bg-slate-800 border border-slate-600/90 text-white text-xs font-bold shadow-lg transition-colors"
        title={isFullscreen ? 'Exit Full Screen' : 'Open 3D in Full Screen'}
        aria-label={isFullscreen ? 'Exit Full Screen' : 'Open 3D in Full Screen'}
      >
        {isFullscreen ? <Minimize2 size={15} className="text-sky-400" /> : <Maximize2 size={15} className="text-sky-400" />}
        <span>{isFullscreen ? 'Exit Full Screen' : 'Full Screen'}</span>
      </button>

      {/* Projected 3D Callout Pins (updated directly via DOM refs — 0 React re-renders per frame!) */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden z-10">
        {calloutParts.map(({ part, index }) => {
          const isActive = activeSelectedId === part.id;
          return (
            <button
              key={`${part.id}-${index}`}
              ref={(el) => {
                if (el) pinElMapRef.current.set(part.id, el);
                else pinElMapRef.current.delete(part.id);
              }}
              type="button"
              onClick={() => {
                selectPart(isActive ? null : part);
              }}
              style={{ opacity: 0, pointerEvents: 'none', willChange: 'transform' }}
              className={`absolute top-0 left-0 flex items-center gap-1.5 px-2 py-0.5 rounded-lg text-[11px] font-bold shadow-md transition-colors border ${
                isActive
                  ? 'bg-sky-500 text-white border-sky-300 z-20'
                  : 'bg-slate-900/92 text-slate-100 border-slate-600/80 hover:bg-slate-800 z-10'
              }`}
            >
              <span className="w-4 h-4 rounded-full bg-white/15 flex items-center justify-center text-[10px] font-black">
                {index}
              </span>
              <span className="max-w-[130px] truncate">{part.name}</span>
            </button>
          );
        })}
      </div>

      {/* Selected Part Inspection Card (positioned cleanly below Full Screen button) */}
      {selectedPart && (
        <div className="absolute top-14 right-3 w-[240px] sm:w-[280px] bg-slate-900/95 border border-sky-500/60 rounded-xl p-3.5 text-white shadow-xl z-30">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span
                className="w-3 h-3 rounded-full shrink-0 border border-white/40"
                style={{ backgroundColor: selectedPart.color }}
              />
              <h4 className="text-xs sm:text-sm font-black truncate">{selectedPart.name}</h4>
            </div>
            <button
              type="button"
              onClick={() => selectPart(null)}
              className="p-1 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white"
              aria-label="Close part details"
            >
              <X size={14} />
            </button>
          </div>
          <p className="mt-1.5 text-xs text-slate-300 leading-relaxed">{selectedPart.description}</p>
        </div>
      )}

      {/* Consolidated Collapsible Bottom Control Dock (zero backdrop-filter over WebGL) */}
      <div className="absolute bottom-3 left-1/2 -translate-x-1/2 w-[94%] max-w-xl bg-slate-900/95 border border-slate-700/90 rounded-2xl shadow-xl z-30 overflow-hidden">
        <div className="flex items-center justify-between px-2.5 sm:px-3 py-2 border-b border-slate-800 gap-1">
          <div className="flex items-center gap-1 sm:gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={() => setAutoRotate((v) => !v)}
              className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition-colors ${
                autoRotate
                  ? 'bg-sky-600 text-white'
                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
              title="Toggle Auto-Rotate"
            >
              {autoRotate ? <Pause size={12} /> : <Play size={12} />}
              <span className="hidden sm:inline">{autoRotate ? 'Spinning' : 'Rotate'}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowLabels((v) => !v)}
              className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition-colors ${
                showLabels
                  ? 'bg-emerald-600 text-white'
                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
              title="Toggle 3D Labels"
            >
              <Tag size={12} />
              <span>Labels</span>
            </button>

            <button
              type="button"
              onClick={() => resetCameraRef.current()}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-slate-800 text-slate-200 hover:bg-slate-700 transition-colors"
              title="Reset 3D View"
            >
              <RotateCcw size={12} />
              <span className="hidden sm:inline">Reset</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadSnapshot}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-indigo-600 hover:bg-indigo-500 text-white transition-colors"
              title="Save 3D PNG Snapshot"
            >
              <Camera size={12} />
              <span>PNG</span>
            </button>

            <button
              type="button"
              onClick={() => void toggleFullscreen()}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-slate-800 text-sky-300 hover:bg-slate-700 transition-colors"
              title={isFullscreen ? 'Exit Full Screen' : 'Full Screen'}
            >
              {isFullscreen ? <Minimize2 size={12} /> : <Maximize2 size={12} />}
              <span className="hidden sm:inline">{isFullscreen ? 'Exit' : 'Full'}</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => setDockOpen((v) => !v)}
            className="flex items-center gap-1 px-2 py-1.5 rounded-lg text-[11px] font-bold text-slate-300 hover:bg-slate-800 shrink-0"
            aria-label="Toggle Exploded View Control"
          >
            <Layers size={12} className="text-sky-400" />
            <span className="hidden sm:inline">Explode</span>
            {dockOpen ? <ChevronDown size={13} /> : <ChevronUp size={13} />}
          </button>
        </div>

        {dockOpen && (
          <div className="px-3.5 py-2.5 flex items-center gap-3">
            <span className="text-[11px] font-bold text-slate-300 whitespace-nowrap">
              Exploded View
            </span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={explodeTarget}
              onChange={(e) => setExplodeTarget(Number(e.target.value))}
              className="flex-1 accent-sky-500 cursor-pointer"
            />
            <span className="text-[11px] font-mono font-bold text-sky-400 w-9 text-right tabular-nums">
              {Math.round(explodeTarget * 100)}%
            </span>
          </div>
        )}
      </div>
    </div>
  );
};
