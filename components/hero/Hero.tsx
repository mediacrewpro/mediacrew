'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { gsap, useGSAP } from '@/lib/gsap';
import {
  PortfolioWall,
  featureReels,
  wallGeometry,
  type WallLabels,
  type WallTile,
} from '@/components/sections/PortfolioWall';

// Mobile intro is a pre-rendered frame sequence drawn to a canvas, not a
// scrubbed <video>: seeking a paused video is unreliable across phones (blank
// on some, janky on others). Drawing images is identical everywhere.
const FRAME_COUNT = 77;
const framePath = (i: number) =>
  `/hero-frames/f${String(i + 1).padStart(3, '0')}.webp`;

type HeroProps = {
  question: string;
  wall: {
    tiles: WallTile[];
    name: [string, string];
    labels: WallLabels;
  };
};

export function Hero({ question, wall }: HeroProps) {
  const root = useRef<HTMLDivElement>(null);
  // Reels hang in front and through the middle; designs fill the edges.
  const tiles = useMemo(() => featureReels(wall.tiles), [wall.tiles]);

  // Mobile frame-sequence plumbing. `drawFrameRef` is the bridge the scroll
  // timeline calls; `lastIdxRef` remembers the current frame across resizes.
  const framesRef = useRef<HTMLImageElement[]>([]);
  const drawFrameRef = useRef<(i: number) => void>(() => {});
  const lastIdxRef = useRef(0);

  // Preload the frames and wire the canvas — mobile only, so desktop never
  // downloads them. Draws the first frame the moment it decodes.
  useEffect(() => {
    if (!window.matchMedia('(max-width: 767px)').matches) return;
    const canvas = root.current?.querySelector<HTMLCanvasElement>(
      '[data-scrub-canvas]',
    );
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const size = () => {
      canvas.width = Math.round(canvas.clientWidth * dpr);
      canvas.height = Math.round(canvas.clientHeight * dpr);
    };
    size();

    const draw = (idx: number) => {
      const img = framesRef.current[idx];
      if (!img || !img.complete || !img.naturalWidth) return;
      const cw = canvas.width;
      const ch = canvas.height;
      const scale = Math.max(cw / img.naturalWidth, ch / img.naturalHeight);
      const dw = img.naturalWidth * scale;
      const dh = img.naturalHeight * scale;
      ctx.drawImage(img, (cw - dw) / 2, (ch - dh) / 2, dw, dh);
    };
    drawFrameRef.current = draw;

    const imgs: HTMLImageElement[] = [];
    for (let i = 0; i < FRAME_COUNT; i++) {
      const img = new Image();
      img.src = framePath(i);
      if (i === 0) img.onload = () => draw(lastIdxRef.current);
      imgs.push(img);
    }
    framesRef.current = imgs;

    const onResize = () => {
      size();
      draw(lastIdxRef.current);
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // The portfolio wall only animates, plays reels and takes drags once the
  // intro has handed over to it. Flipped on transitions, not every frame.
  const [wallLive, setWallLive] = useState(false);
  const wallLiveRef = useRef(false);
  // Its pictures start loading only once the intro is well underway, so they
  // never compete with the intro video for bandwidth.
  const [wallPrimed, setWallPrimed] = useState(false);
  const primedRef = useRef(false);
  // 0→1 while the visitor scrolls through the wall section.
  const wallScroll = useRef(0);
  const setLive = (live: boolean) => {
    if (live === wallLiveRef.current) return;
    wallLiveRef.current = live;
    setWallLive(live);
  };

  useGSAP(
    () => {
      const mm = gsap.matchMedia();

      mm.add(
        {
          motion: '(prefers-reduced-motion: no-preference)',
          reduced: '(prefers-reduced-motion: reduce)',
          desktop: '(min-width: 768px)',
        },
        (ctx) => {
          const { motion, reduced, desktop } = ctx.conditions as {
            motion: boolean;
            reduced: boolean;
            desktop: boolean;
          };

          // Reduced motion: no scroll hijack, no blur. The wall simply exists.
          if (reduced) {
            gsap.set('[data-scrub-media], [data-question-text]', { opacity: 0 });
            gsap.set('[data-wall]', { opacity: 1, pointerEvents: 'auto' });
            setWallPrimed(true);
            setLive(true);
            return;
          }
          if (!motion) return;

          // Blur is expensive to composite on mobile GPUs; there we carry the
          // same focus-pull idea with opacity + travel only.
          const focus = (px: number) => (desktop ? `blur(${px}px)` : 'blur(0px)');

          // The navbar stays out of sight through the intro video and slides in
          // once the wall arrives. It's a global element (outside this scope),
          // so it's targeted directly; useGSAP reverts it on unmount, restoring
          // the default on other pages.
          const nav = document.querySelector<HTMLElement>('[data-nav]');
          if (nav) gsap.set(nav, { yPercent: -140, opacity: 0 });

          const wallEl = root.current?.querySelector<HTMLElement>('[data-wall]');

          // Pin length = the intro (video + question) plus the wall section,
          // which is as long as it takes to carry every window past twice.
          const introPx = () => window.innerHeight * (desktop ? 4 : 2.4);
          const wallPx = () =>
            wallGeometry(window.innerWidth, window.innerHeight, tiles).scrollPx;

          const SCRUB_UNITS = 6;
          const Q_IN = SCRUB_UNITS;
          const Q_OUT = Q_IN + 1.8;
          const WALL_IN = Q_OUT + 0.4;
          const INTRO_UNITS = WALL_IN + 1.4;

          const tl = gsap.timeline({
            defaults: { ease: 'none' },
            scrollTrigger: {
              trigger: root.current,
              start: 'top top',
              // The first stretch scrubs the intro video; the question and the
              // wall follow straight after — all within this one pin.
              end: () => `+=${introPx() + wallPx()}`,
              scrub: 1,
              pin: true,
              anticipatePin: 1,
              invalidateOnRefresh: true,
              onUpdate: (self) => {
                const px = self.progress * (introPx() + wallPx());
                if (px > introPx() * 0.35 && !primedRef.current) {
                  primedRef.current = true;
                  setWallPrimed(true);
                }
                const live = px > introPx() * ((WALL_IN + 0.8) / INTRO_UNITS);
                if (wallEl) wallEl.style.pointerEvents = live ? 'auto' : 'none';
                setLive(live);
              },
            },
          });

          // Phase 1 — the intro video is scrubbed by scroll. Its currentTime is
          // driven from a proxy the timeline eases, so the frame is locked to
          // scroll position. The video ends dark, and the question appears over
          // that same frame — no section change, no black gap.
          const scrubVideo = root.current?.querySelector<HTMLVideoElement>(
            '[data-scrub-video]',
          );
          const scrubProxy = { p: 0 };
          tl.to(
            scrubProxy,
            {
              p: 1,
              duration: SCRUB_UNITS,
              onUpdate: () => {
                if (desktop) {
                  // Desktop: seek the 2K video.
                  const v = scrubVideo;
                  if (v && v.duration && v.readyState >= 2) {
                    v.currentTime = scrubProxy.p * (v.duration - 0.05);
                  }
                } else {
                  // Mobile: draw the matching frame — deterministic everywhere.
                  const idx = Math.round(scrubProxy.p * (FRAME_COUNT - 1));
                  lastIdxRef.current = idx;
                  drawFrameRef.current(idx);
                }
              },
            },
            0,
          );

          // As the video ends, the question racks into focus over its final
          // frame; then it hands straight off to the wall.

          tl.fromTo(
            '[data-question-text]',
            { filter: focus(24), opacity: 0, scale: 1.04 },
            { filter: 'blur(0px)', opacity: 1, scale: 1, duration: 1.2 },
            Q_IN,
          )
            .to(
              '[data-question-text]',
              { filter: focus(24), opacity: 0, y: -60, duration: 1 },
              Q_OUT,
            )
            .to('[data-scrub-media]', { opacity: 0, duration: 1 }, Q_OUT);

          // Phase 2 — the portfolio wall surfaces as the video melts away.
          tl.fromTo(
            '[data-wall]',
            { opacity: 0, scale: 1.06 },
            { opacity: 1, scale: 1, duration: 1.4, ease: 'power2.out' },
            WALL_IN,
          );
          if (nav) {
            tl.to(
              nav,
              { yPercent: 0, opacity: 1, duration: 0.9, ease: 'power3.out' },
              WALL_IN,
            );
          }
          // Phase 3 — scrolling carries the wall upwards; every window passes
          // twice, then a short hold before the pin lets go. Units are scaled
          // so one unit is the same scroll distance as in the intro.
          const wallUnits = (INTRO_UNITS * wallPx()) / introPx();
          const sp = { p: 0 };
          tl.to(
            sp,
            {
              p: 1,
              duration: wallUnits * 0.94,
              onUpdate: () => {
                wallScroll.current = sp.p;
              },
            },
            INTRO_UNITS,
          );
          tl.to({}, { duration: wallUnits * 0.06 }, INTRO_UNITS + wallUnits * 0.94);
        },
      );
    },
    { scope: root },
  );

  return (
    <section
      ref={root}
      // Sealed with an opaque void: the hero is its own cinematic stage.
      className="relative h-dvh overflow-hidden bg-void"
      aria-label={question}
    >
      {/* Scene 1 — the intro video, scrubbed by scroll (currentTime is driven
          from the timeline). 2K, dense keyframes for smooth seeking; it fades
          out straight into the portfolio wall. */}
      <div className="pointer-events-none absolute inset-0 z-10">
        {/* Desktop — the 2K landscape video, scrubbed by scroll. */}
        <video
          data-scrub-video
          data-scrub-media
          muted
          playsInline
          preload="auto"
          aria-hidden
          className="hidden h-full w-full object-cover md:block"
        >
          {/* media-scoped so phones (which use the canvas) never fetch the 2K. */}
          <source
            src="/video/site-intro.mp4"
            media="(min-width: 768px)"
            type="video/mp4"
          />
        </video>
        {/* Mobile — the frame sequence painted to a canvas (reliable on every
            phone; no video seeking). */}
        <canvas
          data-scrub-canvas
          data-scrub-media
          aria-hidden
          className="h-full w-full md:hidden"
        />
      </div>

      {/* Scene 2 — the question, over the video's final frame. */}
      <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center px-6">
        {/* One calm line, sized to the screen width so it never wraps; it is
            also the home page's main heading. */}
        <h1
          data-question-text
          className="whitespace-nowrap text-center font-semibold leading-[1.15] tracking-[-0.01em] text-light opacity-0 [font-size:min(5.4vw,5.5rem)]"
        >
          {question}
        </h1>
      </div>

      {/* Scene 3 — the portfolio wall. Above the faded video so it can be
          dragged; stays inert until the intro hands over. */}
      <div
        data-wall
        className="pointer-events-none absolute inset-0 z-[15] opacity-0"
      >
        <PortfolioWall
          tiles={tiles}
          name={wall.name}
          labels={wall.labels}
          active={wallLive}
          primed={wallPrimed}
          scroll={wallScroll}
        />
      </div>
    </section>
  );
}
