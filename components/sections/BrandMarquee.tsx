'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { BRAND_LOGOS } from '@/lib/brand-logos';

/**
 * Client logos as a 3D coverflow, one brand per card. The active card faces
 * the viewer; ten cards on each side turn inward (35°, 70°, then 90°) and
 * recede in depth. All numbers below are taken from the reference design at
 * its native size and the whole stage is scaled down on narrow screens.
 * It advances on its own, and can be dragged, swiped, clicked, stepped with
 * the arrow buttons or the keyboard. Vertical wheel scrolling is left to the
 * page — only a horizontal trackpad swipe moves the carousel.
 */

const SIDE = 10; // cards shown on each side of the active one
const AUTOPLAY_MS = 3000;

const PERSPECTIVE = 550;
const CENTER = { w: 450, h: 300 };
const CARD = { w: 300, h: 250 };
const FIRST_X = 415; // horizontal distance of the first neighbour
const STEP_X = 289; // extra distance for every card after it
const STEP_Z = 200; // each card sits this much further back
const NATIVE_WIDTH = 480; // stage is scaled when the section is narrower
const HOVER_STEP = 70; // px of sideways mouse travel per card

/** Shortest signed distance from the active index on a ring of n cards. */
function ringOffset(i: number, active: number, n: number) {
  let d = (((i - active) % n) + n) % n;
  if (d > n / 2) d -= n;
  return d;
}

function cardTransform(d: number) {
  const a = Math.abs(d);
  if (a === 0) return 'translateX(0px) translateZ(0px) rotateY(0deg)';
  const s = Math.sign(d);
  const x = FIRST_X + STEP_X * (a - 1);
  const rot = Math.min(35 * a, 90);
  return `translateX(${s * x}px) translateZ(${-STEP_Z * a}px) rotateY(${s * rot}deg)`;
}

export function BrandMarquee({ title }: { title: string }) {
  const n = BRAND_LOGOS.length;
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const [inView, setInView] = useState(false);
  const [reduced, setReduced] = useState(false);
  const [k, setK] = useState(1);

  const root = useRef<HTMLElement>(null);
  const drag = useRef<{ x: number; moved: boolean } | null>(null);
  const wheelLock = useRef(0);
  const hover = useRef<{ x: number | null; acc: number }>({ x: null, acc: 0 });

  const go = useCallback((step: number) => setActive((a) => (((a + step) % n) + n) % n), [n]);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setReduced(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting), { threshold: 0.25 });
    io.observe(el);
    const ro = new ResizeObserver(([e]) => {
      setK(Math.min(1, (e.contentRect.width - 40) / NATIVE_WIDTH));
    });
    ro.observe(el);
    return () => {
      io.disconnect();
      ro.disconnect();
    };
  }, []);

  useEffect(() => {
    if (reduced || paused || !inView) return;
    const id = window.setInterval(() => {
      if (!document.hidden) go(1);
    }, AUTOPLAY_MS);
    return () => window.clearInterval(id);
  }, [reduced, paused, inView, go]);

  const onPointerDown = (e: React.PointerEvent) => {
    drag.current = { x: e.clientX, moved: false };
    setPaused(true);
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (drag.current) {
      if (Math.abs(e.clientX - drag.current.x) > 6) drag.current.moved = true;
      return;
    }
    // Hovering mouse: every HOVER_STEP px of sideways travel moves one card.
    if (e.pointerType !== 'mouse') return;
    const h = hover.current;
    if (h.x === null) {
      h.x = e.clientX;
      return;
    }
    const dx = e.clientX - h.x;
    h.x = e.clientX;
    if (Math.sign(dx) !== Math.sign(h.acc)) h.acc = 0;
    h.acc += dx;
    if (Math.abs(h.acc) >= HOVER_STEP) {
      go(h.acc > 0 ? 1 : -1);
      h.acc = 0;
    }
  };
  const onPointerLeave = () => {
    hover.current = { x: null, acc: 0 };
  };
  const onPointerUp = (e: React.PointerEvent) => {
    const start = drag.current;
    drag.current = null;
    if (e.pointerType !== 'mouse') setPaused(false);
    if (!start) return;
    const dx = e.clientX - start.x;
    if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1);
  };

  const onWheel = (e: React.WheelEvent) => {
    if (Math.abs(e.deltaX) <= Math.abs(e.deltaY) || Math.abs(e.deltaX) < 20) return;
    const now = performance.now();
    if (now - wheelLock.current < 450) return;
    wheelLock.current = now;
    go(e.deltaX > 0 ? 1 : -1);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      go(1);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      go(-1);
    }
  };

  const transition = reduced
    ? 'none'
    : 'transform 700ms cubic-bezier(0.22, 1, 0.36, 1), width 700ms cubic-bezier(0.22, 1, 0.36, 1), height 700ms cubic-bezier(0.22, 1, 0.36, 1), margin 700ms cubic-bezier(0.22, 1, 0.36, 1), opacity 500ms ease, border-color 500ms ease';

  return (
    <section
      ref={root}
      aria-roledescription="carousel"
      aria-labelledby="brands-title"
      className="relative overflow-hidden py-14 md:py-20"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) setPaused(false);
      }}
    >
      <h2 id="brands-title" className="mb-12 text-center font-mono text-label text-signal md:mb-16">
        {title}
      </h2>

      <div
        className="relative cursor-grab touch-pan-y select-none active:cursor-grabbing"
        style={{ height: CENTER.h * k }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerLeave={onPointerLeave}
        onPointerCancel={() => {
          drag.current = null;
        }}
        onWheel={onWheel}
      >
        {/* Zero-size anchor at the centre: perspective + scale live here. */}
        <div
          className="absolute left-1/2 top-1/2 size-0"
          style={{ perspective: PERSPECTIVE, transform: `scale(${k})` }}
        >
          <ul className="contents">
            {BRAND_LOGOS.map((logo, i) => {
              const d = ringOffset(i, active, n);
              const a = Math.abs(d);
              const hidden = a > SIDE;
              const size = a === 0 ? CENTER : CARD;
              return (
                <li
                  key={logo.src}
                  aria-hidden={a !== 0}
                  onClick={() => {
                    if (!drag.current?.moved && d !== 0) go(d);
                  }}
                  className={`absolute left-0 top-0 flex items-center justify-center overflow-hidden rounded-2xl border bg-gradient-to-br from-abyss/80 via-void to-void shadow-[0_30px_60px_-20px_rgba(0,0,0,0.7)] ${
                    a === 0
                      ? 'border-signal/35 shadow-[0_30px_80px_-20px_rgba(20,163,173,0.35)]'
                      : 'cursor-pointer border-light/10'
                  }`}
                  style={{
                    width: size.w,
                    height: size.h,
                    marginLeft: -size.w / 2,
                    marginTop: -size.h / 2,
                    transform: cardTransform(d),
                    opacity: hidden ? 0 : 1,
                    zIndex: 1000 - a * 10,
                    pointerEvents: hidden ? 'none' : undefined,
                    transition,
                  }}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={logo.src}
                    alt={logo.alt}
                    loading="lazy"
                    draggable={false}
                    className="max-h-[42%] max-w-[68%] object-contain"
                    style={{ opacity: a === 0 ? 1 : 0.65, transition: reduced ? 'none' : 'opacity 500ms ease' }}
                  />
                </li>
              );
            })}
          </ul>
        </div>
      </div>

      <div className="mt-10 flex items-center justify-center gap-5 md:mt-14">
        <button
          type="button"
          onClick={() => go(-1)}
          onKeyDown={onKeyDown}
          aria-label="Önceki marka"
          className="grid size-11 place-items-center rounded-full border border-light/15 text-light/70 transition-colors hover:border-signal/60 hover:text-signal focus-visible:border-signal focus-visible:outline-none"
        >
          ←
        </button>
        <p
          className="min-w-[4.5rem] text-center font-mono text-label text-light/45"
          aria-live={paused ? 'polite' : 'off'}
        >
          {String(active + 1).padStart(2, '0')} / {String(n).padStart(2, '0')}
        </p>
        <button
          type="button"
          onClick={() => go(1)}
          onKeyDown={onKeyDown}
          aria-label="Sonraki marka"
          className="grid size-11 place-items-center rounded-full border border-light/15 text-light/70 transition-colors hover:border-signal/60 hover:text-signal focus-visible:border-signal focus-visible:outline-none"
        >
          →
        </button>
      </div>
    </section>
  );
}
