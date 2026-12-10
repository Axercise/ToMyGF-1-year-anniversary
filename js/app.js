import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { CelestialGardenScene } from './scene3d.js';
import { initGalacticVideoStream, initCursorStardust } from './videoStream.js';
import { CelestialAudio } from './audio.js';

gsap.registerPlugin(ScrollTrigger);

// 1. Initialize 3D WebGL Scene, Live Galactic <video> Stream, Pointer Stardust & Celestial Audio
const webglCanvas = document.getElementById('webgl-canvas');
const stardustCanvas = document.getElementById('stardust-canvas');
const galacticVideo = document.getElementById('galactic-video');

const garden = new CelestialGardenScene(webglCanvas);
const videoController = initGalacticVideoStream(galacticVideo);
const cursorStardust = initCursorStardust(stardustCanvas);
const audio = new CelestialAudio();

// Backdrop Fade-Blur Elements
const plateNebula = document.getElementById('bg-plate-nebula');
const plateBokeh = document.getElementById('bg-plate-bokeh');
const railFill = document.getElementById('rail-fill');
const railDots = Array.from(document.querySelectorAll('.rail-dot'));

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
    scrub: 1.05,
    onUpdate: (self) => {
      const p = self.progress;
      garden.state.scrollProgress = p;

      // Update constellation progress rail
      if (railFill) railFill.style.height = `${(p * 100).toFixed(1)}%`;
      railDots.forEach((dot) => {
        const target = parseFloat(dot.dataset.target || '0');
        dot.classList.toggle('is-active', p >= target - 0.06);
      });

      // Dynamic Fade-Blur Galactic Pink Background Cross-Fade (Rich off-black velvet contrast)
      const bokehMix = THREE.MathUtils.smoothstep(p, 0.18, 0.72);
      if (plateNebula) {
        plateNebula.style.opacity = (0.42 - bokehMix * 0.18).toFixed(3);
        plateNebula.style.filter = `blur(${(14 + bokehMix * 24).toFixed(1)}px) saturate(1.3) brightness(0.75)`;
        plateNebula.style.transform = `scale(${(1.02 + p * 0.12).toFixed(3)})`;
      }
      if (plateBokeh) {
        plateBokeh.style.opacity = (0.08 + bokehMix * 0.32).toFixed(3);
        plateBokeh.style.filter = `blur(${(28 - bokehMix * 10).toFixed(1)}px) saturate(1.35) brightness(0.72)`;
        plateBokeh.style.transform = `scale(${(1.12 - bokehMix * 0.08).toFixed(3)})`;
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

// Synchronized 3D Holographic Love Letter DOM Emergence & Unfolding Pose (0.82 -> 0.99)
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
      scrub: 0.9,
      onUpdate: (self) => {
        letterStage.classList.toggle('is-interactive', self.progress > 0.35);
      }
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
      scrub: 0.9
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
        scrub: 0.7
      }
    }
  );
});

// Animate conic border angle continuously for iridescent foil shimmer on the 3D letter
let borderAngle = 0;
function spinIridescentBorder() {
  borderAngle = (borderAngle + 0.65) % 360;
  if (holoLetter) {
    holoLetter.style.setProperty('--border-angle', `${borderAngle.toFixed(1)}deg`);
  }
  requestAnimationFrame(spinIridescentBorder);
}
spinIridescentBorder();

// ============================================================================
// 3. INTERACTIVE 3D HOLOGRAPHIC LETTER TILT & CONTROLS
// ============================================================================
if (holoLetter) {
  holoLetter.addEventListener('pointermove', (e) => {
    const rect = holoLetter.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width;  // 0..1
    const ny = (e.clientY - rect.top) / rect.height;  // 0..1
    const rotY = (nx - 0.5) * 16;
    const rotX = (0.5 - ny) * 14;

    holoLetter.style.setProperty('--glare-x', `${(nx * 100).toFixed(1)}%`);
    holoLetter.style.setProperty('--glare-y', `${(ny * 100).toFixed(1)}%`);

    gsap.to(holoLetter, {
      rotateX: rotX,
      rotateY: rotY,
      duration: 0.45,
      ease: 'power2.out',
      overwrite: 'auto'
    });
  });

  holoLetter.addEventListener('pointerleave', () => {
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
    stopAutoCinema();
    const targetP = parseFloat(dot.dataset.target || '0');
    const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
    window.scrollTo({ top: targetP * maxScroll, behavior: 'smooth' });
  });
});

// ============================================================================
// 4. AUTO-CINEMA ANIMATION VIDEO MODE ("เล่นวิดีโออนิเมชัน")
// ============================================================================
const btnAutoCinema = document.getElementById('btn-auto-cinema');
const cinemaBtnLabel = document.getElementById('cinema-btn-label');
let cinemaTween = null;

function stopAutoCinema() {
  if (cinemaTween) {
    cinemaTween.kill();
    cinemaTween = null;
    btnAutoCinema?.classList.remove('is-active');
    if (cinemaBtnLabel) cinemaBtnLabel.textContent = 'เล่นวิดีโออนิเมชัน';
  }
}

btnAutoCinema?.addEventListener('click', () => {
  if (cinemaTween) {
    stopAutoCinema();
    return;
  }

  // Start celestial music automatically if not already playing so it feels like a music video!
  if (!audio.isPlaying) {
    const on = audio.toggle();
    updateAudioButton(on);
  }

  const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
  // If already near bottom, rewind smoothly to start of story first
  if (window.scrollY > maxScroll * 0.92) {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  const remainingRatio = 1 - window.scrollY / Math.max(1, maxScroll);
  const durationSec = Math.max(6, remainingRatio * 22);

  btnAutoCinema.classList.add('is-active');
  if (cinemaBtnLabel) cinemaBtnLabel.textContent = 'กำลังเล่นอนิเมชัน (คลิกเพื่อหยุด)';

  const scrollProxy = { y: window.scrollY };
  cinemaTween = gsap.to(scrollProxy, {
    y: maxScroll,
    duration: durationSec,
    ease: 'sine.inOut',
    onUpdate: () => {
      window.scrollTo(0, scrollProxy.y);
    },
    onComplete: () => {
      stopAutoCinema();
      garden.triggerSupernova(new THREE.Vector3(0, 0.3, 2.2), 3.1);
      audio.playSparkleChime();
    }
  });
});

// Stop auto-cinema immediately if user manually scrolls with wheel or touch
window.addEventListener('wheel', () => {
  if (cinemaTween) stopAutoCinema();
}, { passive: true });
window.addEventListener('touchstart', () => {
  if (cinemaTween) stopAutoCinema();
}, { passive: true });

// ============================================================================
// 5. AUDIO TOGGLE, CELEBRATE SUPERNOVA, REPLAY 3D ENVELOPE & INLINE EDIT
// ============================================================================
const btnAudio = document.getElementById('btn-audio');
const audioBtnLabel = document.getElementById('audio-btn-label');

function updateAudioButton(playing) {
  btnAudio?.classList.toggle('is-active', playing);
  btnAudio?.setAttribute('aria-pressed', String(playing));
  if (audioBtnLabel) {
    audioBtnLabel.textContent = playing ? 'กำลังเล่นเพลง' : 'เปิดเสียงเพลง';
  }
}

btnAudio?.addEventListener('click', () => {
  const playing = audio.toggle();
  updateAudioButton(playing);
});

// Celebrate Supernova Burst Button
const btnCelebrate = document.getElementById('btn-celebrate');
btnCelebrate?.addEventListener('click', (e) => {
  garden.triggerSupernova(new THREE.Vector3(0, 0.25, 2.5), 3.4);
  cursorStardust?.spawnBurst(
    e.clientX || window.innerWidth * 0.5,
    e.clientY || window.innerHeight * 0.65
  );
  audio.playSparkleChime();

  gsap.fromTo(
    holoLetter,
    { scale: 0.97 },
    { scale: 1, duration: 0.65, ease: 'elastic.out(1.1, 0.45)' }
  );
});

// Replay 3D Envelope Zoom & Flap Opening Animation right on screen
const btnReplayOpen = document.getElementById('btn-replay-open');
btnReplayOpen?.addEventListener('click', () => {
  stopAutoCinema();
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
        ease: 'back.out(1.25)',
        onStart: () => audio.playSparkleChime()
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
