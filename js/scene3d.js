import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  createPetalTextures,
  createSealTexture,
  createEnvelopeFoilTexture,
  createLetterPreviewTexture
} from './textures.js';

/**
 * Builds an organic 3D sculpted petal mesh hinged at (0, 0, 0) with lightweight LOD subdivisions.
 */
function createSculptedPetalGeometry(
  length = 1.6,
  width = 0.92,
  curl = 0.55,
  cup = 0.32,
  segU = 10,
  segV = 14
) {
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let iv = 0; iv <= segV; iv++) {
    const v = iv / segV;
    const profile =
      Math.pow(Math.sin(Math.pow(v, 0.68) * Math.PI), 0.78) *
      (0.32 + 0.85 * Math.sin(v * Math.PI * 0.82));
    const halfW = width * profile * 0.5;

    for (let iu = 0; iu <= segU; iu++) {
      const uNorm = iu / segU;
      const u = uNorm * 2 - 1;

      const x = u * halfW;
      const tipWave = Math.sin(u * Math.PI * 2.0) * 0.035 * Math.pow(v, 2.2);
      const y = v * length + tipWave;

      const cupZ = -cup * (1.0 - u * u) * Math.sin(v * Math.PI);
      const archZ = Math.sin(v * Math.PI * 0.85) * 0.18;
      const tipCurlZ = curl * Math.pow(Math.max(0, v - 0.52) / 0.48, 2.15);
      const rippleZ = Math.sin(u * 5.0) * 0.018 * Math.pow(v, 1.8);

      positions.push(x, y, cupZ + archZ + tipCurlZ + rippleZ);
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
      indices.push(a, b, d, a, d, c);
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
    this.lastRenderTime = 0;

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
      bloomStrength: 0.48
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
    requestAnimationFrame((now) => this.animate(now));
  }

  initRenderer() {
    // Cap DPR at 1.0 for post-processing pipeline — eliminates 2.25x-4x HiDPI fill-rate lag on laptops!
    const dpr = 1;
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: false,
      alpha: true,
      stencil: false,
      powerPreference: 'high-performance'
    });
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(this.width, this.height);
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.98;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(42, this.width / this.height, 0.1, 140);
    this.camera.position.set(0, 0.45, 7.2);

    const rt = new THREE.WebGLRenderTarget(this.width, this.height, {
      type: THREE.HalfFloatType,
      format: THREE.RGBAFormat,
      stencilBuffer: false
    });
    this.composer = new EffectComposer(this.renderer, rt);
    this.composer.setPixelRatio(dpr);
    this.composer.setSize(this.width, this.height);

    this.renderPass = new RenderPass(this.scene, this.camera);
    this.renderPass.clearAlpha = 0;
    this.composer.addPass(this.renderPass);

    // Quarter-resolution UnrealBloomPass: keeps lush neon glow with 4x fewer blur pixels!
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(
        Math.max(1, Math.floor(this.width * 0.25)),
        Math.max(1, Math.floor(this.height * 0.25))
      ),
      0.48,
      0.38,
      0.7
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
    const ambient = new THREE.AmbientLight(0x2a1145, 1.15);
    this.scene.add(ambient);

    const hemi = new THREE.HemisphereLight(0xff66b8, 0x0d041c, 1.05);
    this.scene.add(hemi);

    // Ultra-efficient 3-light rig (2 PointLights + 1 DirectionalLight)
    this.keyLight = new THREE.PointLight(0xff2a85, 11.0, 22, 1.5);
    this.keyLight.position.set(3.2, 3.8, 4.2);
    this.scene.add(this.keyLight);

    this.violetLight = new THREE.PointLight(0xa855f7, 9.2, 22, 1.5);
    this.violetLight.position.set(-3.8, 2.0, 3.2);
    this.scene.add(this.violetLight);

    this.cyanRimLight = new THREE.DirectionalLight(0x00f0ff, 1.5);
    this.cyanRimLight.position.set(0.0, -2.5, -3.5);
    this.scene.add(this.cyanRimLight);
  }

  buildGalacticStarfield() {
    const count = 950;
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

        positions[i3] = Math.cos(branchAngle + spinAngle) * radius + (Math.random() - 0.5) * spread * 2.0;
        positions[i3 + 1] = (Math.random() - 0.5) * spread * 1.1 + Math.sin(radius * 0.3) * 0.6;
        positions[i3 + 2] = Math.sin(branchAngle + spinAngle) * radius * 0.55 + (Math.random() - 0.5) * spread * 2.0 - 9.5;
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

      sizes[i] = 1.0 + Math.pow(Math.random(), 2.6) * 2.8;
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
          float s = 0.5 + 0.5 * sin(uTime * 2.3 + aPhase * 3.0);
          float tw = 0.35 + 0.65 * (s * s);
          vTwinkle = tw;

          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          float rawSize = aSize * uSparkleBoost * (0.7 + 0.6 * tw) * (32.0 / max(4.0, -mvPosition.z));
          gl_PointSize = clamp(rawSize, 1.2, 8.5);
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec3 vColor;
        varying float vTwinkle;

        void main() {
          vec2 uv = gl_PointCoord - 0.5;
          float d2 = dot(uv, uv);
          if (d2 > 0.25) discard;

          float core = exp(-d2 * 34.0);
          vec3 finalCol = mix(vColor, vec3(1.0, 0.95, 1.0), core * 0.55);
          gl_FragColor = vec4(finalCol * (0.65 + 0.55 * vTwinkle), core * 0.9);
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

    const microGeo = createSculptedPetalGeometry(0.24, 0.16, 0.25, 0.12, 4, 6);
    const microMat = new THREE.MeshStandardMaterial({
      map: petalTex.map,
      emissiveMap: petalTex.emissiveMap,
      emissive: new THREE.Color('#ff2a85'),
      emissiveIntensity: 0.82,
      roughness: 0.26,
      metalness: 0.12,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.88
    });

    const count = 55;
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
        vrx: (Math.random() - 0.5) * 1.05,
        vry: (Math.random() - 0.5) * 1.05,
        vy: 0.12 + Math.random() * 0.26,
        swayPhase: Math.random() * Math.PI * 2,
        scale: 0.5 + Math.random() * 1.1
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

    // Fast glossy MeshStandardMaterial — avoids multi-lobe Physical clearcoat overdraw lag!
    this.petalMaterial = new THREE.MeshStandardMaterial({
      map,
      emissiveMap,
      emissive: new THREE.Color('#ff1e80'),
      emissiveIntensity: 0.44,
      roughness: 0.2,
      metalness: 0.14,
      side: THREE.DoubleSide
    });

    // 4 concentric whorls (36 sculpted petals total at crisp 10x14 smooth-normal LOD)
    this.petalPivots = [];
    const whorls = [
      { count: 6,  radius: 0.08, y: 0.08, len: 1.05, wid: 0.64, curl: 0.32, cup: 0.36, closedAngle: -0.08, openAngle: 0.38, delay: 0.36 },
      { count: 8,  radius: 0.14, y: 0.05, len: 1.32, wid: 0.84, curl: 0.44, cup: 0.34, closedAngle: 0.02,  openAngle: 0.68, delay: 0.22 },
      { count: 10, radius: 0.20, y: 0.02, len: 1.58, wid: 1.00, curl: 0.56, cup: 0.30, closedAngle: 0.10,  openAngle: 0.98, delay: 0.10 },
      { count: 12, radius: 0.26, y: -0.02, len: 1.82, wid: 1.14, curl: 0.68, cup: 0.26, closedAngle: 0.18, openAngle: 1.28, delay: 0.00 }
    ];

    whorls.forEach((w, wIdx) => {
      const geo = createSculptedPetalGeometry(w.len, w.wid, w.curl, w.cup, 10, 14);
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
          phase: i * 0.7 + wIdx * 1.3
        });
      }
    });

    // Luminous Stamen Crown — MERGED into just 3 draw calls instead of 48!
    const heartGeo = new THREE.SphereGeometry(0.24, 14, 14);
    const heartMat = new THREE.MeshStandardMaterial({
      color: '#fff0fb',
      emissive: '#ff007f',
      emissiveIntensity: 2.3,
      roughness: 0.2
    });
    this.heartOrb = new THREE.Mesh(heartGeo, heartMat);
    this.heartOrb.position.y = 0.2;
    this.flowerSpinGroup.add(this.heartOrb);

    const filGeos = [];
    const cyanTipGeos = [];
    const pinkTipGeos = [];
    const baseTipGeo = new THREE.SphereGeometry(0.036, 7, 7);

    for (let s = 0; s < 20; s++) {
      const sAngle = (s / 20) * Math.PI * 2;
      const ringR = 0.12 + (s % 2) * 0.09;
      const h = 0.46 + (s % 3) * 0.14;

      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.12, 0),
        new THREE.Vector3(Math.cos(sAngle) * ringR * 0.7, 0.12 + h * 0.55, Math.sin(sAngle) * ringR * 0.7),
        new THREE.Vector3(Math.cos(sAngle) * ringR * 1.5, 0.12 + h, Math.sin(sAngle) * ringR * 1.5)
      ]);
      filGeos.push(new THREE.TubeGeometry(curve, 6, 0.01, 4, false));

      const tipClone = baseTipGeo.clone();
      const endPt = curve.getPoint(1);
      tipClone.translate(endPt.x, endPt.y, endPt.z);
      if (s % 3 === 0) cyanTipGeos.push(tipClone);
      else pinkTipGeos.push(tipClone);
    }

    this.stamenCrownGroup = new THREE.Group();
    this.stamenCrownGroup.add(
      new THREE.Mesh(
        mergeGeometries(filGeos),
        new THREE.MeshStandardMaterial({ color: '#ff9ed8', emissive: '#a855f7', emissiveIntensity: 1.2 })
      ),
      new THREE.Mesh(
        mergeGeometries(cyanTipGeos),
        new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#00f0ff', emissiveIntensity: 2.6 })
      ),
      new THREE.Mesh(
        mergeGeometries(pinkTipGeos),
        new THREE.MeshStandardMaterial({ color: '#fff5fb', emissive: '#ff4da6', emissiveIntensity: 2.5 })
      )
    );
    this.flowerSpinGroup.add(this.stamenCrownGroup);

    // Main Sinuous 3D Stem
    const stemCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.0, 0),
      new THREE.Vector3(0.08, -0.9, 0.06),
      new THREE.Vector3(-0.12, -2.0, -0.05),
      new THREE.Vector3(0.06, -3.4, 0.08),
      new THREE.Vector3(0.0, -4.8, 0.0)
    ]);
    const stemGeo = new THREE.TubeGeometry(stemCurve, 24, 0.075, 8, false);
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
    const leafGeo = createSculptedPetalGeometry(0.95, 0.44, 0.38, 0.18, 6, 10);
    const leafMat = new THREE.MeshStandardMaterial({
      color: '#3b1566',
      emissive: '#c026d3',
      emissiveIntensity: 0.7,
      roughness: 0.22,
      metalness: 0.25,
      side: THREE.DoubleSide
    });

    for (let l = 0; l < 4; l++) {
      const pt = stemCurve.getPoint(0.22 + l * 0.15);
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
    // Pre-merged 6-petal secondary blossom geometry -> 1 Mesh per bud instead of 15!
    // =========================================================================
    this.sprouts = [];
    const baseMiniPetal = createSculptedPetalGeometry(0.46, 0.28, 0.36, 0.22, 6, 9);
    const miniCrownParts = [];
    const m4 = new THREE.Matrix4();
    const rotYMat = new THREE.Matrix4();
    const transMat = new THREE.Matrix4();
    const rotXMat = new THREE.Matrix4();

    for (let mp = 0; mp < 6; mp++) {
      const part = baseMiniPetal.clone();
      rotYMat.makeRotationY((mp / 6) * Math.PI * 2);
      transMat.makeTranslation(0, 0, 0.04);
      rotXMat.makeRotationX(0.88);
      m4.copy(rotYMat).multiply(transMat).multiply(rotXMat);
      part.applyMatrix4(m4);
      miniCrownParts.push(part);
    }
    const mergedMiniBlossomGeo = mergeGeometries(miniCrownParts);
    const miniCoreGeo = new THREE.SphereGeometry(0.075, 8, 8);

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

      const branchGeo = new THREE.TubeGeometry(branchCurve, 18, 0.026, 6, false);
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

      const miniBlossomMesh = new THREE.Mesh(mergedMiniBlossomGeo, this.petalMaterial);
      const miniCore = new THREE.Mesh(miniCoreGeo, b % 2 === 0 ? coreMatCyan : coreMatPink);
      miniCore.position.y = 0.08;
      budGroup.add(miniBlossomMesh, miniCore);

      budGroup.scale.setScalar(0.0001);
      budGroup.visible = false;
      this.flowerSpinGroup.add(budGroup);

      this.sprouts.push({
        branchMesh,
        branchGeo,
        totalIndices,
        budGroup,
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
      emissiveIntensity: 0.52,
      roughness: 0.24,
      metalness: 0.4,
      side: THREE.DoubleSide
    });

    const pocketMat = new THREE.MeshStandardMaterial({
      map: foilTex,
      color: '#2d104f',
      emissive: '#661478',
      emissiveIntensity: 0.56,
      roughness: 0.22,
      metalness: 0.44,
      side: THREE.DoubleSide
    });

    const rimLineMat = new THREE.LineBasicMaterial({
      color: 0xff3b9a,
      transparent: true,
      opacity: 0.9
    });

    const backGeo = new THREE.PlaneGeometry(W, H);
    this.envelopeRoot.add(
      new THREE.Mesh(backGeo, bodyMat),
      new THREE.LineSegments(new THREE.EdgesGeometry(backGeo), rimLineMat)
    );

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

    this.envelopeRoot.add(
      makeTriMesh([[-W / 2, H / 2], [-W / 2, -H / 2], [0, -0.05]], 0.042, pocketMat),
      makeTriMesh([[W / 2, H / 2], [W / 2, -H / 2], [0, -0.05]], 0.045, pocketMat),
      makeTriMesh([[-W / 2, -H / 2], [W / 2, -H / 2], [0, H * 0.12]], 0.052, bodyMat)
    );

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
      emissiveIntensity: 0.62,
      roughness: 0.22,
      metalness: 0.45,
      side: THREE.DoubleSide
    });
    const flapEdge = new THREE.LineSegments(new THREE.EdgesGeometry(flapGeo), rimLineMat);
    flapEdge.position.z = 0.002;
    this.flapPivot.add(new THREE.Mesh(flapGeo, flapMat), flapEdge);

    const sealTex = createSealTexture();
    const sealGeo = new THREE.CylinderGeometry(0.24, 0.26, 0.045, 20);
    sealGeo.rotateX(Math.PI / 2);
    this.sealMat = new THREE.MeshStandardMaterial({
      map: sealTex,
      emissiveMap: sealTex,
      emissive: new THREE.Color('#ff2a85'),
      emissiveIntensity: 1.5,
      roughness: 0.18,
      metalness: 0.2
    });
    this.sealMesh = new THREE.Mesh(sealGeo, this.sealMat);
    this.sealMesh.position.set(0, -H * 0.53, 0.025);
    this.flapPivot.add(this.sealMesh);
  }

  buildSupernovaPool() {
    const count = 110;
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
      this.camera.aspect = this.width / this.height;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(this.width, this.height);
      this.composer.setSize(this.width, this.height);
      this.bloomPass.resolution.set(
        Math.max(1, Math.floor(this.width * 0.25)),
        Math.max(1, Math.floor(this.height * 0.25))
      );
    }, { passive: true });

    window.addEventListener('pointermove', (e) => {
      this.pointer.targetX = (e.clientX / this.width) * 2 - 1;
      this.pointer.targetY = -((e.clientY / this.height) * 2 - 1);
    }, { passive: true });
  }

  animate(now = 0) {
    requestAnimationFrame((t) => this.animate(t));
    // Cap >60Hz monitors (120/144/165Hz) to ~60-72fps without skipping 60Hz VSyncs (16.6ms > 12.5ms)
    if (document.hidden || now - this.lastRenderTime < 12.5) return;
    this.lastRenderTime = now;

    const dt = Math.min(this.clock.getDelta(), 0.05);
    const elapsed = this.clock.getElapsedTime();

    this.pointer.x += (this.pointer.targetX - this.pointer.x) * 0.07;
    this.pointer.y += (this.pointer.targetY - this.pointer.y) * 0.07;

    // 1. Update Galactic Starfield Shader
    this.galaxyMaterial.uniforms.uTime.value = elapsed;
    this.galaxyMaterial.uniforms.uSparkleBoost.value = 1.05 + this.state.bloomProgress * 0.35;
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

      this._dummy.position.set(d.x + Math.sin(elapsed * 0.8 + d.swayPhase) * 0.35, d.y, d.z);
      this._dummy.rotation.set(d.rx, d.ry, d.rz);
      this._dummy.scale.setScalar(d.scale * microScaleBase);
      this._dummy.updateMatrix();
      this.microPetalsMesh.setMatrixAt(i, this._dummy.matrix);
    }
    this.microPetalsMesh.instanceMatrix.needsUpdate = true;

    // 3. Update Main 3D Flower Unfurling
    const bloom = THREE.MathUtils.clamp(this.state.bloomProgress, 0, 1);
    for (let i = 0; i < this.petalPivots.length; i++) {
      const p = this.petalPivots[i];
      const localP = THREE.MathUtils.clamp((bloom - p.delay) / (1.0 - p.delay), 0, 1);
      const inv = 1.0 - localP;
      const eased = 1.0 - inv * inv * Math.sqrt(inv);
      const breath = Math.sin(elapsed * 1.45 + p.phase) * 0.03 * (0.3 + eased * 0.7);
      p.pivot.rotation.x = THREE.MathUtils.lerp(p.closedAngle, p.openAngle, eased) + breath;
    }

    const heartPulse = 1.0 + Math.sin(elapsed * 2.6) * 0.08;
    this.heartOrb.scale.setScalar((0.55 + bloom * 0.55) * heartPulse);

    const sScale = THREE.MathUtils.smoothstep(bloom, 0.25, 0.9);
    this.stamenCrownGroup.visible = sScale > 0.015;
    if (this.stamenCrownGroup.visible) {
      this.stamenCrownGroup.scale.setScalar(sScale);
      this.stamenCrownGroup.rotation.z = Math.sin(elapsed * 1.6) * 0.04;
    }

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

    // 4. Update 3D Sprouting System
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
      }
    }

    this.flowerRoot.scale.setScalar(this.state.flowerScale);
    this.flowerRoot.position.y = -0.15 + this.state.flowerLiftY + Math.sin(elapsed * 1.1) * 0.07;
    this.flowerRoot.position.z = this.state.flowerPushZ;

    this.flowerRoot.rotation.x = 0.36 - bloom * 0.1 + this.pointer.y * 0.16;
    this.flowerRoot.rotation.z = -this.pointer.x * 0.12;
    this.flowerSpinGroup.rotation.y = elapsed * 0.24 + this.state.spinTurns * Math.PI * 2 + this.pointer.x * 0.32;

    // 5. Update 3D Galactic Envelope Zoom-In & Opening
    const envP = THREE.MathUtils.clamp(this.state.envelopeProgress, 0, 1);
    const openP = THREE.MathUtils.clamp(this.state.envelopeOpen, 0, 1);

    if (envP > 0.01) {
      this.envelopeRoot.visible = true;
      const invE = 1.0 - envP;
      const envEase = 1.0 - invE * invE * Math.sqrt(invE);

      this.envelopeRoot.position.x = this.pointer.x * 0.16 * (1.0 - openP * 0.5);
      this.envelopeRoot.position.y = THREE.MathUtils.lerp(-3.4, -0.35 - openP * 0.38, envEase) + Math.sin(elapsed * 1.5) * 0.04;
      this.envelopeRoot.position.z = THREE.MathUtils.lerp(-4.5, 0.95 + openP * 0.25, envEase);

      const spinIn = (1.0 - envEase) * Math.PI * 0.85;
      this.envelopeRoot.rotation.y = spinIn + this.pointer.x * 0.22;
      this.envelopeRoot.rotation.x = THREE.MathUtils.lerp(0.48, -0.06 + openP * 0.1, envEase) - this.pointer.y * 0.14;
      this.envelopeRoot.rotation.z = THREE.MathUtils.lerp(-0.22, 0.0, envEase);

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
    }

    // 6. Update Supernova Burst Particles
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

    // 7. Orbit Dynamic Key Light & Camera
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
