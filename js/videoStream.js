/**
 * Live Procedural Galactic Ambient Canvas + Optimized Pointer Stardust Trail.
 * Uses pre-rendered radial bokeh & sparkle sprites and renders directly to a
 * lightweight half-res canvas (avoiding expensive WebRTC captureStream video
 * encoding/decoding and Canvas2D shadowBlur bottlenecks).
 */

function createBokehOrbSprite(hue) {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const gCtx = c.getContext('2d');
  const half = size / 2;

  const g = gCtx.createRadialGradient(half, half, half * 0.05, half, half, half);
  g.addColorStop(0, `hsla(${hue}, 95%, 70%, 1)`);
  g.addColorStop(0.5, `hsla(${hue}, 90%, 55%, 0.45)`);
  g.addColorStop(1, `hsla(${hue}, 90%, 40%, 0)`);

  gCtx.fillStyle = g;
  gCtx.beginPath();
  gCtx.arc(half, half, half, 0, Math.PI * 2);
  gCtx.fill();
  return c;
}

function createGlowDotSprite(hexColor) {
  const size = 32;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const gCtx = c.getContext('2d');
  const half = size / 2;

  const g = gCtx.createRadialGradient(half, half, 0, half, half, half);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.28, hexColor);
  g.addColorStop(0.65, `${hexColor}55`);
  g.addColorStop(1, `${hexColor}00`);

  gCtx.fillStyle = g;
  gCtx.fillRect(0, 0, size, size);
  return c;
}

export function initGalacticVideoStream(targetElement) {
  const canvas =
    targetElement instanceof HTMLCanvasElement
      ? targetElement
      : document.createElement('canvas');

  // Low internal resolution upscaled smoothly by GPU bilinear filtering (natural soft blur!)
  canvas.width = 480;
  canvas.height = 270;
  const ctx = canvas.getContext('2d', { alpha: false });

  if (targetElement && targetElement !== canvas) {
    canvas.className = targetElement.className;
    targetElement.replaceWith(canvas);
  }

  const orbSprites = {
    188: createBokehOrbSprite(188),
    330: createBokehOrbSprite(330),
    276: createBokehOrbSprite(276)
  };

  // Floating macro bokeh petals & aurora orbs
  const orbs = Array.from({ length: 18 }, (_, i) => {
    const hue = i % 5 === 0 ? 188 : i % 2 === 0 ? 330 : 276;
    return {
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      vx: (Math.random() - 0.5) * 0.24,
      vy: -0.1 - Math.random() * 0.22,
      r: 20 + Math.random() * 68,
      sprite: orbSprites[hue],
      alpha: 0.08 + Math.random() * 0.2,
      phase: Math.random() * Math.PI * 2,
      rot: Math.random() * Math.PI * 2,
      vRot: (Math.random() - 0.5) * 0.01
    };
  });

  const sparks = Array.from({ length: 32 }, () => ({
    x: Math.random() * canvas.width,
    y: Math.random() * canvas.height,
    vy: -0.16 - Math.random() * 0.42,
    vx: (Math.random() - 0.5) * 0.18,
    size: 0.8 + Math.random() * 1.6,
    phase: Math.random() * Math.PI * 2
  }));

  let t = 0;
  let intensity = 1.0;
  let lastTime = 0;
  const FRAME_INTERVAL = 1000 / 30; // Cap ambient background layer at 30fps

  function renderVideoFrame(now) {
    requestAnimationFrame(renderVideoFrame);
    if (document.hidden || now - lastTime < FRAME_INTERVAL) return;
    lastTime = now;
    t += 0.032;

    // Off-black galactic base with trailing motion persistence
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.fillStyle = 'rgba(9, 4, 20, 0.26)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    // Sweeping Aurora Light-Leak Ribbons
    for (let b = 0; b < 3; b++) {
      const yCenter = canvas.height * (0.28 + b * 0.22) + Math.sin(t * 0.7 + b * 2.1) * 28;
      const grad = ctx.createLinearGradient(0, yCenter - 65, canvas.width, yCenter + 65);
      if (b === 0) {
        grad.addColorStop(0, 'rgba(93, 52, 208, 0)');
        grad.addColorStop(0.5, `rgba(255, 0, 110, ${(0.08 * intensity).toFixed(3)})`);
        grad.addColorStop(1, 'rgba(168, 85, 247, 0)');
      } else if (b === 1) {
        grad.addColorStop(0, 'rgba(236, 72, 153, 0)');
        grad.addColorStop(0.45, `rgba(168, 85, 247, ${(0.09 * intensity).toFixed(3)})`);
        grad.addColorStop(0.8, `rgba(0, 240, 255, ${(0.04 * intensity).toFixed(3)})`);
        grad.addColorStop(1, 'rgba(93, 52, 208, 0)');
      } else {
        grad.addColorStop(0, 'rgba(93, 52, 208, 0)');
        grad.addColorStop(0.55, `rgba(236, 72, 153, ${(0.09 * intensity).toFixed(3)})`);
        grad.addColorStop(1, 'rgba(255, 0, 110, 0)');
      }

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(0, yCenter - 45);
      ctx.bezierCurveTo(
        canvas.width * 0.33, yCenter + Math.cos(t + b) * 55,
        canvas.width * 0.66, yCenter - Math.sin(t * 0.8 + b) * 55,
        canvas.width, yCenter + 35
      );
      ctx.lineTo(canvas.width, yCenter + 85);
      ctx.lineTo(0, yCenter + 85);
      ctx.closePath();
      ctx.fill();
    }

    // Soft Out-of-Focus Petal Silhouettes & Bokeh Orbs via pre-baked sprites
    for (let i = 0; i < orbs.length; i++) {
      const orb = orbs[i];
      orb.x += orb.vx + Math.sin(t * 0.6 + orb.phase) * 0.14;
      orb.y += orb.vy;
      orb.rot += orb.vRot;

      if (orb.y < -orb.r) orb.y = canvas.height + orb.r;
      if (orb.x < -orb.r) orb.x = canvas.width + orb.r;
      if (orb.x > canvas.width + orb.r) orb.x = -orb.r;

      const pulse = 0.7 + 0.3 * Math.sin(t * 1.4 + orb.phase);
      ctx.save();
      ctx.globalAlpha = Math.min(1, orb.alpha * pulse * intensity);
      ctx.translate(orb.x, orb.y);
      ctx.rotate(orb.rot);
      ctx.scale(1.0, 0.68);
      ctx.drawImage(orb.sprite, -orb.r, -orb.r, orb.r * 2, orb.r * 2);
      ctx.restore();
    }

    // Drifting Luminous Sparks
    ctx.fillStyle = '#ffc3eb';
    for (let i = 0; i < sparks.length; i++) {
      const sp = sparks[i];
      sp.x += sp.vx + Math.cos(t + sp.phase) * 0.1;
      sp.y += sp.vy;
      if (sp.y < -6) {
        sp.y = canvas.height + 6;
        sp.x = Math.random() * canvas.width;
      }
      const s = Math.sin(t * 2.5 + sp.phase) * 0.5 + 0.5;
      ctx.globalAlpha = (0.35 + 0.65 * s * s) * 0.65;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, sp.size, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  requestAnimationFrame(renderVideoFrame);

  return {
    setIntensity(val) {
      intensity = val;
    }
  };
}

/**
 * Interactive 2D Overlay Canvas for Pointer Stardust & Petal Sparkle Trail.
 * Sleeps automatically at 0% CPU/GPU when idle and uses pre-baked glow sprites.
 */
export function initCursorStardust(canvas) {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  let w = (canvas.width = window.innerWidth);
  let h = (canvas.height = window.innerHeight);

  window.addEventListener('resize', () => {
    w = canvas.width = window.innerWidth;
    h = canvas.height = window.innerHeight;
  }, { passive: true });

  const colors = ['#ff006e', '#ec4899', '#a855f7', '#00f0ff', '#fff0f8'];
  const sprites = colors.map(createGlowDotSprite);
  const particles = [];
  const MAX_PARTICLES = 90;
  let rafId = null;

  function tick() {
    ctx.clearRect(0, 0, w, h);

    if (particles.length === 0) {
      rafId = null;
      return;
    }

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    let writeIdx = 0;
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.015;
      p.life -= p.decay;
      if (p.life <= 0) continue;

      particles[writeIdx++] = p;
      const drawRadius = p.size * p.life * 2.4;
      ctx.globalAlpha = p.life;
      ctx.drawImage(
        p.sprite,
        p.x - drawRadius,
        p.y - drawRadius,
        drawRadius * 2,
        drawRadius * 2
      );
    }
    particles.length = writeIdx;
    ctx.restore();

    if (particles.length > 0) {
      rafId = requestAnimationFrame(tick);
    } else {
      rafId = null;
    }
  }

  function spawn(x, y, count = 2) {
    for (let i = 0; i < count; i++) {
      if (particles.length >= MAX_PARTICLES) {
        particles.shift();
      }
      const angle = Math.random() * Math.PI * 2;
      const speed = 0.4 + Math.random() * 2.1;
      particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 0.4,
        size: 1.5 + Math.random() * 2.8,
        life: 1.0,
        decay: 0.02 + Math.random() * 0.022,
        sprite: sprites[(Math.random() * sprites.length) | 0]
      });
    }
    if (!rafId) {
      rafId = requestAnimationFrame(tick);
    }
  }

  let lastSpawnTime = 0;
  let lastX = -999;
  let lastY = -999;

  window.addEventListener('pointermove', (e) => {
    const now = performance.now();
    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    if (now - lastSpawnTime < 22 || dx * dx + dy * dy < 25) return;
    lastSpawnTime = now;
    lastX = e.clientX;
    lastY = e.clientY;
    spawn(e.clientX, e.clientY, 2);
  }, { passive: true });

  window.addEventListener('pointerdown', (e) => {
    spawn(e.clientX, e.clientY, 14);
  }, { passive: true });

  return { spawnBurst: (x, y) => spawn(x, y, 28) };
}
