"use client";

import { useEffect, useRef } from "react";

/**
 * Placa PCB din hero: un microcontroller cu trasee care ies din pini, pe care
 * circula impulsuri de lumina. Desenata pe un canvas 2D (fara Three.js), ca
 * primul ecran sa se incarce instant.
 * - placa se inclina dupa cursor (sau dupa atingere pe mobil)
 * - la intrare, traseele se deseneaza pornind din cip
 * - se opreste cand nu e pe ecran sau tab-ul e ascuns
 * - la prefers-reduced-motion e desenata o singura data, static
 */
type V2 = [number, number];
type Trace = { pts: V2[]; L: number[]; ph: number; sp: number; dir: 1 | -1; cyc: number };

const ACCENT = "138,180,255";
const FG = "230,232,236";
const TAU = Math.PI * 2;

const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const easeOut = (x: number) => 1 - Math.pow(1 - clamp(x), 3);

function rng(seed: number) {
  let s = seed;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Roteste un traseu desenat pentru latura din dreapta pe una din cele 4 laturi. */
const onSide = (side: number, [u, v]: V2): V2 =>
  side === 0 ? [u, v] : side === 1 ? [-v, u] : side === 2 ? [-u, -v] : [v, -u];

function lengths(pts: V2[]) {
  const L = [0];
  for (let i = 1; i < pts.length; i++)
    L.push(L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  return L;
}

function pointAt(pts: V2[], L: number[], d: number): V2 {
  d = clamp(d, 0, L[L.length - 1]);
  let i = 1;
  while (i < L.length - 1 && L[i] < d) i++;
  const seg = L[i] - L[i - 1] || 1;
  const u = (d - L[i - 1]) / seg;
  return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * u, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * u];
}

// Geometria placii (coordonate pe placa, intre -1 si 1). Traseele pleaca din pini,
// merg putin drept, apoi la 45° ca sa se rasfire, si se termina intr-un via.
const TRACES: Trace[] = [];
const PINS: [V2, V2][] = [];
{
  const r = rng(7);
  for (let side = 0; side < 4; side++)
    for (let i = 0; i < 6; i++) {
      const y = (i - 2.5) * 0.05;
      const yt = y * 4;
      const xe = 0.76 + ((i * 37 + side * 11) % 5) * 0.045;
      const pts = ([[0.2, y], [0.27, y], [0.27 + Math.abs(yt - y), yt], [xe, yt]] as V2[]).map((p) => onSide(side, p));
      TRACES.push({ pts, L: lengths(pts), ph: r() * 4, sp: 0.00042 + r() * 0.00025, dir: r() < 0.3 ? -1 : 1, cyc: 1.8 + r() * 1.6 });
      PINS.push([onSide(side, [0.16, y]), onSide(side, [0.2, y])]);
    }
}
const CAPS: V2[] = [[0.27, 0.27], [-0.27, 0.27], [0.27, -0.27], [-0.27, -0.27]];
const HOLES: V2[] = [[0.86, 0.86], [-0.86, 0.86], [0.86, -0.86], [-0.86, -0.86]];
const CHIP = 0.16;
const CHIP_H = -0.07;

export function HeroPcb({ className = "" }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const mono =
      getComputedStyle(document.body).getPropertyValue("--font-geist-mono").trim() || "ui-monospace, monospace";

    let raf = 0;
    let visible = true;
    let start = performance.now();
    const target = { x: 0, y: 0 };
    const cur = { x: 0, y: 0 };

    const onMove = (e: PointerEvent) => {
      target.x = e.clientY / window.innerHeight - 0.5;
      target.y = e.clientX / window.innerWidth - 0.5;
    };

    const draw = (now: number) => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (!w || !h) return;
      if (canvas.width !== Math.round(w * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      ctx.lineWidth = 1;

      cur.x += (target.x * 0.9 - cur.x) * 0.06;
      cur.y += (target.y * 1.2 - cur.y) * 0.06;
      const t = reduce ? 1e5 : now - start;
      const a = 0.62 + (reduce ? 0 : Math.sin(t * 0.00017) * 0.22) + cur.y * 0.9;
      const b = 0.98 + cur.x * 0.5;
      const ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b);
      const s = Math.min(w, h) * 0.335;
      const cx = w / 2;
      const cy = h / 2 + s * 0.02;

      // punct de pe placa (u, v) la inaltimea y -> [x ecran, y ecran, adancime, scara]
      const pr = (u: number, v: number, y = 0) => {
        const X = u * ca + v * sa;
        let Z = -u * sa + v * ca;
        const Y = y * cb - Z * sb;
        Z = y * sb + Z * cb;
        const f = 3.6 / (3.6 + Z);
        return [cx + X * s * f, cy + Y * s * f, Z, f] as const;
      };
      type Pt = ReturnType<typeof pr>;
      const depth = (z: number) => clamp(1 - (z + 1) / 2, 0.1, 1);
      const seg = (p: Pt, q: Pt, color: string, lw = 1) => {
        ctx.strokeStyle = color;
        ctx.lineWidth = lw;
        ctx.beginPath();
        ctx.moveTo(p[0], p[1]);
        ctx.lineTo(q[0], q[1]);
        ctx.stroke();
      };
      const path = (pts: Pt[], close = true) => {
        ctx.beginPath();
        pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
        if (close) ctx.closePath();
      };
      const circle = (u: number, v: number, r: number, y = 0) =>
        path(Array.from({ length: 25 }, (_, j) => pr(u + Math.cos((j / 24) * TAU) * r, v + Math.sin((j / 24) * TAU) * r, y)));
      // text culcat pe placa: transformare afina din axele proiectate
      const flatText = (u: number, v: number, y: number, txt: string, font: string, color: string) => {
        const o = pr(u, v, y), ux = pr(u + 1, v, y), vy = pr(u, v - 1, y);
        ctx.save();
        ctx.setTransform(
          ((ux[0] - o[0]) / 100) * dpr, ((ux[1] - o[1]) / 100) * dpr,
          ((vy[0] - o[0]) / 100) * dpr, ((vy[1] - o[1]) / 100) * dpr,
          o[0] * dpr, o[1] * dpr,
        );
        ctx.fillStyle = color;
        ctx.font = font;
        ctx.fillText(txt, 0, 0);
        ctx.restore();
      };

      const intro = reduce ? 1 : easeOut(t / 1700);

      // conturul placii (colturi rotunjite) + grosimea ei
      const outline = (y: number) => {
        const pts: Pt[] = [];
        const rr = 0.12, c0 = 1 - rr;
        const centers: V2[] = [[c0, c0], [-c0, c0], [-c0, -c0], [c0, -c0]];
        centers.forEach(([u, v], k) => {
          for (let j = 0; j <= 6; j++) {
            const an = (k * Math.PI) / 2 + (j / 6) * (Math.PI / 2);
            pts.push(pr(u + Math.cos(an) * rr, v + Math.sin(an) * rr, y));
          }
        });
        return pts;
      };
      ctx.strokeStyle = `rgba(${ACCENT},${0.35 * intro})`;
      path(outline(0));
      ctx.stroke();
      ctx.strokeStyle = `rgba(${ACCENT},${0.12 * intro})`;
      path(outline(0.05));
      ctx.stroke();

      ctx.strokeStyle = `rgba(${ACCENT},${0.3 * intro})`;
      HOLES.forEach(([u, v]) => {
        circle(u, v, 0.045);
        ctx.stroke();
      });

      flatText(-0.9, -0.93, 0, "IANOVICI.DEV  REV A", `500 4.6px ${mono}`, `rgba(${FG},${0.28 * intro})`);

      // trasee + via-uri
      TRACES.forEach((tr, k) => {
        const vis = clamp(intro * 1.25 - (k % 6) * 0.03);
        if (vis <= 0) return;
        const len = tr.L[tr.L.length - 1] * vis;
        let prev: Pt | null = null;
        for (let j = 0; j <= 14; j++) {
          const p = pointAt(tr.pts, tr.L, (len * j) / 14);
          const q = pr(p[0], p[1]);
          if (prev) seg(prev, q, `rgba(${ACCENT},${0.16 + 0.34 * depth(q[2])})`);
          prev = q;
        }
        if (vis >= 1) {
          const e = tr.pts[tr.pts.length - 1];
          const q = pr(e[0], e[1]);
          ctx.strokeStyle = `rgba(${ACCENT},${0.3 + 0.4 * depth(q[2])})`;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(q[0], q[1], 2.4 * q[3], 0, TAU);
          ctx.stroke();
        }
      });

      // condensatoare langa cip
      ctx.strokeStyle = `rgba(${FG},${0.25 * intro})`;
      CAPS.forEach(([u, v]) => {
        path(([[u - 0.035, v - 0.018], [u + 0.035, v - 0.018], [u + 0.035, v + 0.018], [u - 0.035, v + 0.018]] as V2[]).map(([x, z]) => pr(x, z, -0.015)));
        ctx.stroke();
      });

      // cipul: cutie cu capac, pini, marcaj pin 1 si eticheta
      const base: V2[] = [[CHIP, CHIP], [-CHIP, CHIP], [-CHIP, -CHIP], [CHIP, -CHIP]];
      const bot = base.map(([u, v]) => pr(u, v, 0));
      const top = base.map(([u, v]) => pr(u, v, CHIP_H));
      for (let i = 0; i < 4; i++) {
        seg(bot[i], bot[(i + 1) % 4], `rgba(${ACCENT},${0.35 * intro})`);
        seg(bot[i], top[i], `rgba(${ACCENT},${0.45 * intro})`);
      }
      path(top);
      ctx.fillStyle = "rgba(16,19,24,0.95)";
      ctx.fill();
      ctx.strokeStyle = `rgba(${ACCENT},${0.85 * intro})`;
      ctx.lineWidth = 1;
      ctx.stroke();
      PINS.forEach(([p, q]) => seg(pr(p[0], p[1]), pr(q[0], q[1]), `rgba(${FG},${0.55 * intro})`, 1.2));
      const m = pr(-0.11, 0.11, CHIP_H);
      ctx.fillStyle = `rgba(${ACCENT},${0.9 * intro})`;
      ctx.beginPath();
      ctx.arc(m[0], m[1], 1.6 * m[3], 0, TAU);
      ctx.fill();
      flatText(-0.085, -0.02, CHIP_H, "MCU", `500 6px ${mono}`, `rgba(${FG},${0.75 * intro})`);

      // impulsuri de lumina pe trasee
      if (!reduce && intro >= 1) {
        ctx.save();
        ctx.shadowColor = `rgba(${ACCENT},0.9)`;
        ctx.shadowBlur = 8;
        TRACES.forEach((tr) => {
          const T = tr.L[tr.L.length - 1];
          const ph = (t * tr.sp + tr.ph) % tr.cyc;
          if (ph > 1.25) return;
          const head = ph * T;
          const tail = 0.22;
          const along = (d: number) => (tr.dir > 0 ? d : T - d);
          for (let j = 0; j < 10; j++) {
            const d0 = head - (tail * j) / 10;
            const d1 = head - (tail * (j + 1)) / 10;
            if (d0 < 0 || d0 > T) continue;
            const p0 = pointAt(tr.pts, tr.L, along(d0));
            const p1 = pointAt(tr.pts, tr.L, along(Math.max(0, d1)));
            seg(pr(p0[0], p0[1]), pr(p1[0], p1[1]), `rgba(${ACCENT},${(1 - j / 10) * 0.95})`, 1.8);
          }
          if (head <= T) {
            const hp = pointAt(tr.pts, tr.L, along(head));
            const q = pr(hp[0], hp[1]);
            ctx.fillStyle = `rgba(${FG},1)`;
            ctx.beginPath();
            ctx.arc(q[0], q[1], 1.9, 0, TAU);
            ctx.fill();
          }
          // semnalul ajunge in via: un inel care se stinge
          const over = head - T;
          if (tr.dir > 0 && over > 0 && over < 0.25) {
            const e = tr.pts[tr.pts.length - 1];
            const q = pr(e[0], e[1]);
            ctx.strokeStyle = `rgba(${ACCENT},${1 - over / 0.25})`;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.arc(q[0], q[1], 2.4 + over * 40, 0, TAU);
            ctx.stroke();
          }
        });
        ctx.restore();
      }
    };

    const loop = (now: number) => {
      draw(now);
      if (visible && !reduce) raf = requestAnimationFrame(loop);
    };

    const io = new IntersectionObserver(([e]) => {
      const was = visible;
      visible = e.isIntersecting && !document.hidden;
      if (visible && !was && !reduce) raf = requestAnimationFrame(loop);
    });
    io.observe(canvas);
    const onVis = () => {
      const was = visible;
      visible = !document.hidden;
      if (visible && !was && !reduce) raf = requestAnimationFrame(loop);
    };
    const onResize = () => reduce && draw(0);

    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("resize", onResize);
    start = performance.now();
    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("resize", onResize);
    };
  }, []);

  return <canvas ref={ref} className={className} aria-hidden="true" />;
}
