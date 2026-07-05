import { useCallback, useEffect, useRef, useState } from 'react';
import { Maximize2, Minimize2 } from 'lucide-react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { Media } from '@shutter-studio/shared';
import { loadPhotoTexture } from '@/lib/mediaUrl';
import { createRenderer, disposeObject, easeInOutCubic, orientToCamera, resizeRenderer } from './threeUtils';
import { createCinematicBackground } from './sceneBackground';

interface Gallery3DViewerProps {
  items: Media[];
  onSelect: (item: Media) => void;
  themeColor?: string;
}

interface PhotoFrame {
  group: THREE.Group;
  photo: THREE.Mesh;
  glow: THREE.Mesh;
  item: Media;
  phase: number;
  ringRadius: number;
  baseAngle: number;
  baseY: number;
  helixAmp: number;
  helixFreq: number;
  orbitSpeed: number;
  layer: number;
  entrance: number;
}

const FRAME_W = 1.95;
const FRAME_H = 2.55;
const INTRO_DURATION = 3.6;
const LAYER_COUNT = 3;

function fitCameraToGallery(camera: THREE.PerspectiveCamera, controls: OrbitControls, maxRadius: number) {
  const fovRad = (camera.fov * Math.PI) / 180;
  const spread = maxRadius * 2.2 + FRAME_W * 2;
  const endDist = (spread / (2 * Math.tan(fovRad / 2))) * 1.15;
  const endY = 1.8;
  const endZ = Math.max(endDist, 13);

  const endPos = new THREE.Vector3(0, endY, endZ);
  const startPos = new THREE.Vector3(0, endY + 3, endZ + endDist * 0.85);

  camera.position.copy(startPos);
  controls.target.set(0, 0.5, 0);
  controls.minDistance = Math.max(endDist * 0.6, 8);
  controls.maxDistance = endDist * 2.3;
  controls.update();

  return { start: startPos, end: endPos };
}

function computeOrbitPosition(
  frame: PhotoFrame,
  spin: number,
  elapsed: number,
  out: THREE.Vector3
) {
  const angle = frame.baseAngle + spin * frame.orbitSpeed;
  const breathe = Math.sin(elapsed * 0.55 + frame.phase) * 0.35;
  const r = frame.ringRadius + breathe;
  const helixY = Math.sin(angle * frame.helixFreq + frame.phase) * frame.helixAmp;
  const yWave = Math.sin(elapsed * 0.4 + frame.phase * 1.7) * 0.2;

  const ellipse = frame.layer === 1 ? 0.82 : frame.layer === 2 ? 0.9 : 0.75;
  out.set(
    Math.cos(angle) * r,
    frame.baseY + helixY + yWave,
    Math.sin(angle) * r * ellipse
  );
}

export function Gallery3DViewer({ items, onSelect, themeColor = '#8B5CF6' }: Gallery3DViewerProps) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const onSelectRef = useRef(onSelect);
  const [loading, setLoading] = useState(true);
  const [loadProgress, setLoadProgress] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  onSelectRef.current = onSelect;

  const toggleFullscreen = useCallback(async () => {
    const el = wrapperRef.current;
    if (!el) return;
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        await el.requestFullscreen();
      }
    } catch {
      // user cancelled or browser blocked
    }
  }, []);

  useEffect(() => {
    const onFullscreenChange = () => {
      const active = document.fullscreenElement === wrapperRef.current;
      setIsFullscreen(active);
      window.dispatchEvent(new Event('resize'));
    };
    document.addEventListener('fullscreenchange', onFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', onFullscreenChange);
  }, []);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || items.length === 0) return;

    const photos = items
      .filter((m) => m.type === 'photo')
      .sort((a, b) => (a.is_highlight === b.is_highlight ? a.sort_order - b.sort_order : a.is_highlight ? -1 : 1))
      .slice(0, 48);

    if (photos.length === 0) {
      setLoading(false);
      return;
    }

    let disposed = false;
    setLoading(true);
    setLoadProgress(0);

    const accent = new THREE.Color(themeColor);
    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x0a0618, 0.008);

    const cinematicBg = createCinematicBackground(themeColor);
    scene.add(cinematicBg.root);

    const camera = new THREE.PerspectiveCamera(42, container.clientWidth / container.clientHeight, 0.1, 300);
    camera.position.set(0, 3, 30);

    const renderer = createRenderer(container, false);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.autoRotate = false;
    controls.autoRotateSpeed = 0.55;
    controls.maxPolarAngle = Math.PI / 1.65;
    controls.minPolarAngle = Math.PI / 4;
    controls.target.set(0, 0.5, 0);

    scene.add(new THREE.AmbientLight(0xffffff, 0.6));
    scene.add(new THREE.HemisphereLight(0x9b7fff, 0x0a0510, 0.7));

    const keyLight = new THREE.SpotLight(0xffffff, 3.2, 70, Math.PI / 5, 0.3, 1);
    keyLight.position.set(0, 16, 16);
    scene.add(keyLight);

    const rimLight = new THREE.PointLight(accent, 4, 55);
    rimLight.position.set(-10, 5, 12);
    scene.add(rimLight);

    const rimLight2 = new THREE.PointLight(0x818cf8, 2.5, 50);
    rimLight2.position.set(10, 3, -8);
    scene.add(rimLight2);

    const galleryRoot = new THREE.Group();
    scene.add(galleryRoot);

    const orbitTrails: THREE.Mesh[] = [];
    for (let l = 0; l < LAYER_COUNT; l++) {
      const trailRadius = 6.5 + l * 3;
      const trail = new THREE.Mesh(
        new THREE.TorusGeometry(trailRadius, 0.015, 8, 96),
        new THREE.MeshBasicMaterial({
          color: accent,
          transparent: true,
          opacity: 0.12 - l * 0.025,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      trail.rotation.x = Math.PI / 2 + l * 0.15;
      trail.position.y = (l - 1) * 0.8;
      trail.userData.layer = l;
      galleryRoot.add(trail);
      orbitTrails.push(trail);
    }

    const photoFrames: PhotoFrame[] = [];
    const count = photos.length;
    const layerCounts = new Array(LAYER_COUNT).fill(0);
    const maxRadius = 6.5 + (LAYER_COUNT - 1) * 3;

    let cameraStart = new THREE.Vector3(0, 3, 30);
    let cameraEnd = new THREE.Vector3(0, 2, 18);

    const buildGallery = async () => {
      for (let i = 0; i < count; i++) {
        if (disposed) return;
        const item = photos[i];
        const layer = i % LAYER_COUNT;
        const idxInLayer = layerCounts[layer]++;
        const itemsInLayer = Math.ceil(count / LAYER_COUNT);
        const baseAngle = (idxInLayer / itemsInLayer) * Math.PI * 2 + layer * ((Math.PI * 2) / LAYER_COUNT);
        const ringRadius = 6.5 + layer * 3 + (idxInLayer % 2) * 0.6;
        const baseY = (layer - 1) * 1.4 + Math.sin(i * 1.1) * 0.6;
        const helixAmp = 0.5 + layer * 0.35;
        const helixFreq = 2 + layer * 0.5;
        const orbitSpeed = layer === 0 ? 1 : layer === 1 ? -0.75 : 0.55;

        const tex = await loadPhotoTexture(
          [item.url, item.thumbnail_url || ''],
          renderer,
          FRAME_W,
          FRAME_H,
          '#0c0618'
        );

        setLoadProgress(Math.round(((i + 1) / count) * 100));

        const frameGroup = new THREE.Group();
        frameGroup.userData.item = item;

        const glow = new THREE.Mesh(
          new THREE.PlaneGeometry(FRAME_W + 0.4, FRAME_H + 0.4),
          new THREE.MeshBasicMaterial({
            color: accent,
            transparent: true,
            opacity: 0.15,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          })
        );
        glow.position.z = -0.06;
        frameGroup.add(glow);

        const border = new THREE.Mesh(
          new THREE.PlaneGeometry(FRAME_W + 0.1, FRAME_H + 0.1),
          new THREE.MeshStandardMaterial({
            color: 0x120a20,
            metalness: 0.85,
            roughness: 0.18,
            emissive: accent,
            emissiveIntensity: 0.1,
          })
        );
        border.position.z = -0.03;
        frameGroup.add(border);

        const photo = new THREE.Mesh(
          new THREE.PlaneGeometry(FRAME_W, FRAME_H),
          new THREE.MeshBasicMaterial({ map: tex, toneMapped: false })
        );
        photo.position.z = 0.01;
        frameGroup.add(photo);

        frameGroup.scale.setScalar(0.001);
        galleryRoot.add(frameGroup);

        photoFrames.push({
          group: frameGroup,
          photo,
          glow,
          item,
          phase: i * 0.65,
          ringRadius,
          baseAngle,
          baseY,
          helixAmp,
          helixFreq,
          orbitSpeed,
          layer,
          entrance: 0,
        });
      }

      if (!disposed) {
        const cam = fitCameraToGallery(camera, controls, maxRadius);
        cameraStart = cam.start;
        cameraEnd = cam.end;
        camera.position.copy(cameraStart);
        const pos = new THREE.Vector3();
        photoFrames.forEach((frame) => {
          computeOrbitPosition(frame, 0, 0, pos);
          frame.group.position.copy(pos);
          orientToCamera(frame.group, camera);
        });
        setLoading(false);
      }
    };

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const orbitPos = new THREE.Vector3();
    let hovered: PhotoFrame | null = null;
    const clock = new THREE.Clock();
    let introT = 0;
    let globalSpin = 0;
    let introDone = false;

    const onPointerMove = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    };

    const onClick = () => {
      if (hovered?.item) onSelectRef.current(hovered.item);
    };

    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('click', onClick);

    let raf = 0;
    const animate = () => {
      raf = requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.05);
      const elapsed = clock.getElapsedTime();

      if (introT < 1) {
        introT = Math.min(1, introT + dt / INTRO_DURATION);
        const e = easeInOutCubic(introT);
        camera.position.lerpVectors(cameraStart, cameraEnd, e);
        if (introT >= 1) {
          introDone = true;
          controls.autoRotate = true;
        }
      }

      if (introDone) globalSpin += dt * 0.22;

      galleryRoot.rotation.y = Math.sin(elapsed * 0.18) * 0.08;
      galleryRoot.rotation.x = Math.sin(elapsed * 0.25) * 0.04;
      galleryRoot.position.y = Math.sin(elapsed * 0.35) * 0.15;

      orbitTrails.forEach((trail, l) => {
        trail.rotation.z = globalSpin * (l === 1 ? -0.5 : 0.35) + elapsed * 0.1 * (l + 1);
        trail.position.y = (l - 1) * 0.8 + Math.sin(elapsed * 0.4 + l) * 0.25;
        (trail.material as THREE.MeshBasicMaterial).opacity =
          0.1 + Math.sin(elapsed * 0.8 + l * 1.2) * 0.05;
      });

      photoFrames.forEach((frame, i) => {
        const delay = i * 0.03;
        const raw = Math.max(0, Math.min(1, (introT - delay) / 0.48));
        frame.entrance = easeInOutCubic(raw);

        computeOrbitPosition(frame, globalSpin, elapsed, orbitPos);
        frame.group.position.copy(orbitPos);
        orientToCamera(frame.group, camera);
        frame.group.rotateY(Math.sin(elapsed * 0.5 + frame.phase) * 0.035);

        const dist = frame.group.position.distanceTo(camera.position);
        const depthScale = THREE.MathUtils.clamp(THREE.MathUtils.mapLinear(dist, 9, 24, 1.1, 0.82), 0.8, 1.12);
        const hoverScale = hovered === frame ? 1.08 : 1;
        frame.group.scale.setScalar(Math.max(0.001, frame.entrance) * depthScale * hoverScale);

        const isHovered = hovered === frame;
        (frame.glow.material as THREE.MeshBasicMaterial).opacity =
          isHovered ? 0.5 : 0.13 + Math.sin(elapsed * 1.4 + frame.phase) * 0.06;
      });

      cinematicBg.tick(elapsed);

      keyLight.position.x = Math.sin(elapsed * 0.35) * 6;
      keyLight.position.z = 14 + Math.cos(elapsed * 0.35) * 4;
      rimLight.position.x = Math.sin(elapsed * 0.45) * 12;
      rimLight.position.z = Math.cos(elapsed * 0.45) * 12;
      rimLight2.position.x = Math.cos(elapsed * 0.3) * 10;
      rimLight2.position.z = Math.sin(elapsed * 0.3) * 10;

      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(photoFrames.map((f) => f.photo));
      const hitFrame = hits[0] ? photoFrames.find((f) => f.photo === hits[0].object) : undefined;

      if (hovered && hovered !== hitFrame) {
        hovered = null;
        renderer.domElement.style.cursor = 'grab';
        if (introDone) controls.autoRotate = true;
      }
      if (hitFrame && hitFrame !== hovered) {
        hovered = hitFrame;
        renderer.domElement.style.cursor = 'pointer';
        controls.autoRotate = false;
      }

      controls.update();
      renderer.render(scene, camera);
    };

    buildGallery().then(() => {
      if (!disposed) animate();
    });

    const onResize = () => resizeRenderer(renderer, camera, container);
    window.addEventListener('resize', onResize);

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('click', onClick);
      controls.dispose();
      disposeObject(scene);
      renderer.dispose();
      if (renderer.domElement.parentNode) renderer.domElement.parentNode.removeChild(renderer.domElement);
    };
  }, [items, themeColor]);

  return (
    <div
      ref={wrapperRef}
      className={
        isFullscreen
          ? 'fixed inset-0 z-[60] h-screen w-screen overflow-hidden bg-[#0a0618]'
          : 'relative w-full h-[75vh] min-h-[420px] rounded-2xl overflow-hidden border border-violet-500/25 shadow-[0_0_60px_rgba(139,92,246,0.15)]'
      }
    >
      <div ref={containerRef} className="absolute inset-0 bg-[#0a0618]" />
      {loading && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#030108]/95 z-10 backdrop-blur-sm">
          <div className="relative w-14 h-14 mb-5">
            <div className="absolute inset-0 border-2 border-violet-500/30 rounded-full" />
            <div className="absolute inset-0 border-2 border-violet-400 border-t-transparent rounded-full animate-spin" />
          </div>
          <p className="text-sm text-violet-300 font-medium">Preparing 3D gallery…</p>
          <p className="text-xs text-violet-500/70 mt-1">{loadProgress}%</p>
        </div>
      )}
      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 px-5 py-2.5 rounded-full glass text-xs text-slate-300 pointer-events-none z-10 border border-violet-500/20">
        ✦ Drag to orbit · Scroll to zoom · Click photo to enlarge
        {isFullscreen && ' · Esc to exit'}
      </div>
      <div className="absolute top-4 right-4 flex items-center gap-2 z-10">
        <button
          type="button"
          onClick={toggleFullscreen}
          className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-violet-500/15 border border-violet-500/30 text-xs text-violet-200 hover:bg-violet-500/25 hover:text-white transition-colors"
          aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
          title={isFullscreen ? 'Exit fullscreen' : 'Full screen'}
        >
          {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          {isFullscreen ? 'Exit' : 'Full Screen'}
        </button>
        <span className="px-3 py-1 rounded-full bg-violet-500/10 border border-violet-500/20 text-[10px] text-violet-300 uppercase tracking-widest pointer-events-none">
          3D Gallery
        </span>
      </div>
    </div>
  );
}
