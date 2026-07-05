import { useEffect, useRef, useCallback } from 'react';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  hue: number;
}

export function IntroCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rafRef = useRef<number>(0);
  const particlesRef = useRef<Particle[]>([]);
  const flashRef = useRef(0);
  const rayAngleRef = useRef(0);
  const timeRef = useRef(0);

  const initParticles = useCallback((w: number, h: number, count: number) => {
    particlesRef.current = Array.from({ length: count }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      vx: (Math.random() - 0.5) * 0.4,
      vy: (Math.random() - 0.5) * 0.4,
      size: Math.random() * 2.5 + 0.5,
      alpha: Math.random() * 0.6 + 0.2,
      hue: 260 + Math.random() * 40,
    }));
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    const isMobile = window.innerWidth < 768;
    const particleCount = isMobile ? 120 : 280;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio, 2);
      canvas.width = window.innerWidth * dpr;
      canvas.height = window.innerHeight * dpr;
      canvas.style.width = `${window.innerWidth}px`;
      canvas.style.height = `${window.innerHeight}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (particlesRef.current.length === 0) {
        initParticles(window.innerWidth, window.innerHeight, particleCount);
      }
    };

    resize();
    window.addEventListener('resize', resize);

    const drawRays = (w: number, h: number, angle: number, intensity: number) => {
      const cx = w / 2;
      const cy = h / 2;
      const rays = 12;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(angle);
      for (let i = 0; i < rays; i++) {
        ctx.save();
        ctx.rotate((i / rays) * Math.PI * 2);
        const grad = ctx.createLinearGradient(0, 0, 0, h * 0.8);
        grad.addColorStop(0, `rgba(168, 85, 247, ${0.18 * intensity})`);
        grad.addColorStop(0.4, `rgba(139, 92, 246, ${0.08 * intensity})`);
        grad.addColorStop(1, 'rgba(139, 92, 246, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(-30, h * 0.75);
        ctx.lineTo(30, h * 0.75);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    };

    const draw = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      timeRef.current += 0.016;
      rayAngleRef.current += 0.003;

      ctx.clearRect(0, 0, w, h);

      // Ambient nebula glow
      const nebula = ctx.createRadialGradient(w / 2, h * 0.4, 0, w / 2, h * 0.4, w * 0.6);
      nebula.addColorStop(0, 'rgba(139, 92, 246, 0.12)');
      nebula.addColorStop(0.5, 'rgba(88, 28, 135, 0.06)');
      nebula.addColorStop(1, 'rgba(10, 6, 18, 0)');
      ctx.fillStyle = nebula;
      ctx.fillRect(0, 0, w, h);

      drawRays(w, h, rayAngleRef.current, 1);

      // Particles
      for (const p of particlesRef.current) {
        p.x += p.vx;
        p.y += p.vy;
        if (p.x < 0) p.x = w;
        if (p.x > w) p.x = 0;
        if (p.y < 0) p.y = h;
        if (p.y > h) p.y = 0;

        const flicker = 0.7 + Math.sin(timeRef.current * 3 + p.x) * 0.3;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fillStyle = `hsla(${p.hue}, 80%, 70%, ${p.alpha * flicker})`;
        ctx.fill();

        if (p.size > 1.5) {
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * 3, 0, Math.PI * 2);
          ctx.fillStyle = `hsla(${p.hue}, 90%, 60%, ${p.alpha * 0.15})`;
          ctx.fill();
        }
      }

      // Camera flash bloom
      if (flashRef.current > 0) {
        const flash = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w * 0.5);
        flash.addColorStop(0, `rgba(255, 255, 255, ${flashRef.current * 0.9})`);
        flash.addColorStop(0.3, `rgba(200, 180, 255, ${flashRef.current * 0.4})`);
        flash.addColorStop(1, 'rgba(139, 92, 246, 0)');
        ctx.fillStyle = flash;
        ctx.fillRect(0, 0, w, h);
        flashRef.current *= 0.92;
        if (flashRef.current < 0.01) flashRef.current = 0;
      }

      // Vignette
      const vignette = ctx.createRadialGradient(w / 2, h / 2, h * 0.3, w / 2, h / 2, h * 0.9);
      vignette.addColorStop(0, 'rgba(0,0,0,0)');
      vignette.addColorStop(1, 'rgba(0,0,0,0.6)');
      ctx.fillStyle = vignette;
      ctx.fillRect(0, 0, w, h);

      rafRef.current = requestAnimationFrame(draw);
    };

    rafRef.current = requestAnimationFrame(draw);

    const triggerFlash = () => {
      flashRef.current = 1;
    };
    const flashTimer = setTimeout(triggerFlash, 600);
    const flashTimer2 = setTimeout(triggerFlash, 2800);

    return () => {
      cancelAnimationFrame(rafRef.current);
      window.removeEventListener('resize', resize);
      clearTimeout(flashTimer);
      clearTimeout(flashTimer2);
    };
  }, [initParticles]);

  return (
    <canvas
      ref={canvasRef}
      className="absolute inset-0 w-full h-full pointer-events-none"
      aria-hidden="true"
    />
  );
}
