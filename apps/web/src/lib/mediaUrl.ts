import * as THREE from 'three';

/**
 * Normalizes media URLs for the browser (proxies API uploads through Vite in dev).
 */
export function resolveMediaUrl(url: string): string {
  if (!url) return url;
  if (url.startsWith('/uploads')) return url;
  if (url.startsWith('blob:') || url.startsWith('data:')) return url;

  try {
    const parsed = new URL(url, window.location.origin);
    if (parsed.pathname.startsWith('/uploads')) {
      return `${parsed.pathname}${parsed.search}`;
    }
    if (
      (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1') &&
      parsed.pathname.startsWith('/uploads')
    ) {
      return `${parsed.pathname}${parsed.search}`;
    }
  } catch {
    // not a valid URL
  }

  return url;
}

function loadImageElement(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load image: ${url}`));
    img.src = url;
  });
}

export function createTextureFromImage(
  img: HTMLImageElement | HTMLCanvasElement,
  renderer?: THREE.WebGLRenderer
): THREE.Texture {
  const tex =
    img instanceof HTMLCanvasElement
      ? new THREE.CanvasTexture(img)
      : new THREE.Texture(img);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true;
  if (renderer) {
    tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  } else {
    tex.anisotropy = 8;
  }
  tex.needsUpdate = true;
  return tex;
}

/** Fills frame edge-to-edge (object-cover) — no transparent letterboxing. */
export function createCoverTexture(
  img: HTMLImageElement,
  aspectW: number,
  aspectH: number,
  bgColor = '#0c0618',
  renderer?: THREE.WebGLRenderer
): THREE.Texture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = Math.round(1024 * (aspectH / aspectW));
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const scale = Math.max(canvas.width / img.width, canvas.height / img.height);
  const w = img.width * scale;
  const h = img.height * scale;
  ctx.drawImage(img, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h);

  return createTextureFromImage(canvas, renderer);
}

export function createPlaceholderTexture(label = '📷'): THREE.Texture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 640;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 512, 640);
  grad.addColorStop(0, '#1a1030');
  grad.addColorStop(1, '#2d1b4e');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 640);
  ctx.fillStyle = '#c4b5fd';
  ctx.font = 'bold 28px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label.slice(0, 20), 256, 300);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

async function loadViaFetch(url: string): Promise<HTMLImageElement> {
  const response = await fetch(url, { credentials: 'same-origin' });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const blob = await response.blob();
  const blobUrl = URL.createObjectURL(blob);
  try {
    return await loadImageElement(blobUrl);
  } finally {
    URL.revokeObjectURL(blobUrl);
  }
}

async function loadViaTextureLoader(url: string, renderer?: THREE.WebGLRenderer): Promise<THREE.Texture> {
  const loader = new THREE.TextureLoader();
  loader.setCrossOrigin('anonymous');
  const tex = await loader.loadAsync(url);
  tex.colorSpace = THREE.SRGBColorSpace;
  if (renderer) tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return tex;
}

/** Tries multiple URLs; returns cover-filled opaque texture (no empty edges). */
export async function loadPhotoTexture(
  urls: string[],
  renderer?: THREE.WebGLRenderer,
  aspectW = 3,
  aspectH = 4,
  bgColor = '#0c0618'
): Promise<THREE.Texture> {
  const candidates = [...new Set(urls.filter(Boolean).map(resolveMediaUrl))];

  for (const url of candidates) {
    try {
      const img = await loadViaFetch(url);
      return createCoverTexture(img, aspectW, aspectH, bgColor, renderer);
    } catch {
      // try next method
    }

    try {
      const img = await loadImageElement(url);
      return createCoverTexture(img, aspectW, aspectH, bgColor, renderer);
    } catch {
      // try next method
    }

    try {
      const tex = await loadViaTextureLoader(url, renderer);
      return tex;
    } catch {
      // try next url
    }
  }

  return createPlaceholderTexture('Photo');
}

/** @deprecated Use loadPhotoTexture */
export async function loadImageTexture(
  _loader: THREE.TextureLoader,
  url: string,
  renderer?: THREE.WebGLRenderer
): Promise<THREE.Texture> {
  return loadPhotoTexture([url], renderer);
}
