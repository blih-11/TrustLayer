'use client';
import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';

/**
 * 3D stage for the phone mockups.
 * - Swings in on load, then floats and sways slowly in 3D.
 * - Tilts toward the pointer on devices that have one.
 * - Children placed with <Layer depth> sit at different distances, so they move apart in depth.
 * Turns the motion off for people who ask for reduced motion.
 */
export function Stage3D({ children, className = '' }: { children: ReactNode; className?: string }) {
  const stage = useRef<HTMLDivElement>(null);
  const tilt = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = stage.current;
    const t = tilt.current;
    if (!el || !t) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;

    let frame = 0;
    const onMove = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      const x = (e.clientX - (r.left + r.width / 2)) / (window.innerWidth / 2);
      const y = (e.clientY - (r.top + r.height / 2)) / (window.innerHeight / 2);
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const cx = Math.max(-1, Math.min(1, x));
        const cy = Math.max(-1, Math.min(1, y));
        t.style.transform = `rotateX(${(-cy * 10).toFixed(2)}deg) rotateY(${(cx * 14).toFixed(2)}deg)`;
      });
    };
    const reset = () => {
      cancelAnimationFrame(frame);
      t.style.transform = '';
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    document.documentElement.addEventListener('pointerleave', reset);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('pointermove', onMove);
      document.documentElement.removeEventListener('pointerleave', reset);
    };
  }, []);

  return (
    <div ref={stage} className={`[perspective:1400px] ${className}`}>
      <div className="tl-enter h-full w-full [transform-style:preserve-3d]">
        <div
          ref={tilt}
          className="h-full w-full transition-transform duration-500 ease-out [transform-style:preserve-3d]"
        >
          <div className="tl-float relative h-full w-full [transform-style:preserve-3d]">
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}

/** A child of Stage3D placed `depth` px toward the viewer (negative = further away). */
export function Layer({
  depth = 0,
  bob = 0,
  className = '',
  children,
}: {
  depth?: number;
  /** Delay in seconds for this layer's own gentle bob, so layers drift out of step. */
  bob?: number;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      className={`[transform-style:preserve-3d] ${className}`}
      style={{ transform: `translateZ(${depth}px)` }}
    >
      <div
        className="tl-bob h-full w-full [transform-style:preserve-3d]"
        style={{ animationDelay: `${-bob}s` } as CSSProperties}
      >
        {children}
      </div>
    </div>
  );
}
