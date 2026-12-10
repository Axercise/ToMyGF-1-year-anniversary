/**
 * Live Procedural Galactic Cinema Video Stream + Interactive Stardust Trail.
 * Renders volumetric aurora ribbons, drifting pink-violet macro petal bokeh,
 * and anamorphic galactic light leaks onto an offscreen canvas and streams it
 * at 30fps directly into a native HTML5 <video> element for real video motion
 * and fade-blur compositing with zero broken links.
 */
export function initGalacticVideoStream(videoElement) {
  const canvas = document.createElement('canvas');
  canvas.width = 960;
  canvas.height = 540;
  const ctx = canvas.getContext('2d');

  // Floating macro bokeh petals & aurora orbs
  const orbs = Array.from({ length: 26 }, (_, i) => ({
    x: Math.random() * canvas.width,
    y: Math.random() * canvas.height,
    vx: (Math.random() - 0.5) * 0.45,
    vy: -0.18 - Math.random() * 0.42,
    r: 35 + Math.random() * 130,
    hue: i % 5 === 0 ? 188 : i % 2 === 0 ? 330 : 276, // Cyan accent, Galactic Pink, Cosmic Violet
    alpha: 0.08 + Math.random() * 0.22,
    phase: Math.random() * Math.PI * 2,
    rot: Math.random() * Math.PI * 2,
    vRot: (Math.random() - 0.5) * 0.012
  }));

  const sparks = Array.from({ length: 55 }, () => ({
    x: Math.random() * canvas.width,
    y: Math.random() * canvas.height,
    vy: -0.3 - Math.random() * 0.8,
    vx: (Math.random() - 0.5) * 0.35,
    size: 1.2 + Math.random() * 3.0,
    phase: Math.random() * Math.PI * 2
  }));

  let t = 0;
  let intensity = 1.0;

  function renderVideoFrame() {
    t += 0.016;

    // Off-black galactic base with trailing motion persistence
    ctx.fillStyle = 'rgba(9, 4, 20, 0.24)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    // Sweeping Aurora Light-Leak Ribbons
    for (let b = 0; b < 3; b++) {
      const yCenter = canvas.height * (0.28 + b * 0.22) + Math.sin(t * 0.7 + b * 2.1) * 55;
      const grad = ctx.createLinearGradient(0, yCenter - 120, canvas.width, yCenter + 120);
      if (b === 0) {
        grad.addColorStop(0, 'rgba(93, 52, 208, 0)');
        grad.addColorStop(0.5, `rgba(255, 0, 110, ${0.08 * intensity})`);
        grad.addColorStop(1, 'rgba(168, 85, 247, 0)');
      } else if (b === 1) {
        grad.addColorStop(0, 'rgba(236, 72, 153, 0)');
        grad.addColorStop(0.45, `rgba(168, 85, 247, ${0.09 * intensity})`);
        grad.addColorStop(0.8, `rgba(0, 240, 255, ${0.04 * intensity})`);
        grad.addColorStop(1, 'rgba(93, 52, 208, 0)');
      } else {
        grad.addColorStop(0, 'rgba(93, 52, 208, 0)');
        grad.addColorStop(0.55, `rgba(236, 72, 153, ${0.09 * intensity})`);
        grad.addColorStop(1, 'rgba(255, 0, 110, 0)');
      }

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(0, yCenter - 90);
      ctx.bezierCurveTo(
        canvas.width * 0.33, yCenter + Math.cos(t + b) * 110,
        canvas.width * 0.66, yCenter - Math.sin(t * 0.8 + b) * 110,
        canvas.width, yCenter + 70
      );
      ctx.lineTo(canvas.width, yCenter + 160);
      ctx.lineTo(0, yCenter + 160);
      ctx.closePath();
      ctx.fill();
    }

    // Soft Out-of-Focus Petal Silhouettes & Bokeh Orbs
    for (const orb of orbs) {
      orb.x += orb.vx + Math.sin(t * 0.6 + orb.phase) * 0.25;
      orb.y += orb.vy;
      orb.rot += orb.vRot;

      if (orb.y < -orb.r) orb.y = canvas.height + orb.r;
      if (orb.x < -orb.r) orb.x = canvas.width + orb.r;
      if (orb.x > canvas.width + orb.r) orb.x = -orb.r;

      const pulse = 0.7 + 0.3 * Math.sin(t * 1.4 + orb.phase);
      const g = ctx.createRadialGradient(0, 0, orb.r * 0.05, 0, 0, orb.r);
      g.addColorStop(0, `hsla(${orb.hue}, 95%, 68%, ${orb.alpha * pulse * intensity})`);
      g.addColorStop(0.55, `hsla(${orb.hue}, 90%, 54%, ${orb.alpha * 0.45 * pulse * intensity})`);
      g.addColorStop(1, `hsla(${orb.hue}, 90%, 40%, 0)`);

      ctx.save();
      ctx.translate(orb.x, orb.y);
      ctx.rotate(orb.rot);
      ctx.scale(1.0, 0.68); // Elliptical petal-like cinema anamorphic bokeh
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, orb.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Drifting Luminous Sparks in Video Layer
    for (const sp of sparks) {
      sp.x += sp.vx + Math.cos(t + sp.phase) * 0.2;
      sp.y += sp.vy;
      if (sp.y < -10) {
        sp.y = canvas.height + 10;
        sp.x = Math.random() * canvas.width;
      }
      const twinkle = 0.35 + 0.65 * Math.pow(Math.sin(t * 2.5 + sp.phase) * 0.5 + 0.5, 2);
      ctx.fillStyle = `rgba(255, 195, 235, ${twinkle * 0.65})`;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, sp.size, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
    requestAnimationFrame(renderVideoFrame);
  }

  renderVideoFrame();

  // Pipe live procedural cinema canvas directly into HTML5 <video> element
  if (videoElement && typeof canvas.captureStream === 'function') {
    try {
      const stream = canvas.captureStream(30);
      videoElement.srcObject = stream;
      videoElement.play().catch(() => {
        // Muted autoplay usually succeeds immediately; retry on first interaction if needed
        window.addEventListener('pointerdown', () => videoElement.play().catch(() => {}), { once: true });
      });
    } catch (_) {
      // Fallback: insert canvas directly if browser blocks captureStream
      canvas.className = videoElement.className;
      videoElement.replaceWith(canvas);
    }
  }

  return {
    setIntensity(val) {
      intensity = val;
    }
  };
}

/**
 * Interactive 2D Overlay Canvas for Pointer Stardust & Petal Sparkle Trail
 */
export function initCursorStardust(canvas) {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  let w = (canvas.width = window.innerWidth);
  let h = (canvas.height = window.innerHeight);

  window.addEventListener('resize', () => {
    w = canvas.width = window.innerWidth;
    h = canvas.height = window.innerHeight;
  });

  const particles = [];
  const colors = ['#ff006e', '#ec4899', '#a855f7', '#00f0ff', '#fff0f8'];

  function spawn(x, y, count = 2) {
    for (let i = 0; i < count; i++) {
      if (particles.length > 160) particles.shift();
      const angle = Math.random() * Math.PI * 2;
      const speed = 0.4 + Math.random() * 2.2;
      particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 0.4,
        size: 1.5 + Math.random() * 3.2,
        life: 1.0,
        decay: 0.016 + Math.random() * 0.02,
        color: colors[Math.floor(Math.random() * colors.length)]
      });
    }
  }

  window.addEventListener('pointermove', (e) => {
    spawn(e.clientX, e.clientY, 2);
  });

  window.addEventListener('pointerdown', (e) => {
    spawn(e.clientX, e.clientY, 18);
  });

  function tick() {
    ctx.clearRect(0, 0, w, h);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.015;
      p.life -= p.decay;
      if (p.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      ctx.globalAlpha = p.life;
      ctx.fillStyle = p.color;
      ctx.shadowColor = p.color;
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * p.life, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    requestAnimationFrame(tick);
  }
  tick();

  return { spawnBurst: (x, y) => spawn(x, y, 36) };
}
