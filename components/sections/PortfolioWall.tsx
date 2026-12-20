'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

export type WallItem = {
  src: string;
  w: number;
  h: number;
  /** Graphic only: small copy shown on the wall; `src` is the full size. */
  thumb?: string;
  /** Video only: short muted loop shown on the wall. */
  preview?: string;
  poster?: string;
  duration?: number;
};

export type WallTile = {
  slug: string;
  brand: string;
  kind: 'graphic' | 'video';
  /** A brand with more work than one window holds is split: part 2 of 5… */
  part?: number;
  parts?: number;
  items: WallItem[];
};

export type WallLabels = {
  graphic: string;
  video: string;
  close: string;
  prev: string;
  next: string;
  hint: string;
  nav: string;
  contact: string;
  contactHref: string;
  sound: string;
  on: string;
  off: string;
};

type Props = {
  tiles: WallTile[];
  /** Two lines of the big glass title, e.g. ["MediaCrew", "Portfolio"]. */
  name: [string, string];
  labels: WallLabels;
  /** False while the hero is still playing its intro — nothing moves or plays. */
  active: boolean;
  /** False until media may load. */
  primed?: boolean;
  /** 0→1 as the visitor scrolls through the wall; carries every tile past twice. */
  scroll?: { current: number };
};

// ---------------------------------------------------------------------------
// Feel. The wall is three depth layers that slide at different speeds
// (parallax). It drifts slowly on its own, leans towards where the cursor
// looks, steers when the cursor nears an edge, and can be dragged. Hovering a
// picture brings it into focus, softens everything else, and sweeping the
// cursor across it scrubs through that brand's series.
// ---------------------------------------------------------------------------
const PAPER = '#9D9B95';
// Layout and motion values are taken one-to-one from the reference wall.
const LOOK = 0.34; // how far the wall leans towards the cursor (share of viewport)
const STEER = 200; // px/s of travel when the cursor sits at the very edge
const EDGE = 0.14; // edge band (share of viewport) where steering starts
const DRIFT = { x: -12, y: -5 }; // idle travel, px/s
/** Scroll distance of the wall section, in viewport heights. */
const SCROLL_VH = 4;
/** Wall travel per px scrolled — the reference's wheel factor. */
const WHEEL = 0.8;
const GLOW = 0.5;
const SPREAD = 2.4;
const VEIL = 0.16;
const GLOW_SCALE = 14; // glow canvas is drawn at 1/14 size, then blurred
const DRAG_THRESHOLD = 5;
const EASE = 'cubic-bezier(.2,.75,.2,1)';

type LayerKey = 'far' | 'mid' | 'near';
type LayerDef = {
  key: LayerKey;
  speed: number;
  z: number;
  blur: number; // resting blur
  hotBlur: number; // blur while another picture is in focus
  rows: number;
  cellW: number; // in units of 1/100 of min(stage height, width × 1.25)
  cellH: number;
  v: number[]; // tile heights, same units
  seed: number; // offset into the jitter table
};
const LAYERS: LayerDef[] = [
  { key: 'far', speed: 0.55, z: 1, blur: 2.6, hotBlur: 4.5, rows: 2, cellW: 66, cellH: 66, v: [30, 34, 28, 32], seed: 3 },
  { key: 'mid', speed: 1, z: 2, blur: 0, hotBlur: 2.4, rows: 2, cellW: 66, cellH: 80, v: [48, 52, 46, 50], seed: 0 },
  { key: 'near', speed: 1.6, z: 4, blur: 0, hotBlur: 4, rows: 1, cellW: 150, cellH: 190, v: [64, 70], seed: 5 },
];
// Small per-tile offsets so the hang never looks like a spreadsheet.
const JITTER = [
  [-3, -5],
  [2, 4],
  [-1, 6],
  [3, -3],
  [-3, 2],
  [1, -6],
  [3, 5],
  [-2, -2],
];

const mod = (a: number, n: number) => ((a % n) + n) % n;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const hash = (i: number) => {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
// Edge steering ramp: 0 in the middle, quadratic towards ±1 inside the band.
const edgeRamp = (f: number) =>
  f < EDGE ? -(((EDGE - f) / EDGE) ** 2) : f > 1 - EDGE ? ((f - (1 - EDGE)) / EDGE) ** 2 : 0;

/** Front and back window counts; the rest hang in the middle layer. */
const NEAR_N = 6;
const FAR_N = 10;
/** Which windows hang in which layer, in hanging order. */
function layerPicks(n: number): Record<LayerKey, number[]> {
  const near = Array.from({ length: Math.min(NEAR_N, Math.floor(n / 6)) }, (_, i) => i);
  const far = Array.from({ length: Math.min(FAR_N, Math.floor(n / 6)) }, (_, i) => n - 1 - i).filter(
    (i) => !near.includes(i),
  );
  const mid = Array.from({ length: n }, (_, i) => i).filter((i) => !near.includes(i) && !far.includes(i));
  return { far, mid, near };
}

const FRONT_OUT = 'Akademisyen Anne Hatay';
const FRONT_IN = 'SYD BMW Özel Servis';

/**
 * Put reels where the eye lands — three reels to every design — in the big
 * front windows first, then the mid columns that pass through the middle of
 * the screen (around the opening spot, leaning right because the wall drifts
 * left). Order within each kind is kept.
 */

export function featureReels(tiles: WallTile[]): WallTile[] {
  const n = tiles.length;
  const picks = layerPicks(n);
  const midDef = LAYERS.find((l) => l.key === 'mid')!;
  // Column count on a typical desktop screen; only used to rank the slots.
  const cols = wallGeometry(1600, 900, tiles).layers.find((l) => l.key === 'mid')!.cols;
  const FOCUS = 215; // units from the wall's left edge: the middle of the screen at the start
  const mid = picks.mid
    .map((slot, r) => ({ slot, d: Math.abs(((r % cols) + 0.5) * midDef.cellW - FOCUS), row: Math.floor(r / cols) }))
    .sort((a, b) => a.d - b.d || a.row - b.row)
    .map((x) => x.slot);
  const order = [...picks.near, ...mid, ...picks.far];
  const reels = tiles.filter((t) => t.kind === 'video');
  // Hand-picked swap: this brand leaves its front window for one that would
  // otherwise sit out at the edge, and takes that brand's place instead.
  const a = reels.findIndex((t) => t.brand === FRONT_OUT);
  const b = reels.findIndex((t) => t.brand === FRONT_IN);
  if (a >= 0 && b >= 0) [reels[a], reels[b]] = [reels[b], reels[a]];
  const designs = tiles.filter((t) => t.kind !== 'video');
  const out: WallTile[] = new Array(n);
  // Best slots first: three reels, then one design, over and over, until a
  // kind runs out; the rest take whatever is left.
  order.forEach((slot, j) => {
    // Front windows are all reels; from there on, every fourth is a design.
    const m = j - picks.near.length;
    const wantDesign = m >= 0 && m % 4 === 3;
    const pick = (wantDesign ? designs : reels).shift() ?? (wantDesign ? reels : designs).shift();
    out[slot] = pick!;
  });
  return out;
}

/**
 * Wall geometry for a stage of D×O. Cells are the reference's size, but each
 * layer is stacked tall enough that scrolling the whole section never brings
 * a window round a second time: every window is seen once on the way down.
 * Shared with the hero so its scroll length matches the wall.
 */
export function wallGeometry(D: number, O: number, tiles: WallTile[]) {
  const k = Math.min(O, D * 1.25) / 100;
  const picks = layerPicks(tiles.length);
  // Scrolling the section moves the wall up, as the reference's mouse wheel
  // does (0.8 px of wall per px scrolled); sideways travel is the cursor's.
  const scrollPx = SCROLL_VH * O;
  const travelY = scrollPx * WHEEL;
  const layers = LAYERS.map((l) => {
    const n = picks[l.key].length;
    // Height the layer travels past the screen, plus room for the idle drift.
    const need = l.speed * (travelY + 0.35 * O) + O + 78 * k;
    const want = Math.max(l.rows, Math.ceil(need / (l.cellH * k)));
    const cols = Math.max(1, Math.ceil(n / want));
    const rows = Math.max(1, Math.ceil(n / cols));
    let mw = 0;
    let mh = 0;
    picks[l.key].forEach((ti, r) => {
      const h = l.v[r % l.v.length] * k;
      mh = Math.max(mh, h);
      mw = Math.max(mw, h * (tiles[ti].kind === 'video' ? 9 / 16 : 0.8));
    });
    return {
      key: l.key,
      cols,
      rows,
      W: Math.max(cols * l.cellW * k, D + mw + 8 * k),
      H: Math.max(rows * l.cellH * k, need, O + mh + 8 * k),
    };
  });
  return { k, layers, travelY, scrollPx };
}

type Layer = LayerDef & { W: number; H: number; tiles: Rt[] };
type Rt = {
  i: number;
  r: number; // place within its layer
  el: HTMLElement;
  frame: HTMLElement;
  imgs: HTMLImageElement[];
  video: HTMLVideoElement | null;
  segs: HTMLElement[];
  num: HTMLElement | null;
  cap: HTMLElement;
  layer: Layer;
  tile: WallTile;
  ar: number;
  ease: number;
  ox: number;
  oy: number;
  px: number;
  py: number;
  sc: number;
  x: number;
  y: number;
  w: number;
  h: number;
  bx: number;
  by: number;
  gx: number | null;
  gy: number;
  k: number;
  playing: boolean;
  loaded: boolean;
  glowImg: HTMLImageElement | null;
};

type Api = {
  setLive: (v: boolean) => void;
  prime: () => void;
  back: (cell: number, k: number) => DOMRect | null;
  restore: (cell: number) => void;
};

export function PortfolioWall({ tiles, name, labels, active, primed = true, scroll }: Props) {
  const rootRef = useRef<HTMLDivElement>(null);
  const layerRef = useRef<HTMLDivElement>(null);
  const glowRef = useRef<HTMLCanvasElement>(null);
  const navRef = useRef<HTMLDivElement>(null);
  const api = useRef<Api | null>(null);
  const [open, setOpen] = useState<{ cell: number; k: number; from: DOMRect | null } | null>(null);
  const openRef = useRef(false);
  // Latest wishes from the parent, so a rebuilt engine picks them straight up.
  const wantLive = useRef(false);
  const wantPrime = useRef(false);

  // ---- The engine: built once, driven entirely outside React. -------------
  useEffect(() => {
    const root = rootRef.current;
    const host = layerRef.current;
    const glow = glowRef.current;
    const nav = navRef.current;
    if (!root || !host || !glow || !nav) return;
    const gctx = glow.getContext('2d');
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const layers: Layer[] = LAYERS.map((d) => ({ ...d, W: 0, H: 0, tiles: [] }));
    const byKey = Object.fromEntries(layers.map((l) => [l.key, l])) as Record<LayerKey, Layer>;
    const mid = byKey.mid;

    const picks = layerPicks(tiles.length);
    const slot = new Map<number, { key: LayerKey; r: number }>();
    (Object.keys(picks) as LayerKey[]).forEach((key) => picks[key].forEach((ti, r) => slot.set(ti, { key, r })));

    const rts: Rt[] = [...host.querySelectorAll<HTMLElement>('[data-tile]')].map((el) => {
      const i = Number(el.dataset.i);
      const tile = tiles[i];
      const { key, r } = slot.get(i)!;
      const layer = byKey[key];
      const rt: Rt = {
        i,
        el,
        frame: el.querySelector('[data-frame]') as HTMLElement,
        imgs: [...el.querySelectorAll<HTMLImageElement>('img[data-k]')],
        video: el.querySelector('video'),
        segs: [...el.querySelectorAll<HTMLElement>('[data-seg]')],
        num: el.querySelector('[data-num]'),
        cap: el.querySelector('[data-cap]') as HTMLElement,
        layer,
        tile,
        ar: tile.kind === 'video' ? 9 / 16 : 0.8,
        ease: 0.045 + 0.075 * hash(r + layer.seed * 17),
        r,
        ox: 0,
        oy: 0,
        px: 0,
        py: 0,
        sc: 1,
        x: 0,
        y: 0,
        w: 0,
        h: 0,
        bx: 0,
        by: 0,
        gx: null,
        gy: 0,
        k: 0,
        playing: false,
        loaded: false,
        glowImg: null,
      };
      layer.tiles.push(rt);
      el.style.zIndex = String(layer.z);
      if (layer.blur) el.style.setProperty('--b', `${layer.blur}px`);
      return rt;
    });
    for (const l of layers) l.tiles.sort((a, b) => a.r - b.r);

    let D = 0;
    let O = 0;
    let k = 1;
    let box = { left: 0, top: 0 };
    const travel = { x: 0, y: 0 }; // accumulated pan (drift, steer, drag, wheel)
    const look = { x: 0, y: 0 }; // lean towards the cursor
    const mouse = { x: 0, y: 0, in: false, fine: true };
    let hot: Rt | null = null;
    let drag: { x: number; y: number; tx: number; ty: number; moved: number } | null = null;
    let navDrag = false;
    let overUi = false;
    let live = false;
    let raf = 0;
    let last = performance.now();
    let tick = 0;
    let primedLocal = false;

    const lookAt = (x: number, y: number) => ({
      x: (0.5 - x / D) * LOOK * D,
      y: (0.5 - y / O) * LOOK * 0.8 * O,
    });

    let travelSpanY = 0;
    function measure() {
      const r = root!.getBoundingClientRect();
      box = { left: r.left, top: r.top };
      D = root!.clientWidth || window.innerWidth;
      O = root!.clientHeight || window.innerHeight;
      const geo = wallGeometry(D, O, tiles);
      k = geo.k;
      travelSpanY = geo.travelY;
      for (const l of layers) {
        const g = geo.layers.find((x) => x.key === l.key)!;
        l.W = g.W;
        l.H = g.H;
        if (!l.tiles.length) continue;
        const cw = l.W / g.cols;
        const ch = l.H / g.rows;
        l.tiles.forEach((t, r) => {
          t.h = l.v[r % l.v.length] * k;
          t.w = t.h * t.ar;
          t.el.style.width = `${t.w}px`;
          t.el.style.height = `${t.h}px`;
          const col = r % g.cols;
          const row = Math.floor(r / g.cols);
          const jit = JITTER[(r + l.seed) % JITTER.length];
          t.bx = (col + 0.5) * cw + jit[0] * k - t.w / 2;
          t.by = (row + 0.5) * ch + (col % 2 ? ch / 2 : 0) + jit[1] * k - t.h / 2;
        });
      }
      glow!.width = Math.ceil((D * 1.24) / GLOW_SCALE);
      glow!.height = Math.ceil((O * 1.24) / GLOW_SCALE);
      paintMask();
    }

    // Only tiles about to come on screen fetch anything.
    function ensureLoaded(t: Rt) {
      if (t.loaded) return;
      t.loaded = true;
      const first = t.imgs[0];
      if (first?.dataset.src) {
        first.src = first.dataset.src;
        delete first.dataset.src;
      }
      if (t.video) {
        const img = new Image();
        img.src = t.tile.items[0].poster ?? '';
        t.glowImg = img;
        t.video.poster = t.tile.items[0].poster ?? '';
      } else {
        t.glowImg = first ?? null;
      }
      showFrame(t, 0);
    }

    // ---- frames inside a tile ------------------------------------------------
    function loadAll(t: Rt) {
      for (const img of t.imgs) {
        if (img.dataset.src) {
          img.src = img.dataset.src;
          delete img.dataset.src;
        }
      }
    }
    function showFrame(t: Rt, idx: number) {
      t.k = idx;
      if (t.video) {
        const it = t.tile.items[idx];
        if (it.preview && t.video.dataset.cur !== String(idx)) {
          t.video.dataset.cur = String(idx);
          t.video.poster = it.poster ?? '';
          t.video.src = it.preview;
          if (t.playing) t.video.play().catch(() => {});
        }
      } else {
        const img = t.imgs[idx];
        if (img?.dataset.src) {
          img.src = img.dataset.src;
          delete img.dataset.src;
        }
        t.imgs.forEach((im, j) => im.toggleAttribute('data-on', j === idx));
      }
      t.segs.forEach((s, j) => s.toggleAttribute('data-on', j === idx));
      if (t.num) t.num.textContent = `${idx + 1}/${t.tile.items.length}`;
    }

    function setBlurs() {
      for (const t of rts) {
        const b = hot ? (t === hot ? 0 : t.layer.hotBlur) : t.layer.blur;
        t.el.style.setProperty('--b', `${b}px`);
      }
    }

    function setHot(t: Rt | null) {
      if (t === hot) return;
      if (hot) {
        hot.el.removeAttribute('data-hot');
        showFrame(hot, 0);
      }
      hot = t;
      root!.toggleAttribute('data-on-photo', !!t);
      setBlurs();
      if (t) {
        t.el.setAttribute('data-hot', '');
        t.cap.toggleAttribute('data-up', t.y + t.h + 44 > O);
        loadAll(t);
      }
    }

    // Which picture is under the cursor (topmost), with a little hysteresis.
    function hit(x: number, y: number) {
      if (hot && x >= hot.x - 14 && x <= hot.x + hot.w + 14 && y >= hot.y - 14 && y <= hot.y + hot.h + 14)
        return hot;
      let best: Rt | null = null;
      for (const t of rts) {
        if (x >= t.x && x <= t.x + t.w && y >= t.y && y <= t.y + t.h && (!best || t.layer.z > best.layer.z))
          best = t;
      }
      return best;
    }

    // Sweeping across the picture in focus scrubs through its series.
    function scrub() {
      if (!hot || openRef.current) return;
      const count = hot.tile.items.length;
      const idx = clamp(Math.floor(((mouse.x - hot.x) / hot.w) * count), 0, count - 1);
      if (idx !== hot.k) showFrame(hot, idx);
    }

    // ---- ambient glow: the pictures bleed soft colour into the paper ---------
    const glowCache = new Map<string, HTMLCanvasElement>();
    function glowSprite(img: HTMLImageElement | null) {
      if (!img || !img.complete || !img.naturalWidth) return null;
      const cached = glowCache.get(img.src);
      if (cached) return cached;
      const c = document.createElement('canvas');
      c.height = 24;
      c.width = Math.max(8, Math.round((24 * img.naturalWidth) / img.naturalHeight));
      try {
        c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
      } catch {
        return null;
      }
      glowCache.set(img.src, c);
      return c;
    }
    let glowIn = 0;
    function paintGlow(dt: number) {
      if (!gctx) return;
      glowIn += (1 - glowIn) * (root!.hasAttribute('data-pre') ? 0 : 1 - 0.25 ** dt);
      const gw = glow!.width;
      const gh = glow!.height;
      gctx.globalAlpha = 1;
      gctx.fillStyle = PAPER;
      gctx.fillRect(0, 0, gw, gh);
      gctx.globalAlpha = GLOW * glowIn;
      const padX = D * 0.12;
      const padY = O * 0.12;
      const follow = reduce ? 1 : 1 - 0.18 ** dt;
      for (const t of rts) {
        const s = glowSprite(t.glowImg);
        if (!s) continue;
        const cx = t.x + t.w / 2;
        const cy = t.y + t.h / 2;
        if (t.gx === null || Math.abs(cx - t.gx) > D * 0.5 || Math.abs(cy - t.gy) > O * 0.5) {
          t.gx = cx;
          t.gy = cy;
        } else {
          t.gx += (cx - t.gx) * follow;
          t.gy += (cy - t.gy) * follow;
        }
        const w = (t.w * SPREAD) / GLOW_SCALE;
        const h = (t.h * SPREAD) / GLOW_SCALE;
        gctx.drawImage(s, (t.gx + padX) / GLOW_SCALE - w / 2, (t.gy + padY) / GLOW_SCALE - h / 2, w, h);
      }
      gctx.globalAlpha = VEIL;
      gctx.fillStyle = PAPER;
      gctx.fillRect(0, 0, gw, gh);
    }

    // ---- minimap ---------------------------------------------------------------
    const dots = [...nav.querySelectorAll<HTMLElement>('[data-dot]')];
    const where = () => ({
      x: mod(D / 2 - (travel.x + look.x), mid.W),
      y: mod(O / 2 - (travel.y + look.y - (scroll?.current ?? 0) * travelSpanY), mid.H),
    });
    function paintNav() {
      const p = where();
      const on = Math.round((p.y / mid.H) * 3) * 7 + Math.round((p.x / mid.W) * 6);
      dots.forEach((d, j) => d.toggleAttribute('data-on', j === on));
    }
    function jumpTo(fx: number, fy: number) {
      const p = where();
      let dx = fx * mid.W - p.x;
      let dy = fy * mid.H - p.y;
      dx -= Math.round(dx / mid.W) * mid.W;
      dy -= Math.round(dy / mid.H) * mid.H;
      travel.x -= dx;
      travel.y -= dy;
    }

    // ---- reels: visible ones loop quietly; phones play only the two nearest ----
    const coarse = window.matchMedia('(pointer: coarse)').matches;
    function syncVideos() {
      const vis = rts.filter((t) => t.video && t.x + t.w > 0 && t.x < D && t.y + t.h > 0 && t.y < O);
      let allowed = new Set(vis);
      if (coarse || D < 768) {
        allowed = new Set(
          vis
            .map((t) => ({ t, d: Math.hypot(t.x + t.w / 2 - D / 2, t.y + t.h / 2 - O / 2) }))
            .sort((a, b) => a.d - b.d)
            .slice(0, 2)
            .map((e) => e.t),
        );
      }
      for (const t of rts) {
        if (!t.video) continue;
        const want = live && primedLocal && !openRef.current && allowed.has(t);
        if (want && !t.playing) {
          t.playing = true;
          if (!t.video.src) showFrame(t, t.k);
          t.video.play().catch(() => {});
        } else if (!want && t.playing) {
          t.playing = false;
          t.video.pause();
        }
      }
    }

    // ---- the frame loop ------------------------------------------------------
    function frame(now: number) {
      const dt = Math.min(64, now - last) / 1000;
      last = now;
      const paused = openRef.current;
      if (!paused && !drag && !navDrag && !reduce) {
        // As the reference: a slow drift, edge steering and a lean towards the
        // cursor, all paused while a picture is in focus.
        if (!hot) {
          travel.x += DRIFT.x * dt;
          travel.y += DRIFT.y * dt;
          if (mouse.in && mouse.fine && !overUi) {
            travel.x -= edgeRamp(mouse.x / D) * STEER * dt;
            travel.y -= edgeRamp(mouse.y / O) * STEER * 0.8 * dt;
            Object.assign(look, lookAt(mouse.x, mouse.y));
          }
        }
      }
      // Scrolling the page moves the wall up, like the reference's wheel.
      const scrollY = -(scroll?.current ?? 0) * travelSpanY;
      for (const t of rts) {
        const L = t.layer;
        const tx = (travel.x + look.x) * L.speed;
        const ty = (travel.y + look.y + scrollY) * L.speed;
        if (reduce) {
          t.ox = tx;
          t.oy = ty;
        } else {
          const f = 1 - (1 - t.ease) ** (dt * 60);
          t.ox += (tx - t.ox) * f;
          t.oy += (ty - t.oy) * f;
        }
        let x = mod(t.bx + t.ox, L.W);
        let y = mod(t.by + t.oy, L.H);
        if (x > L.W - t.w) x -= L.W;
        if (y > L.H - t.h) y -= L.H;
        t.x = x;
        t.y = y;
        if (primedLocal && !t.loaded && x + t.w > -D * 0.3 && x < D * 1.3 && y + t.h > -O * 0.5 && y < O * 1.6)
          ensureLoaded(t);
        // Fast travel squeezes the pictures a touch, like they're being pulled.
        const speed = dt ? Math.hypot(t.ox - t.px, t.oy - t.py) / dt : 0;
        t.px = t.ox;
        t.py = t.oy;
        t.sc += (1 - Math.min(0.05, speed / 6000) - t.sc) * (1 - 0.004 ** dt);
        t.el.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) scale(${t.sc.toFixed(4)})`;
      }
      if (!paused) setHot(live && mouse.in && mouse.fine && !overUi && !drag && !navDrag ? hit(mouse.x, mouse.y) : null);
      paintGlow(dt);
      paintNav();
      if (++tick % 20 === 0) syncVideos();
      raf = live ? requestAnimationFrame(frame) : 0;
    }
    const kick = () => {
      if (raf) return;
      last = performance.now();
      raf = requestAnimationFrame(frame);
    };

    // ---- input -----------------------------------------------------------------
    const ac = new AbortController();
    const sig = { signal: ac.signal };

    window.addEventListener(
      'pointermove',
      (e) => {
        const r = root.getBoundingClientRect();
        box = { left: r.left, top: r.top };
        mouse.x = e.clientX - box.left;
        mouse.y = e.clientY - box.top;
        mouse.fine = e.pointerType === 'mouse';
        mouse.in = mouse.x >= 0 && mouse.y >= 0 && mouse.x <= D && mouse.y <= O;
        const target = e.target as Element | null;
        overUi = !root.contains(target) || !!target?.closest?.('[data-wall-nav]');
        if (drag) {
          const dx = e.clientX - drag.x;
          const dy = e.clientY - drag.y;
          drag.moved = Math.max(drag.moved, Math.hypot(dx, dy));
          if (drag.moved > DRAG_THRESHOLD) root.setAttribute('data-dragging', '');
          travel.x = drag.tx + dx;
          travel.y = drag.ty + dy;
        } else {
          scrub();
        }
      },
      { passive: true, ...sig },
    );
    document.documentElement.addEventListener(
      'pointerleave',
      () => {
        mouse.in = false;
      },
      sig,
    );

    root.addEventListener(
      'pointerdown',
      (e) => {
        if (e.button !== 0 || !live || openRef.current) return;
        if ((e.target as Element).closest('[data-wall-nav]')) return;
        drag = { x: e.clientX, y: e.clientY, tx: travel.x, ty: travel.y, moved: 0 };
      },
      sig,
    );
    const release = (e: PointerEvent) => {
      if (!drag) return;
      const moved = drag.moved;
      drag = null;
      root.removeAttribute('data-dragging');
      // Hand the lean back over without a jump.
      const l = lookAt(mouse.x, mouse.y);
      travel.x += look.x - l.x;
      travel.y += look.y - l.y;
      Object.assign(look, l);
      if (moved <= DRAG_THRESHOLD && e.type === 'pointerup' && root.contains(e.target as Node)) {
        const t = hit(e.clientX - box.left, e.clientY - box.top);
        if (t) openTile(t);
      }
    };
    window.addEventListener('pointerup', release, sig);
    window.addEventListener('pointercancel', release, sig);

    // A trackpad's sideways swipe travels the wall; the vertical wheel still
    // scrolls the page, so the visitor is never trapped on the wall.
    root.addEventListener(
      'wheel',
      (e) => {
        if (!live || openRef.current) return;
        if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
        e.preventDefault();
        const m = e.deltaMode === 1 ? 32 : 1;
        travel.x -= e.deltaX * m * 0.8;
        travel.y -= e.deltaY * m * 0.8;
      },
      { passive: false, ...sig },
    );

    window.addEventListener(
      'keydown',
      (e) => {
        if (!hot || openRef.current) return;
        const count = hot.tile.items.length;
        if (e.key === 'ArrowRight') showFrame(hot, (hot.k + 1) % count);
        if (e.key === 'ArrowLeft') showFrame(hot, (hot.k - 1 + count) % count);
      },
      sig,
    );

    // Keyboard: Enter/Space on a focused tile opens it (mouse clicks are
    // handled on pointerup so a drag never opens anything).
    rts.forEach((t) =>
      t.el.addEventListener(
        'click',
        (e) => {
          e.preventDefault();
          if (e.detail === 0) openTile(t);
        },
        sig,
      ),
    );

    // Minimap: click or drag to travel.
    const navPoint = (e: PointerEvent) => {
      const r = nav.getBoundingClientRect();
      jumpTo(clamp((e.clientX - r.left) / r.width, 0, 1), clamp((e.clientY - r.top) / r.height, 0, 1));
    };
    nav.addEventListener(
      'pointerdown',
      (e) => {
        e.stopPropagation();
        navDrag = true;
        try {
          nav.setPointerCapture(e.pointerId);
        } catch {}
        navPoint(e);
      },
      sig,
    );
    nav.addEventListener('pointermove', (e) => navDrag && navPoint(e), sig);
    nav.addEventListener('pointerup', () => (navDrag = false), sig);
    nav.addEventListener('pointercancel', () => (navDrag = false), sig);

    function openTile(t: Rt) {
      if (openRef.current) return;
      const from = t.frame.getBoundingClientRect();
      const k0 = t.k;
      setHot(null);
      t.el.style.visibility = 'hidden';
      setOpen({ cell: t.i, k: k0, from });
    }

    // ---- glass title mask ----------------------------------------------------
    function paintMask() {
      const h = root!.querySelector<HTMLElement>('[data-name-text]');
      const g = root!.querySelector<HTMLElement>('[data-name-glass]');
      if (!h || !g) return;
      const b = h.getBoundingClientRect();
      if (!b.width) return;
      const cs = getComputedStyle(h);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const c = document.createElement('canvas');
      c.width = Math.ceil(b.width * dpr);
      c.height = Math.ceil(b.height * dpr);
      const ctx = c.getContext('2d');
      if (!ctx) return;
      ctx.scale(dpr, dpr);
      ctx.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
      (ctx as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = cs.letterSpacing;
      ctx.fillStyle = '#000';
      ctx.textBaseline = 'alphabetic';
      h.querySelectorAll('span').forEach((s) => {
        // The glyphs' own box (the span itself is full width).
        const range = document.createRange();
        range.selectNodeContents(s);
        const r = range.getBoundingClientRect();
        const text = (s.textContent ?? '').trim();
        const m = ctx.measureText(text);
        // Read the real baseline off the layout: a zero-size inline box sits on it.
        const probe = document.createElement('i');
        probe.style.cssText = 'display:inline-block;width:0;height:0;vertical-align:baseline';
        s.appendChild(probe);
        const base = probe.getBoundingClientRect().bottom - b.top;
        probe.remove();
        // Canvas and CSS never agree to the pixel on tracking; stretch the line
        // to the exact width the browser laid out, so glass and outline match.
        const drawn = m.actualBoundingBoxLeft + m.actualBoundingBoxRight;
        const sx = drawn > 0 ? r.width / (m.width || drawn) : 1;
        ctx.save();
        ctx.translate(r.left - b.left, 0);
        ctx.scale(sx, 1);
        ctx.fillText(text, 0, base);
        ctx.restore();
      });
      const url = `url(${c.toDataURL()})`;
      g.style.maskImage = url;
      g.style.webkitMaskImage = url;
      g.setAttribute('data-ready', '');
    }

    const ro = new ResizeObserver(() => {
      measure();
      if (!live) frame(performance.now());
    });
    ro.observe(root);
    measure();
    // Open on the same spot every time (the reference's start point).
    travel.x = -148 * k;
    travel.y = -12 * k;
    for (const t of rts) {
      t.ox = t.px = travel.x * t.layer.speed;
      t.oy = t.py = travel.y * t.layer.speed;
    }
    mouse.x = D / 2;
    mouse.y = O / 2;
    document.fonts.ready.then(() => {
      const h = root.querySelector<HTMLElement>('[data-name-text]');
      const cs = h && getComputedStyle(h);
      const want = cs ? `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}` : '';
      (want ? document.fonts.load(want) : Promise.resolve()).then(paintMask, paintMask);
    });
    frame(performance.now());

    // Pictures develop in from the bottom-left corner the first time.
    let revealed = false;
    function reveal() {
      if (revealed) return;
      revealed = true;
      for (const t of rts) {
        const d = Math.hypot(t.x + t.w / 2, O - (t.y + t.h / 2));
        t.frame.style.transitionDelay = `${Math.round(d * 0.4)}ms, 0ms`;
        window.setTimeout(() => (t.frame.style.transitionDelay = ''), d * 0.4 + 1400);
      }
      root!.removeAttribute('data-pre');
    }

    api.current = {
      setLive(v: boolean) {
        live = v;
        if (v) {
          reveal();
          kick();
        } else {
          setHot(null);
        }
        syncVideos();
      },
      prime() {
        if (primedLocal) return;
        primedLocal = true;
        frame(performance.now());
      },
      back(cell: number, kk: number) {
        const t = rts.find((r) => r.i === cell);
        if (!t || t.x + t.w < 0 || t.x > D || t.y + t.h < 0 || t.y > O) return null;
        showFrame(t, kk);
        return t.frame.getBoundingClientRect();
      },
      restore(cell: number) {
        const t = rts.find((r) => r.i === cell);
        if (t) {
          t.el.style.visibility = '';
          window.setTimeout(() => showFrame(t, 0), 900);
        }
      },
    };

    if (wantPrime.current) api.current.prime();
    if (wantLive.current) api.current.setLive(true);

    return () => {
      ac.abort();
      ro.disconnect();
      cancelAnimationFrame(raf);
      api.current = null;
    };
  }, [tiles, scroll]);

  useEffect(() => {
    wantPrime.current = primed;
    if (primed) api.current?.prime();
  }, [primed]);
  useEffect(() => {
    openRef.current = !!open;
    wantLive.current = active && !open;
    api.current?.setLive(active && !open);
  }, [active, open]);

  const kindLabel = (t: WallTile) => (t.kind === 'video' ? labels.video : labels.graphic);

  return (
    <div
      ref={rootRef}
      data-pre=""
      className="pw absolute inset-0 overflow-hidden"
      style={{ background: PAPER, touchAction: 'pan-y' }}
      role="region"
      aria-label={`${name[0]} ${name[1]}`}
    >
      <style>{WALL_CSS}</style>
      <canvas ref={glowRef} className="pw-glow" aria-hidden />
      <div className="pw-grain" aria-hidden />

      <div ref={layerRef} className="absolute inset-0">
        {tiles.map((t, i) => {
          const n = t.items.length;
          return (
            <button
              key={t.slug}
              type="button"
              data-tile
              data-i={i}
              className="pw-tile"
              aria-label={`${t.brand}, ${kindLabel(t)}`}
            >
              <span data-frame className="pw-frame">
                {t.kind === 'graphic' ? (
                  t.items.map((it, k) => (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img key={k} data-k={k} data-src={it.thumb ?? it.src} alt="" draggable={false} decoding="async" />
                  ))
                ) : (
                  <video muted loop playsInline preload="none" aria-hidden disablePictureInPicture />
                )}
                <span className="pw-hud">
                  {n > 1 && (
                    <>
                      <span className="pw-segs">
                        {t.items.map((_, k) => (
                          <i key={k} data-seg />
                        ))}
                      </span>
                      <span data-num className="pw-num">
                        1/{n}
                      </span>
                    </>
                  )}
                </span>
              </span>
              <span data-cap className="pw-cap">
                <b>{t.brand}</b>
                <span>{kindLabel(t)}</span>
              </span>
            </button>
          );
        })}
      </div>

      <h2 data-name-text className="pw-nm">
        <span>{name[0]}</span>
        <span>{name[1]}</span>
      </h2>
      <div data-name-glass aria-hidden className="pw-nm pw-nm-glass">
        <span>{name[0]}</span>
        <span>{name[1]}</span>
      </div>

      <div ref={navRef} data-wall-nav className="pw-nav" title={labels.nav}>
        {Array.from({ length: 28 }, (_, i) => (
          <i key={i} data-dot />
        ))}
      </div>

      {open &&
        createPortal(
          <Viewer
            tile={tiles[open.cell]}
            start={open.k}
            from={open.from}
            kind={kindLabel(tiles[open.cell])}
            labels={labels}
            back={(kk) => api.current?.back(open.cell, kk) ?? null}
            onClosed={() => {
              api.current?.restore(open.cell);
              setOpen(null);
            }}
          />,
          document.body,
        )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Series viewer. Opens out of the tile that was clicked; the cursor becomes a
// glass disc that points prev/next depending on which half it is over; click,
// wheel, arrow keys or a swipe step through the series.
// ---------------------------------------------------------------------------
type Rect = { x: number; y: number; w: number; h: number };

function fitRect(tile: WallTile, idx: number): Rect {
  const it = tile.items[idx];
  const ar = tile.kind === 'video' ? 9 / 16 : it.w / it.h;
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const small = vw < 810;
  const maxW = vw - (small ? 36 : 240);
  const maxH = vh - (small ? 240 : 210);
  let w = maxW;
  let h = w / ar;
  if (h > maxH) {
    h = maxH;
    w = h * ar;
  }
  return { x: (vw - w) / 2, y: (vh - h) / 2 - (small ? 20 : 0), w, h };
}

function Viewer({
  tile,
  start,
  from,
  kind,
  labels,
  back,
  onClosed,
}: {
  tile: WallTile;
  start: number;
  from: DOMRect | null;
  kind: string;
  labels: WallLabels;
  back: (k: number) => DOMRect | null;
  onClosed: () => void;
}) {
  const n = tile.items.length;
  const [k, setK] = useState(start);
  const [dir, setDir] = useState(0);
  const [isOpen, setIsOpen] = useState(false);
  const [muted, setMuted] = useState(false);
  const [rect, setRect] = useState<Rect>(() => fitRect(tile, start));
  const rootRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const cursorRef = useRef<HTMLDivElement>(null);
  const closing = useRef(false);
  const kRef = useRef(start);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const swiped = useRef(false);

  // Open: grow out of the tile that was clicked.
  useEffect(() => {
    const prevFocus = document.activeElement as HTMLElement | null;
    const html = document.documentElement;
    const ov = html.style.overflow;
    html.style.overflow = 'hidden';
    rootRef.current?.focus();
    const id = requestAnimationFrame(() => setIsOpen(true));
    const f = frameRef.current;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const r = fitRect(tile, start);
    if (f && from && !reduce) {
      f.animate(
        [
          {
            opacity: 1,
            transform: `translate(${from.x - r.x}px,${from.y - r.y}px) scale(${from.width / r.w},${from.height / r.h})`,
          },
          { opacity: 1, transform: 'none' },
        ],
        { duration: 600, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'forwards' },
      );
    } else if (f) {
      f.animate([{ opacity: 0 }, { opacity: 1 }], { duration: reduce ? 0 : 320, fill: 'forwards' });
    }
    const onResize = () => setRect(fitRect(tile, kRef.current));
    window.addEventListener('resize', onResize);
    return () => {
      cancelAnimationFrame(id);
      window.removeEventListener('resize', onResize);
      html.style.overflow = ov;
      prevFocus?.focus?.({ preventScroll: true });
    };
  }, [tile, start, from]);

  const go = (step: number) => {
    if (closing.current) return;
    const next = (((kRef.current + step) % n) + n) % n;
    kRef.current = next;
    setDir(step > 0 ? 1 : -1);
    setK(next);
    setRect(fitRect(tile, next));
  };
  const goTo = (idx: number) => {
    if (idx !== kRef.current) go(idx - kRef.current);
  };

  const close = () => {
    if (closing.current) return;
    closing.current = true;
    setIsOpen(false);
    const f = frameRef.current;
    const to = back(kRef.current);
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (f && to && !reduce) {
      const r = f.getBoundingClientRect();
      f.getAnimations().forEach((a) => a.cancel());
      f.style.opacity = '1';
      f.animate(
        [
          { opacity: 1, transform: 'none' },
          {
            opacity: 1,
            transform: `translate(${to.x - r.x}px,${to.y - r.y}px) scale(${to.width / r.width},${to.height / r.height})`,
          },
        ],
        { duration: 600, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'forwards' },
      ).finished.then(onClosed, onClosed);
    } else if (f) {
      f.animate([{ opacity: 1 }, { opacity: 0 }], { duration: reduce ? 0 : 320, fill: 'forwards' }).finished.then(
        onClosed,
        onClosed,
      );
    } else onClosed();
  };

  // Keys + wheel step through the series.
  const goRef = useRef(go);
  const closeRef = useRef(close);
  useEffect(() => {
    goRef.current = go;
    closeRef.current = close;
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') goRef.current(1);
      else if (e.key === 'ArrowLeft') goRef.current(-1);
      else if (e.key === 'Escape') closeRef.current();
    };
    let acc = 0;
    let lastT = 0;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const now = performance.now();
      if (now - lastT < 520) return;
      acc += Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      if (Math.abs(acc) > 40) {
        goRef.current(acc > 0 ? 1 : -1);
        acc = 0;
        lastT = now;
      }
    };
    const el = rootRef.current;
    window.addEventListener('keydown', onKey);
    el?.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      window.removeEventListener('keydown', onKey);
      el?.removeEventListener('wheel', onWheel);
    };
  }, []);

  const side = (clientX: number, target: EventTarget) =>
    (target as Element).closest('[data-ui]') ? '' : clientX < window.innerWidth / 2 ? 'prev' : 'next';

  const item = tile.items[k];
  const anim = dir ? `pwv-in-${dir > 0 ? 'r' : 'l'} .5s ${EASE}` : undefined;

  return (
    <div
      ref={rootRef}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-label={`${tile.brand}, ${kind}`}
      className={`pwv${isOpen ? ' open' : ''}`}
      onPointerMove={(e) => {
        const c = cursorRef.current;
        if (!c) return;
        c.style.transform = `translate3d(${e.clientX}px,${e.clientY}px,0)`;
        const s = side(e.clientX, e.target);
        c.dataset.mode = e.pointerType === 'mouse' ? s : '';
        rootRef.current?.classList.toggle('ui-hover', !s);
      }}
      onPointerLeave={() => {
        if (cursorRef.current) cursorRef.current.dataset.mode = '';
      }}
      onPointerDown={(e) => {
        if (e.pointerType !== 'mouse') touch.current = { x: e.clientX, y: e.clientY };
      }}
      onPointerUp={(e) => {
        const t = touch.current;
        touch.current = null;
        if (!t) return;
        const dx = e.clientX - t.x;
        const dy = e.clientY - t.y;
        if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) {
          swiped.current = true;
          go(dx < 0 ? 1 : -1);
        } else if (dy > 90) {
          swiped.current = true;
          close();
        }
      }}
      onClick={(e) => {
        if (swiped.current) {
          swiped.current = false;
          return;
        }
        const s = side(e.clientX, e.target);
        if (s === 'prev') go(-1);
        else if (s === 'next') go(1);
      }}
    >
      <div className="pwv-bg" />

      <div ref={frameRef} className="pwv-frame" style={{ left: rect.x, top: rect.y, width: rect.w, height: rect.h }}>
        {tile.kind === 'video' ? (
          <video
            key={item.src}
            src={item.src}
            poster={item.poster}
            autoPlay
            loop
            playsInline
            muted={muted}
            className="pwv-media"
            style={{ animation: anim }}
          />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={item.src} src={item.src} alt={`${tile.brand} — ${k + 1}`} className="pwv-media" style={{ animation: anim }} />
        )}
      </div>

      <div data-ui className="pwv-head">
        <h3 className="pwv-title">{tile.brand}</h3>
        <p className="pwv-meta">{kind}</p>
      </div>

      <button data-ui type="button" className="pwv-close" aria-label={labels.close} onClick={close}>
        <i />
        <i />
      </button>

      <div data-ui className="pwv-foot">
        <span className="pwv-count">
          {k + 1} / {n}
        </span>
        <div className="pwv-strip">
          {tile.items.map((it, j) => (
            <button
              key={it.src}
              type="button"
              className={`pwv-th${j === k ? ' on' : ''}`}
              aria-label={`${j + 1}`}
              aria-current={j === k}
              onClick={() => goTo(j)}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={it.poster ?? it.src} alt="" />
            </button>
          ))}
        </div>
        <p className="pwv-act">
          {tile.kind === 'video' && (
            <button type="button" onClick={() => setMuted((m) => !m)} aria-pressed={!muted}>
              {labels.sound}: {muted ? labels.off : labels.on}
            </button>
          )}
          <a href={labels.contactHref}>{labels.contact}</a>
        </p>
      </div>

      <div ref={cursorRef} className="pwv-cursor" data-mode="" aria-hidden>
        <span />
      </div>
    </div>
  );
}

const GRAIN =
  "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='180' height='180'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.8' numOctaves='3' stitchTiles='stitch'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>\")";

const WALL_CSS = `
.pw{--pad:28px;user-select:none;-webkit-user-select:none;color:#000;cursor:default}
.pw[data-on-photo]{cursor:ew-resize}
.pw[data-dragging]{cursor:grabbing}
.pw-glow{position:absolute;left:-12%;top:-12%;width:124%;height:124%;pointer-events:none;filter:blur(46px) saturate(1.3)}
.pw-grain{position:absolute;inset:0;pointer-events:none;opacity:.1;mix-blend-mode:overlay;background-size:180px;background-image:${GRAIN}}
.pw-tile{position:absolute;left:0;top:0;display:block;padding:0;border:0;background:none;will-change:transform;outline-offset:6px;cursor:inherit;text-align:left}
.pw-tile:focus-visible{outline:2px solid #fff}
.pw-frame{position:relative;display:block;width:100%;height:100%;overflow:hidden;background:rgba(0,0,0,.1);filter:blur(var(--b,0px));transition:opacity 1.1s ${EASE},filter .55s ${EASE}}
.pw-frame img,.pw-frame video{position:absolute;inset:0;width:100%;height:100%;max-width:none;object-fit:cover;display:block;-webkit-user-drag:none}
.pw-frame img{visibility:hidden}
.pw-frame img[data-on]{visibility:visible}
.pw[data-pre] .pw-frame{opacity:0;filter:brightness(1.9) saturate(0) blur(var(--b,0px))}
.pw-cap{position:absolute;left:0;top:100%;padding-top:10px;display:flex;align-items:baseline;gap:12px;white-space:nowrap;opacity:0;transform:translateY(-4px);transition:opacity .25s,transform .25s;pointer-events:none;font-size:12.5px;line-height:1.3;color:#fff}
.pw-cap[data-up]{top:auto;bottom:100%;padding:0 0 10px}
.pw-cap b{font-weight:500}
.pw-cap span{color:rgba(255,255,255,.72)}
.pw-tile[data-hot] .pw-cap{opacity:1;transform:none}
.pw-hud{position:absolute;inset:0;pointer-events:none;opacity:0;transition:opacity .3s ${EASE}}
.pw-tile[data-hot] .pw-hud{opacity:1}
.pw-segs{position:absolute;left:12px;right:12px;bottom:12px;display:flex;gap:4px}
.pw-segs i{flex:1;height:2px;background:rgba(255,255,255,.38);transition:background .2s}
.pw-segs i[data-on]{background:#fff}
.pw-num{position:absolute;left:12px;bottom:24px;padding:5px 9px;font-weight:500;font-size:12px;line-height:1;color:#fff;font-variant-numeric:tabular-nums;background:rgba(255,255,255,.16);-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px)}
.pw-nm{position:absolute;left:var(--pad);bottom:calc(var(--pad) - 4px);z-index:30;margin:0 0 0 -.06em;padding:0 .12em 0 .06em;pointer-events:none;white-space:nowrap;font-weight:800;font-size:min(19vh,12.5vw);line-height:.82;letter-spacing:-.048em;color:rgba(255,255,255,.05);-webkit-text-stroke:1px rgba(255,255,255,.42)}
.pw-nm span{display:block}
.pw-nm-glass{visibility:hidden;color:transparent;-webkit-text-stroke:0;background:rgba(255,255,255,.1);-webkit-backdrop-filter:blur(18px) saturate(1.3) brightness(1.12);backdrop-filter:blur(18px) saturate(1.3) brightness(1.12);-webkit-mask-size:100% 100%;mask-size:100% 100%;-webkit-mask-repeat:no-repeat;mask-repeat:no-repeat}
.pw-nm-glass[data-ready]{visibility:visible}
.pw-nav{position:absolute;right:var(--pad);bottom:var(--pad);z-index:40;display:grid;grid-template-columns:repeat(7,5px);gap:4px;padding:4px;cursor:pointer;touch-action:none;filter:drop-shadow(0 0 5px rgba(0,0,0,.28))}
.pw-nav i{display:block;width:5px;height:5px;border:1px solid rgba(255,255,255,.5)}
.pw-nav i[data-on]{transform:scale(1.25);border-color:#fff;background:#fff}
@media (max-width:809px){.pw{--pad:18px}.pw-nm{font-size:min(19dvh,15vw)}}
@media (prefers-reduced-motion:reduce){.pw-frame,.pw-cap,.pw-hud{transition:none!important}}

.pwv{position:fixed;inset:0;z-index:1000;cursor:none;color:#fff;font-size:14px;line-height:1.4;outline:none;--pad:28px}
.pwv.ui-hover{cursor:auto}
.pwv-bg{position:absolute;inset:0;background:rgba(24,24,22,.46);opacity:0;transition:opacity .55s ${EASE};-webkit-backdrop-filter:blur(32px) saturate(1.2);backdrop-filter:blur(32px) saturate(1.2)}
.pwv.open .pwv-bg{opacity:1}
.pwv-frame{position:absolute;overflow:hidden;transform-origin:0 0;opacity:0;transition:left .5s ${EASE},top .5s ${EASE},width .5s ${EASE},height .5s ${EASE}}
.pwv-media{display:block;width:100%;height:100%;max-width:none;object-fit:cover;background:#000}
@keyframes pwv-in-r{from{opacity:0;transform:translateX(40px)}to{opacity:1;transform:none}}
@keyframes pwv-in-l{from{opacity:0;transform:translateX(-40px)}to{opacity:1;transform:none}}
.pwv-head{position:absolute;left:var(--pad);top:26px;max-width:46vw;opacity:0;transition:opacity .4s .25s}
.pwv.open .pwv-head{opacity:1}
.pwv-title{margin:0 0 8px;font-weight:800;font-size:30px;line-height:1;letter-spacing:-.035em}
.pwv-meta{margin:0;font-size:13px;color:rgba(255,255,255,.7)}
.pwv-close{position:absolute;top:18px;right:18px;width:52px;height:52px;padding:0;border:0;border-radius:50%;cursor:pointer;background:rgba(255,255,255,.08);box-shadow:inset 0 0 0 1px rgba(255,255,255,.42);-webkit-backdrop-filter:blur(18px);backdrop-filter:blur(18px)}
.pwv-close i{position:absolute;left:15px;right:15px;top:25px;height:1.5px;background:#fff}
.pwv-close i:first-child{transform:rotate(45deg)}
.pwv-close i:last-child{transform:rotate(-45deg)}
.pwv-foot{position:absolute;left:var(--pad);right:var(--pad);bottom:24px;display:grid;grid-template-columns:1fr auto 1fr;align-items:end;gap:24px;opacity:0;transition:opacity .4s .3s}
.pwv.open .pwv-foot{opacity:1}
.pwv-count{font-weight:500;font-size:13px;line-height:1;font-variant-numeric:tabular-nums}
.pwv-strip{display:flex;gap:6px;justify-self:center}
.pwv-th{display:block;height:56px;padding:0;border:0;background:none;opacity:.42;cursor:pointer;transition:opacity .25s,transform .25s ${EASE}}
.pwv-th img{display:block;height:100%;width:auto;max-width:none}
.pwv-th:hover{opacity:.8}
.pwv-th.on{opacity:1;transform:translateY(-4px)}
.pwv-act{justify-self:end;margin:0;display:flex;gap:22px;font-size:13px}
.pwv-act a,.pwv-act button{color:#fff;text-decoration:none;padding:0 0 3px;border:0;cursor:pointer;font:inherit;background:linear-gradient(currentColor,currentColor) 0 100%/0 1px no-repeat,linear-gradient(rgba(255,255,255,.32),rgba(255,255,255,.32)) 0 100%/100% 1px no-repeat;transition:background-size .5s ${EASE}}
.pwv-act a:hover,.pwv-act button:hover{background-size:100% 1px,100% 1px}
.pwv-cursor{position:fixed;left:0;top:0;z-index:2;width:0;height:0;pointer-events:none}
.pwv-cursor span{position:absolute;left:-30px;top:-30px;width:60px;height:60px;border-radius:50%;background:rgba(255,255,255,.12);box-shadow:inset 0 0 0 1px rgba(255,255,255,.5);-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px);transition:opacity .2s,transform .3s ${EASE}}
.pwv-cursor span::before{content:"";position:absolute;left:50%;top:50%}
.pwv-cursor[data-mode=""] span{opacity:0;transform:scale(.4)}
.pwv-cursor[data-mode="prev"] span::before,.pwv-cursor[data-mode="next"] span::before{width:10px;height:10px;margin:-5px 0 0 -3px;border:solid #fff;border-width:0 0 1.6px 1.6px;transform:rotate(45deg)}
.pwv-cursor[data-mode="next"] span::before{margin-left:-7px;transform:rotate(-135deg)}
@media (max-width:809px){.pwv{--pad:18px}.pwv-foot{grid-template-columns:1fr;justify-items:start;gap:14px}.pwv-strip{justify-self:start}.pwv-head{max-width:calc(100vw - 100px)}}
@media (prefers-reduced-motion:reduce){.pwv-bg,.pwv-head,.pwv-foot,.pwv-th,.pwv-cursor span{transition:none!important}}
`;
