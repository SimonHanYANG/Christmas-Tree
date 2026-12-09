/**
 * 拍立得照片纹理（Canvas 2D）—— 真实照片版。
 * 每张照片：白框 + 金色内衬 + 【真实品牌照片】+ 手写体题字 + 顶部金胶带；
 * 照片异步载入前先以程序化插画占位，载入完成后原地重绘升级。
 */
import * as THREE from 'three';

const W = 512;
const H = 640;

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawStar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  outer: number,
  inner: number,
  color: string,
): void {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
    const px = x + Math.cos(a) * r;
    const py = y + Math.sin(a) * r;
    i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

function drawSnow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  seed: number,
): void {
  let s = seed;
  const rnd = () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
  for (let i = 0; i < 90; i++) {
    const px = x + rnd() * w;
    const py = y + rnd() * h;
    const r = rnd() * 3.4 + 0.6;
    ctx.globalAlpha = 0.16 + rnd() * 0.55;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawTreeSilhouette(
  ctx: CanvasRenderingContext2D,
  cx: number,
  baseY: number,
  height: number,
  color: string,
  glow: string,
): void {
  ctx.save();
  ctx.shadowColor = glow;
  ctx.shadowBlur = 26;
  ctx.fillStyle = color;
  for (let layer = 0; layer < 4; layer++) {
    const t = layer / 4;
    const w = height * (0.46 - t * 0.08);
    const yTop = baseY - height * (0.22 + t * 0.26);
    const yBase = baseY - height * t * 0.13;
    ctx.beginPath();
    ctx.moveTo(cx, yTop);
    ctx.lineTo(cx + w, yBase);
    ctx.lineTo(cx - w, yBase);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  drawStar(ctx, cx, baseY - height * 0.95, height * 0.1, height * 0.045, glow);
}

/** 8 种电影感插画场景 */
function drawArt(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  variant: number,
): void {
  const sky = ctx.createLinearGradient(x, y, x, y + h);
  const palettes: [string, string, string][] = [
    ['#062b1c', '#0d5c37', '#e0b95f'],
    ['#12092b', '#3b1d5e', '#f0c878'],
    ['#04202c', '#0b5563', '#ffd88a'],
    ['#2b0a12', '#7a1226', '#f4c76a'],
    ['#07162e', '#1b3f77', '#ffe6a8'],
    ['#04241a', '#16724b', '#f7d488'],
    ['#241206', '#7c4410', '#ffeab5'],
    ['#0b0b1e', '#2c2c66', '#ffd27a'],
  ];
  const [c0, c1, accent] = palettes[variant % palettes.length];
  sky.addColorStop(0, c0);
  sky.addColorStop(0.62, c1);
  sky.addColorStop(1, accent);
  ctx.fillStyle = sky;
  ctx.fillRect(x, y, w, h);

  // 远山剪影
  ctx.fillStyle = 'rgba(2, 12, 8, 0.55)';
  ctx.beginPath();
  ctx.moveTo(x, y + h * 0.72);
  for (let i = 0; i <= 8; i++) {
    const px = x + (w * i) / 8;
    const py = y + h * (0.62 + 0.12 * Math.sin(i * 1.7 + variant));
    ctx.lineTo(px, py);
  }
  ctx.lineTo(x + w, y + h);
  ctx.lineTo(x, y + h);
  ctx.closePath();
  ctx.fill();

  // 光晕圆月 / 灯球
  const glow = ctx.createRadialGradient(
    x + w * 0.72,
    y + h * 0.26,
    4,
    x + w * 0.72,
    y + h * 0.26,
    w * 0.55,
  );
  glow.addColorStop(0, 'rgba(255, 226, 168, 0.85)');
  glow.addColorStop(1, 'rgba(255, 226, 168, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x, y, w, h);

  switch (variant % 8) {
    case 0:
      drawTreeSilhouette(ctx, x + w * 0.32, y + h * 0.82, h * 0.6, '#02150c', accent);
      drawTreeSilhouette(ctx, x + w * 0.68, y + h * 0.88, h * 0.42, '#02150c', accent);
      break;
    case 1: {
      // 雪人
      const cx = x + w * 0.5;
      const baseY = y + h * 0.84;
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      ctx.beginPath();
      ctx.arc(cx, baseY - h * 0.1, h * 0.13, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(cx, baseY - h * 0.28, h * 0.095, 0, Math.PI * 2);
      ctx.fill();
      drawStar(ctx, cx, baseY - h * 0.42, h * 0.075, h * 0.032, accent);
      break;
    }
    case 2: {
      // 礼物堆
      const colors = ['#c99a3a', '#0d5c37', '#a5122a', '#f6e3ae'];
      for (let i = 0; i < 6; i++) {
        const bw = w * (0.16 + (i % 3) * 0.05);
        const bh = h * (0.1 + (i % 2) * 0.05);
        const bx = x + w * (0.18 + (i % 3) * 0.24);
        const by = y + h * (0.72 - Math.floor(i / 3) * 0.16);
        ctx.fillStyle = colors[i % colors.length];
        ctx.fillRect(bx, by, bw, bh);
        ctx.fillStyle = 'rgba(255, 226, 168, 0.85)';
        ctx.fillRect(bx + bw * 0.44, by, bw * 0.12, bh);
        ctx.fillRect(bx, by + bh * 0.4, bw, bh * 0.12);
      }
      break;
    }
    case 3: {
      // 圣诞袜
      ctx.fillStyle = '#a5122a';
      roundRect(ctx, x + w * 0.36, y + h * 0.42, w * 0.18, h * 0.32, 18);
      ctx.fill();
      roundRect(ctx, x + w * 0.32, y + h * 0.68, w * 0.3, h * 0.16, 22);
      ctx.fill();
      ctx.fillStyle = '#f6e3ae';
      ctx.fillRect(x + w * 0.33, y + h * 0.38, w * 0.24, h * 0.07);
      break;
    }
    case 4: {
      // 雪花结晶
      ctx.strokeStyle = 'rgba(255, 236, 190, 0.85)';
      ctx.lineWidth = 4;
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(x + w * 0.5, y + h * 0.5);
        ctx.lineTo(x + w * 0.5 + Math.cos(a) * w * 0.3, y + h * 0.5 + Math.sin(a) * w * 0.3);
        ctx.stroke();
      }
      drawStar(ctx, x + w * 0.5, y + h * 0.5, w * 0.09, w * 0.038, accent);
      break;
    }
    case 5:
      drawTreeSilhouette(ctx, x + w * 0.5, y + h * 0.9, h * 0.78, '#02150c', accent);
      break;
    case 6: {
      // 烛光
      for (let i = 0; i < 5; i++) {
        const cx = x + w * (0.16 + i * 0.17);
        const cy = y + h * 0.78;
        ctx.fillStyle = '#f6e3ae';
        ctx.fillRect(cx - w * 0.022, cy - h * 0.16, w * 0.044, h * 0.16);
        const flame = ctx.createRadialGradient(cx, cy - h * 0.19, 1, cx, cy - h * 0.19, h * 0.06);
        flame.addColorStop(0, '#fff6dd');
        flame.addColorStop(1, 'rgba(255, 180, 60, 0)');
        ctx.fillStyle = flame;
        ctx.fillRect(cx - w * 0.12, cy - h * 0.31, w * 0.24, h * 0.24);
      }
      break;
    }
    default: {
      // 星光拱门
      drawStar(ctx, x + w * 0.5, y + h * 0.36, w * 0.13, w * 0.055, accent);
      drawStar(ctx, x + w * 0.24, y + h * 0.56, w * 0.07, w * 0.03, accent);
      drawStar(ctx, x + w * 0.78, y + h * 0.6, w * 0.055, w * 0.024, accent);
    }
  }

  drawSnow(ctx, x, y, w, h, 1337 + variant * 101);

  // 暗角
  const vig = ctx.createRadialGradient(
    x + w / 2,
    y + h / 2,
    w * 0.18,
    x + w / 2,
    y + h / 2,
    w * 0.82,
  );
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(0,0,0,0.42)');
  ctx.fillStyle = vig;
  ctx.fillRect(x, y, w, h);
}

/** 把照片按 cover 方式裁剪绘制到指定窗口 */
function drawPhotoCover(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  img: HTMLImageElement,
): void {
  const iw = img.naturalWidth;
  const ih = img.naturalHeight;
  if (!iw || !ih) return;
  const target = w / h;
  const src = iw / ih;
  let sw: number;
  let sh: number;
  let sx: number;
  let sy: number;
  if (src > target) {
    sh = ih;
    sw = sh * target;
    sx = (iw - sw) / 2;
    sy = 0;
  } else {
    sw = iw;
    sh = sw / target;
    sx = 0;
    sy = (ih - sh) / 2;
  }
  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
}

/** 生成一张拍立得纹理（含白框、金线、题字）；photo 就绪时用真实照片，否则程序化插画占位。 */
function renderPolaroid(
  ctx: CanvasRenderingContext2D,
  caption: string,
  variant: number,
  photo?: HTMLImageElement | null,
): void {
  ctx.clearRect(0, 0, W, H);

  // 相纸白框（拍立得纯白质感，带极淡的暖色渐变）
  const paper = ctx.createLinearGradient(0, 0, W, H);
  paper.addColorStop(0, '#fffefb');
  paper.addColorStop(0.55, '#f8f4ea');
  paper.addColorStop(1, '#eee7d6');
  ctx.fillStyle = paper;
  ctx.fillRect(0, 0, W, H);

  // 金色内衬线
  ctx.strokeStyle = 'rgba(201, 154, 58, 0.75)';
  ctx.lineWidth = 5;
  roundRect(ctx, 14, 14, W - 28, H - 28, 18);
  ctx.stroke();

  // 照片区域
  const px = 38;
  const py = 38;
  const pw = W - 76;
  const ph = 420;
  ctx.save();
  roundRect(ctx, px, py, pw, ph, 10);
  ctx.clip();
  if (photo) {
    drawPhotoCover(ctx, px, py, pw, ph, photo);
  } else {
    drawArt(ctx, px, py, pw, ph, variant);
  }
  ctx.restore();

  // 照片高光
  ctx.fillStyle = 'rgba(255, 255, 255, 0.09)';
  ctx.fillRect(px, py, pw, ph * 0.35);

  // 题字
  ctx.fillStyle = '#2c2115';
  ctx.font = 'italic 600 44px Georgia, "Cormorant Garamond", serif';
  ctx.textAlign = 'center';
  ctx.fillText(caption, W / 2, py + ph + 82);

  ctx.fillStyle = 'rgba(122, 92, 32, 0.85)';
  ctx.font = '300 22px Georgia, serif';
  ctx.fillText('· merry christmas ·', W / 2, py + ph + 122);

  // 顶部金色胶带
  ctx.fillStyle = 'rgba(224, 185, 95, 0.42)';
  ctx.beginPath();
  ctx.moveTo(W * 0.32, 8);
  ctx.lineTo(W * 0.68, 8);
  ctx.lineTo(W * 0.64, 52);
  ctx.lineTo(W * 0.36, 52);
  ctx.closePath();
  ctx.fill();
}

function createPolaroidTexture(caption: string, variant: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;
  renderPolaroid(ctx, caption, variant, null);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  texture.needsUpdate = true;
  return texture;
}

/** 纹理缓存 —— 树上相框与展示大图共享同一份 Canvas 纹理（按照片索引）。 */
const textureCache = new Map<number, THREE.CanvasTexture>();

/**
 * 获取第 index 张拍立得纹理。
 * photoUrl 就绪后异步重绘为真实照片（占位期间为程序化插画）。
 */
export function getPolaroidTexture(
  index: number,
  caption: string,
  variant: number,
  photoUrl?: string,
): THREE.CanvasTexture {
  let tex = textureCache.get(index);
  if (tex) return tex;

  tex = createPolaroidTexture(caption, variant);
  textureCache.set(index, tex);

  if (photoUrl) {
    const img = new Image();
    img.onload = () => {
      const canvas = tex?.image as HTMLCanvasElement | undefined;
      const ctx = canvas?.getContext('2d');
      if (!tex || !ctx) return;
      renderPolaroid(ctx, caption, variant, img);
      tex.needsUpdate = true;
    };
    img.src = photoUrl;
  }
  return tex;
}

/** 柔和的金色径向光晕（展示卡片背光）。 */
let glowTexture: THREE.CanvasTexture | null = null;

export function getGlowTexture(): THREE.CanvasTexture {
  if (glowTexture) return glowTexture;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const g = ctx.createRadialGradient(128, 128, 6, 128, 128, 128);
  g.addColorStop(0, 'rgba(255, 224, 158, 0.95)');
  g.addColorStop(0.38, 'rgba(224, 185, 95, 0.34)');
  g.addColorStop(0.72, 'rgba(201, 154, 58, 0.1)');
  g.addColorStop(1, 'rgba(201, 154, 58, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  glowTexture = new THREE.CanvasTexture(canvas);
  glowTexture.colorSpace = THREE.SRGBColorSpace;
  return glowTexture;
}
