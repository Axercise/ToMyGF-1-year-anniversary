import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import {
  createPetalTextures,
  createSealTexture,
  createEnvelopeFoilTexture,
  createLetterPreviewTexture
} from './textures.js';

/**
 * Builds an organic 3D sculpted petal mesh hinged at (0, 0, 0) with configurable LOD subdivisions.
 * Features natural cup curvature, teardropped rose-lotus silhouette, delicate outer-lip curl,
 * and subtle organic margin undulations.
 */
function createSculptedPetalGeometry(
  length = 1.6,
  width = 0.92,
  curl = 0.55,
  cup = 0.32,
  segU = 14,
  segV = 20
) {
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let iv = 0; iv <= segV; iv++) {
    const v = iv / segV; // 0 (base claw) -> 1 (tip)
    const profile = Math.pow(Math.sin(Math.pow(v, 0.68) * Math.PI), 0.78) * (0.32 + 0.85 * Math.sin(v * Math.PI * 0.82));
    const halfW = width * profile * 0.5;

    for (let iu = 0; iu <= segU; iu++) {
      const uNorm = iu / segU;
      const u = uNorm * 2 - 1; // -1 .. +1 across width

      const x = u * halfW;
      const tipWave = Math.sin(u * Math.PI * 2.0) * 0.035 * Math.pow(v, 2.2);
      const y = v * length + tipWave;

      const cupZ = -cup * (1.0 - u * u) * Math.sin(v * Math.PI);
      const archZ = Math.sin(v * Math.PI * 0.85) * 0.18;
      const tipCurlZ = curl * Math.pow(Math.max(0, v - 0.52) / 0.48, 2.15);
      const rippleZ = Math.sin(u * 5.0) * 0.018 * Math.pow(v, 1.8);

      const z = cupZ + archZ + tipCurlZ + rippleZ;

      positions.push(x, y, z);
      uvs.push(uNorm, v);
    }
  }

  const stride = segU + 1;
  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = iv * stride + iu;
      const b = a + 1;
      const c = (iv + 1) * stride + iu;
      const d = c + 1;
      indices.push(a, b, d);
      indices.push(a, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export class CelestialGardenScene {
  constructor(canvas) {
    this.canvas = canvas;
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.clock = new THREE.Clock();

    // Normalized scroll-driven state (interpolated smoothly by GSAP + internal damping)
    this.state = {
      scrollProgress: 0,
      bloomProgress: 0.08,
      flowerScale: 0.52,
      sproutProgress: 0,
      spinTurns: 0,
      flowerLiftY: -0.35,
      flowerPushZ: 0,
      envelopeProgress: 0,
      envelopeOpen: 0,
      cameraZ: 7.2,
      cameraY: 0.45,
      bloomStrength: 0.52
    };

    this.pointer = { x: 0, y: 0, targetX: 0, targetY: 0 };
    this.sealShattered = false;
    this._worldPosTmp = new THREE.Vector3();

    this.initRenderer();
    this.initSceneAndLights();
    this.buildGalacticStarfield();
    this.buildFloatingMicroPetals();
    this.buildMainFlowerAndSprouts();
    this.buildEnvelope3D();
    this.buildSupernovaPool();
    this.bindEvents();
    this.animate();
  }

  initRenderer() {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: dpr <= 1.25,
      alpha: true,
      powerPreference: 'high-performance'
    });
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(this.width, this.height);
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.96;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(42, this.width / this.height, 0.1, 140);
    this.camera.position.set(0, 0.45, 7.2);

    // Post-processing with transparent-alpha preservation & half-resolution bloom for high FPS
    const rt = new THREE.WebGLRenderTarget(
      Math.floor(this.width * dpr),
      Math.floor(this.height * dpr),
      {
        type: THREE.HalfFloatType,
        format: THREE.RGBAFormat
      }
    );
    this.composer = new EffectComposer(this.renderer, rt);
    this.composer.setPixelRatio(dpr);
    this.composer.setSize(this.width, this.height);

    this.renderPass = new RenderPass(this.scene, this.camera);
    this.renderPass.clearAlpha = 0;
    this.composer.addPass(this.renderPass);

    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(Math.max(1, Math.floor(this.width * 0.5)), Math.max(1, Math.floor(this.height * 0.5))),
      0.52,
      0.42,
      0.68
    );
    const copyMat = this.bloomPass.copyMaterial || this.bloomPass.materialCopy;
    if (copyMat) {
      copyMat.blending = THREE.CustomBlending;
      copyMat.blendEquation = THREE.AddEquation;
      copyMat.blendSrc = THREE.OneFactor;
      copyMat.blendDst = THREE.OneFactor;
      copyMat.blendEquationAlpha = THREE.AddEquation;
      copyMat.blendSrcAlpha = THREE.ZeroFactor;
      copyMat.blendDstAlpha = THREE.OneFactor;
    }
    this.composer.addPass(this.bloomPass);

    this.outputPass = new OutputPass();
    this.composer.addPass(this.outputPass);
  }

  initSceneAndLights() {
    const ambient = new THREE.AmbientLight(0x281042, 1.0);
    this.scene.add(ambient);

    const hemi = new THREE.HemisphereLight(0xff66b8, 0x0d041c, 0.95);
    this.scene.add(hemi);

    // Streamlined lighting rig: 3 active PointLights + 1 cheap DirectionalLight for cyan rim
    this.keyLight = new THREE.PointLight(0xff2a85, 9.8, 22, 1.5);
    this.keyLight.position.set(3.2, 3.8, 4.2);
    this.scene.add(this.keyLight);

    this.violetLight = new THREE.PointLight(0xa855f7, 8.8, 22, 1.5);
    this.violetLight.position.set(-3.8, 2.0, 3.2);
    this.scene.add(this.violetLight);

    this.cyanRimLight = new THREE.DirectionalLight(0x00f0ff, 1.45);
    this.cyanRimLight.position.set(0.0, -2.5, -3.5);
    this.scene.add(this.cyanRimLight);

    this.coreGlowLight = new THREE.PointLight(0xff77c8, 4.5, 8, 1.6);
    this.coreGlowLight.position.set(0, 0.35, 0);
    this.scene.add(this.coreGlowLight);
  }

  buildGalacticStarfield() {
    const count = 1650;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const phases = new Float32Array(count);

    const palette = [
      new THREE.Color('#ff006e'),
      new THREE.Color('#ec4899'),
      new THREE.Color('#f472b6'),
      new THREE.Color('#a855f7'),
      new THREE.Color('#5d34d0'),
      new THREE.Color('#00f0ff'),
      new THREE.Color('#fff0f8')
    ];

    for (let i = 0; i < count; i++) {
      const i3 = i * 3;
      if (i < count * 0.72) {
        const arm = i % 3;
        const radius = 2.2 + Math.pow(Math.random(), 0.85) * 20.0;
        const spinAngle = radius * 0.58;
        const branchAngle = (arm / 3) * Math.PI * 2;
        const spread = 0.4 + radius * 0.08;

        const rx = (Math.random() - 0.5) * spread * 2.0;
        const ry = (Math.random() - 0.5) * spread * 1.1;
        const rz = (Math.random() - 0.5) * spread * 2.0;

        positions[i3] = Math.cos(branchAngle + spinAngle) * radius + rx;
        positions[i3 + 1] = ry + Math.sin(radius * 0.3) * 0.6;
        positions[i3 + 2] = Math.sin(branchAngle + spinAngle) * radius * 0.55 + rz - 9.5;
      } else {
        const r = 4.5 + Math.random() * 16.0;
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        positions[i3] = r * Math.sin(phi) * Math.cos(theta);
        positions[i3 + 1] = r * Math.sin(phi) * Math.sin(theta);
        positions[i3 + 2] = -Math.abs(r * Math.cos(phi)) - 2.5;
      }

      const col = palette[(Math.random() * palette.length) | 0];
      colors[i3] = col.r;
      colors[i3 + 1] = col.g;
      colors[i3 + 2] = col.b;

      sizes[i] = 0.9 + Math.pow(Math.random(), 2.8) * 2.9;
      phases[i] = Math.random() * Math.PI * 2;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));

    this.galaxyMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uSparkleBoost: { value: 1.0 }
      },
      vertexShader: /* glsl */ `
        attribute float aSize;
        attribute float aPhase;
        varying vec3 vColor;
        varying float vTwinkle;
        uniform float uTime;
        uniform float uSparkleBoost;

        void main() {
          vColor = color;
          float tw = 0.35 + 0.65 * pow(0.5 + 0.5 * sin(uTime * 2.4 + aPhase * 3.0), 2.0);
          vTwinkle = tw;

          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          float rawSize = aSize * uSparkleBoost * (0.7 + 0.6 * tw) * (34.0 / max(4.0, -mvPosition.z));
          gl_PointSize = clamp(rawSize, 1.2, 9.5);
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec3 vColor;
        varying float vTwinkle;

        void main() {
          vec2 uv = gl_PointCoord - 0.5;
          float d = length(uv);
          if (d > 0.5) discard;

          float core = exp(-d * 13.0);
          float crossFlare = exp(-abs(uv.x) * 32.0) * exp(-abs(uv.y) * 7.0)
                           + exp(-abs(uv.y) * 32.0) * exp(-abs(uv.x) * 7.0);
          float alpha = clamp(core + crossFlare * 0.4 * vTwinkle, 0.0, 1.0);

          vec3 finalCol = mix(vColor, vec3(1.0, 0.95, 1.0), core * 0.55);
          gl_FragColor = vec4(finalCol * (0.65 + 0.55 * vTwinkle), alpha * 0.85);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexColors: true
    });

    this.galaxyPoints = new THREE.Points(geo, this.galaxyMaterial);
    this.galaxyPoints.rotation.x = 0.42;
    this.galaxyPoints.rotation.z = -0.18;
    this.scene.add(this.galaxyPoints);
  }

  buildFloatingMicroPetals() {
    const petalTex = createPetalTextures();
    this.sharedPetalTex = petalTex;

    // Low-poly LOD (5x7 = 70 tris instead of 1,320) & Standard material for tiny floating micro-petals
    const microGeo = createSculptedPetalGeometry(0.24, 0.16, 0.25, 0.12, 5, 7);
    const microMat = new THREE.MeshStandardMaterial({
      map: petalTex.map,
      emissiveMap: petalTex.emissiveMap,
      emissive: new THREE.Color('#ff2a85'),
      emissiveIntensity: 0.82,
      roughness: 0.28,
      metalness: 0.12,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.88
    });

    const count = 100;
    this.microPetalsMesh = new THREE.InstancedMesh(microGeo, microMat, count);
    this.microPetalData = [];
    const dummy = new THREE.Object3D();

    for (let i = 0; i < count; i++) {
      const data = {
        x: (Math.random() - 0.5) * 14,
        y: (Math.random() - 0.5) * 12,
        z: (Math.random() - 0.5) * 12 - 1.5,
        rx: Math.random() * Math.PI * 2,
        ry: Math.random() * Math.PI * 2,
        rz: Math.random() * Math.PI * 2,
        vrx: (Math.random() - 0.5) * 1.1,
        vry: (Math.random() - 0.5) * 1.1,
        vy: 0.12 + Math.random() * 0.28,
        swayPhase: Math.random() * Math.PI * 2,
        scale: 0.48 + Math.random() * 1.15
      };
      this.microPetalData.push(data);
      dummy.position.set(data.x, data.y, data.z);
      dummy.rotation.set(data.rx, data.ry, data.rz);
      dummy.scale.setScalar(data.scale);
      dummy.updateMatrix();
      this.microPetalsMesh.setMatrixAt(i, dummy.matrix);
    }
    this.scene.add(this.microPetalsMesh);
    this._dummy = dummy;
  }

  buildMainFlowerAndSprouts() {
    this.flowerRoot = new THREE.Group();
    this.scene.add(this.flowerRoot);

    this.flowerSpinGroup = new THREE.Group();
    this.flowerRoot.add(this.flowerSpinGroup);

    const { map, emissiveMap } = this.sharedPetalTex;

    // Streamlined Physical material: keeps glossy clearcoat & bioluminescent veins without triple-BRDF shader bloat
    this.petalMaterial = new THREE.MeshPhysicalMaterial({
      map,
      emissiveMap,
      emissive: new THREE.Color('#ff1e80'),
      emissiveIntensity: 0.4,
      roughness: 0.24,
      metalness: 0.1,
      clearcoat: 0.75,
      clearcoatRoughness: 0.18,
      side: THREE.DoubleSide
    });

    // Build 4 concentric Fibonacci/whorl layers of sculpted 3D petals (40 petals total, 14x20 smooth LOD)
    this.petalPivots = [];
    const whorls = [
      { count: 7,  radius: 0.08, y: 0.08, len: 1.05, wid: 0.62, curl: 0.32, cup: 0.36, closedAngle: -0.08, openAngle: 0.38, delay: 0.36 },
      { count: 9,  radius: 0.14, y: 0.05, len: 1.32, wid: 0.82, curl: 0.44, cup: 0.34, closedAngle: 0.02,  openAngle: 0.68, delay: 0.22 },
      { count: 11, radius: 0.20, y: 0.02, len: 1.58, wid: 0.98, curl: 0.56, cup: 0.30, closedAngle: 0.10,  openAngle: 0.98, delay: 0.10 },
      { count: 13, radius: 0.26, y: -0.02, len: 1.82, wid: 1.12, curl: 0.68, cup: 0.26, closedAngle: 0.18, openAngle: 1.28, delay: 0.00 }
    ];

    whorls.forEach((w, wIdx) => {
      const geo = createSculptedPetalGeometry(w.len, w.wid, w.curl, w.cup, 14, 20);
      for (let i = 0; i < w.count; i++) {
        const angle = (i / w.count) * Math.PI * 2 + wIdx * 0.48;
        const holder = new THREE.Group();
        holder.rotation.y = angle;

        const pivot = new THREE.Group();
        pivot.position.set(0, w.y, w.radius);

        const mesh = new THREE.Mesh(geo, this.petalMaterial);
        pivot.add(mesh);
        holder.add(pivot);
        this.flowerSpinGroup.add(holder);

        this.petalPivots.push({
          pivot,
          closedAngle: w.closedAngle,
          openAngle: w.openAngle,
          delay: w.delay,
          phase: i * 0.7 + wIdx * 1.3,
          whorlIndex: wIdx
        });
      }
    });

    // Luminous Stamen Crown & Glowing Nectar Heart inside the Blossom
    const heartGeo = new THREE.SphereGeometry(0.24, 18, 18);
    const heartMat = new THREE.MeshStandardMaterial({
      color: '#fff0fb',
      emissive: '#ff007f',
      emissiveIntensity: 2.2,
      roughness: 0.2
    });
    this.heartOrb = new THREE.Mesh(heartGeo, heartMat);
    this.heartOrb.position.y = 0.2;
    this.flowerSpinGroup.add(this.heartOrb);

    this.stamens = [];
    const tipGeo = new THREE.SphereGeometry(0.036, 8, 8);
    const tipMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      emissive: '#00f0ff',
      emissiveIntensity: 2.6
    });
    const tipMatPink = new THREE.MeshStandardMaterial({
      color: '#fff5fb',
      emissive: '#ff4da6',
      emissiveIntensity: 2.5
    });
    const sharedFilMat = new THREE.MeshStandardMaterial({
      color: '#ff9ed8',
      emissive: '#a855f7',
      emissiveIntensity: 1.2
    });

    for (let s = 0; s < 24; s++) {
      const sAngle = (s / 24) * Math.PI * 2;
      const ringR = 0.12 + (s % 2) * 0.09;
      const h = 0.46 + (s % 3) * 0.14;

      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.12, 0),
        new THREE.Vector3(Math.cos(sAngle) * ringR * 0.7, 0.12 + h * 0.55, Math.sin(sAngle) * ringR * 0.7),
        new THREE.Vector3(Math.cos(sAngle) * ringR * 1.5, 0.12 + h, Math.sin(sAngle) * ringR * 1.5)
      ]);
      const filGeo = new THREE.TubeGeometry(curve, 8, 0.01, 5, false);
      const filMesh = new THREE.Mesh(filGeo, sharedFilMat);

      const tip = new THREE.Mesh(tipGeo, s % 3 === 0 ? tipMat : tipMatPink);
      tip.position.copy(curve.getPoint(1));

      const stamenGroup = new THREE.Group();
      stamenGroup.add(filMesh, tip);
      this.flowerSpinGroup.add(stamenGroup);
      this.stamens.push({ group: stamenGroup, phase: s * 0.4 });
    }

    // Glowing Receptacle / Calyx & Graceful Sinuous 3D Stem
    const stemCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.0, 0),
      new THREE.Vector3(0.08, -0.9, 0.06),
      new THREE.Vector3(-0.12, -2.0, -0.05),
      new THREE.Vector3(0.06, -3.4, 0.08),
      new THREE.Vector3(0.0, -4.8, 0.0)
    ]);
    const stemGeo = new THREE.TubeGeometry(stemCurve, 32, 0.075, 10, false);
    const stemMat = new THREE.MeshStandardMaterial({
      color: '#2a1048',
      emissive: '#7b2cbf',
      emissiveIntensity: 0.6,
      roughness: 0.25,
      metalness: 0.22
    });
    this.mainStem = new THREE.Mesh(stemGeo, stemMat);
    this.flowerSpinGroup.add(this.mainStem);

    // 4 Crystalline Bioluminescent Stem Leaves
    this.stemLeaves = [];
    const leafGeo = createSculptedPetalGeometry(0.95, 0.44, 0.38, 0.18, 8, 12);
    const leafMat = new THREE.MeshStandardMaterial({
      color: '#3b1566',
      emissive: '#c026d3',
      emissiveIntensity: 0.7,
      roughness: 0.22,
      metalness: 0.25,
      side: THREE.DoubleSide
    });

    for (let l = 0; l < 4; l++) {
      const t = 0.22 + l * 0.15;
      const pt = stemCurve.getPoint(t);
      const leafHolder = new THREE.Group();
      leafHolder.position.copy(pt);
      leafHolder.rotation.y = l * 1.65;

      const leafMesh = new THREE.Mesh(leafGeo, leafMat);
      leafMesh.rotation.x = 1.05;
      leafHolder.add(leafMesh);
      leafHolder.scale.setScalar(0.001);
      leafHolder.visible = false;
      this.flowerSpinGroup.add(leafHolder);
      this.stemLeaves.push({ holder: leafHolder, mesh: leafMesh, delay: l * 0.1 });
    }

    // =========================================================================
    // 3D SPROUTING SYSTEM ("การแตกหน่อ"):
    // 6 Helical Bioluminescent Tendril Branches + 6 Multi-Petal Secondary Buds
    // =========================================================================
    this.sprouts = [];
    const miniPetalGeo = createSculptedPetalGeometry(0.46, 0.28, 0.36, 0.22, 8, 12);
    const miniCoreGeo = new THREE.SphereGeometry(0.075, 10, 10);
    const branchMatPink = new THREE.MeshStandardMaterial({
      color: '#ff66c4',
      emissive: '#ff006e',
      emissiveIntensity: 1.35,
      roughness: 0.25
    });
    const branchMatCyan = new THREE.MeshStandardMaterial({
      color: '#ff66c4',
      emissive: '#00f0ff',
      emissiveIntensity: 1.35,
      roughness: 0.25
    });
    const coreMatCyan = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      emissive: '#00f0ff',
      emissiveIntensity: 2.8
    });
    const coreMatPink = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      emissive: '#ff2a85',
      emissiveIntensity: 2.8
    });

    for (let b = 0; b < 6; b++) {
      const baseAngle = (b / 6) * Math.PI * 2;
      const reachR = 1.45 + (b % 2) * 0.38;
      const endY = 0.35 + (b % 3) * 0.36;

      const branchCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, -0.55 - (b % 2) * 0.35, 0),
        new THREE.Vector3(
          Math.cos(baseAngle - 0.4) * reachR * 0.42,
          -0.25 + endY * 0.2,
          Math.sin(baseAngle - 0.4) * reachR * 0.42
        ),
        new THREE.Vector3(
          Math.cos(baseAngle + 0.15) * reachR * 0.82,
          endY * 0.65,
          Math.sin(baseAngle + 0.15) * reachR * 0.82
        ),
        new THREE.Vector3(
          Math.cos(baseAngle + 0.42) * reachR,
          endY,
          Math.sin(baseAngle + 0.42) * reachR
        )
      ]);

      const branchGeo = new THREE.TubeGeometry(branchCurve, 24, 0.026, 8, false);
      const totalIndices = branchGeo.index ? branchGeo.index.count : branchGeo.attributes.position.count;
      branchGeo.setDrawRange(0, 0);

      const branchMesh = new THREE.Mesh(branchGeo, b % 2 === 0 ? branchMatPink : branchMatCyan);
      branchMesh.visible = false;
      this.flowerSpinGroup.add(branchMesh);

      const budGroup = new THREE.Group();
      budGroup.position.copy(branchCurve.getPoint(1));
      budGroup.lookAt(
        budGroup.position.x * 1.6,
        budGroup.position.y + 1.4,
        budGroup.position.z * 1.6
      );
      budGroup.rotateX(Math.PI * 0.35);

      const miniPetals = [];
      for (let mp = 0; mp < 7; mp++) {
        const h = new THREE.Group();
        h.rotation.y = (mp / 7) * Math.PI * 2;
        const p = new THREE.Group();
        p.position.z = 0.04;
        const m = new THREE.Mesh(miniPetalGeo, this.petalMaterial);
        p.add(m);
        h.add(p);
        budGroup.add(h);
        miniPetals.push(p);
      }

      const miniCore = new THREE.Mesh(miniCoreGeo, b % 2 === 0 ? coreMatCyan : coreMatPink);
      miniCore.position.y = 0.08;
      budGroup.add(miniCore);

      budGroup.scale.setScalar(0.0001);
      budGroup.visible = false;
      this.flowerSpinGroup.add(budGroup);

      this.sprouts.push({
        branchMesh,
        branchGeo,
        totalIndices,
        budGroup,
        miniPetals,
        delay: b * 0.08,
        phase: b * 1.1
      });
    }
  }

  buildEnvelope3D() {
    this.envelopeRoot = new THREE.Group();
    this.envelopeRoot.position.set(0, -3.5, -3.0);
    this.envelopeRoot.visible = false;
    this.scene.add(this.envelopeRoot);

    const W = 3.3;
    const H = 2.15;
    const foilTex = createEnvelopeFoilTexture();

    const bodyMat = new THREE.MeshStandardMaterial({
      map: foilTex,
      color: '#220c3d',
      emissive: '#3c0e63',
      emissiveIntensity: 0.48,
      roughness: 0.24,
      metalness: 0.4,
      side: THREE.DoubleSide
    });

    const pocketMat = new THREE.MeshStandardMaterial({
      map: foilTex,
      color: '#2d104f',
      emissive: '#661478',
      emissiveIntensity: 0.52,
      roughness: 0.22,
      metalness: 0.44,
      side: THREE.DoubleSide
    });

    const rimLineMat = new THREE.LineBasicMaterial({
      color: 0xff3b9a,
      transparent: true,
      opacity: 0.9
    });

    // 1. Back Envelope Plate
    const backGeo = new THREE.PlaneGeometry(W, H);
    const backMesh = new THREE.Mesh(backGeo, bodyMat);
    this.envelopeRoot.add(backMesh);

    const backEdges = new THREE.LineSegments(new THREE.EdgesGeometry(backGeo), rimLineMat);
    this.envelopeRoot.add(backEdges);

    // 2. Inner 3D Luminous Letter Card
    const letterTex = createLetterPreviewTexture();
    const letterGeo = new THREE.PlaneGeometry(W * 0.88, H * 0.84);
    this.letter3DMat = new THREE.MeshStandardMaterial({
      map: letterTex,
      emissiveMap: letterTex,
      emissive: new THREE.Color('#ffffff'),
      emissiveIntensity: 0.68,
      roughness: 0.2,
      transparent: true,
      opacity: 1.0,
      side: THREE.DoubleSide
    });
    this.letter3DMesh = new THREE.Mesh(letterGeo, this.letter3DMat);
    this.letter3DMesh.position.set(0, 0, 0.024);
    this.envelopeRoot.add(this.letter3DMesh);

    // 3. Left & Right Pocket Fold Triangles
    const makeTriMesh = (pts, zPos, mat) => {
      const shape = new THREE.Shape();
      shape.moveTo(pts[0][0], pts[0][1]);
      shape.lineTo(pts[1][0], pts[1][1]);
      shape.lineTo(pts[2][0], pts[2][1]);
      shape.closePath();
      const g = new THREE.ShapeGeometry(shape);
      const pos = g.attributes.position;
      const uvs = new Float32Array(pos.count * 2);
      for (let i = 0; i < pos.count; i++) {
        uvs[i * 2] = (pos.getX(i) + W / 2) / W;
        uvs[i * 2 + 1] = (pos.getY(i) + H / 2) / H;
      }
      g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
      const m = new THREE.Mesh(g, mat);
      m.position.z = zPos;
      const edge = new THREE.LineSegments(new THREE.EdgesGeometry(g), rimLineMat);
      edge.position.z = zPos + 0.002;
      const grp = new THREE.Group();
      grp.add(m, edge);
      return grp;
    };

    const leftFold = makeTriMesh([[-W / 2, H / 2], [-W / 2, -H / 2], [0, -0.05]], 0.042, pocketMat);
    const rightFold = makeTriMesh([[W / 2, H / 2], [W / 2, -H / 2], [0, -0.05]], 0.045, pocketMat);
    const bottomFold = makeTriMesh([[-W / 2, -H / 2], [W / 2, -H / 2], [0, H * 0.12]], 0.052, bodyMat);
    this.envelopeRoot.add(leftFold, rightFold, bottomFold);

    // 4. Hinged Top 3D Flap
    this.flapPivot = new THREE.Group();
    this.flapPivot.position.set(0, H / 2, 0.058);
    this.envelopeRoot.add(this.flapPivot);

    const flapShape = new THREE.Shape();
    flapShape.moveTo(-W / 2, 0);
    flapShape.lineTo(W / 2, 0);
    flapShape.lineTo(0, -H * 0.62);
    flapShape.closePath();

    const flapGeo = new THREE.ShapeGeometry(flapShape);
    const fPos = flapGeo.attributes.position;
    const fUvs = new Float32Array(fPos.count * 2);
    for (let i = 0; i < fPos.count; i++) {
      fUvs[i * 2] = (fPos.getX(i) + W / 2) / W;
      fUvs[i * 2 + 1] = (fPos.getY(i) + H) / H;
    }
    flapGeo.setAttribute('uv', new THREE.BufferAttribute(fUvs, 2));

    const flapMat = new THREE.MeshStandardMaterial({
      map: foilTex,
      color: '#34115c',
      emissive: '#831843',
      emissiveIntensity: 0.58,
      roughness: 0.22,
      metalness: 0.45,
      side: THREE.DoubleSide
    });
    const flapMesh = new THREE.Mesh(flapGeo, flapMat);
    const flapEdge = new THREE.LineSegments(new THREE.EdgesGeometry(flapGeo), rimLineMat);
    flapEdge.position.z = 0.002;
    this.flapPivot.add(flapMesh, flapEdge);

    // 5. Glowing Celestial Wax/Crystal Star Seal
    const sealTex = createSealTexture();
    const sealGeo = new THREE.CylinderGeometry(0.24, 0.26, 0.045, 24);
    sealGeo.rotateX(Math.PI / 2);
    this.sealMat = new THREE.MeshStandardMaterial({
      map: sealTex,
      emissiveMap: sealTex,
      emissive: new THREE.Color('#ff2a85'),
      emissiveIntensity: 1.45,
      roughness: 0.18,
      metalness: 0.2
    });
    this.sealMesh = new THREE.Mesh(sealGeo, this.sealMat);
    this.sealMesh.position.set(0, -H * 0.53, 0.025);
    this.flapPivot.add(this.sealMesh);

    // Halo light attached to envelope (hidden when envelope is offscreen so Three.js skips shader evaluation)
    this.envelopeLight = new THREE.PointLight(0xff2a85, 0, 8, 1.5);
    this.envelopeLight.position.set(0, 0.2, 1.4);
    this.envelopeLight.visible = false;
    this.envelopeRoot.add(this.envelopeLight);
  }

  buildSupernovaPool() {
    const count = 180;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    this.burstVelocities = [];
    this.burstLives = new Float32Array(count);
    this.burstActive = false;

    const cols = [
      new THREE.Color('#ff006e'),
      new THREE.Color('#ff77c8'),
      new THREE.Color('#a855f7'),
      new THREE.Color('#00f0ff'),
      new THREE.Color('#ffffff')
    ];

    for (let i = 0; i < count; i++) {
      positions[i * 3] = 0;
      positions[i * 3 + 1] = -999;
      positions[i * 3 + 2] = 0;
      const c = cols[i % cols.length];
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
      this.burstVelocities.push(new THREE.Vector3());
      this.burstLives[i] = 0;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const mat = new THREE.PointsMaterial({
      size: 0.11,
      vertexColors: true,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    this.burstPoints = new THREE.Points(geo, mat);
    this.burstPoints.visible = false;
    this.scene.add(this.burstPoints);
  }

  /**
   * Triggers a dazzling 3D stardust & petal burst at the given world position.
   */
  triggerSupernova(origin = new THREE.Vector3(0, 0.2, 1.5), spreadSpeed = 2.8) {
    const posAttr = this.burstPoints.geometry.attributes.position;
    for (let i = 0; i < this.burstVelocities.length; i++) {
      posAttr.setXYZ(i, origin.x, origin.y, origin.z);
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const speed = (0.35 + Math.random() * 0.95) * spreadSpeed;
      this.burstVelocities[i].set(
        Math.sin(phi) * Math.cos(theta) * speed,
        Math.sin(phi) * Math.sin(theta) * speed + 0.6,
        Math.cos(phi) * speed
      );
      this.burstLives[i] = 1.0;
    }
    posAttr.needsUpdate = true;
    this.burstActive = true;
    this.burstPoints.visible = true;
  }

  bindEvents() {
    window.addEventListener('resize', () => {
      this.width = window.innerWidth;
      this.height = window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      this.camera.aspect = this.width / this.height;
      this.camera.updateProjectionMatrix();
      this.renderer.setPixelRatio(dpr);
      this.renderer.setSize(this.width, this.height);
      this.composer.setPixelRatio(dpr);
      this.composer.setSize(this.width, this.height);
      this.bloomPass.resolution.set(
        Math.max(1, Math.floor(this.width * 0.5)),
        Math.max(1, Math.floor(this.height * 0.5))
      );
    }, { passive: true });

    window.addEventListener('pointermove', (e) => {
      this.pointer.targetX = (e.clientX / this.width) * 2 - 1;
      this.pointer.targetY = -((e.clientY / this.height) * 2 - 1);
    }, { passive: true });
  }

  animate() {
    requestAnimationFrame(() => this.animate());
    if (document.hidden) return;

    const dt = Math.min(this.clock.getDelta(), 0.05);
    const elapsed = this.clock.getElapsedTime();

    // Smooth pointer parallax
    this.pointer.x += (this.pointer.targetX - this.pointer.x) * 0.06;
    this.pointer.y += (this.pointer.targetY - this.pointer.y) * 0.06;

    // 1. Update Galactic Starfield Shader & Slow Cosmic Rotation
    this.galaxyMaterial.uniforms.uTime.value = elapsed;
    this.galaxyMaterial.uniforms.uSparkleBoost.value = 1.05 + this.state.bloomProgress * 0.38;
    this.galaxyPoints.rotation.y = elapsed * 0.032 + this.state.scrollProgress * 0.85;

    // 2. Update Floating 3D Micro-Petals
    const microScaleBase = 0.65 + 0.55 * this.state.bloomProgress;
    const microSpeedMult = 1.0 + this.state.sproutProgress * 0.8;
    for (let i = 0; i < this.microPetalData.length; i++) {
      const d = this.microPetalData[i];
      d.y += d.vy * dt * microSpeedMult;
      if (d.y > 6.5) d.y = -6.5;
      d.rx += d.vrx * dt;
      d.ry += d.vry * dt;
      const swayX = Math.sin(elapsed * 0.8 + d.swayPhase) * 0.35;

      this._dummy.position.set(d.x + swayX, d.y, d.z);
      this._dummy.rotation.set(d.rx, d.ry, d.rz);
      this._dummy.scale.setScalar(d.scale * microScaleBase);
      this._dummy.updateMatrix();
      this.microPetalsMesh.setMatrixAt(i, this._dummy.matrix);
    }
    this.microPetalsMesh.instanceMatrix.needsUpdate = true;

    // 3. Update Main 3D Flower Unfurling, Scale, Breathing, and 360° Rotation
    const bloom = THREE.MathUtils.clamp(this.state.bloomProgress, 0, 1);
    for (let i = 0; i < this.petalPivots.length; i++) {
      const p = this.petalPivots[i];
      const localP = THREE.MathUtils.clamp((bloom - p.delay) / (1.0 - p.delay), 0, 1);
      const eased = 1.0 - Math.pow(1.0 - localP, 2.6);
      const breath = Math.sin(elapsed * 1.45 + p.phase) * 0.032 * (0.3 + eased * 0.7);
      p.pivot.rotation.x = THREE.MathUtils.lerp(p.closedAngle, p.openAngle, eased) + breath;
    }

    // Heart & Stamens pulse
    const heartPulse = 1.0 + Math.sin(elapsed * 2.6) * 0.08;
    this.heartOrb.scale.setScalar((0.55 + bloom * 0.55) * heartPulse);
    this.coreGlowLight.intensity = 5.0 + bloom * 8.0;

    const sScale = THREE.MathUtils.smoothstep(bloom, 0.25, 0.9);
    const stamensVisible = sScale > 0.015;
    for (let s = 0; s < this.stamens.length; s++) {
      const st = this.stamens[s];
      st.group.visible = stamensVisible;
      if (stamensVisible) {
        st.group.scale.setScalar(sScale);
        st.group.rotation.z = Math.sin(elapsed * 1.8 + st.phase) * 0.05;
      }
    }

    // Stem leaves unfurl across bloom -> sprout transition
    const leafDrive = THREE.MathUtils.clamp(bloom * 0.55 + this.state.sproutProgress * 0.75, 0, 1);
    for (let i = 0; i < this.stemLeaves.length; i++) {
      const lf = this.stemLeaves[i];
      const lp = THREE.MathUtils.clamp((leafDrive - lf.delay) / 0.7, 0, 1);
      const vis = lp > 0.005;
      lf.holder.visible = vis;
      if (vis) {
        lf.holder.scale.setScalar(lp);
        lf.mesh.rotation.x = THREE.MathUtils.lerp(0.35, 1.18, lp) + Math.sin(elapsed * 1.3 + lf.delay * 8) * 0.04;
      }
    }

    // 4. Update 3D Sprouting System ("การแตกหน่อ"): Culls draw calls completely before sprouting starts!
    const sprout = THREE.MathUtils.clamp(this.state.sproutProgress, 0, 1);
    for (let i = 0; i < this.sprouts.length; i++) {
      const sp = this.sprouts[i];
      if (sprout <= sp.delay) {
        sp.branchMesh.visible = false;
        sp.budGroup.visible = false;
        continue;
      }
      const localS = THREE.MathUtils.clamp((sprout - sp.delay) / (1.0 - sp.delay * 0.8), 0, 1);
      const branchGrow = THREE.MathUtils.smoothstep(localS, 0.0, 0.65);
      const drawCount = Math.floor((sp.totalIndices * branchGrow) / 3) * 3;
      sp.branchMesh.visible = drawCount > 0;
      if (drawCount > 0) {
        sp.branchGeo.setDrawRange(0, drawCount);
      }

      const budGrow = THREE.MathUtils.smoothstep(localS, 0.42, 1.0);
      const budVis = budGrow > 0.005;
      sp.budGroup.visible = budVis;
      if (budVis) {
        const budBreath = 1.0 + Math.sin(elapsed * 2.1 + sp.phase) * 0.05;
        sp.budGroup.scale.setScalar(budGrow * budBreath);
        sp.budGroup.rotation.z = Math.sin(elapsed * 1.2 + sp.phase) * 0.08;

        const petalRot = THREE.MathUtils.lerp(0.05, 0.95, budGrow);
        for (let mp = 0; mp < sp.miniPetals.length; mp++) {
          sp.miniPetals[mp].rotation.x = petalRot;
        }
      }
    }

    // Position, Scale & Continuous + Scroll-Driven 3D Flower Rotation
    this.flowerRoot.scale.setScalar(this.state.flowerScale);
    this.flowerRoot.position.y = -0.15 + this.state.flowerLiftY + Math.sin(elapsed * 1.1) * 0.07;
    this.flowerRoot.position.z = this.state.flowerPushZ;

    this.flowerRoot.rotation.x = 0.36 - bloom * 0.1 + this.pointer.y * 0.16;
    this.flowerRoot.rotation.z = -this.pointer.x * 0.12;
    this.flowerSpinGroup.rotation.y = elapsed * 0.24 + this.state.spinTurns * Math.PI * 2 + this.pointer.x * 0.32;

    // 5. Update 3D Galactic Envelope Zoom-In & Opening Visualization
    const envP = THREE.MathUtils.clamp(this.state.envelopeProgress, 0, 1);
    const openP = THREE.MathUtils.clamp(this.state.envelopeOpen, 0, 1);

    if (envP > 0.01) {
      this.envelopeRoot.visible = true;
      this.envelopeLight.visible = true;
      const envEase = 1.0 - Math.pow(1.0 - envP, 2.5);

      this.envelopeRoot.position.x = this.pointer.x * 0.16 * (1.0 - openP * 0.5);
      this.envelopeRoot.position.y = THREE.MathUtils.lerp(-3.4, -0.35 - openP * 0.38, envEase) + Math.sin(elapsed * 1.5) * 0.04;
      this.envelopeRoot.position.z = THREE.MathUtils.lerp(-4.5, 0.95 + openP * 0.25, envEase);

      const spinIn = (1.0 - envEase) * Math.PI * 0.85;
      this.envelopeRoot.rotation.y = spinIn + this.pointer.x * 0.22;
      this.envelopeRoot.rotation.x = THREE.MathUtils.lerp(0.48, -0.06 + openP * 0.1, envEase) - this.pointer.y * 0.14;
      this.envelopeRoot.rotation.z = THREE.MathUtils.lerp(-0.22, 0.0, envEase);

      this.envelopeLight.intensity = envEase * 6.5;

      const flapOpen = THREE.MathUtils.smoothstep(openP, 0.05, 0.62);
      this.flapPivot.rotation.x = -flapOpen * Math.PI * 0.92;

      const sealFade = 1.0 - THREE.MathUtils.smoothstep(openP, 0.03, 0.22);
      this.sealMesh.scale.setScalar(Math.max(0.0001, sealFade));
      this.sealMesh.visible = sealFade > 0.01;

      if (openP > 0.09 && !this.sealShattered) {
        this.sealShattered = true;
        this.sealMesh.getWorldPosition(this._worldPosTmp);
        this.triggerSupernova(this._worldPosTmp, 2.4);
      } else if (openP < 0.04) {
        this.sealShattered = false;
      }

      const slideOut = THREE.MathUtils.smoothstep(openP, 0.28, 0.85);
      this.letter3DMesh.position.y = slideOut * 1.15;
      this.letter3DMesh.position.z = 0.024 + slideOut * 0.22;
      this.letter3DMesh.rotation.x = -slideOut * 0.08;
      const domHandoff = 1.0 - THREE.MathUtils.smoothstep(openP, 0.62, 0.92);
      this.letter3DMat.opacity = domHandoff;
      this.letter3DMesh.visible = domHandoff > 0.02;
    } else {
      this.envelopeRoot.visible = false;
      this.envelopeLight.visible = false;
      this.envelopeLight.intensity = 0;
    }

    // 6. Update Supernova Burst Particles (skips loop & draw call completely when inactive)
    if (this.burstActive) {
      const burstPos = this.burstPoints.geometry.attributes.position;
      let stillAlive = false;
      for (let i = 0; i < this.burstLives.length; i++) {
        if (this.burstLives[i] > 0) {
          stillAlive = true;
          this.burstLives[i] -= dt * 0.65;
          const v = this.burstVelocities[i];
          v.y -= dt * 0.85;
          burstPos.setXYZ(
            i,
            burstPos.getX(i) + v.x * dt,
            burstPos.getY(i) + v.y * dt,
            burstPos.getZ(i) + v.z * dt
          );
          if (this.burstLives[i] <= 0) {
            burstPos.setY(i, -999);
          }
        }
      }
      burstPos.needsUpdate = true;
      this.burstActive = stillAlive;
      this.burstPoints.visible = stillAlive;
    }

    // 7. Orbit Dynamic Lights & Camera
    this.keyLight.position.x = Math.cos(elapsed * 0.5) * 3.8;
    this.keyLight.position.z = Math.sin(elapsed * 0.5) * 3.8 + 1.5;

    this.camera.position.z = this.state.cameraZ;
    this.camera.position.y = this.state.cameraY + this.pointer.y * 0.15;
    this.camera.position.x = this.pointer.x * 0.24;
    this.camera.lookAt(0, this.state.cameraY * 0.35, 0);

    this.bloomPass.strength = this.state.bloomStrength;

    this.composer.render();
  }
}
