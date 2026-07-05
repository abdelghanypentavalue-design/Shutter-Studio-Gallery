import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import {
  createRenderer,
  disposeObject,
  easeInOutCubic,
  resizeRenderer,
} from './threeUtils';
import { createCinematicBackground } from './sceneBackground';

interface QRScanReveal3DProps {
  themeColor?: string;
}

const REVEAL_DURATION = 6.5;

export function QRScanReveal3D({ themeColor = '#8B5CF6' }: QRScanReveal3DProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const accent = new THREE.Color(themeColor);
    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x06030f, 0.016);

    const bg = createCinematicBackground(themeColor);
    scene.add(bg.root);

    const camera = new THREE.PerspectiveCamera(
      42,
      container.clientWidth / container.clientHeight,
      0.1,
      200
    );
    camera.position.set(0, 0.5, 18);

    const renderer = createRenderer(container, false);
    const portal = new THREE.Group();
    scene.add(portal);

    scene.add(new THREE.AmbientLight(0xffffff, 0.5));
    const key = new THREE.SpotLight(0xffffff, 3.5, 60, Math.PI / 4, 0.35);
    key.position.set(0, 10, 12);
    scene.add(key);
    const rim = new THREE.PointLight(accent, 4, 50);
    rim.position.set(6, 3, 8);
    scene.add(rim);

    const diamondSize = 3.2;
    const diamondPts = [
      new THREE.Vector3(0, diamondSize, 0),
      new THREE.Vector3(diamondSize, 0, 0),
      new THREE.Vector3(0, -diamondSize, 0),
      new THREE.Vector3(-diamondSize, 0, 0),
      new THREE.Vector3(0, diamondSize, 0),
    ];
    const diamondLine = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(diamondPts),
      new THREE.LineBasicMaterial({ color: accent, transparent: true, opacity: 0.9 })
    );
    diamondLine.rotation.x = Math.PI / 2;
    portal.add(diamondLine);

    const diamondGlow = new THREE.Mesh(
      new THREE.RingGeometry(diamondSize - 0.05, diamondSize + 0.12, 4, 1),
      new THREE.MeshBasicMaterial({
        color: accent,
        transparent: true,
        opacity: 0.25,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    diamondGlow.rotation.x = Math.PI / 2;
    diamondGlow.rotation.z = Math.PI / 4;
    portal.add(diamondGlow);

    const innerDiamond = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(
        diamondPts.map((p) => p.clone().multiplyScalar(0.72))
      ),
      new THREE.LineBasicMaterial({ color: 0xc4b5fd, transparent: true, opacity: 0.6 })
    );
    innerDiamond.rotation.x = Math.PI / 2;
    portal.add(innerDiamond);

    const core = new THREE.Mesh(
      new THREE.CircleGeometry(1.6, 48),
      new THREE.MeshBasicMaterial({
        color: accent,
        transparent: true,
        opacity: 0.35,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    portal.add(core);

    const coreBright = new THREE.Mesh(
      new THREE.CircleGeometry(0.55, 32),
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    portal.add(coreBright);

    const scanLine = new THREE.Mesh(
      new THREE.PlaneGeometry(diamondSize * 2.2, 0.07),
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.7,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    scanLine.position.z = 0.05;
    portal.add(scanLine);

    const rings: THREE.Mesh[] = [];
    [4.2, 5.5, 6.8].forEach((r, i) => {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(r, 0.022 - i * 0.004, 8, 100),
        new THREE.MeshBasicMaterial({
          color: i % 2 === 0 ? accent : 0xc084fc,
          transparent: true,
          opacity: 0.45 - i * 0.1,
        })
      );
      ring.rotation.x = Math.PI / 2.2 + i * 0.2;
      ring.userData.speed = 0.15 + i * 0.05;
      portal.add(ring);
      rings.push(ring);
    });

    const pulseRings: THREE.Mesh[] = [];
    for (let i = 0; i < 3; i++) {
      const pr = new THREE.Mesh(
        new THREE.RingGeometry(0.5, 0.55, 48),
        new THREE.MeshBasicMaterial({
          color: accent,
          transparent: true,
          opacity: 0.5,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        })
      );
      pr.userData.offset = i * 1.8;
      portal.add(pr);
      pulseRings.push(pr);
    }

    const sparkles: THREE.Mesh[] = [];
    for (let i = 0; i < 40; i++) {
      const sp = new THREE.Mesh(
        new THREE.SphereGeometry(0.03 + Math.random() * 0.05, 6, 6),
        new THREE.MeshBasicMaterial({
          color: i % 2 === 0 ? 0xffffff : accent,
          transparent: true,
          opacity: 0.8,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      const a = (i / 40) * Math.PI * 2;
      const dist = 2 + Math.random() * 5;
      sp.position.set(Math.cos(a) * dist, (Math.random() - 0.5) * 3, Math.sin(a) * dist);
      sp.userData.phase = Math.random() * Math.PI * 2;
      sp.userData.speed = 0.5 + Math.random() * 1.2;
      portal.add(sp);
      sparkles.push(sp);
    }

    const clock = new THREE.Clock();
    let raf = 0;
    let revealT = 0;

    const startCam = new THREE.Vector3(0, 0.5, 18);
    const endCam = new THREE.Vector3(0, 0, 7.5);

    const animate = () => {
      raf = requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.05);
      const t = clock.getElapsedTime();

      revealT = Math.min(1, revealT + dt / REVEAL_DURATION);
      const e = easeInOutCubic(revealT);
      camera.position.lerpVectors(startCam, endCam, e);
      camera.lookAt(0, 0, 0);

      bg.tick(t);

      portal.rotation.y = t * 0.12;
      portal.rotation.z = Math.sin(t * 0.3) * 0.04;
      portal.scale.setScalar(0.4 + e * 0.6);

      (diamondLine.material as THREE.LineBasicMaterial).opacity = 0.3 + e * 0.6;
      (innerDiamond.material as THREE.LineBasicMaterial).opacity = 0.2 + e * 0.5;
      (diamondGlow.material as THREE.MeshBasicMaterial).opacity = 0.1 + Math.sin(t * 1.5) * 0.15 + e * 0.2;
      (core.material as THREE.MeshBasicMaterial).opacity = 0.15 + e * 0.35 + Math.sin(t * 2) * 0.1;
      (coreBright.material as THREE.MeshBasicMaterial).opacity = 0.4 + e * 0.5 + Math.sin(t * 2.5) * 0.15;

      scanLine.position.y = Math.sin(t * 2.2) * diamondSize * 0.85;
      (scanLine.material as THREE.MeshBasicMaterial).opacity = 0.3 + Math.sin(t * 3) * 0.35;

      rings.forEach((ring) => {
        ring.rotation.z += (ring.userData.speed as number) * dt;
        ring.rotation.y = Math.sin(t * 0.4) * 0.15;
      });

      pulseRings.forEach((pr) => {
        const offset = pr.userData.offset as number;
        const pulse = ((t * 0.8 + offset) % 3) / 3;
        const scale = 1 + pulse * 4.5;
        pr.scale.setScalar(scale);
        (pr.material as THREE.MeshBasicMaterial).opacity = (1 - pulse) * 0.45 * e;
      });

      sparkles.forEach((sp) => {
        const phase = sp.userData.phase as number;
        const speed = sp.userData.speed as number;
        sp.position.y += Math.sin(t * speed + phase) * 0.012;
        const dist = 2.5 + Math.sin(t * 0.5 + phase) * 2;
        const a = t * 0.3 + phase;
        sp.position.x = Math.cos(a) * dist;
        sp.position.z = Math.sin(a) * dist;
      });

      rim.position.x = Math.sin(t * 0.45) * 8;
      rim.position.z = Math.cos(t * 0.45) * 8;
      key.position.x = Math.sin(t * 0.25) * 4;

      renderer.render(scene, camera);
    };
    animate();

    const onResize = () => resizeRenderer(renderer, camera, container);
    window.addEventListener('resize', onResize);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
      disposeObject(scene);
      renderer.dispose();
      if (renderer.domElement.parentNode) renderer.domElement.parentNode.removeChild(renderer.domElement);
    };
  }, [themeColor]);

  return <div ref={containerRef} className="absolute inset-0" aria-hidden="true" />;
}
