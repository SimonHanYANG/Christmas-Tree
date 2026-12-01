/**
 * 🎆 迪士尼风格烟花秀引擎 —— 粉色系多层次粒子烟花。
 *
 * · 棕榈状爆裂（核心闪光 + 球面主环 + 拉长花瓣 + 噼啪闪粉 + 金色垂柳尾）
 * · 心形烟花（参数曲线轮廓 + 内部闪粉填充 + 坠落尾迹）
 * · 文字烟花：「思思宝宝圣诞快乐」由粒子拼成，闪耀后缓缓消散
 * · 升空火箭（彗星尾迹）+ 终章漫天齐放
 *
 * 位置/速度/出生时间全部写入 GPU 缓冲，逐帧状态由顶点着色器解析计算
 * （弹道 + 阻尼 + 重力 + 闪烁），CPU 只在发射时写入一次。
 */
import * as THREE from 'three';

/** 粒子池容量（环形缓冲，写满后覆盖最旧粒子） */
export const MAX_PARTICLES = 30000;

const TAU = Math.PI * 2;

export type RGB = [number, number, number];

export interface ParticleSpec {
  pos: [number, number, number];
  vel: [number, number, number];
  /** 出生时刻（场景时钟秒，可为负 = 预龄化，用于深链定格截图） */
  birth: number;
  life: number;
  size: number;
  color: RGB;
  /** 0=火花 1=闪粉 2=垂柳 3=字样定格 4=升空尾迹 */
  kind: 0 | 1 | 2 | 3 | 4;
}

type Spawn = (p: ParticleSpec) => void;

/* ── 粉色系烟花调色板 ─────────────────────────────────── */
const C = {
  deepPink: [0.98, 0.16, 0.47] as RGB,
  hotPink: [1.0, 0.25, 0.58] as RGB,
  rose: [1.0, 0.45, 0.74] as RGB,
  lightPink: [1.0, 0.72, 0.88] as RGB,
  magenta: [0.95, 0.3, 0.7] as RGB,
  gold: [1.0, 0.78, 0.36] as RGB,
  champagne: [1.0, 0.88, 0.62] as RGB,
  warmWhite: [1.0, 0.94, 0.86] as RGB,
  white: [1.0, 1.0, 1.0] as RGB,
};

/* ── 小工具 ───────────────────────────────────────────── */

function rand(a = 0, b = 1): number {
  return a + Math.random() * (b - a);
}

function mix(a: RGB, b: RGB, t: number): RGB {
  const u = t < 0 ? 0 : t > 1 ? 1 : t;
  return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];
}

function pick(arr: RGB[]): RGB {
  return arr[Math.floor(Math.random() * arr.length)];
}

function randomUnit(): [number, number, number] {
  const z = Math.random() * 2 - 1;
  const a = Math.random() * TAU;
  const r = Math.sqrt(Math.max(0, 1 - z * z));
  return [Math.cos(a) * r, z, Math.sin(a) * r];
}

/** 均匀球面分布（斐波那契） */
function sphereDir(i: number, n: number): [number, number, number] {
  const y = 1 - (2 * i + 1) / n;
  const r = Math.sqrt(Math.max(0, 1 - y * y));
  const phi = i * 2.39996;
  return [Math.cos(phi) * r, y, Math.sin(phi) * r];
}

/* ── 画布采样：把文字/心形变成粒子点阵 ─────────────────── */

interface Pt {
  x: number;
  y: number;
}

function sampleCanvasPoints(
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  w: number,
  h: number,
  maxPoints: number,
): Pt[] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return [];
  ctx.clearRect(0, 0, w, h);
  draw(ctx, w, h);
  const data = ctx.getImageData(0, 0, w, h).data;

  const found: Pt[] = [];
  for (let py = 0; py < h; py += 2) {
    for (let px = 0; px < w; px += 2) {
      if (data[(py * w + px) * 4 + 3] > 140) {
        found.push({ x: (px - w / 2) / w, y: (h / 2 - py) / w });
      }
    }
  }
  if (found.length <= maxPoints) return found;

  // 均匀降采样到 maxPoints
  const out: Pt[] = [];
  const step = found.length / maxPoints;
  for (let i = 0; i < maxPoints; i++) out.push(found[Math.floor(i * step)]);
  return out;
}

const textPointCache = new Map<string, Pt[]>();

function sampleTextPoints(text: string): Pt[] {
  const cached = textPointCache.get(text);
  if (cached) return cached;

  const font = 'bold 150px "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans SC", sans-serif';
  const probe = document.createElement('canvas').getContext('2d');
  if (probe) probe.font = font;
  const textW = probe ? probe.measureText(text).width : text.length * 150;
  const w = Math.ceil(textW) + 64;
  const h = 256;

  const pts = sampleCanvasPoints(
    (ctx) => {
      ctx.font = font;
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, w / 2, h / 2);
    },
    w,
    h,
    2600,
  );
  textPointCache.set(text, pts);
  return pts;
}

/** 心形轮廓/填充点阵（经典心形参数曲线，采样归一化到 ±0.42） */
function sampleHeartPoints(outline: boolean): Pt[] {
  return sampleCanvasPoints(
    (ctx, w, h) => {
      ctx.beginPath();
      for (let i = 0; i <= 180; i++) {
        const th = (i / 180) * TAU;
        const x = Math.sin(th) ** 3;
        const y =
          (13 * Math.cos(th) - 5 * Math.cos(2 * th) - 2 * Math.cos(3 * th) - Math.cos(4 * th)) / 16;
        const px = w / 2 + x * w * 0.42;
        const py = h * 0.54 - y * w * 0.42;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      if (outline) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 7;
        ctx.stroke();
      } else {
        ctx.fillStyle = '#ffffff';
        ctx.fill();
      }
    },
    256,
    256,
    outline ? 320 : 150,
  );
}

/* ── 爆裂构造器 ───────────────────────────────────────── */

/** 棕榈状大爆裂：核心闪光 + 主环 + 花瓣束 + 噼啪闪粉 + 垂柳尾 */
function palmBurst(
  spawn: Spawn,
  birth: number,
  cx: number,
  cy: number,
  cz: number,
  scale: number,
  colors: RGB[],
): void {
  // ① 核心闪光
  for (let i = 0; i < 60; i++) {
    const d = randomUnit();
    const s = rand(1.1, 2.6) * scale;
    spawn({
      pos: [cx, cy, cz],
      vel: [d[0] * s, d[1] * s, d[2] * s],
      birth,
      life: rand(0.55, 0.95),
      size: rand(3.2, 6.4),
      color: mix(C.warmWhite, pick(colors), Math.random() * 0.5),
      kind: 1,
    });
  }
  // ② 球面主环
  const N = 240;
  for (let i = 0; i < N; i++) {
    const d = sphereDir(i, N);
    const s = rand(2.3, 3.1) * scale;
    spawn({
      pos: [cx, cy, cz],
      vel: [d[0] * s, d[1] * s, d[2] * s],
      birth,
      life: rand(1.6, 2.5),
      size: rand(1.8, 3.6),
      color: pick(colors),
      kind: 0,
    });
  }
  // ③ 花瓣束（束内速度梯度 → 拉长的棕榈叶）
  for (let b = 0; b < 10; b++) {
    const az = (b / 10) * TAU + rand(-0.1, 0.1);
    const el = rand(-0.32, 0.55);
    const dir: [number, number, number] = [
      Math.cos(az) * Math.cos(el),
      Math.sin(el),
      Math.sin(az) * Math.cos(el),
    ];
    for (let i = 0; i < 28; i++) {
      const s = (1.3 + (i / 28) * 2.15) * scale;
      spawn({
        pos: [cx, cy, cz],
        vel: [
          dir[0] * s + rand(-0.16, 0.16),
          dir[1] * s + rand(-0.16, 0.16),
          dir[2] * s + rand(-0.16, 0.16),
        ],
        birth: birth + (i / 28) * 0.12,
        life: rand(1.9, 2.9),
        size: rand(1.6, 3.1),
        color: mix(pick(colors), C.gold, Math.random() * 0.55),
        kind: 0,
      });
    }
  }
  // ④ 噼啪闪粉
  for (let i = 0; i < 130; i++) {
    const d = randomUnit();
    const s = rand(0.5, 2.7) * scale;
    spawn({
      pos: [cx, cy, cz],
      vel: [d[0] * s, d[1] * s, d[2] * s],
      birth: birth + rand(0, 0.25),
      life: rand(1.3, 2.3),
      size: rand(1.1, 2.5),
      color: Math.random() < 0.4 ? C.white : pick(colors),
      kind: 1,
    });
  }
  // ⑤ 金色垂柳尾
  for (let i = 0; i < 170; i++) {
    const d = randomUnit();
    const s = rand(1.0, 2.4) * scale;
    spawn({
      pos: [cx, cy, cz],
      vel: [d[0] * s, Math.abs(d[1]) * s * 0.8, d[2] * s],
      birth: birth + rand(0, 0.3),
      life: rand(3.2, 4.8),
      size: rand(1.5, 2.9),
      color: Math.random() < 0.62 ? C.gold : pick(colors),
      kind: 2,
    });
  }
}

/** 心形烟花：轮廓定格 + 内部闪粉 + 坠落尾迹 */
function heartBurst(
  spawn: Spawn,
  birth: number,
  cx: number,
  cy: number,
  cz: number,
  size: number,
  colors: [RGB, RGB],
): void {
  const span = size / 0.42;
  const outline = sampleHeartPoints(true);
  const fill = sampleHeartPoints(false);

  // ① 心形轮廓（微微向外膨胀后定格）
  for (const pt of outline) {
    const dirLen = Math.hypot(pt.x, pt.y) || 1;
    spawn({
      pos: [cx + pt.x * span, cy + pt.y * span, cz],
      vel: [(pt.x / dirLen) * rand(0.16, 0.42), (pt.y / dirLen) * rand(0.16, 0.42), rand(-0.12, 0.12)],
      birth,
      life: rand(2.7, 3.6),
      size: rand(1.9, 3.3),
      color: mix(colors[0], colors[1], (0.42 - pt.y) * 1.1),
      kind: 3,
    });
  }
  // ② 内部闪粉填充
  for (const pt of fill) {
    spawn({
      pos: [cx + pt.x * span, cy + pt.y * span, cz],
      vel: [rand(-0.1, 0.1), rand(-0.06, 0.14), rand(-0.1, 0.1)],
      birth: birth + rand(0, 0.18),
      life: rand(2.1, 3.0),
      size: rand(1.1, 2.2),
      color: Math.random() < 0.3 ? C.warmWhite : mix(colors[1], colors[0], Math.random()),
      kind: 1,
    });
  }
  // ③ 心尖坠落尾迹
  for (let i = 0; i < 80; i++) {
    spawn({
      pos: [cx + rand(-0.28, 0.28) * span, cy - size * rand(0.55, 1.0), cz],
      vel: [rand(-0.35, 0.35), rand(-0.2, 0.4), rand(-0.2, 0.2)],
      birth: birth + rand(0, 0.5),
      life: rand(1.6, 2.8),
      size: rand(1.1, 2.2),
      color: Math.random() < 0.5 ? C.gold : colors[0],
      kind: 2,
    });
  }
}

/** 垂柳瀑布：长时间缓缓坠落的金粉色柳条 */
function willowBurst(
  spawn: Spawn,
  birth: number,
  cx: number,
  cy: number,
  cz: number,
  scale: number,
  colors: RGB[],
): void {
  for (let i = 0; i < 360; i++) {
    const d = randomUnit();
    const s = rand(1.1, 2.5) * scale;
    spawn({
      pos: [cx, cy, cz],
      vel: [d[0] * s, Math.abs(d[1]) * s * 0.72 + 0.15, d[2] * s],
      birth: birth + rand(0, 0.35),
      life: rand(3.8, 5.8),
      size: rand(1.5, 2.9),
      color: pick(colors),
      kind: 2,
    });
  }
  for (let i = 0; i < 120; i++) {
    const d = randomUnit();
    const s = rand(0.8, 2.2) * scale;
    spawn({
      pos: [cx, cy, cz],
      vel: [d[0] * s, Math.abs(d[1]) * s * 0.6, d[2] * s],
      birth,
      life: rand(1.6, 2.8),
      size: rand(1.2, 2.4),
      color: Math.random() < 0.35 ? C.white : pick(colors),
      kind: 1,
    });
  }
}

/** 面向镜头的光圈（快速扩散的正圆环） */
function ringBurst(
  spawn: Spawn,
  birth: number,
  cx: number,
  cy: number,
  cz: number,
  radius: number,
  color: RGB,
): void {
  const N = 210;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * TAU;
    const s = radius * rand(0.94, 1.06);
    spawn({
      pos: [cx, cy, cz],
      vel: [Math.cos(a) * s, Math.sin(a) * s, rand(-0.18, 0.18)],
      birth,
      life: rand(1.4, 2.1),
      size: rand(1.7, 2.8),
      color: Math.random() < 0.22 ? C.warmWhite : color,
      kind: 0,
    });
  }
}

/** 漫天闪粉（迪士尼式星尘雨） */
function glitterStorm(spawn: Spawn, birth: number): void {
  for (let i = 0; i < 380; i++) {
    spawn({
      pos: [rand(-11, 11), rand(8.2, 13.8), rand(-3, 1)],
      vel: [rand(-0.28, 0.28), rand(-0.18, 0.32), rand(-0.2, 0.2)],
      birth: birth + rand(0, 0.8),
      life: rand(2.2, 3.8),
      size: rand(1.1, 2.7),
      color: Math.random() < 0.45 ? C.warmWhite : Math.random() < 0.6 ? C.lightPink : C.gold,
      kind: 1,
    });
  }
}

/** 文字烟花：粒子拼出文字，闪耀定格后缓缓消散 */
function textBurst(spawn: Spawn, birth: number, text: string): void {
  const cx = 0;
  const cy = 10.5;
  const cz = -0.5;
  const worldWidth = 13.2;
  const span = worldWidth * 1.04;
  const pts = sampleTextPoints(text);

  for (const pt of pts) {
    const t = pt.x + 0.5;
    spawn({
      pos: [cx + pt.x * span, cy + pt.y * span, cz],
      vel: [rand(-0.07, 0.07), rand(-0.05, 0.09), rand(-0.06, 0.06)],
      birth,
      life: rand(3.1, 4.3),
      size: rand(1.5, 2.8),
      color:
        Math.random() < 0.18
          ? C.white
          : Math.random() < 0.16
            ? C.gold
            : mix(mix(C.deepPink, C.rose, t * 1.6), C.lightPink, t * 0.55),
      kind: 3,
    });
  }
  // 文字上方的星尘点缀
  for (let i = 0; i < 160; i++) {
    spawn({
      pos: [cx + rand(-6.4, 6.4), cy + rand(-1.5, 1.6), cz + rand(-0.4, 0.4)],
      vel: [rand(-0.14, 0.14), rand(0.02, 0.22), rand(-0.1, 0.1)],
      birth: birth + rand(0, 1.2),
      life: rand(2.4, 3.9),
      size: rand(1.0, 2.3),
      color: Math.random() < 0.5 ? C.gold : C.lightPink,
      kind: 1,
    });
  }
}

/** 升空火箭：彗星尾迹 + 到达顶点后触发爆裂 */
function rocket(
  spawn: Spawn,
  birth: number,
  fromX: number,
  fromZ: number,
  apex: [number, number, number],
  burst: (b: number) => void,
  snap: boolean,
): void {
  if (snap) {
    burst(birth);
    return;
  }
  const D = 1.0;
  const steps = 30;
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const e = 1 - (1 - u) * (1 - u);
    const x = fromX + (apex[0] - fromX) * e + Math.sin(u * 5.2) * 0.16;
    const y = 1.1 + (apex[1] - 1.1) * e;
    const z = fromZ + (apex[2] - fromZ) * e;
    spawn({
      pos: [x, y, z],
      vel: [rand(-0.22, 0.22), rand(-0.5, -0.26), rand(-0.22, 0.22)],
      birth: birth + u * D,
      life: rand(0.5, 0.85),
      size: i % 5 === 0 ? rand(2.0, 3.2) : rand(1.0, 1.9),
      color: mix(C.warmWhite, C.lightPink, u),
      kind: 4,
    });
  }
  burst(birth + D);
}

/* ── 整场烟花秀编排 ───────────────────────────────────── */

interface ShowEvent {
  at: number;
  run: (birth: number, snap: boolean) => void;
}

function buildShow(spawn: Spawn): ShowEvent[] {
  const events: ShowEvent[] = [];
  const push = (at: number, run: (birth: number, snap: boolean) => void) => events.push({ at, run });

  // ── 开场：两发粉金棕榈 + 一发金色垂柳 ──
  push(0.0, (b, s) =>
    rocket(spawn, b, -7.6, 2.5, [-6.6, 11.2, -1.5], (bb) =>
      palmBurst(spawn, bb, -6.6, 11.2, -1.5, 1.2, [C.hotPink, C.gold, C.rose]), s),
  );
  push(0.55, (b, s) =>
    rocket(spawn, b, 7.8, 2.5, [6.4, 12.1, -1.5], (bb) =>
      palmBurst(spawn, bb, 6.4, 12.1, -1.5, 1.2, [C.rose, C.white, C.hotPink]), s),
  );
  push(1.15, (b, s) =>
    rocket(spawn, b, 0.6, 2.0, [0, 13.1, -2.5], (bb) =>
      willowBurst(spawn, bb, 0, 13.1, -2.5, 1.25, [C.gold, C.champagne, C.lightPink]), s),
  );

  // ── 双侧心形烟花 ──
  push(2.05, (b) => heartBurst(spawn, b, -7.6, 9.5, -1.0, 2.55, [C.hotPink, C.lightPink]));
  push(2.5, (b) => heartBurst(spawn, b, 7.6, 9.5, -1.0, 2.55, [C.hotPink, C.lightPink]));

  // ── 文字烟花：思思宝宝圣诞快乐 ──
  push(3.05, (b) => textBurst(spawn, b, '思思宝宝圣诞快乐'));
  push(3.8, (b) => heartBurst(spawn, b, -9.6, 11.1, -2.0, 1.35, [C.lightPink, C.rose]));
  push(4.1, (b) => heartBurst(spawn, b, 9.6, 11.1, -2.0, 1.35, [C.lightPink, C.rose]));
  push(5.15, (b) => palmBurst(spawn, b, -10.4, 12.3, -2.6, 0.85, [C.rose, C.lightPink, C.gold]));
  push(6.1, (b) => palmBurst(spawn, b, 10.4, 12.3, -2.6, 0.85, [C.hotPink, C.champagne]));

  // ── 中段：光圈 + 三发齐放 + 大心形 + 垂柳瀑布 ──
  push(7.1, (b) => ringBurst(spawn, b, 0, 10.5, -0.6, 3.5, C.hotPink));
  push(7.35, (b, s) =>
    rocket(spawn, b, -8.8, 2.2, [-8.1, 10.9, -1.8], (bb) =>
      palmBurst(spawn, bb, -8.1, 10.9, -1.8, 1.15, [C.magenta, C.lightPink, C.gold]), s),
  );
  push(7.65, (b, s) =>
    rocket(spawn, b, 8.8, 2.2, [8.1, 11.4, -1.8], (bb) =>
      palmBurst(spawn, bb, 8.1, 11.4, -1.8, 1.15, [C.rose, C.gold, C.white]), s),
  );
  push(7.95, (b, s) =>
    rocket(spawn, b, -0.8, 1.8, [0, 12.4, -2.2], (bb) =>
      palmBurst(spawn, bb, 0, 12.4, -2.2, 1.25, [C.hotPink, C.champagne, C.rose]), s),
  );
  push(8.75, (b) => heartBurst(spawn, b, 0, 9.7, -1.2, 3.3, [C.deepPink, C.hotPink]));
  push(9.35, (b) => willowBurst(spawn, b, -5.6, 12.1, -2.2, 1.15, [C.gold, C.lightPink, C.champagne]));
  push(9.65, (b) => willowBurst(spawn, b, 5.6, 12.1, -2.2, 1.15, [C.lightPink, C.gold, C.rose]));

  // ── 终章：漫天齐放 ──
  const finale = [
    [-8.6, 10.5, 'palm'],
    [8.4, 11.2, 'palm'],
    [-3.2, 12.4, 'heart'],
    [3.4, 10.2, 'heart'],
    [-6.2, 12.8, 'ring'],
    [6.6, 13.0, 'ring'],
  ] as const;
  finale.forEach(([x, y, kind], i) => {
    const at = 10.5 + i * 0.32;
    push(at, (b, s) =>
      rocket(spawn, b, x + rand(-1, 1), 2.4, [x, y, -1.6], (bb) => {
        if (kind === 'palm') {
          palmBurst(spawn, bb, x, y, -1.6, 1.2, [C.hotPink, C.rose, C.gold, C.lightPink]);
        } else if (kind === 'heart') {
          heartBurst(spawn, bb, x, y, -1.6, 2.1, [C.hotPink, C.lightPink]);
        } else {
          ringBurst(spawn, bb, x, y, -1.6, 3.4, i % 2 ? C.rose : C.gold);
          palmBurst(spawn, bb, x, y, -1.6, 0.85, [C.lightPink, C.gold]);
        }
      }, s),
    );
  });
  push(11.2, (b) => glitterStorm(spawn, b));
  push(12.0, (b, s) =>
    rocket(spawn, b, 0, 2.0, [0, 13.4, -2.4], (bb) =>
      willowBurst(spawn, bb, 0, 13.4, -2.4, 1.35, [C.gold, C.champagne, C.rose]), s),
  );
  push(12.6, (b) => heartBurst(spawn, b, -3.6, 11.2, -1.4, 1.95, [C.lightPink, C.hotPink]));
  push(12.9, (b) => heartBurst(spawn, b, 3.6, 11.2, -1.4, 1.95, [C.lightPink, C.hotPink]));

  return events;
}

/* ── 顶点着色器：弹道 + 阻尼 + 重力 + 闪烁 ─────────────── */

const vertexShader = /* glsl */ `
  uniform float uTime;
  uniform float uPixelRatio;

  attribute vec3 aVel;
  attribute float aBirth;
  attribute float aLife;
  attribute vec3 aColor;
  attribute float aSize;
  attribute vec2 aMeta;

  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    float kind = aMeta.x;
    float seed = aMeta.y;
    float t = uTime - aBirth;

    // 未出生 / 已消散 → 丢弃到屏幕外
    if (t < 0.0 || t > aLife) {
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      gl_PointSize = 0.0;
      vColor = vec3(0.0);
      vAlpha = 0.0;
      return;
    }

    // 各类型的阻尼与重力
    float k = 1.75;
    float g = 0.85;
    if (kind > 0.5 && kind < 1.5) { k = 2.6; g = 0.10; }
    else if (kind > 1.5 && kind < 2.5) { k = 0.52; g = 1.02; }
    else if (kind > 2.5 && kind < 3.5) { k = 3.4; g = 0.012; }
    else if (kind > 3.5) { k = 1.15; g = 0.42; }

    vec3 p = position + aVel * (1.0 - exp(-k * t)) / k;
    p.y -= 0.5 * g * t * t;

    vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mvPosition;

    float fadeIn = smoothstep(0.0, 0.055, t);
    float fadeOut = 1.0 - smoothstep(aLife * 0.62, aLife, t);
    float twinkle = 1.0;
    if (kind > 0.5 && kind < 1.5) {
      twinkle = 0.42 + 0.58 * abs(sin(t * (13.0 + 24.0 * seed) + seed * 37.0));
    } else if (kind > 2.5 && kind < 3.5) {
      twinkle = 0.78 + 0.22 * sin(t * (4.5 + 8.0 * seed) + seed * 21.0);
    }

    float shrink = 1.0 - 0.32 * smoothstep(aLife * 0.62, aLife, t);
    gl_PointSize = min(aSize * shrink * uPixelRatio * (34.0 / max(0.5, -mvPosition.z)), 56.0 * uPixelRatio);

    vColor = aColor;
    vAlpha = fadeIn * fadeOut * twinkle;
  }
`;

const fragmentShader = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    if (vAlpha <= 0.002) discard;
    vec2 uv = gl_PointCoord * 2.0 - 1.0;
    float d = dot(uv, uv);
    float core = exp(-d * 2.8);
    float halo = exp(-d * 1.05) * 0.5;
    float a = (core + halo) * vAlpha;
    if (a < 0.004) discard;
    // 白热核心：明亮的火花中心 + 粉色辉光
    vec3 col = vColor + vec3(1.0, 0.88, 0.94) * core * 0.65;
    gl_FragColor = vec4(col, a);
  }
`;

/* ── 引擎 ─────────────────────────────────────────────── */

/** 触发请求队列：由引擎在下一帧消费（避免在 React 事件里直接写 GL 缓冲） */
export type FireworksMode = 'normal' | 'snap' | 'text';
export const fireworksQueue: { pending: FireworksMode | null } = { pending: null };

/**
 * 触发整场烟花秀。
 * 'snap' = 深链定格（全部粒子预龄化，一帧内呈现全貌，用于无头截图）；
 * 'text' = 仅文字烟花（调试/文字专场）。
 */
export function requestFireworksShow(mode: FireworksMode = 'normal'): void {
  fireworksQueue.pending = mode;
}

export class FireworksEngine {
  readonly geometry: THREE.BufferGeometry;
  readonly material: THREE.ShaderMaterial;
  private readonly attrs: THREE.BufferAttribute[] = [];
  private readonly position: Float32Array;
  private readonly vel: Float32Array;
  private readonly birth: Float32Array;
  private readonly life: Float32Array;
  private readonly color: Float32Array;
  private readonly size: Float32Array;
  private readonly meta: Float32Array;
  private cursor = 0;
  /** 钳制增量累积的内部时间：dt 限幅，避免切后台/无头虚拟时钟跳变导致全场瞬间消散 */
  private time = 0;
  private snapActive = false;

  constructor() {
    this.position = new Float32Array(MAX_PARTICLES * 3);
    this.vel = new Float32Array(MAX_PARTICLES * 3);
    this.birth = new Float32Array(MAX_PARTICLES);
    this.life = new Float32Array(MAX_PARTICLES);
    this.color = new Float32Array(MAX_PARTICLES * 3);
    this.size = new Float32Array(MAX_PARTICLES);
    this.meta = new Float32Array(MAX_PARTICLES * 2);

    this.geometry = new THREE.BufferGeometry();
    const attr = (arr: Float32Array, itemSize: number, name: string) => {
      const a = new THREE.BufferAttribute(arr, itemSize);
      a.setUsage(THREE.DynamicDrawUsage);
      this.geometry.setAttribute(name, a);
      this.attrs.push(a);
    };
    attr(this.position, 3, 'position');
    attr(this.vel, 3, 'aVel');
    attr(this.birth, 1, 'aBirth');
    attr(this.life, 1, 'aLife');
    attr(this.color, 3, 'aColor');
    attr(this.size, 1, 'aSize');
    attr(this.meta, 2, 'aMeta');

    this.material = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: Math.min(window.devicePixelRatio, 2) },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
  }

  private spawn(p: ParticleSpec): void {
    const i = this.cursor;
    this.cursor = (this.cursor + 1) % MAX_PARTICLES;
    this.position[i * 3] = p.pos[0];
    this.position[i * 3 + 1] = p.pos[1];
    this.position[i * 3 + 2] = p.pos[2];
    this.vel[i * 3] = p.vel[0];
    this.vel[i * 3 + 1] = p.vel[1];
    this.vel[i * 3 + 2] = p.vel[2];
    this.birth[i] = p.birth;
    // 定格模式：延长寿命，保证预龄化后仍处于绽放阶段
    this.life[i] = this.snapActive ? Math.max(p.life, 3.2) : p.life;
    // HDR 提亮 + 体积放大：让粉色烟花越过 Bloom 阈值、在夜空中足够醒目
    this.color[i * 3] = Math.min(2.3, p.color[0] * 1.5);
    this.color[i * 3 + 1] = Math.min(2.3, p.color[1] * 1.5);
    this.color[i * 3 + 2] = Math.min(2.3, p.color[2] * 1.5);
    this.size[i] = p.size * 1.35;
    this.meta[i * 2] = p.kind;
    this.meta[i * 2 + 1] = Math.random();
  }

  private emitShow(now: number, mode: FireworksMode): void {
    const snap = mode !== 'normal';
    this.snapActive = snap;
    const spawn = (p: ParticleSpec) => this.spawn(p);
    if (mode === 'text') {
      // 文字专场：仅「思思宝宝圣诞快乐」字样烟花
      textBurst(spawn, now - 1.3, '思思宝宝圣诞快乐');
    } else {
      for (const ev of buildShow(spawn)) {
        // 定格模式：跳过时序，全部事件以 ~1.3s 龄立即呈现
        ev.run(snap ? now - 1.3 : now + ev.at, snap);
      }
    }
    this.snapActive = false;
    for (const a of this.attrs) a.needsUpdate = true;
  }

  update(delta: number, pixelRatio: number): void {
    // dt 限幅：真实浏览器≈正常流速；无头/切后台时保证粒子不"瞬老"
    this.time += Math.min(Math.max(delta, 0), 1 / 24);
    this.material.uniforms.uTime.value = this.time;
    this.material.uniforms.uPixelRatio.value = pixelRatio;

    const pending = fireworksQueue.pending;
    if (pending) {
      fireworksQueue.pending = null;
      this.emitShow(this.time, pending);
    }
  }

  dispose(): void {
    this.geometry.dispose();
    this.material.dispose();
  }
}
