import * as THREE from 'three';

export interface CinematicBackground {
  root: THREE.Group;
  tick: (elapsed: number) => void;
}

function makeGradientCanvas(c1: string, c2: string, c3: string): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  const g = ctx.createLinearGradient(0, 0, 512, 512);
  g.addColorStop(0, c1);
  g.addColorStop(0.5, c2);
  g.addColorStop(1, c3);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 512);
  return canvas;
}

export function createCinematicBackground(themeColor: string): CinematicBackground {
  const root = new THREE.Group();
  const accent = new THREE.Color(themeColor);

  const domeCanvas = makeGradientCanvas(themeColor, '#12082a', '#030108');
  const domeTex = new THREE.CanvasTexture(domeCanvas);
  domeTex.colorSpace = THREE.SRGBColorSpace;
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(60, 48, 48),
    new THREE.MeshBasicMaterial({ map: domeTex, side: THREE.BackSide, fog: false })
  );
  root.add(dome);

  const auroras: THREE.Mesh[] = [];
  for (let i = 0; i < 7; i++) {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 128;
    const ctx = canvas.getContext('2d')!;
    const grad = ctx.createLinearGradient(0, 0, 512, 0);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(0.3, themeColor + '66');
    grad.addColorStop(0.5, '#c084fc77');
    grad.addColorStop(0.7, themeColor + '55');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 40, 512, 48);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const aurora = new THREE.Mesh(
      new THREE.PlaneGeometry(32, 8),
      new THREE.MeshBasicMaterial({
        map: tex,
        transparent: true,
        opacity: 0.5,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    aurora.position.set(Math.cos(i * 1.1) * 14, 5 + i * 0.6, Math.sin(i * 1.1) * 14 - 10);
    aurora.rotation.y = i * 0.75;
    aurora.userData.phase = i * 0.8;
    root.add(aurora);
    auroras.push(aurora);
  }

  const orbs: THREE.Mesh[] = [];
  for (let i = 0; i < 28; i++) {
    const orb = new THREE.Mesh(
      new THREE.SphereGeometry(0.12 + Math.random() * 0.45, 12, 12),
      new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? accent : 0xc084fc,
        transparent: true,
        opacity: 0.3 + Math.random() * 0.35,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    orb.position.set((Math.random() - 0.5) * 35, (Math.random() - 0.5) * 14, (Math.random() - 0.5) * 25 - 5);
    orb.userData.phase = Math.random() * Math.PI * 2;
    orb.userData.speed = 0.4 + Math.random() * 0.8;
    root.add(orb);
    orbs.push(orb);
  }

  const starCount = 2400;
  const positions = new Float32Array(starCount * 3);
  const starSizes = new Float32Array(starCount);
  for (let i = 0; i < starCount; i++) {
    positions[i * 3] = (Math.random() - 0.5) * 80;
    positions[i * 3 + 1] = (Math.random() - 0.5) * 45;
    positions[i * 3 + 2] = (Math.random() - 0.5) * 55 - 10;
    starSizes[i] = 0.06 + Math.random() * 0.14;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  starGeo.setAttribute('size', new THREE.BufferAttribute(starSizes, 1));
  const stars = new THREE.Points(
    starGeo,
    new THREE.PointsMaterial({
      color: 0xffffff,
      size: 0.12,
      transparent: true,
      opacity: 0.75,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      sizeAttenuation: true,
    })
  );
  root.add(stars);

  const grid = new THREE.Mesh(
    new THREE.PlaneGeometry(90, 90, 45, 45),
    new THREE.MeshBasicMaterial({
      color: accent,
      wireframe: true,
      transparent: true,
      opacity: 0.1,
    })
  );
  grid.rotation.x = -Math.PI / 2;
  grid.position.y = -3.5;
  root.add(grid);

  const pulseRing = new THREE.Mesh(
    new THREE.RingGeometry(4, 4.15, 64),
    new THREE.MeshBasicMaterial({
      color: accent,
      transparent: true,
      opacity: 0.25,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  pulseRing.rotation.x = -Math.PI / 2;
  pulseRing.position.y = -3.48;
  root.add(pulseRing);

  const tick = (elapsed: number) => {
    dome.rotation.y = elapsed * 0.025;
    stars.rotation.y = elapsed * 0.012;
    stars.rotation.x = Math.sin(elapsed * 0.1) * 0.02;
    grid.material.opacity = 0.07 + Math.sin(elapsed * 0.9) * 0.04;
    grid.rotation.z = elapsed * 0.015;

    const pulseScale = 1 + Math.sin(elapsed * 0.7) * 0.08;
    pulseRing.scale.set(pulseScale, pulseScale, 1);
    (pulseRing.material as THREE.MeshBasicMaterial).opacity = 0.15 + Math.sin(elapsed * 0.7) * 0.12;

    auroras.forEach((a, i) => {
      const phase = a.userData.phase as number;
      a.position.y = 5 + i * 0.6 + Math.sin(elapsed * 0.55 + phase) * 0.8;
      a.position.x += Math.sin(elapsed * 0.3 + phase) * 0.008;
      a.rotation.z = Math.sin(elapsed * 0.35 + phase) * 0.2;
      a.rotation.y = phase + elapsed * 0.05;
      (a.material as THREE.MeshBasicMaterial).opacity = 0.35 + Math.sin(elapsed * 0.8 + phase) * 0.2;
    });

    orbs.forEach((orb) => {
      const phase = orb.userData.phase as number;
      const speed = orb.userData.speed as number;
      orb.position.y += Math.sin(elapsed * speed + phase) * 0.006;
      orb.position.x += Math.cos(elapsed * speed * 0.7 + phase) * 0.005;
      orb.position.z += Math.sin(elapsed * speed * 0.5 + phase) * 0.004;
      const s = 1 + Math.sin(elapsed * 1.5 + phase) * 0.15;
      orb.scale.setScalar(s);
    });
  };

  return { root, tick };
}
