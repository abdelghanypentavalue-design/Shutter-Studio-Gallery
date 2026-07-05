import { useEffect, useRef, type RefObject } from 'react';
import * as THREE from 'three';

export function useThreeCleanup(cleanupRef: RefObject<(() => void) | null>) {
  useEffect(() => () => cleanupRef.current?.(), []);
}

export function createRenderer(container: HTMLElement, alpha = true) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha, powerPreference: 'high-performance' });
  const dpr = Math.min(window.devicePixelRatio, 2);
  renderer.setPixelRatio(dpr);
  renderer.setSize(container.clientWidth, container.clientHeight);
  renderer.setClearColor(0x050208, alpha ? 0 : 1);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  container.appendChild(renderer.domElement);
  return renderer;
}

export function resizeRenderer(
  renderer: THREE.WebGLRenderer,
  camera: THREE.PerspectiveCamera,
  container: HTMLElement
) {
  const w = container.clientWidth;
  const h = container.clientHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
}

/** Smooth ease-in-out — Apple-style camera moves */
export function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
}

export function easeOutCubic(t: number): number {
  return 1 - (1 - t) ** 3;
}

/** Ideal camera distance to frame a subject with comfortable margins */
export function idealCameraDistance(
  camera: THREE.PerspectiveCamera,
  width: number,
  height: number,
  margin = 1.32
): number {
  const fovRad = (camera.fov * Math.PI) / 180;
  const maxDim = Math.max(width, height);
  return (maxDim / (2 * Math.tan(fovRad / 2))) * margin;
}

const _camDir = new THREE.Vector3();
const _right = new THREE.Vector3();
const _up = new THREE.Vector3();
const _basis = new THREE.Matrix4();

/** Align object +Z axis toward the camera — photo front always visible */
export function orientToCamera(object: THREE.Object3D, camera: THREE.Camera) {
  _camDir.subVectors(camera.position, object.position).normalize();
  _right.crossVectors(_up.set(0, 1, 0), _camDir);
  if (_right.lengthSq() < 0.0001) _right.set(1, 0, 0);
  _right.normalize();
  _up.crossVectors(_camDir, _right);
  _basis.makeBasis(_right, _up, _camDir);
  object.quaternion.setFromRotationMatrix(_basis);
}

export function disposeObject(obj: THREE.Object3D) {
  obj.traverse((child) => {
    const mesh = child as THREE.Mesh;
    mesh.geometry?.dispose();
    if (Array.isArray(mesh.material)) {
      mesh.material.forEach((m) => {
        m.dispose();
        Object.values(m).forEach((v) => {
          if (v instanceof THREE.Texture) v.dispose();
        });
      });
    } else if (mesh.material) {
      mesh.material.dispose();
      const mat = mesh.material as THREE.MeshStandardMaterial;
      mat.map?.dispose();
    }
  });
}
