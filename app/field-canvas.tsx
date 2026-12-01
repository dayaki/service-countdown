"use client";

import { useEffect, useRef } from "react";

/**
 * The last minute of The Blessed Fields: a field of wheat drawn on a canvas.
 * Shoots rise from bare ground as the minute starts, grow into full stalks and
 * ripen from green to gold while the sky warms from dawn to harvest light. At
 * zero a gust of wind crosses the field and every stalk bows as it passes.
 *
 * Driven by the wall clock rather than by props, so the growth is smooth at
 * full frame rate instead of stepping with the countdown's quarter-second tick.
 */

/** How long the gust at zero takes to cross the screen. */
const GUST_MS = 2800;

type Stalk = {
  x: number;
  /** Index into ROWS: 0 = far back. */
  row: number;
  /** Offset from the row line, so no row ends in a ruled edge. */
  foot: number;
  height: number;
  /** Fraction of the minute before this stalk breaks ground. */
  delay: number;
  /** Ripens slightly ahead of or behind its neighbours. */
  ripenOffset: number;
  phase: number;
  lean: number;
};

type Mote = { x: number; y: number; speed: number; drift: number; size: number };

/**
 * Depth rows, back to front: where they stand, how big, how hazy. Each stands
 * on its own strip of ground, which hides the feet of the rows behind it — so
 * the lower screen fills with nearer, bigger ears instead of bare stems.
 */
const ROWS = [
  { base: 0.76, tip: 0.6, scale: 0.34, spacing: 3.5, haze: 0.6 },
  { base: 0.82, tip: 0.63, scale: 0.5, spacing: 5, haze: 0.42 },
  { base: 0.88, tip: 0.67, scale: 0.68, spacing: 7, haze: 0.25 },
  { base: 0.95, tip: 0.73, scale: 0.9, spacing: 10, haze: 0.1 },
  { base: 1.06, tip: 0.81, scale: 1.25, spacing: 15, haze: 0 },
];
// `tip` is where a full-grown stalk's ear reaches. The camera looks slightly
// down on the field, so nearer rows top out lower on the screen and their ears
// fill the foreground instead of all crowding the horizon.

/** How far a stalk's foot can sit from its row line, as a fraction of height. */
const BASE_JITTER = 0.025;

type Rgb = [number, number, number];

const hex = (value: string): Rgb => [
  parseInt(value.slice(1, 3), 16),
  parseInt(value.slice(3, 5), 16),
  parseInt(value.slice(5, 7), 16),
];

const mix = (a: Rgb, b: Rgb, t: number): Rgb => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];

const css = ([r, g, b]: Rgb, alpha = 1) =>
  `rgba(${r | 0}, ${g | 0}, ${b | 0}, ${alpha})`;

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));
const easeOut = (t: number) => 1 - (1 - t) ** 3;
const easeInOut = (t: number) =>
  t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;

// Dawn to harvest light. Every colour in the scene moves between a pair.
const SKY_TOP = [hex("#121a30"), hex("#5b2130")];
const SKY_HORIZON = [hex("#4d4a66"), hex("#f2b65c")];
const HILLS = [hex("#151c2c"), hex("#4f2620")];
const GROUND = [hex("#16200f"), hex("#3d2410")];
const STEM = [hex("#4c7a2c"), hex("#c48f33")];
const HEAD = [hex("#7aa847"), hex("#ebbd5a")];
const SUN = hex("#ffe2a8");

function makeStalks(width: number, height: number) {
  const stalks: Stalk[] = [];
  ROWS.forEach((row, index) => {
    for (let x = -20; x < width + 20; x += row.spacing * (0.7 + Math.random() * 0.6)) {
      stalks.push({
        x,
        row: index,
        foot: (Math.random() - 0.5) * 2 * BASE_JITTER * height,
        height: height * (row.base - row.tip) * (0.85 + Math.random() * 0.3),
        delay: Math.random() * 0.22,
        ripenOffset: (Math.random() - 0.5) * 0.18,
        phase: Math.random() * Math.PI * 2,
        lean: (Math.random() - 0.5) * 0.12,
      });
    }
  });
  return stalks;
}

function makeMotes(width: number, height: number) {
  return Array.from({ length: 46 }, () => ({
    x: Math.random() * width,
    y: height * (0.35 + Math.random() * 0.5),
    speed: 6 + Math.random() * 14,
    drift: Math.random() * Math.PI * 2,
    size: 0.8 + Math.random() * 1.8,
  }));
}

export default function FieldCanvas({
  endsAt,
  ended,
}: {
  /** Wall-clock time the countdown reaches zero, in ms. */
  endsAt: number;
  ended: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const endedRef = useRef(ended);
  endedRef.current = ended;

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    let width = 0;
    let height = 0;
    let stalks: Stalk[] = [];
    let motes: Mote[] = [];

    // Drawn in CSS pixels on a backing store scaled for the display, so lines
    // stay crisp on a retina laptop and on a 1080p projector alike.
    const resize = () => {
      const dpr = window.devicePixelRatio || 1;
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      stalks = makeStalks(width, height);
      motes = makeMotes(width, height);
    };
    resize();
    window.addEventListener("resize", resize);

    let frame = 0;
    let last = performance.now();

    const draw = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      const clock = Date.now();
      const t = now / 1000;

      // 0 at the start of the minute, 1 at zero.
      const p = clamp01(1 - (endsAt - clock) / 60000);
      const gust = endedRef.current ? (clock - endsAt) / GUST_MS : -1;
      const light = easeInOut(p);

      // Sky.
      const sky = ctx.createLinearGradient(0, 0, 0, height * 0.82);
      sky.addColorStop(0, css(mix(SKY_TOP[0], SKY_TOP[1], light)));
      sky.addColorStop(1, css(mix(SKY_HORIZON[0], SKY_HORIZON[1], light)));
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, width, height);

      // The sun climbs out of the haze as the field ripens.
      const sunX = width * 0.68;
      const sunY = height * (0.92 - 0.34 * light);
      const sunR = Math.min(width, height) * 0.075;
      const glow = ctx.createRadialGradient(sunX, sunY, 0, sunX, sunY, sunR * 7);
      glow.addColorStop(0, css(SUN, 0.55 * light + 0.08));
      glow.addColorStop(0.18, css(SUN, 0.22 * light + 0.03));
      glow.addColorStop(1, css(SUN, 0));
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, width, height);
      ctx.fillStyle = css(SUN, 0.35 + 0.6 * light);
      ctx.beginPath();
      ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2);
      ctx.fill();

      // Low hills on the horizon.
      ctx.fillStyle = css(mix(HILLS[0], HILLS[1], light));
      ctx.beginPath();
      ctx.moveTo(0, height);
      for (let x = 0; x <= width + 40; x += 40) {
        const y =
          height * 0.74 +
          Math.sin(x * 0.004 + 1.3) * height * 0.025 +
          Math.sin(x * 0.011) * height * 0.01;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(width, height);
      ctx.fill();

      const horizon = mix(SKY_HORIZON[0], SKY_HORIZON[1], light);
      const ground = mix(GROUND[0], GROUND[1], light);
      const front = gust * (width + 600) - 300;

      let currentRow = -1;
      for (const s of stalks) {
        const row = ROWS[s.row];

        // Stalks are stored back to front, so a new row starts by laying its
        // own ground over the feet of everything behind it. The top edge fades
        // in, so the strip reads as soil rising into the stems, not a ledge.
        if (s.row !== currentRow) {
          currentRow = s.row;
          const top = height * (row.base - BASE_JITTER * 1.5);
          const solid = height * (row.base + BASE_JITTER);
          const soil = mix(ground, horizon, row.haze * 0.5);
          const strip = ctx.createLinearGradient(0, top, 0, solid);
          strip.addColorStop(0, css(soil, 0));
          strip.addColorStop(1, css(soil));
          ctx.fillStyle = strip;
          ctx.fillRect(0, top, width, solid - top);
          ctx.fillStyle = css(soil);
          ctx.fillRect(0, solid, width, height - solid);
        }

        const grow = easeOut(clamp01((p - s.delay) / 0.55));
        if (grow <= 0) continue;

        const ripe = clamp01((p - 0.42 + s.ripenOffset) / 0.48);
        const len = s.height * grow;
        const baseY = height * row.base + s.foot;

        // Two slow breezes at different scales, so the field moves in waves
        // rather than in unison.
        const breeze =
          Math.sin(t * 0.9 + s.x * 0.004 + s.phase) * 0.035 +
          Math.sin(t * 0.35 + s.x * 0.0012) * 0.04;
        // The gust is a band of wind travelling left to right; each stalk bows
        // as it passes and springs most of the way back after.
        const bow =
          gust < 0
            ? 0
            : 0.6 * Math.exp(-((s.x - front) ** 2) / (2 * 170 ** 2)) +
              (s.x < front ? 0.05 * Math.exp(-(front - s.x) / 900) : 0);
        const angle = s.lean + breeze * (0.6 + 0.12 * s.row) + bow;

        const tipX = s.x + Math.sin(angle) * len;
        const tipY = baseY - Math.cos(angle) * len;
        const ctrlX = s.x + Math.sin(angle) * len * 0.3;
        const ctrlY = baseY - len * 0.62;

        const stem = mix(mix(STEM[0], STEM[1], ripe), horizon, row.haze);
        ctx.strokeStyle = css(stem);
        ctx.lineWidth = 1.5 * row.scale + 0.3;
        ctx.beginPath();
        ctx.moveTo(s.x, baseY);
        ctx.quadraticCurveTo(ctrlX, ctrlY, tipX, tipY);
        ctx.stroke();

        // The ear forms once the stalk is most of the way up.
        const ear = clamp01((grow - 0.55) / 0.45);
        if (ear <= 0) continue;

        const headLen = height * 0.036 * row.scale * ear;
        const headW = (2.4 * row.scale + 0.6) * (0.6 + 0.4 * ear);
        const head = mix(mix(HEAD[0], HEAD[1], ripe), horizon, row.haze);
        // A ripe ear is heavy and nods further over.
        const nod = angle + 0.12 * ripe;
        const cx = tipX - Math.sin(nod) * headLen * 0.5;
        const cy = tipY + Math.cos(nod) * headLen * 0.5;

        ctx.fillStyle = css(head);
        ctx.beginPath();
        ctx.ellipse(cx, cy, headW, headLen * 0.55, nod, 0, Math.PI * 2);
        ctx.fill();

        // Awns, the bristles that make it read as wheat rather than a bud.
        if (s.row > 1) {
          ctx.strokeStyle = css(head, 0.7);
          ctx.lineWidth = 0.6;
          ctx.beginPath();
          for (const spread of [-0.35, 0, 0.35]) {
            const a = nod + spread;
            ctx.moveTo(tipX, tipY);
            ctx.lineTo(
              tipX + Math.sin(a) * headLen * 0.9,
              tipY - Math.cos(a) * headLen * 0.9,
            );
          }
          ctx.stroke();
        }
      }

      // Chaff and pollen catching the light, brighter as the sun gets up.
      ctx.fillStyle = css(SUN, 0.15 + 0.5 * light);
      for (const m of motes) {
        m.x += (m.speed + (gust > 0 && gust < 1.4 ? 160 : 0)) * dt;
        m.y += Math.sin(t * 0.8 + m.drift) * 6 * dt;
        if (m.x > width + 10) m.x = -10;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.size, 0, Math.PI * 2);
        ctx.fill();
      }

      // Darkened edges hold the eye in the middle, where the numbers are.
      const vignette = ctx.createRadialGradient(
        width / 2,
        height * 0.45,
        Math.min(width, height) * 0.35,
        width / 2,
        height * 0.45,
        Math.max(width, height) * 0.8,
      );
      vignette.addColorStop(0, "rgba(0, 0, 0, 0)");
      vignette.addColorStop(1, "rgba(0, 0, 0, 0.45)");
      ctx.fillStyle = vignette;
      ctx.fillRect(0, 0, width, height);

      frame = requestAnimationFrame(draw);
    };

    frame = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", resize);
    };
  }, [endsAt]);

  return (
    <canvas
      ref={canvasRef}
      style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}
    />
  );
}
