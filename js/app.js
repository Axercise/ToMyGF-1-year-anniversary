import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { CelestialGardenScene } from './scene3d.js';
import { initGalacticVideoStream, initCursorStardust } from './videoStream.js';

gsap.registerPlugin(ScrollTrigger);

// 1. Initialize 3D WebGL Scene, Live Galactic Ambient Canvas & Pointer Stardust
const webglCanvas = document.getElementById('webgl-canvas');
const stardustCanvas = document.getElementById('stardust-canvas');
const galacticVideo = document.getElementById('galactic-video');

const garden = new CelestialGardenScene(webglCanvas);
const videoController = initGalacticVideoStream(galacticVideo);
const cursorStardust = initCursorStardust(stardustCanvas);

// Backdrop Fade-Blur Elements
const plateNebula = document.getElementById('bg-plate-nebula');
const plateBokeh = document.getElementById('bg-plate-bokeh');
const railFill = document.getElementById('rail-fill');
const railDots = Array.from(document.querySelectorAll('.rail-dot'));
const railTargets = railDots.map((dot) => parseFloat(dot.dataset.target || '0'));
const railActiveState = railDots.map((_, idx) => idx === 0);

// 3D Love Letter Elements
const letterStage = document.getElementById('letter-stage-3d');
const holoLetter = document.getElementById('holographic-letter');
const headlineEl = document.getElementById('letter-headline');
const messageEl = document.getElementById('letter-message');
const signEl = document.getElementById('letter-sign');

// Restore any personalized edits from localStorage
const savedLetter = localStorage.getItem('celestial_gift_letter_v1');
if (savedLetter) {
  try {
    const parsed = JSON.parse(savedLetter);
    if (parsed.headline) headlineEl.textContent = parsed.headline;
    if (parsed.message) messageEl.textContent = parsed.message;
    if (parsed.sign) signEl.textContent = parsed.sign;
  } catch (_) {
    // Keep authored defaults
  }
}

// ============================================================================
// 2. MASTER GSAP SCROLLTRIGGER 3D METAMORPHOSIS CHOREOGRAPHY
// ============================================================================
const masterTl = gsap.timeline({
  scrollTrigger: {
    trigger: '#scroll-journey',
    start: 'top top',
    end: 'bottom bottom',
    scrub: 0.85,
    onUpdate: (self) => {
      const p = self.progress;
      garden.state.scrollProgress = p;

      // Update constellation progress rail without unnecessary DOM churn
      if (railFill) railFill.style.height = `${(p * 100).toFixed(1)}%`;
      for (let i = 0; i < railDots.length; i++) {
        const active = p >= railTargets[i] - 0.06;
        if (active !== railActiveState[i]) {
          railActiveState[i] = active;
          railDots[i].classList.toggle('is-active', active);
        }
      }

      // GPU-composited Background Cross-Fade (only opacity & transform — zero per-frame blur re-rasterization!)
      const bokehMix = THREE.MathUtils.smoothstep(p, 0.18, 0.72);
      if (plateNebula) {
        plateNebula.style.opacity = (0.42 - bokehMix * 0.18).toFixed(3);
        plateNebula.style.transform = `translate3d(0, 0, 0) scale(${(1.02 + p * 0.12).toFixed(3)})`;
      }
      if (plateBokeh) {
        plateBokeh.style.opacity = (0.08 + bokehMix * 0.32).toFixed(3);
        plateBokeh.style.transform = `translate3d(0, 0, 0) scale(${(1.12 - bokehMix * 0.08).toFixed(3)})`;
      }
      videoController.setIntensity(0.65 + Math.sin(p * Math.PI) * 0.35);
    }
  }
});

// Stage A (0.00 -> 0.28): Seed-bud awakens, expands dramatically in 3D, petals unfurl with shimmering bloom
masterTl.to(
  garden.state,
  {
    bloomProgress: 0.88,
    flowerScale: 0.96,
    flowerLiftY: 0.05,
    spinTurns: 0.55,
    cameraZ: 6.1,
    cameraY: 0.65,
    bloomStrength: 0.58,
    ease: 'power2.inOut',
    duration: 0.28
  },
  0
);

// Stage B (0.28 -> 0.58): "การแตกหน่อ" — 6 helical tendrils & secondary 3D flower buds sprout outward while rotating 360°!
masterTl.to(
  garden.state,
  {
    bloomProgress: 1.0,
    flowerScale: 1.08,
    flowerLiftY: 0.12,
    sproutProgress: 1.0,
    spinTurns: 1.45,
    cameraZ: 5.85,
    cameraY: 0.75,
    bloomStrength: 0.64,
    ease: 'power1.inOut',
    duration: 0.30
  },
  0.28
);

// Stage C (0.58 -> 0.78): Flower ascends into a glowing celestial crown as 3D Galactic Envelope emerges & zooms toward camera
masterTl.to(
  garden.state,
  {
    flowerLiftY: 2.05,
    flowerPushZ: -1.8,
    flowerScale: 0.94,
    spinTurns: 1.95,
    envelopeProgress: 1.0,
    cameraZ: 5.75,
    cameraY: 0.18,
    bloomStrength: 0.56,
    ease: 'power2.inOut',
    duration: 0.20
  },
  0.58
);

// Stage D (0.78 -> 1.00): 3D Envelope zooms closer, crystal star-seal shatters, top flap hinges open, 3D Love Letter unfolds!
masterTl.to(
  garden.state,
  {
    envelopeOpen: 1.0,
    spinTurns: 2.3,
    cameraZ: 5.5,
    bloomStrength: 0.54,
    ease: 'power2.out',
    duration: 0.22
  },
  0.78
);

// Only animate the letter's iridescent conic border when Chapter 5 is actually visible on screen
let borderAngle = 0;
let isLetterVisible = false;
let borderRafId = null;
let lastBorderTime = 0;

function spinIridescentBorder(now) {
  if (!isLetterVisible || document.hidden) {
    borderRafId = null;
    return;
  }
  if (now - lastBorderTime >= 33) {
    lastBorderTime = now;
    borderAngle = (borderAngle + 1.3) % 360;
    if (holoLetter) {
      holoLetter.style.setProperty('--border-angle', `${borderAngle.toFixed(1)}deg`);
    }
  }
  borderRafId = requestAnimationFrame(spinIridescentBorder);
}

function setLetterVisibility(visible) {
  if (isLetterVisible === visible) return;
  isLetterVisible = visible;
  if (visible && !borderRafId) {
    borderRafId = requestAnimationFrame(spinIridescentBorder);
  }
}

document.addEventListener('visibilitychange', () => {
  if (!document.hidden && isLetterVisible && !borderRafId) {
    borderRafId = requestAnimationFrame(spinIridescentBorder);
  }
});

// Synchronized 3D Holographic Love Letter DOM Emergence & Unfolding Pose (0.82 -> 0.99)
let isLetterInteractive = false;
gsap.fromTo(
  letterStage,
  {
    opacity: 0,
    y: 110,
    scale: 0.74
  },
  {
    opacity: 1,
    y: 0,
    scale: 1,
    ease: 'power3.out',
    scrollTrigger: {
      trigger: '.section-letter-climax',
      start: 'top 68%',
      end: 'bottom bottom',
      scrub: 0.85,
      onUpdate: (self) => {
        const interactive = self.progress > 0.35;
        if (interactive !== isLetterInteractive) {
          isLetterInteractive = interactive;
          letterStage.classList.toggle('is-interactive', interactive);
        }
        setLetterVisibility(self.progress > 0.02);
      },
      onLeaveBack: () => setLetterVisibility(false)
    }
  }
);

gsap.fromTo(
  holoLetter,
  {
    rotateX: 46,
    rotateY: -12,
    z: -140
  },
  {
    rotateX: 0,
    rotateY: 0,
    z: 0,
    ease: 'power3.out',
    scrollTrigger: {
      trigger: '.section-letter-climax',
      start: 'top 68%',
      end: 'bottom bottom',
      scrub: 0.85
    }
  }
);

// Animate Story Cards smoothly into view as user scrolls
document.querySelectorAll('.aurora-story-card').forEach((card) => {
  gsap.fromTo(
    card,
    { opacity: 0, y: 48, scale: 0.94 },
    {
      opacity: 1,
      y: 0,
      scale: 1,
      ease: 'power2.out',
      scrollTrigger: {
        trigger: card,
        start: 'top 85%',
        end: 'top 45%',
        scrub: 0.65
      }
    }
  );
});

// ============================================================================
// 3. INTERACTIVE 3D HOLOGRAPHIC LETTER TILT & CONTROLS
// ============================================================================
if (holoLetter) {
  let cachedRect = null;
  const quickRotX = gsap.quickTo(holoLetter, 'rotateX', { duration: 0.4, ease: 'power2.out' });
  const quickRotY = gsap.quickTo(holoLetter, 'rotateY', { duration: 0.4, ease: 'power2.out' });

  const invalidateRect = () => {
    cachedRect = null;
  };
  window.addEventListener('resize', invalidateRect, { passive: true });
  window.addEventListener('scroll', invalidateRect, { passive: true });

  holoLetter.addEventListener('pointerenter', () => {
    cachedRect = holoLetter.getBoundingClientRect();
  });

  holoLetter.addEventListener('pointermove', (e) => {
    const rect = cachedRect || (cachedRect = holoLetter.getBoundingClientRect());
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;
    const rotY = (nx - 0.5) * 16;
    const rotX = (0.5 - ny) * 14;

    holoLetter.style.setProperty('--glare-x', `${(nx * 100).toFixed(1)}%`);
    holoLetter.style.setProperty('--glare-y', `${(ny * 100).toFixed(1)}%`);

    quickRotX(rotX);
    quickRotY(rotY);
  });

  holoLetter.addEventListener('pointerleave', () => {
    cachedRect = null;
    gsap.to(holoLetter, {
      rotateX: 0,
      rotateY: 0,
      duration: 0.7,
      ease: 'elastic.out(1, 0.6)',
      overwrite: 'auto'
    });
  });
}

// Constellation Dot Quick-Jump Navigation
railDots.forEach((dot) => {
  dot.addEventListener('click', () => {
    const targetP = parseFloat(dot.dataset.target || '0');
    const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
    window.scrollTo({ top: targetP * maxScroll, behavior: 'smooth' });
  });
});

// ============================================================================
// 4. CELEBRATE SUPERNOVA, REPLAY 3D ENVELOPE & INLINE EDIT
// ============================================================================
const btnCelebrate = document.getElementById('btn-celebrate');
btnCelebrate?.addEventListener('click', (e) => {
  garden.triggerSupernova(new THREE.Vector3(0, 0.25, 2.5), 3.4);
  cursorStardust?.spawnBurst(
    e.clientX || window.innerWidth * 0.5,
    e.clientY || window.innerHeight * 0.65
  );

  gsap.fromTo(
    holoLetter,
    { scale: 0.97 },
    { scale: 1, duration: 0.65, ease: 'elastic.out(1.1, 0.45)' }
  );
});

// Replay 3D Envelope Zoom & Flap Opening Animation right on screen
const btnReplayOpen = document.getElementById('btn-replay-open');
btnReplayOpen?.addEventListener('click', () => {
  garden.sealShattered = false;

  const replayTl = gsap.timeline();
  replayTl
    .to(letterStage, { opacity: 0, y: 80, scale: 0.76, duration: 0.45, ease: 'power2.in' }, 0)
    .to(garden.state, { envelopeOpen: 0, duration: 0.5, ease: 'power2.inOut' }, 0)
    .to(garden.state, { envelopeOpen: 1, duration: 1.45, ease: 'power3.out' }, 0.6)
    .to(
      letterStage,
      {
        opacity: 1,
        y: 0,
        scale: 1,
        duration: 1.15,
        ease: 'back.out(1.25)'
      },
      1.05
    );
});

// Inline Personalize / Edit Message Toggle
const btnEditLetter = document.getElementById('btn-edit-letter');
const editLetterLabel = document.getElementById('edit-letter-label');
let isEditing = false;

btnEditLetter?.addEventListener('click', () => {
  isEditing = !isEditing;
  [headlineEl, messageEl, signEl].forEach((el) => {
    if (el) el.setAttribute('contenteditable', String(isEditing));
  });

  btnEditLetter.classList.toggle('is-active', isEditing);
  if (editLetterLabel) {
    editLetterLabel.textContent = isEditing ? 'บันทึกข้อความ' : 'แก้ไขข้อความ';
  }

  if (isEditing) {
    headlineEl?.focus();
  } else {
    localStorage.setItem(
      'celestial_gift_letter_v1',
      JSON.stringify({
        headline: headlineEl?.textContent?.trim(),
        message: messageEl?.textContent?.trim(),
        sign: signEl?.textContent?.trim()
      })
    );
    garden.triggerSupernova(new THREE.Vector3(0, 0.2, 2.4), 2.4);
  }
});
