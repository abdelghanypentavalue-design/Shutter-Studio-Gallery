import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { IntroCanvas } from './IntroCanvas';
import { usePrefersReducedMotion } from '@/hooks/useMediaQuery';

interface CinematicIntroProps {
  onComplete: () => void;
}

export function CinematicIntro({ onComplete }: CinematicIntroProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const shutterRef = useRef<HTMLSpanElement>(null);
  const studioRef = useRef<HTMLSpanElement>(null);
  const taglineRef = useRef<HTMLParagraphElement>(null);
  const lineRef = useRef<HTMLDivElement>(null);
  const shimmerRef = useRef<HTMLDivElement>(null);
  const ringRef = useRef<HTMLDivElement>(null);
  const reducedMotion = usePrefersReducedMotion();
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  useEffect(() => {
    if (reducedMotion) {
      onCompleteRef.current();
      return;
    }

    const ctx = gsap.context(() => {
      const tl = gsap.timeline({
        onComplete: () => setTimeout(() => onCompleteRef.current(), 300),
      });

      // Initial state
      gsap.set([shutterRef.current, studioRef.current, taglineRef.current, lineRef.current], { opacity: 0 });
      gsap.set(shutterRef.current, { y: 80, scale: 1.4, filter: 'blur(20px)' });
      gsap.set(studioRef.current, { y: 40, letterSpacing: '0.5em' });
      gsap.set(ringRef.current, { scale: 0, opacity: 0 });
      gsap.set(shimmerRef.current, { x: '-120%' });

      // Act 1 — emergence
      tl.to(ringRef.current, { scale: 1, opacity: 1, duration: 1.8, ease: 'power2.out' }, 0.8)
        .to(shutterRef.current, {
          opacity: 1,
          y: 0,
          scale: 1,
          filter: 'blur(0px)',
          duration: 1.4,
          ease: 'power3.out',
        }, 1.0)
        .to(shimmerRef.current, { x: '220%', duration: 1.2, ease: 'power2.inOut' }, 1.6)
        .to(studioRef.current, {
          opacity: 1,
          y: 0,
          letterSpacing: '0.15em',
          duration: 1.2,
          ease: 'power2.out',
        }, 1.8)
        .to(lineRef.current, { opacity: 1, scaleX: 1, duration: 0.8, ease: 'power2.out' }, 2.2)
        .to(taglineRef.current, { opacity: 1, y: 0, duration: 0.8, ease: 'power2.out' }, 2.5)
        // Act 2 — breathe
        .to(ringRef.current, { scale: 1.15, opacity: 0.6, duration: 2, ease: 'sine.inOut', yoyo: true, repeat: 1 }, 2.8)
        // Act 3 — exit
        .to(containerRef.current, { opacity: 0, duration: 1.2, ease: 'power2.inOut', delay: 0.8 });
    }, containerRef);

    return () => ctx.revert();
  }, [reducedMotion]);

  if (reducedMotion) return null;

  return (
    <div
      ref={containerRef}
      className="fixed inset-0 z-50 bg-[#050208] flex items-center justify-center overflow-hidden"
    >
      <IntroCanvas />

      {/* Aurora layers */}
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute top-[-20%] left-[20%] w-[60vw] h-[60vw] rounded-full bg-purple-700/10 blur-[120px] animate-pulse" />
        <div className="absolute bottom-[-10%] right-[10%] w-[50vw] h-[50vw] rounded-full bg-violet-600/8 blur-[100px]" />
      </div>

      {/* Rotating neon ring */}
      <div
        ref={ringRef}
        className="absolute w-[min(90vw,520px)] h-[min(90vw,520px)] rounded-full border border-violet-500/20"
        style={{
          background: 'conic-gradient(from 0deg, transparent, rgba(139,92,246,0.15), transparent, rgba(168,85,247,0.1), transparent)',
          animation: 'spin 20s linear infinite',
        }}
      />
      <div className="absolute w-[min(70vw,400px)] h-[min(70vw,400px)] rounded-full border border-violet-400/10" />

      {/* Logo */}
      <div className="relative z-10 text-center px-6">
        <div className="relative overflow-hidden inline-block">
          <h1 className="text-[clamp(3rem,12vw,7rem)] font-extrabold leading-none tracking-tight">
            <span
              ref={shutterRef}
              className="block bg-gradient-to-b from-white via-violet-200 to-violet-400 bg-clip-text text-transparent"
              style={{
                textShadow: '0 0 60px rgba(168,85,247,0.5), 0 0 120px rgba(139,92,246,0.3)',
                WebkitTextStroke: '1px rgba(168,85,247,0.2)',
              }}
            >
              Shutter
            </span>
            <span
              ref={studioRef}
              className="block mt-1 text-[0.55em] font-light tracking-[0.15em] text-violet-300/90 uppercase"
            >
              Studio
            </span>
          </h1>
          {/* Shimmer sweep */}
          <div
            ref={shimmerRef}
            className="absolute inset-0 w-1/3 bg-gradient-to-r from-transparent via-white/30 to-transparent skew-x-12 pointer-events-none"
          />
        </div>

        <div
          ref={lineRef}
          className="mx-auto mt-8 h-px w-32 origin-center scale-x-0"
          style={{ background: 'linear-gradient(90deg, transparent, #A855F7, transparent)' }}
        />

        <p
          ref={taglineRef}
          className="mt-6 text-sm md:text-base tracking-[0.35em] uppercase text-violet-400/70 font-light"
          style={{ transform: 'translateY(10px)' }}
        >
          Premium Gallery Experience
        </p>
      </div>

      {/* Bottom fade */}
      <div className="absolute bottom-0 left-0 right-0 h-40 bg-gradient-to-t from-[#050208] to-transparent pointer-events-none" />

      <style>{`
        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
}
