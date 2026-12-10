import * as THREE from 'three';

/**
 * Generates a high-resolution bioluminescent petal diffuse + emissive vein texture.
 * Deep galactic magenta-rose gradient with delicate glowing cyan-violet-pink venation
 * and microscopic stardust speckles along the petal edges.
 */
export function createPetalTextures() {
  const size = 1024;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d');

  // Base gradient from base (bottom, v=0) to tip (top, v=1)
  const baseGrad = ctx.createLinearGradient(0, size, 0, 0);
  baseGrad.addColorStop(0.0, '#1e0638');   // Deep cosmic violet at petal claw
  baseGrad.addColorStop(0.22, '#5d187a');  // Rich royal orchid
  baseGrad.addColorStop(0.52, '#c81d77');  // Vivid galactic rose
  baseGrad.addColorStop(0.82, '#ff2a85');  // Luminous hyper-pink
  baseGrad.addColorStop(0.96, '#ff9ed2');  // Ethereal glowing rim
  baseGrad.addColorStop(1.0, '#fff0f8');   // Crystalline tip highlight
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, size, size);

  // Soft radial iridescent sheen in center of petal
  const sheenGrad = ctx.createRadialGradient(
    size * 0.5, size * 0.42, size * 0.04,
    size * 0.5, size * 0.45, size * 0.52
  );
  sheenGrad.addColorStop(0.0, 'rgba(168, 85, 247, 0.42)');
  sheenGrad.addColorStop(0.5, 'rgba(255, 0, 110, 0.18)');
  sheenGrad.addColorStop(1.0, 'rgba(9, 4, 20, 0.0)');
  ctx.fillStyle = sheenGrad;
  ctx.fillRect(0, 0, size, size);

  // Emissive canvas for glowing bioluminescent veins & stardust
  const emissiveCanvas = document.createElement('canvas');
  emissiveCanvas.width = size;
  emissiveCanvas.height = size;
  const eCtx = emissiveCanvas.getContext('2d');
  eCtx.fillStyle = '#07020f';
  eCtx.fillRect(0, 0, size, size);

  // Soft base glow near the heart & tip
  const tipGlow = eCtx.createLinearGradient(0, size, 0, 0);
  tipGlow.addColorStop(0.0, 'rgba(93, 52, 208, 0.35)');
  tipGlow.addColorStop(0.45, 'rgba(236, 72, 153, 0.12)');
  tipGlow.addColorStop(0.88, 'rgba(255, 0, 110, 0.45)');
  tipGlow.addColorStop(1.0, 'rgba(255, 190, 232, 0.85)');
  eCtx.fillStyle = tipGlow;
  eCtx.fillRect(0, 0, size, size);

  // Draw organic branching veins on both diffuse & emissive maps
  const veinCount = 19;
  for (let i = 0; i < veinCount; i++) {
    const t = (i / (veinCount - 1)) * 2 - 1; // -1 to 1 across petal width
    const startX = size * 0.5 + t * size * 0.06;
    const startY = size * 0.98;
    const ctrl1X = size * 0.5 + t * size * 0.22;
    const ctrl1Y = size * 0.62;
    const ctrl2X = size * 0.5 + t * size * 0.44;
    const ctrl2Y = size * 0.28;
    const endX = size * 0.5 + t * size * 0.48;
    const endY = size * (0.04 + Math.abs(t) * 0.16);

    // Draw on emissive
    eCtx.save();
    eCtx.beginPath();
    eCtx.moveTo(startX, startY);
    eCtx.bezierCurveTo(ctrl1X, ctrl1Y, ctrl2X, ctrl2Y, endX, endY);
    const isCenter = Math.abs(t) < 0.15;
    eCtx.strokeStyle = isCenter
      ? 'rgba(255, 180, 235, 0.55)'
      : 'rgba(255, 56, 152, 0.34)';
    eCtx.lineWidth = isCenter ? 3.2 : 1.8;
    eCtx.shadowColor = '#ff006e';
    eCtx.shadowBlur = 10;
    eCtx.stroke();
    eCtx.restore();

    // Draw subtle highlight on color map
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(startX, startY);
    ctx.bezierCurveTo(ctrl1X, ctrl1Y, ctrl2X, ctrl2Y, endX, endY);
    ctx.strokeStyle = 'rgba(255, 220, 245, 0.22)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
  }

  // Microscopic galactic stardust sparkles concentrated near upper half & rims
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let s = 0; s < 420; s++) {
    const x = rand() * size;
    const y = Math.pow(rand(), 1.35) * size * 0.85;
    const r = 0.7 + rand() * 2.4;
    const isCyan = rand() > 0.82;
    const col = isCyan
      ? `rgba(0, 240, 255, ${0.4 + rand() * 0.55})`
      : `rgba(255, 215, 245, ${0.45 + rand() * 0.55})`;

    eCtx.beginPath();
    eCtx.arc(x, y, r, 0, Math.PI * 2);
    eCtx.fillStyle = col;
    eCtx.shadowColor = isCyan ? '#00f0ff' : '#ff4da6';
    eCtx.shadowBlur = 8;
    eCtx.fill();

    ctx.beginPath();
    ctx.arc(x, y, r * 0.8, 0, Math.PI * 2);
    ctx.fillStyle = col;
    ctx.fill();
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.needsUpdate = true;

  const emissiveMap = new THREE.CanvasTexture(emissiveCanvas);
  emissiveMap.colorSpace = THREE.SRGBColorSpace;
  emissiveMap.needsUpdate = true;

  return { map, emissiveMap };
}

/**
 * Generates a glowing celestial heart-star emblem texture for the 3D Envelope Seal.
 */
export function createSealTexture() {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  const cx = size / 2;
  const cy = size / 2;

  const grad = ctx.createRadialGradient(cx, cy, 12, cx, cy, size * 0.48);
  grad.addColorStop(0.0, '#fff5fb');
  grad.addColorStop(0.28, '#ff4da6');
  grad.addColorStop(0.68, '#c80064');
  grad.addColorStop(0.92, '#4c117a');
  grad.addColorStop(1.0, '#1a0633');

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.48, 0, Math.PI * 2);
  ctx.fill();

  // Concentric celestial rings
  ctx.strokeStyle = 'rgba(255, 225, 245, 0.75)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.39, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(0, 240, 255, 0.45)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.34, 0, Math.PI * 2);
  ctx.stroke();

  // Draw glowing 8-point celestial star + heart center
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = '#ffffff';
  ctx.shadowColor = '#ff006e';
  ctx.shadowBlur = 22;
  ctx.beginPath();
  const spikes = 8;
  for (let i = 0; i < spikes * 2; i++) {
    const rad = i % 2 === 0 ? size * 0.24 : size * 0.08;
    const angle = (i * Math.PI) / spikes - Math.PI / 2;
    const x = Math.cos(angle) * rad;
    const y = Math.sin(angle) * rad;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates an iridescent dark galactic foil texture for the 3D Envelope & Letter card.
 */
export function createEnvelopeFoilTexture() {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  const grad = ctx.createLinearGradient(0, 0, size, size);
  grad.addColorStop(0.0, '#140828');
  grad.addColorStop(0.38, '#230d42');
  grad.addColorStop(0.7, '#381054');
  grad.addColorStop(1.0, '#18072c');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Subtle diagonal aurora shimmer bands
  const sheen = ctx.createLinearGradient(0, size, size, 0);
  sheen.addColorStop(0.0, 'rgba(93, 52, 208, 0.0)');
  sheen.addColorStop(0.45, 'rgba(236, 72, 153, 0.18)');
  sheen.addColorStop(0.55, 'rgba(0, 240, 255, 0.12)');
  sheen.addColorStop(1.0, 'rgba(93, 52, 208, 0.0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, size, size);

  // Fine stardust foil grain
  for (let i = 0; i < 600; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = 0.5 + Math.random() * 1.3;
    ctx.fillStyle = Math.random() > 0.7
      ? `rgba(0, 240, 255, ${0.15 + Math.random() * 0.35})`
      : `rgba(255, 165, 225, ${0.18 + Math.random() * 0.42})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Luminous border trim
  ctx.strokeStyle = 'rgba(255, 0, 110, 0.55)';
  ctx.lineWidth = 8;
  ctx.strokeRect(12, 12, size - 24, size - 24);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates an ornamental luminous holographic parchment texture for the 3D WebGL letter
 * sheet sliding out of the 3D envelope pocket (no duplicate oversized text behind DOM card).
 */
export function createLetterPreviewTexture() {
  const w = 1024;
  const h = 720;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0.0, '#16072e');
  bg.addColorStop(0.5, '#280b48');
  bg.addColorStop(1.0, '#120524');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Glowing magenta-cyan inner filigree frame
  const borderGrad = ctx.createLinearGradient(0, 0, w, h);
  borderGrad.addColorStop(0, '#ff006e');
  borderGrad.addColorStop(0.5, '#a855f7');
  borderGrad.addColorStop(1, '#00f0ff');
  ctx.strokeStyle = borderGrad;
  ctx.lineWidth = 6;
  ctx.strokeRect(32, 32, w - 64, h - 64);

  ctx.strokeStyle = 'rgba(255, 160, 225, 0.32)';
  ctx.lineWidth = 2;
  ctx.strokeRect(48, 48, w - 96, h - 96);

  // Soft aurora glow center
  const orb = ctx.createRadialGradient(w * 0.5, h * 0.42, 16, w * 0.5, h * 0.42, 300);
  orb.addColorStop(0, 'rgba(255, 0, 110, 0.38)');
  orb.addColorStop(0.6, 'rgba(93, 52, 208, 0.16)');
  orb.addColorStop(1, 'rgba(15, 5, 30, 0)');
  ctx.fillStyle = orb;
  ctx.fillRect(0, 0, w, h);

  // Glowing star crest + delicate holographic shimmer bars (representing lines of light before DOM card unfolds)
  ctx.save();
  ctx.translate(w / 2, 165);
  ctx.fillStyle = '#ff85c8';
  ctx.shadowColor = '#ff006e';
  ctx.shadowBlur = 18;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 === 0 ? 34 : 14;
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
    else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  const barWidths = [460, 620, 560, 490, 260];
  barWidths.forEach((bw, idx) => {
    const y = 275 + idx * 62;
    const g = ctx.createLinearGradient(w / 2 - bw / 2, y, w / 2 + bw / 2, y);
    g.addColorStop(0, 'rgba(255, 0, 110, 0.08)');
    g.addColorStop(0.5, idx === 0 ? 'rgba(255, 165, 225, 0.55)' : 'rgba(236, 72, 153, 0.28)');
    g.addColorStop(1, 'rgba(0, 240, 255, 0.08)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.roundRect(w / 2 - bw / 2, y, bw, idx === 0 ? 22 : 12, 8);
    ctx.fill();
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
