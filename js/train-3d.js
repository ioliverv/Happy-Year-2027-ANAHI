import * as THREE from "three";
import { gsap } from "gsap";

/**
 * Full-Viewport 3D WebGL Midnight Express Train (Three.js)
 * - Renders full-screen (100vw x 100vh) so chimney steam & embers rise freely into the starry sky with ZERO clipping.
 * - Two smooth cinematic GSAP camera modes:
 *     1. "hero"  — dramatic foreground close-up when the train first arrives (and whenever admiring the train)
 *     2. "stage" — gracefully lowers the snowy train along the bottom horizon so station cards float above it
 * - Exposes `getChimneyScreenPos()` so each station card literally emerges out of the rising steam cloud!
 */

const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function initTrain3D(canvasId = "express-3d-canvas") {
  const canvas = document.getElementById(canvasId);
  if (!canvas) return null;

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: true,
      powerPreference: "high-performance",
    });
  } catch (err) {
    console.warn("[train-3d] WebGL no disponible:", err);
    return null;
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();

  const camera = new THREE.PerspectiveCamera(34, window.innerWidth / window.innerHeight, 0.1, 160);

  // Smooth GSAP-controlled camera rig (interpolates cleanly between "hero" and "stage")
  const camRig = {
    x: 2.3,
    y: 2.35,
    z: 15.5,
    lookX: -0.4,
    lookY: 1.4,
    fov: 34,
  };
  let cameraMode = "hero";

  // Subtle interactive 3D pointer parallax
  const pointer = { x: 0, y: 0 };
  const smoothPointer = { x: 0, y: 0 };

  // =========================================================
  // LIGHTING RIG — Moonlight + Warm Brass Rim + Coach Glow
  // =========================================================
  const hemiLight = new THREE.HemisphereLight(0x9ec0f5, 0x16223a, 1.32);
  scene.add(hemiLight);

  const moonKey = new THREE.DirectionalLight(0xdcebff, 2.2);
  moonKey.position.set(10, 14, 12);
  scene.add(moonKey);

  const warmRim = new THREE.DirectionalLight(0xffdfa0, 1.55);
  warmRim.position.set(-14, 8, -10);
  scene.add(warmRim);

  const frontFill = new THREE.DirectionalLight(0x88b4ef, 0.85);
  frontFill.position.set(14, 4, 10);
  scene.add(frontFill);

  const seasonRim = new THREE.DirectionalLight(0xffe0a0, 0.85);
  seasonRim.position.set(-6, 10, 8);
  scene.add(seasonRim);

  // =========================================================
  // SHARED PBR MATERIALS & PROCEDURAL TEXTURES
  // =========================================================
  const matCoachBlue = new THREE.MeshStandardMaterial({
    color: 0x192d52,
    metalness: 0.52,
    roughness: 0.3,
  });

  const matBoilerSteel = new THREE.MeshStandardMaterial({
    color: 0x12203b,
    metalness: 0.72,
    roughness: 0.25,
  });

  const matRoofSlate = new THREE.MeshStandardMaterial({
    color: 0x24385e,
    metalness: 0.45,
    roughness: 0.42,
  });

  const matDarkIron = new THREE.MeshStandardMaterial({
    color: 0x0b1222,
    metalness: 0.75,
    roughness: 0.36,
  });

  const matBrass = new THREE.MeshStandardMaterial({
    color: 0xefd07a,
    metalness: 0.88,
    roughness: 0.22,
    emissive: 0x3b2a0a,
    emissiveIntensity: 0.22,
  });

  const matBrightGold = new THREE.MeshStandardMaterial({
    color: 0xfff0be,
    metalness: 0.9,
    roughness: 0.16,
    emissive: 0x6b4d12,
    emissiveIntensity: 0.28,
  });

  // Rich warm cozy Pullman interior window texture (stays warm golden-amber, not blown-out white)
  function createCozyWindowTexture() {
    const c = document.createElement("canvas");
    c.width = 128;
    c.height = 128;
    const g = c.getContext("2d");
    const grad = g.createRadialGradient(64, 52, 6, 64, 64, 86);
    grad.addColorStop(0, "#fff2c6");
    grad.addColorStop(0.45, "#f5be58");
    grad.addColorStop(0.85, "#c27b26");
    grad.addColorStop(1, "#7c4712");
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
    // Cozy velvet curtain drapes in top corners
    g.fillStyle = "rgba(56, 20, 22, 0.44)";
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(30, 0);
    g.quadraticCurveTo(20, 48, 0, 78);
    g.closePath();
    g.fill();
    g.beginPath();
    g.moveTo(128, 0);
    g.lineTo(98, 0);
    g.quadraticCurveTo(108, 48, 128, 78);
    g.closePath();
    g.fill();
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  // Smooth fade-out alpha texture for volumetric headlight cones
  function createBeamGradientTexture() {
    const c = document.createElement("canvas");
    c.width = 64;
    c.height = 256;
    const g = c.getContext("2d");
    const grad = g.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0.0, "rgba(255, 250, 226, 0.95)");
    grad.addColorStop(0.22, "rgba(255, 232, 166, 0.52)");
    grad.addColorStop(0.58, "rgba(246, 204, 112, 0.16)");
    grad.addColorStop(0.88, "rgba(240, 194, 96, 0.03)");
    grad.addColorStop(1.0, "rgba(240, 194, 96, 0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 256);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  const cozyWinTex = createCozyWindowTexture();
  const beamGradTex = createBeamGradientTexture();

  // Frosted twilight-sapphire glass texture for unlit 2027 wish windows
  function createDarkWindowTexture() {
    const c = document.createElement("canvas");
    c.width = 128;
    c.height = 128;
    const g = c.getContext("2d");
    const grad = g.createLinearGradient(0, 0, 128, 128);
    grad.addColorStop(0, "#243b66");
    grad.addColorStop(0.42, "#132240");
    grad.addColorStop(1, "#0b1428");
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
    // Diagonal moonlight sheen
    g.fillStyle = "rgba(186, 214, 255, 0.16)";
    g.beginPath();
    g.moveTo(10, 0);
    g.lineTo(44, 0);
    g.lineTo(0, 62);
    g.lineTo(0, 30);
    g.closePath();
    g.fill();
    // Subtle dark velvet drapes
    g.fillStyle = "rgba(8, 14, 28, 0.56)";
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(28, 0);
    g.quadraticCurveTo(18, 48, 0, 76);
    g.closePath();
    g.fill();
    g.beginPath();
    g.moveTo(128, 0);
    g.lineTo(100, 0);
    g.quadraticCurveTo(110, 48, 128, 76);
    g.closePath();
    g.fill();
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  const darkWinTex = createDarkWindowTexture();

  const matWindowGlow = new THREE.MeshStandardMaterial({
    map: cozyWinTex,
    emissiveMap: cozyWinTex,
    emissive: 0xffc65c,
    emissiveIntensity: 0.72,
    roughness: 0.25,
    metalness: 0.05,
  });

  // Track the 12 interactive front-facing Pullman wish windows (left-to-right 0..11)
  const wishWindows = [];
  const coachLights = [];
  const hubCoaches = [];
  let wishesMode = false;
  let wishFocusPanX = 0;
  let hubCoachIdx = 0;
  let hubOverview = true;

  const matClerestoryGlow = new THREE.MeshStandardMaterial({
    color: 0xffefc2,
    emissive: 0xffcc68,
    emissiveIntensity: 0.95,
    roughness: 0.25,
  });

  const matLampLens = new THREE.MeshBasicMaterial({ color: 0xfffbe8 });

  const matTailRuby = new THREE.MeshStandardMaterial({
    color: 0xff7b7b,
    emissive: 0xff4949,
    emissiveIntensity: 2.2,
    roughness: 0.2,
  });

  const matCoal = new THREE.MeshStandardMaterial({
    color: 0x0c111d,
    roughness: 0.85,
    metalness: 0.25,
  });

  const matRailSteel = new THREE.MeshStandardMaterial({
    color: 0xe6c878,
    metalness: 0.92,
    roughness: 0.2,
    emissive: 0x2a200a,
    emissiveIntensity: 0.22,
  });

  const matSleeper = new THREE.MeshStandardMaterial({
    color: 0x1c2842,
    roughness: 0.72,
    metalness: 0.22,
  });

  function createPlaqueMaterial(text, widthPx = 256, heightPx = 64, fontSize = 30) {
    const c = document.createElement("canvas");
    c.width = widthPx;
    c.height = heightPx;
    const g = c.getContext("2d");
    g.fillStyle = "#101a30";
    g.fillRect(0, 0, widthPx, heightPx);
    g.strokeStyle = "#efd07a";
    g.lineWidth = 4;
    g.strokeRect(4, 4, widthPx - 8, heightPx - 8);
    g.fillStyle = "#fff1c2";
    g.font = `700 ${fontSize}px Cinzel, Georgia, serif`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(text, widthPx / 2, heightPx / 2 + 2);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return new THREE.MeshStandardMaterial({
      map: tex,
      metalness: 0.55,
      roughness: 0.3,
      emissive: 0x42300e,
      emissiveIntensity: 0.28,
    });
  }

  function createSteamTexture(kind = "cloud") {
    const size = 128;
    const c = document.createElement("canvas");
    c.width = size;
    c.height = size;
    const g = c.getContext("2d");
    const r = size / 2;
    const grad = g.createRadialGradient(r, r, 0, r, r, r);
    // Pure white alpha gradients so SpriteMaterial.color tints each puff cleanly to any month's theme!
    if (kind === "ember") {
      grad.addColorStop(0, "rgba(255, 255, 255, 1)");
      grad.addColorStop(0.35, "rgba(255, 255, 255, 0.88)");
      grad.addColorStop(1, "rgba(255, 255, 255, 0)");
    } else if (kind === "goldCloud") {
      grad.addColorStop(0, "rgba(255, 255, 255, 0.9)");
      grad.addColorStop(0.36, "rgba(255, 255, 255, 0.54)");
      grad.addColorStop(0.72, "rgba(255, 255, 255, 0.18)");
      grad.addColorStop(1, "rgba(255, 255, 255, 0)");
    } else {
      grad.addColorStop(0, "rgba(255, 255, 255, 0.78)");
      grad.addColorStop(0.42, "rgba(255, 255, 255, 0.42)");
      grad.addColorStop(0.75, "rgba(255, 255, 255, 0.12)");
      grad.addColorStop(1, "rgba(255, 255, 255, 0)");
    }
    g.fillStyle = grad;
    g.fillRect(0, 0, size, size);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  const steamTex = createSteamTexture("cloud");
  const goldSteamTex = createSteamTexture("goldCloud");
  const emberTex = createSteamTexture("ember");

  // =========================================================
  // 3D MOONLIT SNOWY TERRAIN, EMBANKMENT, RAILS & WINTER PINES
  // =========================================================
  const trackGroup = new THREE.Group();
  scene.add(trackGroup);

  function createSnowFadeTexture() {
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 512;
    const g = c.getContext("2d");
    const grad = g.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0.0, "rgba(182, 208, 240, 0)");
    grad.addColorStop(0.14, "rgba(198, 220, 248, 0.72)");
    grad.addColorStop(0.27, "rgba(226, 238, 254, 0.98)");
    grad.addColorStop(0.55, "rgba(218, 232, 250, 1)");
    grad.addColorStop(1.0, "rgba(176, 200, 232, 1)");
    g.fillStyle = grad;
    g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 850; i++) {
      const sx = Math.random() * 512;
      const sy = 80 + Math.random() * 430;
      g.fillStyle = `rgba(255, 255, 255, ${(Math.random() * 0.34).toFixed(2)})`;
      g.fillRect(sx, sy, 2, 2);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  const snowTex = createSnowFadeTexture();
  const matSnow = new THREE.MeshStandardMaterial({
    map: snowTex,
    color: 0xdce9fa,
    roughness: 0.78,
    metalness: 0.06,
    transparent: true,
    opacity: 0.98,
  });

  // Deep continuous moonlit snow plane (world Z from -20 far horizon to +52 behind camera — zero gaps!)
  const snowGeo = new THREE.PlaneGeometry(150, 72, 92, 40);
  snowGeo.rotateX(-Math.PI / 2);
  const posAttr = snowGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    const wz = z + 16; // world Z when snowGround is positioned at z = +16
    const distFromTrack = Math.max(0, Math.abs(wz) - 1.05);
    const bankCurve = Math.min(1, distFromTrack / 2.2);
    const drift =
      (Math.sin(x * 0.2 + wz * 0.35) * 0.24 + Math.cos(x * 0.11 - wz * 0.25) * 0.18) *
      bankCurve;
    const backHill = wz < -1.8 ? Math.min(1.85, (-wz - 1.8) * 0.19) : 0;
    const frontDrop = wz > 1.8 ? -Math.min(0.7, (wz - 1.8) * 0.02) : 0;
    posAttr.setY(i, -0.2 + drift + backHill + frontDrop);
  }
  snowGeo.computeVertexNormals();

  const snowGround = new THREE.Mesh(snowGeo, matSnow);
  snowGround.position.set(-5, -0.02, 16);
  trackGroup.add(snowGround);

  const matBallast = new THREE.MeshStandardMaterial({
    color: 0x263858,
    roughness: 0.92,
    metalness: 0.08,
  });
  const railbed = new THREE.Mesh(new THREE.BoxGeometry(140, 0.24, 2.15), matBallast);
  railbed.position.set(-9, -0.22, 0);
  trackGroup.add(railbed);

  const matSnowRidge = new THREE.MeshStandardMaterial({
    color: 0xd4e4f7,
    roughness: 0.82,
    metalness: 0.05,
  });
  const ridgeGeo = new THREE.CylinderGeometry(0.18, 0.42, 140, 12);
  ridgeGeo.rotateZ(Math.PI / 2);
  const frontSnowRidge = new THREE.Mesh(ridgeGeo, matSnowRidge);
  frontSnowRidge.scale.set(1, 0.52, 1.35);
  frontSnowRidge.position.set(-9, -0.2, 1.18);
  trackGroup.add(frontSnowRidge);

  const backSnowRidge = new THREE.Mesh(ridgeGeo, matSnowRidge);
  backSnowRidge.scale.set(1, 0.65, 1.5);
  backSnowRidge.position.set(-9, -0.18, -1.24);
  trackGroup.add(backSnowRidge);

  const railGeo = new THREE.BoxGeometry(140, 0.09, 0.09);
  const frontRail = new THREE.Mesh(railGeo, matRailSteel);
  frontRail.position.set(-9, -0.045, 0.62);
  trackGroup.add(frontRail);

  const backRail = new THREE.Mesh(railGeo, matRailSteel);
  backRail.position.set(-9, -0.045, -0.62);
  trackGroup.add(backRail);

  // Each batch spans the whole moving landscape. Individual trees and
  // sleepers wrap around the track, so a fixed bounding sphere would go stale.
  function movingInstances(geometry, material, count, parent = trackGroup) {
    const mesh = new THREE.InstancedMesh(geometry, material, count);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    parent.add(mesh);
    return mesh;
  }

  const sleeperSpacing = 0.72;
  const sleeperCount = 112;
  const sleeperSpan = sleeperCount * sleeperSpacing;
  const sleeperGeo = new THREE.BoxGeometry(0.18, 0.08, 1.72);
  const sleepers = movingInstances(sleeperGeo, matSleeper, sleeperCount);
  const sleeperMatrix = new THREE.Matrix4();
  for (let i = 0; i < sleeperCount; i++) {
    sleepers.setMatrixAt(i, sleeperMatrix.makeTranslation(-9 - sleeperSpan / 2 + i * sleeperSpacing, -0.11, 0));
  }

  // Scrolling 3D Snow-Dusted Alpine Pine Forest & Glowing Vintage Lantern Posts
  const sceneryProps = [];
  const sceneryCenter = -4;
  const scenerySpan = 96;
  const matPineDark = new THREE.MeshStandardMaterial({
    color: 0x10223b,
    roughness: 0.88,
    metalness: 0.05,
  });
  const matPineFar = new THREE.MeshStandardMaterial({
    color: 0x152b4a,
    roughness: 0.92,
    metalness: 0.04,
  });
  const matPineSnow = new THREE.MeshStandardMaterial({
    color: 0xd4e5f8,
    roughness: 0.8,
    metalness: 0.06,
  });
  const matPineSnowFar = new THREE.MeshStandardMaterial({
    color: 0xb7d0ea,
    roughness: 0.86,
    metalness: 0.04,
  });
  const matLampBulb = new THREE.MeshBasicMaterial({ color: 0xffe8a3 });

  // Shared geometries so a dense, lush alpine forest stays silky-smooth at 60fps
  const pineTrunkGeo = new THREE.CylinderGeometry(0.06, 0.095, 0.5, 6);
  const pineTiers = [
    { fol: new THREE.ConeGeometry(0.68, 1.0, 7), snow: new THREE.ConeGeometry(0.52, 0.48, 7), y: 0.78, sy: 1.05 },
    { fol: new THREE.ConeGeometry(0.52, 0.86, 7), snow: new THREE.ConeGeometry(0.4, 0.42, 7), y: 1.38, sy: 1.61 },
    { fol: new THREE.ConeGeometry(0.36, 0.76, 7), snow: new THREE.ConeGeometry(0.27, 0.37, 7), y: 1.92, sy: 2.13 },
  ];

  function createForest(count, far) {
    const parts = [{ mesh: movingInstances(pineTrunkGeo, matDarkIron, count), y: 0.25 }];
    for (const tier of pineTiers) {
      parts.push(
        { mesh: movingInstances(tier.fol, far ? matPineFar : matPineDark, count), y: tier.y },
        { mesh: movingInstances(tier.snow, far ? matPineSnowFar : matPineSnow, count), y: tier.sy }
      );
    }
    const tree = new THREE.Object3D();
    const positions = new Float64Array(count);
    const speeds = new Float64Array(count);
    for (let i = 0; i < count; i++) {
      const x = sceneryCenter - scenerySpan / 2 + (i / count) * scenerySpan + (Math.random() - 0.5) * (far ? 1.25 : 1.1);
      const z = far ? -7.2 - Math.random() * 6.4 : -2.35 - Math.random() * 4.6;
      const scale = far ? 1.24 + Math.random() * 0.85 : 0.78 + Math.random() * 0.72;
      const ground = Math.min(1.85, Math.max(0, (-z - 1.8) * 0.19)) - 0.16;
      positions[i] = x;
      speeds[i] = far ? 0.38 : z < -4.5 ? 0.58 : 0.78;
      tree.scale.set(scale * (0.92 + Math.random() * 0.16), scale * (0.94 + Math.random() * 0.2), scale * (0.92 + Math.random() * 0.16));
      tree.rotation.y = Math.random() * Math.PI * 2;
      for (const part of parts) {
        tree.position.set(x, ground + part.y * tree.scale.y, z);
        tree.updateMatrix();
        part.mesh.setMatrixAt(i, tree.matrix);
      }
    }
    return { parts, positions, speeds };
  }

  function buildVintageLampPost() {
    const post = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.048, 2.35, 8), matDarkIron);
    pole.position.y = 1.18;
    post.add(pole);

    const head = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.09, 0.24, 6), matBrass);
    head.position.y = 2.4;
    post.add(head);

    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 8), matLampBulb);
    bulb.position.y = 2.38;
    post.add(bulb);

    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: goldSteamTex,
        color: 0xffe49c,
        transparent: true,
        opacity: 0.42,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    halo.position.y = 2.38;
    halo.scale.set(1.15, 1.15, 1);
    post.add(halo);

    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.14, 6), matDarkIron);
    cap.position.y = 2.58;
    post.add(cap);

    return post;
  }

  const forests = [createForest(58, true), createForest(54, false)];

  // Layer 3: Glowing Vintage Wayside Railway Lanterns along the snowy embankment
  const lampCount = 10;
  for (let i = 0; i < lampCount; i++) {
    const lamp = buildVintageLampPost();
    lamp.position.set(sceneryCenter - scenerySpan / 2 + i * (scenerySpan / lampCount) + 2.4, -0.14, -1.82);
    trackGroup.add(lamp);
    sceneryProps.push({ obj: lamp, parallax: 0.96 });
  }

  // =========================================================
  // REAL 3D SPOKED TRAIN WHEEL PAIR
  // =========================================================
  const wheelSets = new Map();

  function buildWheelAxle(parent, x, radius, isDriving = false) {
    // Axles with the same radius turn at the same speed. Build one template
    // per size, then draw copies of its parts at all the axle positions.
    const existing = wheelSets.get(radius);
    if (existing) {
      existing.positions.push(x);
      return;
    }
    const axleGroup = new THREE.Group();
    wheelSets.set(radius, { parent, positions: [x], axleGroup, angle: 0 });

    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.055, 1.24, 10),
      matDarkIron
    );
    shaft.rotation.x = Math.PI / 2;
    axleGroup.add(shaft);

    const spokeCount = isDriving ? 8 : 6;
    const rimGeo = new THREE.TorusGeometry(radius - 0.045, 0.055, 10, 24);
    const flangeGeo = new THREE.CylinderGeometry(radius - 0.08, radius - 0.08, 0.04, 20);
    const hubGeo = new THREE.CylinderGeometry(radius * 0.25, radius * 0.25, 0.11, 14);
    const spokeGeo = new THREE.BoxGeometry(radius * 1.82, 0.036, 0.04);
    [0.62, -0.62].forEach((zPos) => {
      const wheel = new THREE.Group();
      wheel.position.z = zPos;

      const rim = new THREE.Mesh(rimGeo, matBrass);
      wheel.add(rim);

      const flange = new THREE.Mesh(flangeGeo, matDarkIron);
      flange.rotation.x = Math.PI / 2;
      flange.position.z = zPos > 0 ? -0.03 : 0.03;
      wheel.add(flange);

      const hub = new THREE.Mesh(hubGeo, matBrightGold);
      hub.rotation.x = Math.PI / 2;
      wheel.add(hub);

      for (let i = 0; i < spokeCount / 2; i++) {
        const sp = new THREE.Mesh(spokeGeo, matBrass);
        sp.rotation.z = (Math.PI * i) / (spokeCount / 2);
        wheel.add(sp);
      }

      axleGroup.add(wheel);
    });
  }

  const wheelRotation = new THREE.Matrix4();
  const wheelMatrix = new THREE.Matrix4();
  function turnWheels(distance) {
    for (const [radius, set] of wheelSets) {
      set.angle -= distance / radius;
      wheelRotation.makeRotationZ(set.angle);
      for (const { mesh, offsets } of set.batches) {
        let index = 0;
        for (const offset of offsets) {
          wheelMatrix.multiplyMatrices(wheelRotation, offset);
          const localX = wheelMatrix.elements[12];
          wheelMatrix.elements[13] += radius;
          for (const x of set.positions) {
            wheelMatrix.elements[12] = x + localX;
            mesh.setMatrixAt(index++, wheelMatrix);
          }
        }
        mesh.instanceMatrix.needsUpdate = true;
      }
    }
  }

  // =========================================================
  // BUILD THE COMPLETE 3D MIDNIGHT EXPRESS TRAIN
  // =========================================================
  const trainRoot = new THREE.Group();
  scene.add(trainRoot);

  const trainBody = new THREE.Group();
  trainRoot.add(trainBody);

  // 1. GRAND STEAM LOCOMOTIVE
  const loco = new THREE.Group();
  trainBody.add(loco);

  const locoChassis = new THREE.Mesh(new THREE.BoxGeometry(4.45, 0.26, 1.38), matDarkIron);
  locoChassis.position.set(4.15, 0.72, 0);
  loco.add(locoChassis);

  const locoTrim = new THREE.Mesh(new THREE.BoxGeometry(4.5, 0.07, 1.46), matBrass);
  locoTrim.position.set(4.15, 0.86, 0);
  loco.add(locoTrim);

  const cabBody = new THREE.Mesh(new THREE.BoxGeometry(1.42, 1.62, 1.5), matCoachBlue);
  cabBody.position.set(2.58, 1.66, 0);
  loco.add(cabBody);

  const cabRoof = new THREE.Mesh(
    new THREE.CylinderGeometry(0.84, 0.84, 1.72, 20, 1, false, 0, Math.PI),
    matRoofSlate
  );
  cabRoof.rotation.z = Math.PI / 2;
  cabRoof.scale.set(0.32, 1, 1);
  cabRoof.position.set(2.58, 2.47, 0);
  loco.add(cabRoof);

  const cabRoofRim = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.06, 1.62), matBrass);
  cabRoofRim.position.set(2.58, 2.48, 0);
  loco.add(cabRoofRim);

  // Engraved brass cab plaque "A & O" + boiler running-board memory plaque
  [0.76, -0.76].forEach((zSide) => {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.62, 0.06), matBrass);
    frame.position.set(2.6, 1.88, zSide);
    loco.add(frame);

    const glass = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.52, 0.07), matWindowGlow);
    glass.position.set(2.6, 1.88, zSide + (zSide > 0 ? 0.01 : -0.01));
    loco.add(glass);

    const plaque = new THREE.Mesh(
      new THREE.PlaneGeometry(0.88, 0.25),
      createPlaqueMaterial("A & O", 256, 72, 34)
    );
    plaque.position.set(2.6, 1.24, zSide + (zSide > 0 ? 0.01 : -0.01));
    if (zSide < 0) plaque.rotation.y = Math.PI;
    loco.add(plaque);
  });

  // Mounted cast-brass nameplate along locomotive running board ("NUESTRA HISTORIA")
  [0.64, -0.64].forEach((zSide) => {
    const mount = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.23, 0.05), matBrass);
    mount.position.set(4.68, 1.01, zSide);
    loco.add(mount);

    const boilerPlaque = new THREE.Mesh(
      new THREE.PlaneGeometry(1.5, 0.19),
      createPlaqueMaterial("CARTA 2027", 448, 58, 28)
    );
    boilerPlaque.position.set(4.68, 1.01, zSide + (zSide > 0 ? 0.028 : -0.028));
    if (zSide < 0) boilerPlaque.rotation.y = Math.PI;
    loco.add(boilerPlaque);
  });

  const boiler = new THREE.Mesh(
    new THREE.CylinderGeometry(0.62, 0.62, 2.86, 28),
    matBoilerSteel
  );
  boiler.rotation.z = Math.PI / 2;
  boiler.position.set(4.68, 1.56, 0);
  loco.add(boiler);

  const smokeboxCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.61, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.5),
    matDarkIron
  );
  smokeboxCap.rotation.z = -Math.PI / 2;
  smokeboxCap.scale.set(1, 0.34, 1);
  smokeboxCap.position.set(6.1, 1.56, 0);
  loco.add(smokeboxCap);

  const smokeboxBoss = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.18, 0.14, 16),
    matBrass
  );
  smokeboxBoss.rotation.z = Math.PI / 2;
  smokeboxBoss.position.set(6.28, 1.56, 0);
  loco.add(smokeboxBoss);

  [3.62, 4.34, 5.06, 5.74].forEach((bx) => {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.635, 0.032, 10, 28), matBrass);
    ring.rotation.y = Math.PI / 2;
    ring.position.set(bx, 1.56, 0);
    loco.add(ring);
  });

  [0.64, -0.64].forEach((zSide) => {
    const rail = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022, 0.022, 2.7, 8),
      matBrightGold
    );
    rail.rotation.z = Math.PI / 2;
    rail.position.set(4.65, 1.78, zSide);
    loco.add(rail);
  });

  const steamDome = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.32, 0.42, 20),
    matBoilerSteel
  );
  steamDome.position.set(4.02, 2.26, 0);
  loco.add(steamDome);

  const steamCap = new THREE.Mesh(new THREE.SphereGeometry(0.28, 18, 12), matBrass);
  steamCap.position.set(4.02, 2.45, 0);
  loco.add(steamCap);

  const brassBell = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.19, 0.24, 16),
    matBrightGold
  );
  brassBell.position.set(4.78, 2.3, 0);
  loco.add(brassBell);

  const chimneyBase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.17, 0.23, 0.78, 18),
    matDarkIron
  );
  chimneyBase.position.set(5.62, 2.48, 0);
  loco.add(chimneyBase);

  const chimneyCrown = new THREE.Mesh(
    new THREE.CylinderGeometry(0.29, 0.18, 0.2, 20),
    matBrass
  );
  chimneyCrown.position.set(5.62, 2.86, 0);
  loco.add(chimneyCrown);

  const lampHousing = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.2, 0.32, 18),
    matBrass
  );
  lampHousing.rotation.z = Math.PI / 2;
  lampHousing.position.set(6.14, 2.18, 0);
  loco.add(lampHousing);

  const lampLens = new THREE.Mesh(new THREE.CircleGeometry(0.16, 18), matLampLens);
  lampLens.rotation.y = Math.PI / 2;
  lampLens.position.set(6.31, 2.18, 0);
  loco.add(lampLens);

  const beamMatOuter = new THREE.MeshBasicMaterial({
    map: beamGradTex,
    color: 0xffe49e,
    transparent: true,
    opacity: 0.42,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const beamOuter = new THREE.Mesh(
    new THREE.ConeGeometry(1.85, 8.2, 24, 1, true),
    beamMatOuter
  );
  beamOuter.rotation.z = Math.PI / 2;
  beamOuter.position.set(6.3 + 4.1, 1.98, 0);
  loco.add(beamOuter);

  const beamMatInner = new THREE.MeshBasicMaterial({
    map: beamGradTex,
    color: 0xfff8de,
    transparent: true,
    opacity: 0.56,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const beamInner = new THREE.Mesh(
    new THREE.ConeGeometry(0.85, 5.8, 20, 1, true),
    beamMatInner
  );
  beamInner.rotation.z = Math.PI / 2;
  beamInner.position.set(6.3 + 2.9, 2.04, 0);
  loco.add(beamInner);

  const headLight = new THREE.PointLight(0xffe69c, 9.5, 13, 1.45);
  headLight.position.set(7.6, 1.55, 0.45);
  loco.add(headLight);

  [0.74, -0.74].forEach((zSide) => {
    const cyl = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.24, 0.78, 16),
      matBoilerSteel
    );
    cyl.rotation.z = Math.PI / 2;
    cyl.position.set(5.48, 0.56, zSide);
    loco.add(cyl);

    const cap = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.025, 8, 18), matBrass);
    cap.rotation.y = Math.PI / 2;
    cap.position.set(5.87, 0.56, zSide);
    loco.add(cap);
  });

  const frontBeam = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.3, 1.56), matDarkIron);
  frontBeam.position.set(6.28, 0.68, 0);
  loco.add(frontBeam);

  const catcherShape = new THREE.Shape();
  catcherShape.moveTo(0, 0);
  catcherShape.lineTo(0.88, 0);
  catcherShape.lineTo(0, 0.58);
  catcherShape.closePath();
  const catcherGeo = new THREE.ExtrudeGeometry(catcherShape, {
    depth: 1.36,
    bevelEnabled: true,
    bevelSize: 0.02,
    bevelThickness: 0.02,
    bevelSegments: 2,
  });
  catcherGeo.translate(0, 0, -0.68);
  const cowcatcher = new THREE.Mesh(catcherGeo, matDarkIron);
  cowcatcher.position.set(6.18, 0.12, 0);
  loco.add(cowcatcher);

  for (let i = -2; i <= 2; i++) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.032, 0.035), matBrass);
    bar.position.set(6.6, 0.41, i * 0.26);
    bar.rotation.z = -0.58;
    loco.add(bar);
  }

  buildWheelAxle(trainRoot, 2.52, 0.44, true);
  buildWheelAxle(trainRoot, 3.52, 0.44, true);
  buildWheelAxle(trainRoot, 4.52, 0.44, true);
  buildWheelAxle(trainRoot, 5.42, 0.28, false);
  buildWheelAxle(trainRoot, 6.02, 0.28, false);

  const sideRods = [];
  [0.72, -0.72].forEach((zSide) => {
    const rod = new THREE.Mesh(new THREE.BoxGeometry(2.26, 0.075, 0.045), matBrightGold);
    rod.position.set(3.52, 0.44, zSide);
    trainRoot.add(rod);
    sideRods.push({ mesh: rod, baseX: 3.52, baseY: 0.44 });
  });

  // 2. COAL TENDER CAR
  const tender = new THREE.Group();
  trainBody.add(tender);

  const couplerTL = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.12, 0.28), matBrass);
  couplerTL.position.set(1.82, 0.62, 0);
  tender.add(couplerTL);

  const tenderBody = new THREE.Mesh(new THREE.BoxGeometry(2.02, 1.05, 1.44), matCoachBlue);
  tenderBody.position.set(0.64, 1.16, 0);
  tender.add(tenderBody);

  const tenderRim = new THREE.Mesh(new THREE.BoxGeometry(2.12, 0.1, 1.54), matBrass);
  tenderRim.position.set(0.64, 1.7, 0);
  tender.add(tenderRim);

  const tenderStripe = new THREE.Mesh(new THREE.BoxGeometry(2.06, 0.07, 1.48), matBrass);
  tenderStripe.position.set(0.64, 0.88, 0);
  tender.add(tenderStripe);

  [
    [0.18, 1.82, 0, 0.48, 0.28, 0.56],
    [0.64, 1.9, 0.04, 0.56, 0.34, 0.58],
    [1.12, 1.83, -0.04, 0.46, 0.26, 0.54],
  ].forEach(([cx, cy, cz, sx, sy, sz]) => {
    const mound = new THREE.Mesh(new THREE.DodecahedronGeometry(0.85, 1), matCoal);
    mound.scale.set(sx, sy, sz);
    mound.position.set(cx, cy, cz);
    tender.add(mound);
  });

  [0.73, -0.73].forEach((zSide) => {
    const plaque = new THREE.Mesh(
      new THREE.PlaneGeometry(1.1, 0.32),
      createPlaqueMaterial("2027", 256, 74, 42)
    );
    plaque.position.set(0.64, 1.32, zSide);
    if (zSide < 0) plaque.rotation.y = Math.PI;
    tender.add(plaque);

    const subPlaque = new THREE.Mesh(
      new THREE.PlaneGeometry(1.48, 0.2),
      createPlaqueMaterial("UNA CANCIÓN", 384, 54, 26)
    );
    subPlaque.position.set(0.64, 1.02, zSide);
    if (zSide < 0) subPlaque.rotation.y = Math.PI;
    tender.add(subPlaque);
  });

  const tenderChassis = new THREE.Mesh(new THREE.BoxGeometry(2.06, 0.18, 1.38), matDarkIron);
  tenderChassis.position.set(0.64, 0.6, 0);
  tender.add(tenderChassis);

  buildWheelAxle(trainRoot, 0.04, 0.29, false);
  buildWheelAxle(trainRoot, 0.56, 0.29, false);
  buildWheelAxle(trainRoot, 1.22, 0.29, false);

  // 3. LUXURY PULLMAN COACHES (5 Coupled Chapter Coaches; front 2 hold 6+6 = 12 interactive wish windows)
  function buildPullmanCoach(
    centerX,
    {
      hasBalcony = false,
      plaqueText = "",
      roofBannerText = "",
      sideTags = [],
      winCount = 5,
      coachIndex = 0,
      isWishCoach = false,
      addLight = true,
      hubIndex = -1,
    } = {}
  ) {
    const coach = new THREE.Group();
    trainBody.add(coach);

    const bodyLen = hasBalcony ? 3.84 : 4.25;
    const bodyOffset = hasBalcony ? centerX + 0.35 : centerX;

    const hull = new THREE.Mesh(new THREE.BoxGeometry(bodyLen, 1.48, 1.52), matCoachBlue);
    hull.position.set(bodyOffset, 1.42, 0);
    coach.add(hull);

    const roofLower = new THREE.Mesh(
      new THREE.CylinderGeometry(0.84, 0.84, bodyLen + 0.16, 20, 1, false, 0, Math.PI),
      matRoofSlate
    );
    roofLower.rotation.z = Math.PI / 2;
    roofLower.scale.set(0.28, 1, 1);
    roofLower.position.set(bodyOffset, 2.16, 0);
    coach.add(roofLower);

    const clerestoryLen = bodyLen - 0.55;
    const clerestory = new THREE.Mesh(
      new THREE.BoxGeometry(clerestoryLen, 0.2, 0.96),
      matRoofSlate
    );
    clerestory.position.set(bodyOffset, 2.42, 0);
    coach.add(clerestory);

    const clerestoryTop = new THREE.Mesh(
      new THREE.BoxGeometry(clerestoryLen + 0.08, 0.05, 1.04),
      matBrass
    );
    clerestoryTop.position.set(bodyOffset, 2.53, 0);
    coach.add(clerestoryTop);

    const ventCount = hasBalcony ? 5 : 6;
    for (let i = 0; i < ventCount; i++) {
      const vx = bodyOffset - clerestoryLen / 2 + 0.38 + i * ((clerestoryLen - 0.76) / (ventCount - 1));
      [0.49, -0.49].forEach((zSide) => {
        const vent = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.08, 0.03), matClerestoryGlow);
        vent.position.set(vx, 2.42, zSide);
        coach.add(vent);
      });
    }

    const eave = new THREE.Mesh(new THREE.BoxGeometry(bodyLen + 0.18, 0.06, 1.62), matBrass);
    eave.position.set(bodyOffset, 2.16, 0);
    coach.add(eave);

    const waist = new THREE.Mesh(new THREE.BoxGeometry(bodyLen + 0.04, 0.065, 1.56), matBrass);
    waist.position.set(bodyOffset, 1.14, 0);
    coach.add(waist);

    const skirt = new THREE.Mesh(new THREE.BoxGeometry(bodyLen + 0.04, 0.05, 1.55), matBrass);
    skirt.position.set(bodyOffset, 0.72, 0);
    coach.add(skirt);

    const winSpan = bodyLen - (hasBalcony ? 0.44 : 0.54);
    const winW = winCount === 4 ? (hasBalcony ? 0.58 : 0.64) : (winCount >= 6 ? 0.48 : 0.56);
    const winH = 0.58;
    for (let i = 0; i < winCount; i++) {
      const wx = bodyOffset - winSpan / 2 + winW / 2 + i * ((winSpan - winW) / (winCount - 1));
      [0.77, -0.77].forEach((zSide) => {
        const isFront = zSide > 0;
        const winFrameMat = isFront && isWishCoach ? matBrass.clone() : matBrass;
        const frame = new THREE.Mesh(new THREE.BoxGeometry(winW + 0.08, winH + 0.08, 0.04), winFrameMat);
        frame.position.set(wx, 1.62, zSide);
        coach.add(frame);

        const glassMat = isFront && isWishCoach ? matWindowGlow.clone() : matWindowGlow;
        const glass = new THREE.Mesh(new THREE.BoxGeometry(winW, winH, 0.05), glassMat);
        glass.position.set(wx, 1.62, zSide + (isFront ? 0.008 : -0.008));
        coach.add(glass);

        const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.028, winH, 0.06), matDarkIron);
        mullion.position.set(wx, 1.62, zSide + (isFront ? 0.014 : -0.014));
        coach.add(mullion);

        if (isFront && isWishCoach) {
          wishWindows.push({
            coachIndex,
            glass,
            glassMat,
            frameMat: winFrameMat,
            winW,
            winH,
            isLit: false,
            isHovered: false,
            worldX: wx,
          });
        }
      });
    }

    if (addLight) {
      const coachGlow = new THREE.PointLight(0xffcf72, 3.8, 8.2, 1.6);
      coachGlow.position.set(bodyOffset, 1.25, 1.5);
      coach.add(coachGlow);
      coachLights.push({ light: coachGlow, coachIndex, baseIntensity: 3.8 });
    }

    if (hubIndex >= 0) {
      hubCoaches.push({
        hubIndex,
        centerX: bodyOffset,
        bodyLen,
        anchor: hull,
      });
    }

    if (plaqueText) {
      [0.775, -0.775].forEach((zSide) => {
        const plaque = new THREE.Mesh(
          new THREE.PlaneGeometry(1.88, 0.26),
          createPlaqueMaterial(plaqueText, 448, 60, 26)
        );
        plaque.position.set(bodyOffset, 0.92, zSide);
        if (zSide < 0) plaque.rotation.y = Math.PI;
        coach.add(plaque);
      });
    }

    // Subtle upper brass route board along the roof fascia (like classic Orient Express coaches!)
    if (roofBannerText) {
      [0.775, -0.775].forEach((zSide) => {
        const banner = new THREE.Mesh(
          new THREE.PlaneGeometry(2.1, 0.17),
          createPlaqueMaterial(roofBannerText, 512, 44, 22)
        );
        banner.position.set(bodyOffset, 2.04, zSide);
        if (zSide < 0) banner.rotation.y = Math.PI;
        coach.add(banner);
      });
    }

    // Optional small flanking memory tags on the lower coach skirt
    if (sideTags.length === 2) {
      const offset = bodyLen * 0.34;
      [0.775, -0.775].forEach((zSide) => {
        sideTags.forEach((tagText, idx) => {
          const tagMesh = new THREE.Mesh(
            new THREE.PlaneGeometry(0.86, 0.19),
            createPlaqueMaterial(tagText, 256, 56, 22)
          );
          tagMesh.position.set(bodyOffset + (idx === 0 ? -offset : offset), 0.92, zSide);
          if (zSide < 0) tagMesh.rotation.y = Math.PI;
          coach.add(tagMesh);
        });
      });
    }

    const chassis = new THREE.Mesh(
      new THREE.BoxGeometry(bodyLen + (hasBalcony ? 0.65 : 0), 0.18, 1.38),
      matDarkIron
    );
    chassis.position.set(centerX, 0.6, 0);
    coach.add(chassis);

    const underBox = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.24, 1.08), matDarkIron);
    underBox.position.set(centerX, 0.42, 0);
    coach.add(underBox);

    if (hasBalcony) {
      const balX = centerX - 1.76;
      const deck = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.14, 1.52), matDarkIron);
      deck.position.set(balX, 0.72, 0);
      coach.add(deck);

      const canopy = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.08, 1.56), matRoofSlate);
      canopy.position.set(balX, 2.16, 0);
      coach.add(canopy);

      const canopyTrim = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.04, 1.6), matBrass);
      canopyTrim.position.set(balX, 2.12, 0);
      coach.add(canopyTrim);

      const postGeo = new THREE.CylinderGeometry(0.025, 0.025, 1.38, 8);
      [0.7, -0.7].forEach((zSide) => {
        const post = new THREE.Mesh(postGeo, matBrass);
        post.position.set(balX - 0.34, 1.44, zSide);
        coach.add(post);

        const sideRail = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.04, 0.04), matBrass);
        sideRail.position.set(balX, 1.24, zSide);
        coach.add(sideRail);
      });

      const backRail = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.045, 1.46), matBrass);
      backRail.position.set(balX - 0.34, 1.24, 0);
      coach.add(backRail);

      const tailBulb = new THREE.Mesh(new THREE.SphereGeometry(0.095, 14, 12), matTailRuby);
      tailBulb.position.set(balX - 0.38, 1.24, 0);
      coach.add(tailBulb);

      const tailLight = new THREE.PointLight(0xff5b5b, 3.2, 4.5, 1.8);
      tailLight.position.set(balX - 0.55, 1.26, 0);
      coach.add(tailLight);
    }

    buildWheelAxle(trainRoot, centerX - 1.32, 0.28, false);
    buildWheelAxle(trainRoot, centerX - 0.72, 0.28, false);
    buildWheelAxle(trainRoot, centerX + 0.72, 0.28, false);
    buildWheelAxle(trainRoot, centerX + 1.32, 0.28, false);
  }

  // Compact Classic 3 Pullman Coaches + Coal Tender (Canción) + Conductor Locomotive (Carta)
  // Together the 3 coaches carry 4 + 4 + 4 = 12 spacious real 3D wish windows!

  // Coach 3 (Front, right behind coal tender): PROMESAS 2027 (windows 9..12)
  buildPullmanCoach(-2.85, {
    hasBalcony: false,
    plaqueText: "PROMESAS 2027",
    roofBannerText: "VAGÓN 3 · 12 DESEOS",
    winCount: 4,
    coachIndex: 2,
    isWishCoach: true,
    addLight: true,
    hubIndex: 2,
  });

  const bellows1 = new THREE.Mesh(new THREE.BoxGeometry(0.36, 1.34, 1.18), matDarkIron);
  bellows1.position.set(-0.56, 1.4, 0);
  trainBody.add(bellows1);

  const bellows2 = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.34, 1.18), matDarkIron);
  bellows2.position.set(-5.22, 1.4, 0);
  trainBody.add(bellows2);

  // Coach 2 (Middle): LO CUMPLIDO (windows 5..8)
  buildPullmanCoach(-7.6, {
    hasBalcony: false,
    plaqueText: "LO CUMPLIDO",
    roofBannerText: "VAGÓN 2 · DESEOS 2026",
    winCount: 4,
    coachIndex: 1,
    isWishCoach: true,
    addLight: true,
    hubIndex: 1,
  });

  const bellows3 = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.34, 1.18), matDarkIron);
  bellows3.position.set(-9.97, 1.4, 0);
  trainBody.add(bellows3);

  // Coach 1 (Rear observation balcony + glowing ruby lantern): RECUERDOS 2026 (windows 1..4)
  buildPullmanCoach(-12.45, {
    hasBalcony: true,
    plaqueText: "RECUERDOS 2026",
    roofBannerText: "VAGÓN 1 · NUESTRO AÑO",
    winCount: 4,
    coachIndex: 0,
    isWishCoach: true,
    addLight: false,
    hubIndex: 0,
  });

  // Hub 3: Coal Tender ("Una canción") + Hub 4: Conductor's Locomotive ("Carta 2027")
  hubCoaches.push({
    hubIndex: 3,
    centerX: 0.64,
    bodyLen: 2.02,
    anchor: tenderBody,
    roofYOffset: 1.05,
  });

  const locoAnchor = new THREE.Object3D();
  locoAnchor.position.set(3.85, 1.65, 0);
  loco.add(locoAnchor);
  hubCoaches.push({
    hubIndex: 4,
    centerX: 3.85,
    bodyLen: 3.8,
    anchor: locoAnchor,
    roofYOffset: 1.22,
  });

  // Floating warm light that glides smoothly to illuminate whichever section is focused in Hub mode
  const hubFocusLight = new THREE.PointLight(0xffe096, 4.2, 12, 1.5);
  hubFocusLight.position.set(-7.6, 1.8, 2.2);
  trainBody.add(hubFocusLight);

  // Sort hubCoaches 0..4 and wishWindows strictly left-to-right (0..11)
  hubCoaches.sort((a, b) => a.hubIndex - b.hubIndex);
  wishWindows.sort((a, b) => a.worldX - b.worldX);

  for (const set of wheelSets.values()) {
    const parts = new Map();
    set.axleGroup.updateMatrixWorld(true);
    set.axleGroup.traverse(part => {
      if (!part.isMesh) return;
      if (!parts.has(part.geometry)) parts.set(part.geometry, { material: part.material, offsets: [] });
      parts.get(part.geometry).offsets.push(part.matrixWorld);
    });
    set.batches = Array.from(parts, ([geometry, { material, offsets }]) => ({
      mesh: movingInstances(geometry, material, offsets.length * set.positions.length, set.parent),
      offsets,
    }));
    set.axleGroup = null;
  }
  turnWheels(0);

  trainRoot.position.set(0.35, 0, 0);

  // =========================================================
  // 3D BILLOWY STEAM PUFFS & DYNAMIC THEME-COLORED CARD PLUME
  // =========================================================
  const steamParticles = [];
  const steamGroup = new THREE.Group();
  scene.add(steamGroup);

  // Live theme colors for chimney smoke & embers (default: moonlit frost + champagne gold)
  const activeSmokeColor = new THREE.Color("#dbeafe");
  const activeEmberColor = new THREE.Color("#ffe49e");
  const moonWhite = new THREE.Color("#f5f9ff");

  function spawnSteam({ fast = false, magical = false } = {}) {
    if (prefersReducedMotion) return;
    // Blend ambient puffs gently toward moonlit white so smoke stays luminous & ethereal,
    // while magical card-birth puffs carry the full rich station color!
    const puffColor = magical
      ? activeSmokeColor.clone()
      : activeSmokeColor.clone().lerp(moonWhite, 0.26);

    const mat = new THREE.SpriteMaterial({
      map: magical ? goldSteamTex : steamTex,
      color: puffColor,
      transparent: true,
      opacity: magical ? 0.88 : fast ? 0.76 : 0.56,
      blending: magical ? THREE.AdditiveBlending : THREE.NormalBlending,
      depthWrite: false,
    });
    const sprite = new THREE.Sprite(mat);
    const startScale = magical ? 0.92 : fast ? 0.66 : 0.48;
    sprite.scale.set(startScale, startScale, 1);
    sprite.position.set(
      trainRoot.position.x + 5.62 + (Math.random() - 0.5) * 0.2,
      2.98,
      (Math.random() - 0.5) * 0.16
    );
    steamGroup.add(sprite);

    steamParticles.push({
      sprite,
      mat,
      isEmber: false,
      magical,
      vx: magical
        ? -0.055 - Math.random() * 0.035
        : fast
          ? -0.072 - Math.random() * 0.038
          : -0.042 - Math.random() * 0.022,
      vy: magical
        ? 0.075 + Math.random() * 0.035
        : fast
          ? 0.046 + Math.random() * 0.024
          : 0.034 + Math.random() * 0.016,
      vz: (Math.random() - 0.5) * 0.01,
      grow: magical ? 0.078 : fast ? 0.05 : 0.036,
      life: 0,
      maxLife: magical ? 92 : fast ? 96 : 116,
      baseOpacity: mat.opacity,
    });

    if (magical || fast || Math.random() < 0.5) {
      const emberCount = magical ? 3 : 1;
      for (let e = 0; e < emberCount; e++) {
        const eMat = new THREE.SpriteMaterial({
          map: emberTex,
          color: activeEmberColor.clone(),
          transparent: true,
          opacity: 0.96,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        const eSprite = new THREE.Sprite(eMat);
        const s = (magical ? 0.22 : 0.15) + Math.random() * 0.1;
        eSprite.scale.set(s, s, 1);
        eSprite.position.set(
          trainRoot.position.x + 5.62 + (Math.random() - 0.5) * 0.24,
          2.96,
          (Math.random() - 0.5) * 0.18
        );
        steamGroup.add(eSprite);

        steamParticles.push({
          sprite: eSprite,
          mat: eMat,
          isEmber: true,
          magical,
          vx: -0.05 - Math.random() * 0.055,
          vy: (magical ? 0.065 : 0.038) + Math.random() * 0.035,
          vz: (Math.random() - 0.5) * 0.016,
          grow: -0.001,
          life: 0,
          maxLife: 58 + Math.random() * 26,
          baseOpacity: 0.96,
        });
      }
    }
  }

  /**
   * Unleash a rich golden-silver steam plume rising from the chimney right as a card is born!
   */
  function emitCardBirthPlume() {
    if (!isActive || prefersReducedMotion) return;
    for (let i = 0; i < 8; i++) {
      setTimeout(() => {
        if (isActive) spawnSteam({ fast: true, magical: i % 2 === 0 });
      }, i * 55);
    }
  }

  // =========================================================
  // CAMERA PRESETS: "hero" (foreground) vs "stage" (card above)
  // =========================================================
  function getCameraPreset(mode) {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const aspect = w / Math.max(h, 1);

    if (mode === "hub") {
      if (hubOverview && aspect >= 0.95) {
        // Compact, dramatic full view of the 3 coaches + coal tender + conductor's locomotive!
        return { x: -3.2, y: 2.35, z: 24.5, lookX: -3.6, lookY: 2.35, fov: 34 };
      }
      // Smooth focused view (shows chosen coach/tender/loco big in foreground)
      const targetCoach = hubCoaches[hubCoachIdx] || hubCoaches[0] || { centerX: -7.6 };
      const cx = targetCoach.centerX + 0.35;
      if (aspect < 0.85) {
        return { x: cx, y: 2.25, z: 13.8, lookX: cx, lookY: 2.0, fov: 38 };
      }
      return { x: cx + 0.5, y: 2.2, z: 14.8, lookX: cx, lookY: 2.0, fov: 34 };
    }

    if (mode === "wishes") {
      const portrait = aspect < 0.85;
      const x = (portrait ? -7.2 : -7.1) + wishFocusPanX;
      const view = portrait
        ? { x, y: 2.05, z: 12.6, lookX: x, lookY: 1.78, fov: 38 }
        : aspect < 1.35
          ? { x, y: 2.02, z: 20.4, lookX: x, lookY: 1.86, fov: 33 }
          : { x, y: 1.98, z: 18, lookX: x, lookY: 1.82, fov: 32 };

      // Keep the preset unless a window would be clipped. Phones pan in groups of four.
      const grouped = w <= 680;
      const start = grouped ? (wishFocusPanX < -2 ? 0 : wishFocusPanX > 2 ? 8 : 4) : 0;
      const first = wishWindows[start];
      const last = wishWindows[grouped ? start + 3 : wishWindows.length - 1];
      const left = first.worldX + 0.35 - first.winW / 2;
      const right = last.worldX + 0.35 + last.winW / 2;
      const halfWidth = aspect * Math.tan(view.fov * Math.PI / 360) * 0.92;
      const glassZ = 0.8;
      if (Math.max(x - left, right - x) > (view.z - glassZ) * halfWidth) {
        view.x = view.lookX = (left + right) / 2;
        view.z = Math.max(view.z, glassZ + (right - left) / (2 * halfWidth));
      }
      return view;
    }

    if (mode === "hero") {
      // Dramatic foreground hero view — BIG train framed cleanly BELOW the hero prompt button!
      if (aspect < 0.85) {
        return { x: 2.2, y: 2.65, z: 24.0, lookX: -0.2, lookY: 2.45, fov: 36 };
      }
      if (aspect < 1.35) {
        return { x: 2.4, y: 2.55, z: 19.2, lookX: -0.35, lookY: 2.25, fov: 34 };
      }
      return { x: 2.5, y: 2.4, z: 16.0, lookX: -0.4, lookY: 2.15, fov: 33 };
    }

    // "stage" mode — camera lifts lookY so the 3D snowy train glides cleanly along the bottom
    // while chimney steam soars freely right up behind the station card above!
    if (aspect < 0.85) {
      return { x: 2.0, y: 2.55, z: 26.5, lookX: -0.1, lookY: 5.9, fov: 36 };
    }
    if (aspect < 1.35) {
      return { x: 2.2, y: 2.55, z: 22.8, lookX: -0.25, lookY: 4.85, fov: 34 };
    }
    return { x: 2.35, y: 2.45, z: 19.8, lookX: -0.3, lookY: 4.15, fov: 33 };
  }

  function setCameraMode(mode, { duration = 0.95 } = {}) {
    cameraMode = mode;
    const target = getCameraPreset(mode);
    gsap.killTweensOf(camRig);
    if (prefersReducedMotion || duration <= 0) {
      Object.assign(camRig, target);
      return;
    }
    gsap.to(camRig, {
      ...target,
      duration,
      ease: "power3.inOut",
    });
  }

  /**
   * Project the rising chimney steam cloud's exact 3D world position to 2D viewport pixels!
   */
  function getChimneyScreenPos() {
    const worldPos = new THREE.Vector3(trainRoot.position.x + 4.9, 4.35, 0);
    worldPos.project(camera);
    return {
      x: (worldPos.x * 0.5 + 0.5) * window.innerWidth,
      y: (-worldPos.y * 0.5 + 0.5) * window.innerHeight,
    };
  }

  // =========================================================
  // RUNTIME ANIMATION LOOP
  // =========================================================
  const motion = { speed: 1.65 };
  let rodAngle = 0;
  let rafId = null;
  let isActive = false;
  let steamCooldown = 0;
  let lastTime = performance.now();

  function resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / Math.max(h, 1);
    const preset = getCameraPreset(cameraMode);
    Object.assign(camRig, preset);
    camera.fov = camRig.fov;
    camera.updateProjectionMatrix();
  }

  let finaleOrbitActive = false;
  let finaleOrbitTl = null;
  const headlampBoost = { val: 0 };

  function animate(now) {
    if (!isActive) return;
    rafId = requestAnimationFrame(animate);
    if (document.hidden) {
      lastTime = now;
      return;
    }

    const dt = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;

    // 1. Apply camera rig + subtle 3D pointer parallax (disabled during cinematic frontal orbit!)
    smoothPointer.x += (pointer.x - smoothPointer.x) * 0.05;
    smoothPointer.y += (pointer.y - smoothPointer.y) * 0.05;
    const pMult = finaleOrbitActive ? 0 : 1;
    camera.position.set(
      camRig.x + smoothPointer.x * (cameraMode === "hero" ? 1.35 : 0.85) * pMult,
      camRig.y + smoothPointer.y * (cameraMode === "hero" ? 0.35 : 0.2) * pMult,
      camRig.z
    );
    if (Math.abs(camera.fov - camRig.fov) > 0.02) {
      camera.fov = camRig.fov;
      camera.updateProjectionMatrix();
    }
    camera.lookAt(camRig.lookX, camRig.lookY, 0);

    // 2. Engine rhythm, wheels, rods, sleepers, scenery & rising 3D steam
    if (!prefersReducedMotion) {
      const distDelta = motion.speed * dt;
      trainBody.position.y = Math.sin(now * 0.011) * 0.022;
      trainBody.rotation.z = Math.sin(now * 0.0055) * 0.0025;

      turnWheels(distDelta);

      rodAngle -= distDelta / 0.44;
      for (let i = 0; i < sideRods.length; i++) {
        const r = sideRods[i];
        r.mesh.position.x = r.baseX + Math.cos(rodAngle) * 0.14;
        r.mesh.position.y = r.baseY + Math.sin(rodAngle) * 0.14;
      }

      // Matrix element 12 is the X translation; scale and rotation stay fixed.
      const ties = sleepers.instanceMatrix.array;
      for (let i = 12; i < ties.length; i += 16) {
        let x = ties[i] - distDelta;
        if (x < -sleeperSpan / 2) x += sleeperSpan;
        else if (x > sleeperSpan / 2) x -= sleeperSpan;
        ties[i] = x;
      }
      sleepers.instanceMatrix.needsUpdate = true;

      const sceneryMinX = sceneryCenter - scenerySpan / 2;
      const sceneryMaxX = sceneryCenter + scenerySpan / 2;
      for (const { parts, positions, speeds } of forests) {
        for (let i = 0; i < positions.length; i++) {
          positions[i] -= distDelta * speeds[i];
          if (positions[i] < sceneryMinX) positions[i] += scenerySpan;
          else if (positions[i] > sceneryMaxX) positions[i] -= scenerySpan;
        }
        for (const { mesh } of parts) {
          const matrices = mesh.instanceMatrix.array;
          for (let i = 0; i < positions.length; i++) matrices[i * 16 + 12] = positions[i];
          mesh.instanceMatrix.needsUpdate = true;
        }
      }
      for (let i = 0; i < sceneryProps.length; i++) {
        const prop = sceneryProps[i];
        prop.obj.position.x -= distDelta * prop.parallax;
        if (prop.obj.position.x < sceneryMinX) prop.obj.position.x += scenerySpan;
        else if (prop.obj.position.x > sceneryMaxX) prop.obj.position.x -= scenerySpan;
      }

      const pulse = 0.88 + 0.12 * Math.sin(now * 0.0024);
      beamMatOuter.opacity = Math.min(1, 0.42 * pulse + headlampBoost.val * 0.58);
      beamMatInner.opacity = Math.min(1, 0.56 * pulse + headlampBoost.val * 0.44);

      steamCooldown -= dt * (Math.abs(motion.speed) > 3 ? 2.4 : 1);
      if (steamCooldown <= 0) {
        spawnSteam({ fast: Math.abs(motion.speed) > 3.2, magical: false });
        steamCooldown = 0.25;
      }

      for (let i = steamParticles.length - 1; i >= 0; i--) {
        const p = steamParticles[i];
        p.life++;
        p.sprite.position.x += p.vx * (dt * 60);
        p.sprite.position.y += p.vy * (dt * 60);
        p.sprite.position.z += p.vz * (dt * 60);

        const nextScale = Math.max(0.02, p.sprite.scale.x + p.grow * (dt * 60));
        p.sprite.scale.set(nextScale, nextScale, 1);

        const t = p.life / p.maxLife;
        p.mat.opacity = p.baseOpacity * (1 - t * t);

        if (p.life >= p.maxLife) {
          steamGroup.remove(p.sprite);
          p.mat.dispose();
          steamParticles.splice(i, 1);
        }
      }
    }

    renderer.render(scene, camera);
  }

  function onPointerMove(e) {
    pointer.x = (e.clientX / window.innerWidth - 0.5) * 2;
    pointer.y = (0.5 - e.clientY / window.innerHeight) * 2;
  }

  window.addEventListener("resize", () => {
    if (isActive) resize();
  });
  window.addEventListener("pointermove", onPointerMove, { passive: true });

  // =========================================================
  // PUBLIC API
  // =========================================================
  function enter({ initialMode = "hero", forceRoll = false, skipRoll = false } = {}) {
    if (isActive && !forceRoll) {
      setCameraMode(initialMode, { duration: 0.95 });
      if (!rafId) rafId = requestAnimationFrame(animate);
      return;
    }
    isActive = true;
    cameraMode = initialMode;
    resize();
    lastTime = performance.now();

    gsap.killTweensOf([trainRoot.position, motion]);
    if (prefersReducedMotion || skipRoll) {
      trainRoot.position.x = 0.35;
      motion.speed = 1.85;
      const preset = getCameraPreset(initialMode);
      Object.assign(camRig, preset);
      renderer.render(scene, camera);
      if (!prefersReducedMotion && !rafId) rafId = requestAnimationFrame(animate);
      return;
    }

    // Roll majestically into full-screen hero foreground from the left with gentle cinematic camera settle!
    trainRoot.position.x = -23;
    motion.speed = 11.2;

    const targetCam = getCameraPreset(initialMode);
    camRig.z = targetCam.z + 2.6;
    camRig.y = targetCam.y + 0.35;
    gsap.killTweensOf(camRig);
    gsap.to(camRig, {
      z: targetCam.z,
      y: targetCam.y,
      duration: 2.15,
      ease: "power3.out",
    });

    gsap.to(trainRoot.position, {
      x: 0.35,
      duration: 2.15,
      ease: "power3.out",
    });
    gsap.to(motion, {
      speed: 1.85,
      duration: 2.2,
      ease: "power2.out",
    });

    for (let i = 0; i < 8; i++) {
      setTimeout(() => isActive && spawnSteam({ fast: true, magical: i % 2 === 0 }), i * 140);
    }

    if (!rafId) rafId = requestAnimationFrame(animate);
  }

  function pulseTravel(direction = 1) {
    if (!isActive || prefersReducedMotion) return;
    gsap.killTweensOf([motion, trainRoot.position]);

    gsap.to(motion, {
      speed: direction > 0 ? 8.6 : -5.5,
      duration: 0.3,
      ease: "power2.out",
      onComplete: () => {
        gsap.to(motion, {
          speed: 1.85,
          duration: 0.85,
          ease: "power2.out",
        });
      },
    });

    gsap.to(trainRoot.position, {
      x: 0.35 + (direction > 0 ? 0.78 : -0.62),
      duration: 0.38,
      ease: "power2.out",
      onComplete: () => {
        gsap.to(trainRoot.position, {
          x: 0.35,
          duration: 0.68,
          ease: "power3.out",
        });
      },
    });

    // Subtle camera dolly breath synced with the locomotive speed surge
    const baseZ = getCameraPreset(cameraMode).z;
    gsap.to(camRig, {
      z: baseZ + 0.7,
      duration: 0.34,
      ease: "power2.out",
      onComplete: () => {
        gsap.to(camRig, {
          z: getCameraPreset(cameraMode).z,
          duration: 0.72,
          ease: "power3.out",
        });
      },
    });

    emitCardBirthPlume();
  }

  function setThemeColors({ smoke, ember, rim } = {}) {
    try {
      if (smoke) {
        const targetSmoke = new THREE.Color(smoke);
        gsap.killTweensOf(activeSmokeColor);
        // Set new-puff smoke color right away so the birth plume erupts in the new month's hue!
        activeSmokeColor.copy(targetSmoke);
        // Smoothly tint puffs already floating in the sky toward the new hue
        for (let i = 0; i < steamParticles.length; i++) {
          const p = steamParticles[i];
          if (!p.isEmber) {
            gsap.to(p.mat.color, {
              r: targetSmoke.r,
              g: targetSmoke.g,
              b: targetSmoke.b,
              duration: 0.55,
              ease: "power2.out",
            });
          }
        }
      }
      if (ember) {
        const targetEmber = new THREE.Color(ember);
        gsap.killTweensOf(activeEmberColor);
        activeEmberColor.copy(targetEmber);
      }
      if (rim) {
        const targetRim = new THREE.Color(rim);
        gsap.killTweensOf(seasonRim.color);
        gsap.to(seasonRim.color, {
          r: targetRim.r,
          g: targetRim.g,
          b: targetRim.b,
          duration: 0.85,
          ease: "power2.out",
        });
      }
    } catch (_) {
      // noop
    }
  }

  function setAccentColor(hexColor) {
    setThemeColors({ rim: hexColor, smoke: hexColor });
  }

  function depart(onDone) {
    if (!isActive || prefersReducedMotion) {
      hide();
      onDone?.();
      return;
    }

    setCameraMode("hero", { duration: 0.65 });
    gsap.killTweensOf([motion, trainRoot.position]);
    gsap.to(motion, { speed: 12.5, duration: 0.65, ease: "power2.in" });
    emitCardBirthPlume();

    gsap.to(trainRoot.position, {
      x: 34,
      duration: 1.25,
      ease: "power2.in",
      onComplete: () => {
        hide();
        onDone?.();
      },
    });
  }

  function applyWindowAppearance(w, { immediate = false } = {}) {
    if (!wishesMode) {
      w.glassMat.map = cozyWinTex;
      w.glassMat.emissiveMap = cozyWinTex;
      w.glassMat.color.setHex(0xffffff);
      w.glassMat.emissive.setHex(0xffc65c);
      w.glassMat.emissiveIntensity = 0.72;
      w.glassMat.needsUpdate = true;
      w.frameMat.emissive.setHex(0x3b2a0a);
      w.frameMat.emissiveIntensity = 0.22;
      return;
    }

    if (w.isLit) {
      w.glassMat.map = cozyWinTex;
      w.glassMat.emissiveMap = cozyWinTex;
      w.glassMat.color.setHex(0xffffff);
      w.glassMat.emissive.setHex(0xffd262);
      w.glassMat.needsUpdate = true;
      const targetIntensity = w.isHovered ? 1.65 : 1.38;
      if (immediate || prefersReducedMotion) {
        w.glassMat.emissiveIntensity = targetIntensity;
        w.frameMat.emissive.setHex(0xc48b20);
        w.frameMat.emissiveIntensity = w.isHovered ? 0.92 : 0.58;
      } else {
        gsap.to(w.glassMat, { emissiveIntensity: targetIntensity, duration: 0.45, ease: "power2.out" });
        w.frameMat.emissive.setHex(0xc48b20);
        gsap.to(w.frameMat, { emissiveIntensity: w.isHovered ? 0.92 : 0.58, duration: 0.35 });
      }
    } else {
      w.glassMat.map = darkWinTex;
      w.glassMat.emissiveMap = darkWinTex;
      w.glassMat.color.setHex(w.isHovered ? 0x6f96d6 : 0x4b6ba1);
      w.glassMat.emissive.setHex(w.isHovered ? 0xffd27a : 0x264278);
      w.glassMat.needsUpdate = true;
      const targetIntensity = w.isHovered ? 0.58 : 0.16;
      if (immediate || prefersReducedMotion) {
        w.glassMat.emissiveIntensity = targetIntensity;
        w.frameMat.emissive.setHex(w.isHovered ? 0xc4952c : 0x1a1508);
        w.frameMat.emissiveIntensity = w.isHovered ? 0.68 : 0.12;
      } else {
        gsap.to(w.glassMat, { emissiveIntensity: targetIntensity, duration: 0.3, ease: "power2.out" });
        w.frameMat.emissive.setHex(w.isHovered ? 0xc4952c : 0x1a1508);
        gsap.to(w.frameMat, { emissiveIntensity: w.isHovered ? 0.68 : 0.12, duration: 0.28 });
      }
    }
  }

  function updateCoachLights({ immediate = false } = {}) {
    coachLights.forEach((cl) => {
      if (!wishesMode) {
        if (immediate) cl.light.intensity = cl.baseIntensity;
        else gsap.to(cl.light, { intensity: cl.baseIntensity, duration: 0.5 });
        return;
      }
      const litCount = wishWindows.filter((w) => w.coachIndex === cl.coachIndex && w.isLit).length;
      const target = 0.5 + (litCount / 4) * 5.6;
      if (immediate || prefersReducedMotion) cl.light.intensity = target;
      else gsap.to(cl.light, { intensity: target, duration: 0.5, ease: "power2.out" });
    });
  }

  function setWishesMode(enabled) {
    wishesMode = Boolean(enabled);
    wishFocusPanX = 0;
    wishWindows.forEach((w) => {
      w.isHovered = false;
      applyWindowAppearance(w, { immediate: true });
    });
    updateCoachLights({ immediate: true });
  }

  function setWishWindowLit(index, isLit, { immediate = false } = {}) {
    const w = wishWindows[index];
    if (!w) return;
    w.isLit = Boolean(isLit);
    applyWindowAppearance(w, { immediate });
    updateCoachLights({ immediate });
  }

  function setWishWindowHover(index, isHovered) {
    const w = wishWindows[index];
    if (!w || !wishesMode) return;
    w.isHovered = Boolean(isHovered);
    applyWindowAppearance(w, { immediate: false });
  }

  function setWishTrainAllLit(allLit) {
    gsap.killTweensOf(headLight);
    if (allLit) {
      gsap.to(headLight, { intensity: 14.5, duration: 0.85, ease: "power2.out" });
      emitCardBirthPlume();
    } else {
      gsap.to(headLight, { intensity: 9.5, duration: 0.5 });
    }
  }

  function setWishCoachPan(offsetX = 0) {
    wishFocusPanX = offsetX;
    if (cameraMode === "wishes") {
      setCameraMode("wishes", { duration: 0.85 });
    }
  }

  // Smooth cinematic close-up zoom onto a specific wish window (0..11) when opened, or back out when closed (-1)!
  function focusWishWindow(index, { duration = 0.78 } = {}) {
    if (cameraMode !== "wishes") return;
    if (index < 0 || !wishWindows[index]) {
      setCameraMode("wishes", { duration });
      return;
    }
    const win = wishWindows[index];
    const wx = win.worldX + trainRoot.position.x;
    gsap.killTweensOf(camRig);
    if (prefersReducedMotion || duration <= 0) {
      Object.assign(camRig, { x: wx, y: 1.78, z: 10.6, lookX: wx, lookY: 1.66, fov: 31 });
      return;
    }
    gsap.to(camRig, {
      x: wx,
      y: 1.78,
      z: 10.6,
      lookX: wx,
      lookY: 1.66,
      fov: 31,
      duration,
      ease: "power3.out",
    });
  }

  // Reuse projection vectors. getWorldPosition updates the anchor's ancestors,
  // so a second traversal of the entire train each frame is unnecessary.
  const projectedCenter = new THREE.Vector3();
  const projectedTop = new THREE.Vector3();
  const projectedLeft = new THREE.Vector3();
  const projectedRight = new THREE.Vector3();

  function getWishWindowScreenRects() {
    if (!isActive) return [];
    const rect = canvas.getBoundingClientRect();
    const wPx = rect.width || window.innerWidth;
    const hPx = rect.height || window.innerHeight;
    const ox = rect.left || 0;
    const oy = rect.top || 0;
    camera.updateMatrixWorld();
    const center = projectedCenter;
    const topLeft = projectedLeft;
    const bottomRight = projectedRight;

    return wishWindows.map((win) => {
      win.glass.getWorldPosition(center);
      topLeft.copy(center);
      topLeft.x -= win.winW * 0.5;
      topLeft.y += win.winH * 0.5;
      bottomRight.copy(center);
      bottomRight.x += win.winW * 0.5;
      bottomRight.y -= win.winH * 0.5;

      center.project(camera);
      topLeft.project(camera);
      bottomRight.project(camera);

      const x = ox + (center.x * 0.5 + 0.5) * wPx;
      const y = oy + (-center.y * 0.5 + 0.5) * hPx;
      const left = ox + (topLeft.x * 0.5 + 0.5) * wPx;
      const right = ox + (bottomRight.x * 0.5 + 0.5) * wPx;
      const top = oy + (-topLeft.y * 0.5 + 0.5) * hPx;
      const bottom = oy + (-bottomRight.y * 0.5 + 0.5) * hPx;

      return {
        x,
        y,
        width: Math.max(20, Math.abs(right - left)),
        height: Math.max(24, Math.abs(bottom - top)),
      };
    });
  }

  function setHubCoach(index, { overview = false, duration = 1.05 } = {}) {
    hubCoachIdx = Math.max(0, Math.min(hubCoaches.length - 1, index));
    hubOverview = Boolean(overview);
    const coach = hubCoaches[hubCoachIdx];
    if (coach) {
      gsap.to(hubFocusLight.position, {
        x: coach.centerX,
        duration: prefersReducedMotion ? 0 : 0.75,
        ease: "power2.out",
      });
    }
    setCameraMode("hub", { duration });
  }

  function getHubCoachScreenRects() {
    if (!isActive) return [];
    const rect = canvas.getBoundingClientRect();
    const wPx = rect.width || window.innerWidth;
    const hPx = rect.height || window.innerHeight;
    const ox = rect.left || 0;
    const oy = rect.top || 0;
    camera.updateMatrixWorld();
    const center = projectedCenter;
    const roofPt = projectedTop;
    const leftPt = projectedLeft;
    const rightPt = projectedRight;

    return hubCoaches.map((hc) => {
      hc.anchor.getWorldPosition(center);
      roofPt.copy(center);
      roofPt.y += hc.roofYOffset ?? 1.15;
      leftPt.copy(center);
      leftPt.x -= hc.bodyLen * 0.48;
      rightPt.copy(center);
      rightPt.x += hc.bodyLen * 0.48;

      center.project(camera);
      roofPt.project(camera);
      leftPt.project(camera);
      rightPt.project(camera);

      const x = ox + (center.x * 0.5 + 0.5) * wPx;
      const y = oy + (-center.y * 0.5 + 0.5) * hPx;
      const roofY = oy + (-roofPt.y * 0.5 + 0.5) * hPx;
      const left = ox + (leftPt.x * 0.5 + 0.5) * wPx;
      const right = ox + (rightPt.x * 0.5 + 0.5) * wPx;

      return {
        index: hc.hubIndex,
        x,
        y,
        roofY,
        width: Math.max(48, Math.abs(right - left)),
      };
    });
  }

  function getSectionZoomPose(index) {
    const target = hubCoaches[index];
    const cx = (target ? target.centerX : -7.6) + 0.35;
    const aimX = index === 4 ? 2.95 : cx;
    const aimY = index === 4 ? 1.88 : index === 3 ? 1.48 : 1.62;
    const targetZ = index === 3 ? 2.25 : index === 4 ? 2.4 : 2.85;
    return { x: aimX, y: aimY, z: targetZ, lookX: aimX, lookY: aimY, fov: 26 };
  }

  function zoomIntoSection(index, onInside) {
    const target = hubCoaches[index];
    if (!target || prefersReducedMotion) {
      onInside?.();
      return;
    }
    const pose = getSectionZoomPose(index);

    // Speed surge + steam plume WITHOUT touching camRig so nothing ever fights the deep zoom-in!
    gsap.killTweensOf([camRig, motion]);
    gsap.to(motion, { speed: 6.5, duration: 0.45, ease: "power2.out" });
    emitCardBirthPlume();

    gsap.to(camRig, {
      ...pose,
      duration: 1.05,
      ease: "power3.inOut",
      onComplete: () => {
        gsap.to(motion, { speed: 1.85, duration: 0.6, ease: "power2.out" });
        onInside?.();
      },
    });
  }

  function zoomOutFromSection(fromIndex, { nextIndex = 0, overview = true, duration = 1.25 } = {}) {
    isActive = true;
    cameraMode = "hub";
    hubCoachIdx = Math.max(0, Math.min(hubCoaches.length - 1, nextIndex));
    hubOverview = Boolean(overview);
    resize();
    lastTime = performance.now();

    gsap.killTweensOf([trainRoot.position, motion, camRig]);
    trainRoot.position.x = 0.35;
    motion.speed = 1.85;

    const targetPreset = getCameraPreset("hub");
    const nextCoach = hubCoaches[hubCoachIdx];
    if (nextCoach) {
      hubFocusLight.position.x = nextCoach.centerX;
    }

    if (prefersReducedMotion) {
      Object.assign(camRig, targetPreset);
      renderer.render(scene, camera);
      return;
    }

    // Start tightly INSIDE the exact section we're leaving, then smoothly dolly OUT to the full snowy Express!
    const startPose = getSectionZoomPose(fromIndex);
    Object.assign(camRig, startPose);
    camera.position.set(startPose.x, startPose.y, startPose.z);
    camera.fov = startPose.fov;
    camera.updateProjectionMatrix();
    camera.lookAt(startPose.lookX, startPose.lookY, 0);
    renderer.render(scene, camera);

    if (!rafId) rafId = requestAnimationFrame(animate);
    emitCardBirthPlume();

    gsap.to(camRig, {
      ...targetPreset,
      duration,
      ease: "power3.out",
    });
  }

  /**
   * Cinematic Grand Finale Frontal Orbit & Blinding Headlamp Rush:
   * Orbits cleanly around the front of the 3D locomotive onto the tracks ahead,
   * accelerates the train to full speed, and charges straight into the blazing
   * golden headlamp to flood the screen in warm light before resetting!
   */
  function playFinaleFrontOrbitRush({ onWhiteout, onComplete } = {}) {
    finaleOrbitTl?.kill();
    if (!isActive || prefersReducedMotion) {
      onWhiteout?.();
      onComplete?.();
      return;
    }

    finaleOrbitActive = true;
    gsap.killTweensOf([camRig, motion, headlampBoost]);

    const noseX = trainRoot.position.x + 6.3;
    const noseY = 1.98;
    const dx0 = camRig.x - noseX;
    const dz0 = camRig.z;
    const startAngle = Math.atan2(dz0, dx0);
    const startRadius = Math.max(8, Math.hypot(dx0, dz0));

    const orbitState = {
      angle: startAngle,
      radius: startRadius,
      y: camRig.y,
      lookX: camRig.lookX,
      lookY: camRig.lookY,
      fov: camRig.fov,
    };

    const syncOrbitToCam = () => {
      camRig.x = noseX + Math.cos(orbitState.angle) * orbitState.radius;
      camRig.z = Math.sin(orbitState.angle) * orbitState.radius;
      camRig.y = orbitState.y;
      camRig.lookX = orbitState.lookX;
      camRig.lookY = orbitState.lookY;
      camRig.fov = orbitState.fov;
    };

    const portalVeil = document.getElementById("portal-transition-veil");
    if (portalVeil) {
      portalVeil.classList.remove("is-fire", "is-gold-mist");
      portalVeil.classList.add("is-finale-flash");
      portalVeil.hidden = false;
      gsap.killTweensOf(portalVeil);
      gsap.set(portalVeil, { opacity: 0 });
    }

    const tl = gsap.timeline();
    finaleOrbitTl = tl;

    // 1. Grand 3D circular orbit swinging around to face the locomotive head-on!
    tl.to(
      orbitState,
      {
        angle: 0,
        radius: 9.4,
        y: 1.96,
        lookX: noseX,
        lookY: noseY,
        fov: 38,
        duration: 1.85,
        ease: "power2.inOut",
        onUpdate: syncOrbitToCam,
      },
      0
    );

    // Train begins picking up speed + golden steam bursts!
    tl.to(motion, { speed: 8.5, duration: 1.8, ease: "power2.in" }, 0.15);
    tl.add(() => emitCardBirthPlume(), 0.45);
    tl.add(() => emitCardBirthPlume(), 1.35);

    // 2. Full-speed charge straight into the blazing golden headlamp!
    tl.to(
      orbitState,
      {
        radius: 0.45,
        y: noseY,
        fov: 54,
        duration: 1.35,
        ease: "power3.in",
        onUpdate: syncOrbitToCam,
      },
      1.8
    );
    tl.to(motion, { speed: 22, duration: 1.35, ease: "power3.in" }, 1.8);
    tl.to(headlampBoost, { val: 1, duration: 1.1, ease: "power2.in" }, 1.85);

    // 3. Blinding golden-white light floods the entire viewport -> clean reset to main screen!
    if (portalVeil) {
      tl.to(portalVeil, { opacity: 1, duration: 0.72, ease: "power2.in" }, 2.45);
    }

    tl.add(() => {
      finaleOrbitActive = false;
      headlampBoost.val = 0;
      motion.speed = 1.85;
      onWhiteout?.();
      // Independent fade-out so train3D.hide() inside onWhiteout never cancels the whiteout dissolve!
      if (portalVeil) {
        gsap.killTweensOf(portalVeil);
        gsap.to(portalVeil, {
          opacity: 0,
          duration: 1.15,
          delay: 0.18,
          ease: "power2.out",
          onComplete: () => {
            portalVeil.hidden = true;
            portalVeil.classList.remove("is-finale-flash");
            onComplete?.();
          },
        });
      } else {
        onComplete?.();
      }
    }, 3.22);
  }

  function hide() {
    isActive = false;
    finaleOrbitActive = false;
    finaleOrbitTl?.kill();
    headlampBoost.val = 0;
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    renderer.clear();
  }

  return {
    prepare: () => !isActive && renderer.compileAsync(scene, camera),
    enter,
    setCameraMode,
    setHubCoach,
    zoomIntoSection,
    zoomOutFromSection,
    playFinaleFrontOrbitRush,
    getHubCoachScreenRects,
    pulseTravel,
    emitCardBirthPlume,
    getChimneyScreenPos,
    setThemeColors,
    setAccentColor,
    setWishesMode,
    setWishWindowLit,
    setWishWindowHover,
    setWishTrainAllLit,
    setWishCoachPan,
    focusWishWindow,
    getWishWindowScreenRects,
    depart,
    hide,
  };
}
