/**
 * Lightweight Galactic Ambient Bokeh Canvas + Idle-Sleeping Pointer Stardust.
 * Uses transparent hardware-composited alpha (zero CSS mix-blend-mode backdrop readbacks!)
 * and pre-baked aurora/bokeh sprites at low internal resolution.
 */

function createBokehOrbSprite(hue) {
  const size = 96;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const gCtx = c.getContext('2d');
  const half = size / 2;

  const g = gCtx.createRadialGradient(half, half, half * 0.04, half, half, half);
  g.addColorStop(0, `hsla(${hue}, 95%, 70%, 0.95)`);
  g.addColorStop(0.48, `hsla(${hue}, 90%, 55%, 0.4)`);
  g.addColorStop(1, `hsla(${hue}, 90%, 40%, 0)`);

  gCtx.fillStyle = g;
  gCtx.beginPath();
  gCtx.arc(half, half, half, 0, Math.PI * 2);
  gCtx.fill();
  return c;
}

function createGlowDotSprite(hexColor) {
  const size = 28;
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

/**
 * Pre-blurs backdrop <img> elements ONCE onto small downsampled data URLs so the browser
 * never runs expensive live fullscreen CSS `filter: blur()` or `mix-blend-mode: screen`.
 */
export function prebakeBackdropImages(imgElements) {
  imgElements.forEach((img, idx) => {
    if (!img) return;
    const bake = () => {
      if (img.dataset.baked === '1' || !img.naturalWidth) return;
      img.dataset.baked = '1';
      // Small resolution naturally creates a silky soft blur via GPU bilinear upscaling
      const w = idx === 0 ? 220 : 180;
      const h = Math.max(1, Math.round((w * img.naturalHeight) / img.naturalWidth));
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const bCtx = c.getContext('2d');
      bCtx.filter = idx === 0 ? 'blur(3px) saturate(1.25)' : 'blur(4px) saturate(1.3)';
      bCtx.drawImage(img, 0, 0, w, h);
      try {
        img.src = c.toDataURL('image/jpeg', 0.82);
      } catch (_) {
        // Keep original src if tainted
      }
    };
    if (img.complete && img.naturalWidth) {
      bake();
    } else {
      img.addEventListener('load', bake, { once: true });
    }
  });
}

export function initGalacticVideoStream(targetElement) {
  const canvas =
    targetElement instanceof HTMLCanvasElement
      ? targetElement
      : document.createElement('canvas');

  // Quarter-HD internal canvas upscaled smoothly by GPU
  canvas.width = 360;
  canvas.height = 202;
  const ctx = canvas.getContext('2d', { alpha: true });

  if (targetElement && targetElement !== canvas) {
    canvas.className = targetElement.className;
    targetElement.replaceWith(canvas);
  }

  const orbSprites = {
    188: createBokehOrbSprite(188),
    330: createBokehOrbSprite(330),
    276: createBokehOrbSprite(276)
  };

  // 11 drifting bokeh & aurora glow clouds (zero per-frame gradient creation!)
  const orbs = Array.from({ length: 11 }, (_, i) => {
    const hue = i % 5 === 0 ? 188 : i % 2 === 0 ? 330 : 276;
    const isRibbon = i < 3;
    return {
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      vx: (Math.random() - 0.5) * (isRibbon ? 0.12 : 0.2),
      vy: isRibbon ? (Math.random() - 0.5) * 0.06 : -0.08 - Math.random() * 0.18,
      rx: isRibbon ? 130 + Math.random() * 50 : 18 + Math.random() * 48,
      ry: isRibbon ? 48 + Math.random() * 22 : 14 + Math.random() * 36,
      sprite: orbSprites[hue],
      alpha: isRibbon ? 0.14 : 0.08 + Math.random() * 0.16,
      phase: Math.random() * Math.PI * 2
    };
  });

  const sparks = Array.from({ length: 18 }, () => ({
    x: Math.random() * canvas.width,
    y: Math.random() * canvas.height,
    vy: -0.14 - Math.random() * 0.32,
    vx: (Math.random() - 0.5) * 0.14,
    size: 1.4 + Math.random() * 1.8,
    phase: Math.random() * Math.PI * 2
  }));

  let t = 0;
  let intensity = 1.0;
  let lastTime = 0;
  const FRAME_INTERVAL = 1000 / 24; // Smooth 24fps cinematic cadence for background bokeh

  function renderVideoFrame(now) {
    requestAnimationFrame(renderVideoFrame);
    if (document.hidden || now - lastTime < FRAME_INTERVAL) return;
    lastTime = now;
    t += 0.04;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.globalCompositeOperation = 'lighter';

    for (let i = 0; i < orbs.length; i++) {
      const orb = orbs[i];
      orb.x += orb.vx + Math.sin(t * 0.55 + orb.phase) * 0.12;
      orb.y += orb.vy;

      if (orb.y < -orb.ry) orb.y = canvas.height + orb.ry;
      if (orb.y > canvas.height + orb.ry) orb.y = -orb.ry;
      if (orb.x < -orb.rx) orb.x = canvas.width + orb.rx;
      if (orb.x > canvas.width + orb.rx) orb.x = -orb.rx;

      const pulse = 0.72 + 0.28 * Math.sin(t * 1.3 + orb.phase);
      ctx.globalAlpha = Math.min(1, orb.alpha * pulse * intensity);
      ctx.drawImage(orb.sprite, orb.x - orb.rx, orb.y - orb.ry, orb.rx * 2, orb.ry * 2);
    }

    ctx.fillStyle = '#ffc3eb';
    for (let i = 0; i < sparks.length; i++) {
      const sp = sparks[i];
      sp.x += sp.vx;
      sp.y += sp.vy;
      if (sp.y < -4) {
        sp.y = canvas.height + 4;
        sp.x = Math.random() * canvas.width;
      }
      const s = Math.sin(t * 2.2 + sp.phase) * 0.5 + 0.5;
      ctx.globalAlpha = (0.3 + 0.7 * s * s) * 0.55;
      ctx.fillRect(sp.x, sp.y, sp.size, sp.size);
    }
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
 * Sleeps at 0% CPU/GPU when mouse is stationary.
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
  const MAX_PARTICLES = 55;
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
      const drawRadius = p.size * p.life * 2.2;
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

  function spawn(x, y, count = 1) {
    for (let i = 0; i < count; i++) {
      if (particles.length >= MAX_PARTICLES) {
        particles.shift();
      }
      const angle = Math.random() * Math.PI * 2;
      const speed = 0.35 + Math.random() * 1.8;
      particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 0.35,
        size: 1.4 + Math.random() * 2.4,
        life: 1.0,
        decay: 0.026 + Math.random() * 0.024,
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
    if (now - lastSpawnTime < 34 || dx * dx + dy * dy < 49) return;
    lastSpawnTime = now;
    lastX = e.clientX;
    lastY = e.clientY;
    spawn(e.clientX, e.clientY, 1);
  }, { passive: true });

  window.addEventListener('pointerdown', (e) => {
    spawn(e.clientX, e.clientY, 10);
  }, { passive: true });

  return { spawnBurst: (x, y) => spawn(x, y, 20) };
}
