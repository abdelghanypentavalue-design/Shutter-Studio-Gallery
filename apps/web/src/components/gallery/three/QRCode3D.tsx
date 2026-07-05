import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { resolveMediaUrl, loadPhotoTexture } from '@/lib/mediaUrl';
import { createRenderer, disposeObject, resizeRenderer } from './threeUtils';
import { createCinematicBackground } from './sceneBackground';

interface QRCode3DProps {
  qrUrl: string;
  themeColor?: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  /** Static QR for scanning — no rotation. Cinematic reveal runs after scan only. */
  static?: boolean;
}

export function QRCode3D({
  qrUrl,
  themeColor = '#8B5CF6',
  size = 'md',
  className = '',
  static: isStatic = false,
}: QRCode3DProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  const heightClass = size === 'sm' ? 'h-48 w-48' : size === 'lg' ? 'h-80 w-80' : 'h-64 w-64';
  const sizeClass = className.includes('w-full') ? className : `${heightClass} ${className}`;

  if (isStatic) {
    const src = resolveMediaUrl(qrUrl);
    return (
      <div
        className={`relative mx-auto rounded-2xl overflow-hidden ${sizeClass}`}
        aria-label="QR Code"
      >
        <div className="absolute inset-0 bg-gradient-to-br from-violet-950/40 to-[#0a0618] rounded-2xl" />
        <div className="absolute inset-3 rounded-xl border border-violet-500/30 pointer-events-none" />
        <div className="absolute top-3 left-3 w-6 h-6 border-t-2 border-l-2 border-violet-400/70 rounded-tl-sm pointer-events-none" />
        <div className="absolute top-3 right-3 w-6 h-6 border-t-2 border-r-2 border-violet-400/70 rounded-tr-sm pointer-events-none" />
        <div className="absolute bottom-3 left-3 w-6 h-6 border-b-2 border-l-2 border-violet-400/70 rounded-bl-sm pointer-events-none" />
        <div className="absolute bottom-3 right-3 w-6 h-6 border-b-2 border-r-2 border-violet-400/70 rounded-br-sm pointer-events-none" />
        <div className="relative m-5 p-3 bg-white rounded-xl shadow-[0_0_30px_rgba(139,92,246,0.2)]">
          <img src={src} alt="Event QR Code" className="w-full h-full object-contain" draggable={false} />
        </div>
      </div>
    );
  }

  useEffect(() => {
    const container = containerRef.current;
    if (!container || !qrUrl) return;

    const scene = new THREE.Scene();
    const accent = new THREE.Color(themeColor);
    const bg = createCinematicBackground(themeColor);
    scene.add(bg.root);
    scene.fog = new THREE.FogExp2(0x08041a, 0.04);

    const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
    camera.position.set(0, 0, 5.5);

    const renderer = createRenderer(container, true);
    renderer.setClearColor(0x000000, 0);

    const qrGroup = new THREE.Group();
    scene.add(qrGroup);

    const glowFrame = new THREE.Mesh(
      new THREE.PlaneGeometry(2.85, 2.85),
      new THREE.MeshBasicMaterial({
        color: accent,
        transparent: true,
        opacity: 0.15,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    glowFrame.position.z = -0.08;
    qrGroup.add(glowFrame);

    const backPlate = new THREE.Mesh(
      new THREE.PlaneGeometry(2.5, 2.5),
      new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.1, roughness: 0.2 })
    );
    qrGroup.add(backPlate);

    const qrPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(2.2, 2.2),
      new THREE.MeshBasicMaterial({ color: 0xffffff })
    );
    qrPlane.position.z = 0.04;
    qrGroup.add(qrPlane);

    scene.add(new THREE.AmbientLight(0xffffff, 0.6));
    const spot = new THREE.PointLight(accent, 2, 20);
    spot.position.set(2, 2, 4);
    scene.add(spot);

    loadPhotoTexture([qrUrl], renderer, 1, 1, '#ffffff').then((tex) => {
      qrPlane.material = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false });
    });

    const clock = new THREE.Clock();
    let raf = 0;

    const animate = () => {
      raf = requestAnimationFrame(animate);
      const t = clock.getElapsedTime();
      bg.tick(t);
      (glowFrame.material as THREE.MeshBasicMaterial).opacity = 0.12 + Math.sin(t * 1.5) * 0.06;
      renderer.render(scene, camera);
    };
    animate();

    const onResize = () => {
      const w = container.clientWidth;
      const h = container.clientHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);
    onResize();

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
      disposeObject(scene);
      renderer.dispose();
      if (renderer.domElement.parentNode) renderer.domElement.parentNode.removeChild(renderer.domElement);
    };
  }, [qrUrl, themeColor]);

  return (
    <div
      ref={containerRef}
      className={`relative mx-auto rounded-2xl overflow-hidden ${sizeClass}`}
      aria-label="QR Code preview"
    />
  );
}
