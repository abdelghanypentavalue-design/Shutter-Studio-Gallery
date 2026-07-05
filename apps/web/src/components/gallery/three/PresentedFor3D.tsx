import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  createRenderer,
  disposeObject,
  easeInOutCubic,
  idealCameraDistance,
  orientToCamera,
  resizeRenderer,
} from './threeUtils';
import { loadPhotoTexture } from '@/lib/mediaUrl';
import { createCinematicBackground } from './sceneBackground';

interface PresentedFor3DProps {
  clientName: string;
  frontUrl?: string | null;
  backUrl?: string | null;
  logoUrl?: string | null;
  themeColor?: string;
}

const CARD_W = 4.4;
const CARD_H = 3.3;
const INTRO_DURATION = 3.2;

export function PresentedFor3D({
  clientName,
  frontUrl,
  logoUrl,
  themeColor = '#8B5CF6',
}: PresentedFor3DProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const accent = new THREE.Color(themeColor);
    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x08041a, 0.014);

    const bg = createCinematicBackground(themeColor);
    scene.add(bg.root);

    const camera = new THREE.PerspectiveCamera(38, container.clientWidth / container.clientHeight, 0.1, 200);
    const endZ = idealCameraDistance(camera, CARD_W, CARD_H, 1.35);
    const startZ = endZ * 2.4;
    camera.position.set(0, 0.1, startZ);

    const renderer = createRenderer(container, false);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableZoom = false;
    controls.enablePan = false;
    controls.enableRotate = false;
    controls.target.set(0, 0, 0);

    scene.add(new THREE.AmbientLight(0xffffff, 0.65));
    const key = new THREE.SpotLight(0xffffff, 3, 50, Math.PI / 4, 0.4);
    key.position.set(0, 8, endZ + 3);
    scene.add(key);
    const rim = new THREE.PointLight(accent, 3.5, 50);
    rim.position.set(5, 2, endZ);
    scene.add(rim);

    const card = new THREE.Group();
    scene.add(card);

    const frame = new THREE.Mesh(
      new THREE.PlaneGeometry(CARD_W + 0.14, CARD_H + 0.14),
      new THREE.MeshStandardMaterial({
        color: 0x120a20,
        metalness: 0.85,
        roughness: 0.2,
        emissive: accent,
        emissiveIntensity: 0.12,
      })
    );
    frame.position.z = -0.03;
    card.add(frame);

    const glow = new THREE.Mesh(
      new THREE.PlaneGeometry(CARD_W + 0.5, CARD_H + 0.5),
      new THREE.MeshBasicMaterial({
        color: accent,
        transparent: true,
        opacity: 0.22,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    glow.position.z = -0.05;
    card.add(glow);

    const photo = new THREE.Mesh(
      new THREE.PlaneGeometry(CARD_W, CARD_H),
      new THREE.MeshBasicMaterial({ color: 0x1a1030, toneMapped: false })
    );
    photo.position.z = 0.02;
    card.add(photo);

    const applyTexture = (tex: THREE.Texture) => {
      const prev = photo.material as THREE.Material;
      photo.material = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false });
      prev.dispose();
    };

    const makeFallbackTexture = (label: string) => {
      const canvas = document.createElement('canvas');
      canvas.width = 1024;
      canvas.height = 768;
      const ctx = canvas.getContext('2d')!;
      const grad = ctx.createLinearGradient(0, 0, 1024, 768);
      grad.addColorStop(0, '#1a1030');
      grad.addColorStop(1, '#2d1b4e');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 1024, 768);
      ctx.fillStyle = '#e9d5ff';
      ctx.font = 'bold 72px Inter, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, 512, 340);
      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    };

    const urls = [frontUrl, logoUrl].filter(Boolean) as string[];
    if (urls.length > 0) {
      loadPhotoTexture(urls, renderer, CARD_W, CARD_H, '#1a1030')
        .then(applyTexture)
        .catch(() => applyTexture(makeFallbackTexture(clientName)));
    } else {
      applyTexture(makeFallbackTexture(clientName));
    }

    const rings: THREE.Mesh[] = [];
    [5.8, 7.5, 5].forEach((r, i) => {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(r, 0.03 - i * 0.004, 8, 120),
        new THREE.MeshBasicMaterial({
          color: i % 2 === 0 ? accent : 0xc084fc,
          transparent: true,
          opacity: 0.5 - i * 0.08,
        })
      );
      ring.rotation.x = Math.PI / 2.15 + i * 0.18;
      ring.userData.speed = 0.1 + i * 0.04;
      scene.add(ring);
      rings.push(ring);
    });

    const sparkles: THREE.Mesh[] = [];
    for (let i = 0; i < 24; i++) {
      const sp = new THREE.Mesh(
        new THREE.SphereGeometry(0.04 + Math.random() * 0.06, 6, 6),
        new THREE.MeshBasicMaterial({
          color: i % 3 === 0 ? 0xffffff : accent,
          transparent: true,
          opacity: 0.7,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      const a = (i / 24) * Math.PI * 2;
      sp.position.set(Math.cos(a) * 6, (Math.random() - 0.5) * 4, Math.sin(a) * 6);
      sp.userData.phase = Math.random() * Math.PI * 2;
      sp.userData.orbit = 5 + Math.random() * 2;
      scene.add(sp);
      sparkles.push(sp);
    }

    const clock = new THREE.Clock();
    let raf = 0;
    let introT = 0;

    const startPos = new THREE.Vector3(0, 0.1, startZ);
    const endPos = new THREE.Vector3(0, 0, endZ);

    const animate = () => {
      raf = requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.05);
      const t = clock.getElapsedTime();
      bg.tick(t);

      if (introT < 1) {
        introT = Math.min(1, introT + dt / INTRO_DURATION);
        const e = easeInOutCubic(introT);
        camera.position.lerpVectors(startPos, endPos, e);
        card.scale.setScalar(THREE.MathUtils.lerp(0.65, 1, e));
      } else {
        card.scale.setScalar(1 + Math.sin(t * 0.8) * 0.015);
      }

      orientToCamera(card, camera);
      card.rotateY(Math.sin(t * 0.35) * 0.03);

      rim.position.x = Math.sin(t * 0.5) * 7;
      rim.position.z = endZ + Math.cos(t * 0.5) * 2.5;
      (glow.material as THREE.MeshBasicMaterial).opacity = 0.18 + Math.sin(t * 1.2) * 0.08;

      rings.forEach((ring) => {
        ring.rotation.z += (ring.userData.speed as number) * dt;
        ring.rotation.y = Math.sin(t * 0.4) * 0.1;
      });

      sparkles.forEach((sp, i) => {
        const phase = sp.userData.phase as number;
        const orbit = sp.userData.orbit as number;
        const a = t * 0.25 + phase + i * 0.3;
        sp.position.x = Math.cos(a) * orbit;
        sp.position.z = Math.sin(a) * orbit;
        sp.position.y = Math.sin(t * 0.9 + phase) * 2;
      });

      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    const onResize = () => resizeRenderer(renderer, camera, container);
    window.addEventListener('resize', onResize);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
      controls.dispose();
      disposeObject(scene);
      renderer.dispose();
      if (renderer.domElement.parentNode) renderer.domElement.parentNode.removeChild(renderer.domElement);
    };
  }, [clientName, frontUrl, logoUrl, themeColor]);

  return <div ref={containerRef} className="absolute inset-0" aria-hidden="true" />;
}
