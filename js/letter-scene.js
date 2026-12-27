import * as THREE from "three";
import { gsap } from "gsap";
import { CONTENT } from "./content.js";
import { launchCelebrationFirework, burstGoldSparkles } from "./sky.js";
import { showCoachGuide, hideCoachGuide, isCoachGuideOpen } from "./coach-guide.js";

/**
 * Chapter 5 — REAL 3D WebGL Conductor's Cabin Front-View (Three.js)
 * First-person perspective from inside the Midnight Express locomotive cab:
 *  - Sculpted mahogany & dark midnight-steel cabin interior with warm overhead lantern
 *  - Brass-framed front cab windshields, live pressure gauges & brass throttle lever
 *  - Real 3D locomotive boiler, brass bands, bell & chimney puffing moonlit steam straight ahead
 *  - Volumetric golden headlamp beam illuminating 3D snowy tracks, wooden sleepers,
 *    multi-tier 3D snow-capped pine forest & glowing vintage wayside lanterns in atmospheric fog
 *  - Transparent upper sky so live stars & "Celebrar 2027" fireworks bloom right out front!
 * (Envelope/Letter kept parked cleanly until Oliver approves this 3D cabin scene.)
 */

const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function initLetterScene({ onReturnToHub, onReplay, magicParticles } = {}) {
  const sceneEl = document.getElementById("scene-letter");
  const canvas = document.getElementById("letter-cabin-canvas");
  const kickerEl = document.getElementById("letter-kicker");
  const envelopeHotspot = document.getElementById("cabin-envelope-hotspot");
  const parchmentStage = document.getElementById("letter-parchment-stage");
  const backdropScrim = document.getElementById("letter-backdrop-scrim");
  const folioWrap = document.getElementById("letter-folio-wrap");
  const parchmentCard = document.getElementById("letter-parchment-card");
  const dateLabelEl = document.getElementById("letter-date-label");
  const salutationEl = document.getElementById("letter-salutation");
  const bodyEl = document.getElementById("letter-body");
  const closingEl = document.getElementById("letter-closing");
  const signatureEl = document.getElementById("letter-signature");
  const psEl = document.getElementById("letter-ps");
  const closeLetterBtn = document.getElementById("letter-close-btn");
  const foldLetterBtn = document.getElementById("letter-fold-btn");
  const cabinBottomBar = document.getElementById("cabin-hud-bottom");
  const celebrateBtn = document.getElementById("letter-celebrate-btn");
  const returnBtn = document.getElementById("letter-return-btn");
  const replayBtn = document.getElementById("replay-ticket-btn");

  if (!sceneEl || !canvas) return null;

  const cfg = CONTENT.letter || {};
  if (kickerEl) kickerEl.textContent = "Rumbo al 2027";

  function hydrateLetterContent() {
    if (dateLabelEl && cfg.dateLabel) dateLabelEl.textContent = cfg.dateLabel;
    if (salutationEl && cfg.salutation) salutationEl.textContent = cfg.salutation;
    if (closingEl && cfg.closing) closingEl.textContent = cfg.closing;
    if (signatureEl && cfg.signature) signatureEl.textContent = cfg.signature;
    if (psEl) {
      const psTxt = (cfg.ps || "").trim();
      psEl.textContent = psTxt;
      psEl.hidden = !psTxt;
    }
    if (bodyEl) {
      bodyEl.innerHTML = "";
      (cfg.paragraphs || []).forEach((item) => {
        if (item && typeof item === "object") {
          if (item.type === "section") {
            const wrap = document.createElement("div");
            wrap.className = "letter-section-block";
            wrap.innerHTML = `<div class="letter-section-rule" aria-hidden="true"><span></span><i>✦</i><span></span></div><h3 class="letter-section-title"></h3>`;
            wrap.querySelector(".letter-section-title").textContent = item.title || "";
            bodyEl.appendChild(wrap);
            return;
          }
          if (item.type === "month") {
            const h4 = document.createElement("h4");
            h4.className = "letter-month-heading";
            h4.innerHTML = `<span class="lmh-star" aria-hidden="true">✦</span><span></span>`;
            h4.querySelector("span:last-child").textContent = item.title || "";
            bodyEl.appendChild(h4);
            return;
          }
        }
        const p = document.createElement("p");
        p.innerHTML = String(item || "");
        bodyEl.appendChild(p);
      });
    }
  }

  // Lazy-init Three.js renderer only the first time the user enters the Cabin
  let renderer = null;
  let threeScene = null;
  let camera = null;
  let rafId = null;
  let isActive = false;
  let lastTime = 0;

  // Interactive 3D Envelope + 2nd Zoom State ("closed" | "opening" | "open" | "closing")
  let letterState = "closed";
  let envelopeGroup = null;
  let envelopeFlapPivot = null;
  let envelopeSealMesh = null;
  let envelopeSlipMesh = null;
  let envelopeGlowLight = null;
  const camZoomState = { t: 0, hover: 0 };
  const projVec = new THREE.Vector3();
  let letterTimeline = null;

  // Animated 3D references
  const sleepers = [];
  const forestItems = [];
  const steamPuffs = [];
  const gaugeNeedles = [];
  let snowPoints = null;
  let cabRig = null;
  let steamGroup = null;
  let steamTex = null;
  let steamCooldown = 0;
  const pointer = { x: 0, y: 0 };
  const smoothPointer = { x: 0, y: 0 };

  const SLEEPER_SPACING = 1.05;
  const SLEEPER_COUNT = 68;
  const SLEEPER_SPAN = SLEEPER_COUNT * SLEEPER_SPACING;
  const FOREST_SPAN = 78;

  function createSoftCloudTexture() {
    const c = document.createElement("canvas");
    c.width = 128;
    c.height = 128;
    const g = c.getContext("2d");
    const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, "rgba(255, 250, 238, 0.85)");
    grad.addColorStop(0.45, "rgba(232, 240, 255, 0.42)");
    grad.addColorStop(1, "rgba(210, 226, 252, 0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function createBeamTexture() {
    const c = document.createElement("canvas");
    c.width = 64;
    c.height = 256;
    const g = c.getContext("2d");
    const grad = g.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, "rgba(255, 248, 214, 0.72)");
    grad.addColorStop(0.32, "rgba(255, 224, 142, 0.34)");
    grad.addColorStop(0.75, "rgba(244, 198, 102, 0.08)");
    grad.addColorStop(1, "rgba(244, 198, 102, 0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 256);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function createGaugeDialTexture(labelText) {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 256;
    const g = c.getContext("2d");
    const bg = g.createRadialGradient(128, 112, 16, 128, 128, 124);
    bg.addColorStop(0, "#fff8e6");
    bg.addColorStop(0.76, "#e8d3a2");
    bg.addColorStop(1, "#b89452");
    g.fillStyle = bg;
    g.beginPath();
    g.arc(128, 128, 122, 0, Math.PI * 2);
    g.fill();

    // Fine watch-style radial tick marks
    g.save();
    g.translate(128, 128);
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      g.strokeStyle = i % 3 === 0 ? "#24190c" : "rgba(36, 25, 12, 0.45)";
      g.lineWidth = i % 3 === 0 ? 4 : 2;
      g.beginPath();
      g.moveTo(Math.cos(a) * 90, Math.sin(a) * 90);
      g.lineTo(Math.cos(a) * 110, Math.sin(a) * 110);
      g.stroke();
    }
    g.restore();

    g.fillStyle = "#2b1c0c";
    g.font = "700 32px Cinzel, Georgia, serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(labelText, 128, 174);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function createBrassPlaqueTexture(text) {
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 96;
    const g = c.getContext("2d");
    g.fillStyle = "#16110e";
    g.fillRect(0, 0, 512, 96);
    g.strokeStyle = "#e6be6a";
    g.lineWidth = 5;
    g.strokeRect(5, 5, 502, 86);
    g.fillStyle = "#fce7ae";
    g.font = "700 30px Cinzel, Georgia, serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(text, 256, 50);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function createEnvelopeFaceTexture() {
    const c = document.createElement("canvas");
    c.width = 768;
    c.height = 496;
    const g = c.getContext("2d");

    // Rich Orient-Express midnight-sapphire velvet base with subtle candlelit center glow
    const grad = g.createLinearGradient(0, 0, 768, 496);
    grad.addColorStop(0, "#192d55");
    grad.addColorStop(0.5, "#0f1d3b");
    grad.addColorStop(1, "#091225");
    g.fillStyle = grad;
    g.fillRect(0, 0, 768, 496);

    const bloom = g.createRadialGradient(384, 240, 20, 384, 240, 340);
    bloom.addColorStop(0, "rgba(246, 206, 118, 0.14)");
    bloom.addColorStop(1, "rgba(246, 206, 118, 0)");
    g.fillStyle = bloom;
    g.fillRect(0, 0, 768, 496);

    // Engraved celestial guilloché watermark arcs
    g.strokeStyle = "rgba(239, 208, 122, 0.12)";
    g.lineWidth = 1.4;
    g.beginPath();
    g.arc(384, 248, 196, 0, Math.PI * 2);
    g.stroke();
    g.setLineDash([4, 8]);
    g.beginPath();
    g.arc(384, 248, 152, 0, Math.PI * 2);
    g.stroke();
    g.setLineDash([]);

    // Double Art-Deco brushed champagne-gold border + corner dots
    g.strokeStyle = "#f4d27e";
    g.lineWidth = 5;
    g.strokeRect(18, 18, 732, 460);
    g.strokeStyle = "rgba(244, 210, 126, 0.46)";
    g.lineWidth = 1.8;
    g.strokeRect(32, 32, 704, 432);

    const dots = [[32, 32], [736, 32], [32, 464], [736, 464]];
    g.fillStyle = "#f8de96";
    dots.forEach(([dx, dy]) => {
      g.beginPath();
      g.arc(dx, dy, 4.5, 0, Math.PI * 2);
      g.fill();
    });

    // Diagonal gold envelope pocket fold seams
    g.strokeStyle = "rgba(244, 210, 126, 0.32)";
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(22, 474);
    g.lineTo(384, 250);
    g.lineTo(746, 474);
    g.stroke();

    // Engraved gold typography on the lower half
    g.fillStyle = "rgba(248, 224, 158, 0.88)";
    g.font = "600 22px Cinzel, Georgia, serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText("✦   FELIZ 2027   ✦", 384, 356);

    g.fillStyle = "#fff8e4";
    g.font = "italic 600 54px 'Cormorant Garamond', Georgia, serif";
    g.fillText(cfg.envelopeTo || "Para Anahí", 384, 416);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function createLetterSlipTexture() {
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 640;
    const g = c.getContext("2d");

    // Luminous archival pearl-alabaster cotton stationery
    const grad = g.createLinearGradient(0, 0, 512, 640);
    grad.addColorStop(0, "#fffefb");
    grad.addColorStop(0.55, "#fcf6e8");
    grad.addColorStop(1, "#f3e5c5");
    g.fillStyle = grad;
    g.fillRect(0, 0, 512, 640);

    // Double champagne-gold inner border
    g.strokeStyle = "#d9b056";
    g.lineWidth = 4;
    g.strokeRect(18, 18, 476, 604);
    g.strokeStyle = "rgba(186, 140, 48, 0.42)";
    g.lineWidth = 1.5;
    g.strokeRect(28, 28, 456, 584);

    // Top A&O crest medallion
    g.strokeStyle = "#c99634";
    g.lineWidth = 2;
    g.beginPath();
    g.arc(256, 84, 28, 0, Math.PI * 2);
    g.stroke();
    g.fillStyle = "#7c5210";
    g.font = "700 18px Cinzel, Georgia, serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText("A&O", 256, 85);

    g.fillStyle = "#986a1e";
    g.font = "600 13px Cinzel, Georgia, serif";
    g.fillText("01 DE ENERO  ·  2027", 256, 134);

    g.fillStyle = "#221606";
    g.font = "italic 700 32px 'Cormorant Garamond', Georgia, serif";
    g.fillText("Gracias por mi 2026, bonita.", 256, 182);

    // Delicate gold divider
    g.strokeStyle = "rgba(201, 151, 54, 0.62)";
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(160, 212);
    g.lineTo(352, 212);
    g.stroke();

    // Subtle elegant miniature text lines simulating the real handwritten letter
    g.fillStyle = "rgba(44, 30, 14, 0.24)";
    for (let i = 0; i < 12; i++) {
      const y = 248 + i * 26;
      const w = i % 4 === 3 ? 210 : 340 + ((i * 37) % 45);
      g.fillRect((512 - w) / 2, y, w, 4);
    }

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function createWaxSealTexture() {
    const c = document.createElement("canvas");
    c.width = 160;
    c.height = 160;
    const g = c.getContext("2d");
    const rg = g.createRadialGradient(58, 52, 8, 80, 80, 78);
    rg.addColorStop(0, "#df3e58");
    rg.addColorStop(0.65, "#94142b");
    rg.addColorStop(1, "#520715");
    g.fillStyle = rg;
    g.beginPath();
    g.arc(80, 80, 76, 0, Math.PI * 2);
    g.fill();

    g.strokeStyle = "rgba(255, 224, 162, 0.72)";
    g.lineWidth = 4;
    g.beginPath();
    g.arc(80, 80, 62, 0, Math.PI * 2);
    g.stroke();

    g.fillStyle = "#fde6ae";
    g.font = "700 34px Cinzel, Georgia, serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText("A&O", 80, 82);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function initThreeCabin() {
    if (renderer) return true;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        alpha: true,
        antialias: true,
        powerPreference: "high-performance",
      });
    } catch (err) {
      console.warn("[letter-cabin-3d] WebGL no disponible:", err);
      return false;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.14;
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    threeScene = new THREE.Scene();
    // Atmospheric winter twilight fog so the distant snowy valley dissolves seamlessly into the real starry sky!
    threeScene.fog = new THREE.FogExp2(0x13223d, 0.022);

    camera = new THREE.PerspectiveCamera(48, window.innerWidth / Math.max(window.innerHeight, 1), 0.1, 120);
    camera.position.set(0, 2.28, 0.42);
    camera.lookAt(0, 1.85, -24);

    // =========================================================
    // LIGHTING — Moonlit Exterior + Warm Brass Cabin Interior
    // =========================================================
    const hemi = new THREE.HemisphereLight(0xa8c8f8, 0x16223a, 1.25);
    threeScene.add(hemi);

    const moonDir = new THREE.DirectionalLight(0xdcebff, 1.75);
    moonDir.position.set(12, 22, 6);
    threeScene.add(moonDir);

    // Warm golden cabin ceiling lantern bathing the mahogany desk, brass gauges & throttle!
    const cabinLamp = new THREE.PointLight(0xffcf78, 5.2, 6.2, 1.6);
    cabinLamp.position.set(0, 3.05, -0.45);
    threeScene.add(cabinLamp);

    // Subtle fiery firebox under-glow warming the bottom of the cab
    const fireboxGlow = new THREE.PointLight(0xff7e38, 2.4, 4.4, 1.8);
    fireboxGlow.position.set(0, 1.0, -0.9);
    threeScene.add(fireboxGlow);

    // Powerful front locomotive headlamp illuminating the snowy rails & pines ahead!
    const headLight = new THREE.PointLight(0xffe69c, 22, 34, 1.35);
    headLight.position.set(0, 2.2, -9.2);
    threeScene.add(headLight);

    // =========================================================
    // MATERIALS
    // =========================================================
    const matMahogany = new THREE.MeshStandardMaterial({ color: 0x261510, roughness: 0.42, metalness: 0.14 });
    const matCabSteel = new THREE.MeshStandardMaterial({ color: 0x10192b, roughness: 0.36, metalness: 0.68 });
    const matBrass = new THREE.MeshStandardMaterial({
      color: 0xf0cf7a,
      metalness: 0.9,
      roughness: 0.2,
      emissive: 0x3b2808,
      emissiveIntensity: 0.26,
    });
    const matDarkIron = new THREE.MeshStandardMaterial({ color: 0x0b111e, metalness: 0.78, roughness: 0.38 });
    const matSnow = new THREE.MeshStandardMaterial({ color: 0xdbe9fa, roughness: 0.82, metalness: 0.04 });
    const matBallast = new THREE.MeshStandardMaterial({ color: 0x1d2942, roughness: 0.94, metalness: 0.08 });
    const matRail = new THREE.MeshStandardMaterial({
      color: 0xf2d994,
      metalness: 0.94,
      roughness: 0.18,
      emissive: 0x38280a,
      emissiveIntensity: 0.25,
    });
    const matPineDark = new THREE.MeshStandardMaterial({ color: 0x0e2038, roughness: 0.88, metalness: 0.05 });
    const matPineSnow = new THREE.MeshStandardMaterial({ color: 0xd8e8fa, roughness: 0.78, metalness: 0.05 });
    const matLampBulb = new THREE.MeshBasicMaterial({ color: 0xfff0be });

    // =========================================================
    // 1. SCULPTED 3D SNOWY VALLEY, RAILS & SLEEPERS STRETCHING AHEAD (-Z)
    // =========================================================
    const snowGeo = new THREE.PlaneGeometry(96, 94, 68, 60);
    snowGeo.rotateX(-Math.PI / 2);
    const pos = snowGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const distFromTrack = Math.max(0, Math.abs(x) - 1.9);
      const valleyRise = Math.min(4.8, Math.pow(distFromTrack * 0.16, 1.35) * 2.4);
      const drift =
        (Math.sin(x * 0.18 + z * 0.12) * 0.45 + Math.cos(x * 0.09 - z * 0.14) * 0.35) *
        Math.min(1, distFromTrack / 2.5);
      pos.setY(i, -0.08 + valleyRise + drift);
    }
    snowGeo.computeVertexNormals();
    const snowMesh = new THREE.Mesh(snowGeo, matSnow);
    snowMesh.position.set(0, 0, -44);
    threeScene.add(snowMesh);

    const ballast = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.22, 96), matBallast);
    ballast.position.set(0, -0.02, -45);
    threeScene.add(ballast);

    const railGeo = new THREE.BoxGeometry(0.11, 0.12, 96);
    [-0.95, 0.95].forEach((rx) => {
      const rail = new THREE.Mesh(railGeo, matRail);
      rail.position.set(rx, 0.14, -45);
      threeScene.add(rail);
    });

    const sleeperGeo = new THREE.BoxGeometry(2.65, 0.08, 0.24);
    const matSleeper = new THREE.MeshStandardMaterial({ color: 0x1a243b, roughness: 0.8 });
    for (let i = 0; i < SLEEPER_COUNT; i++) {
      const s = new THREE.Mesh(sleeperGeo, matSleeper);
      s.position.set(0, 0.09, -i * SLEEPER_SPACING);
      threeScene.add(s);
      sleepers.push(s);
    }

    // =========================================================
    // 2. MULTI-TIER 3D SNOWY PINE FOREST & GLOWING WAYSIDE LANTERNS
    // =========================================================
    function buildPine(scale = 1) {
      const g = new THREE.Group();
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.16, 0.9, 6), matDarkIron);
      trunk.position.y = 0.45;
      g.add(trunk);
      [
        [1.15, 1.75, 1.35],
        [0.88, 1.5, 2.38],
        [0.6, 1.3, 3.25],
      ].forEach(([r, h, y]) => {
        const cone = new THREE.Mesh(new THREE.ConeGeometry(r, h, 8), matPineDark);
        cone.position.y = y;
        g.add(cone);
        const cap = new THREE.Mesh(new THREE.ConeGeometry(r * 0.78, h * 0.5, 8), matPineSnow);
        cap.position.y = y + h * 0.28;
        g.add(cap);
      });
      g.scale.setScalar(scale);
      return g;
    }

    function buildWaysideLamp() {
      const g = new THREE.Group();
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.06, 3.2, 8), matDarkIron);
      pole.position.y = 1.6;
      g.add(pole);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.05, 0.05), matBrass);
      arm.position.set(0.22, 3.12, 0);
      g.add(arm);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), matLampBulb);
      bulb.position.set(0.45, 2.98, 0);
      g.add(bulb);
      const halo = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: createSoftCloudTexture(),
          color: 0xffd678,
          transparent: true,
          opacity: 0.72,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      halo.scale.set(1.6, 1.6, 1);
      halo.position.set(0.45, 2.98, 0);
      g.add(halo);
      return g;
    }

    // 52 layered 3D snowy pines flanking both sides of the valley!
    for (let i = 0; i < 52; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const z = -(i / 52) * FOREST_SPAN - 4;
      const dist = 3.4 + Math.random() * 14.5;
      const scale = 0.8 + Math.random() * 1.15;
      const pine = buildPine(scale);
      const valleyY = Math.min(3.5, Math.pow(Math.max(0, dist - 1.9) * 0.16, 1.35) * 2.1);
      pine.position.set(side * dist, valleyY - 0.15, z);
      threeScene.add(pine);
      forestItems.push(pine);
    }

    // 10 glowing vintage railway lamp posts right alongside the tracks!
    for (let i = 0; i < 10; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const lamp = buildWaysideLamp();
      lamp.position.set(side * 2.65, 0, -(i / 10) * FOREST_SPAN - 6);
      if (side > 0) lamp.rotation.y = Math.PI;
      threeScene.add(lamp);
      forestItems.push(lamp);
    }

    // =========================================================
    // 3. LOCOMOTIVE CAB INTERIOR & FORWARD BOILER NOSE (cabRig sways gently!)
    // =========================================================
    cabRig = new THREE.Group();
    threeScene.add(cabRig);

    // Forward Locomotive Boiler stretching right out in front of the windshield!
    const boiler = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 5.2, 28), matCabSteel);
    boiler.rotation.x = Math.PI / 2;
    boiler.position.set(0, 1.32, -4.4);
    cabRig.add(boiler);

    [-2.4, -3.9, -5.4, -6.7].forEach((bz) => {
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.965, 0.032, 10, 32), matBrass);
      band.position.set(0, 1.32, bz);
      cabRig.add(band);
    });

    // Brass Steam Dome, Bell & Tall Chimney visible straight ahead through the windshield!
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.38, 20, 14), matBrass);
    dome.position.set(0, 2.26, -3.55);
    cabRig.add(dome);

    const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.22, 0.28, 16), matBrass);
    bell.position.set(0, 2.38, -4.85);
    cabRig.add(bell);

    const chimney = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 1.15, 20), matDarkIron);
    chimney.position.set(0, 2.68, -6.15);
    cabRig.add(chimney);

    const chimneyCrown = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.24, 0.22, 20), matBrass);
    chimneyCrown.position.set(0, 3.22, -6.15);
    cabRig.add(chimneyCrown);

    // Volumetric Golden Headlamp Beam Cone cutting straight ahead into the foggy night!
    const beamMat = new THREE.MeshBasicMaterial({
      map: createBeamTexture(),
      color: 0xffe6a3,
      transparent: true,
      opacity: 0.36,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const beamCone = new THREE.Mesh(new THREE.ConeGeometry(4.2, 22, 24, 1, true), beamMat);
    beamCone.rotation.x = -Math.PI / 2;
    beamCone.position.set(0, 1.45, -18.2);
    cabRig.add(beamCone);

    // --- CAB INTERIOR FRAME (Mahogany Desk, Steel Side Pillars, Overhead Lamp, Brass Gauges & Throttle) ---
    // Overhead Curved Cab Roof Trim + Glowing Brass Ceiling Lantern
    const cabCeiling = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.55, 2.4), matCabSteel);
    cabCeiling.position.set(0, 3.45, -1.2);
    cabRig.add(cabCeiling);

    const ceilingTrim = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.06, 0.14), matBrass);
    ceilingTrim.position.set(0, 3.17, -1.65);
    cabRig.add(ceilingTrim);

    const ceilingBulb = new THREE.Mesh(new THREE.SphereGeometry(0.12, 16, 12), matLampBulb);
    ceilingBulb.position.set(0, 3.14, -1.05);
    cabRig.add(ceilingBulb);

    // Left & Right Sculpted Side Cabin Pillars with Brass Edge Moldings
    [-2.25, 2.25].forEach((px) => {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.65, 3.6, 1.5), matCabSteel);
      pillar.position.set(px, 1.9, -1.55);
      cabRig.add(pillar);

      const trim = new THREE.Mesh(new THREE.BoxGeometry(0.06, 3.4, 0.08), matBrass);
      trim.position.set(px + (px < 0 ? 0.33 : -0.33), 1.9, -1.52);
      cabRig.add(trim);
    });

    // Polished Mahogany Front Control Console Desk
    const consoleDesk = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.95, 1.15), matMahogany);
    consoleDesk.position.set(0, 1.05, -1.52);
    cabRig.add(consoleDesk);

    const consoleBrassLip = new THREE.Mesh(new THREE.BoxGeometry(4.62, 0.06, 0.09), matBrass);
    consoleBrassLip.position.set(0, 1.53, -0.96);
    cabRig.add(consoleBrassLip);

    // Engraved Brass Center Nameplate tucked on the front lip of the Conductor's Desk ("A & O · 2027")
    const deskPlaque = new THREE.Mesh(
      new THREE.PlaneGeometry(0.96, 0.16),
      new THREE.MeshStandardMaterial({
        map: createBrassPlaqueTexture("A & O  ·  FELIZ 2027"),
        metalness: 0.55,
        roughness: 0.28,
        emissive: 0x3b2a0c,
        emissiveIntensity: 0.25,
      })
    );
    deskPlaque.position.set(0, 1.54, -1.03);
    deskPlaque.rotation.x = -Math.PI * 0.45;
    cabRig.add(deskPlaque);

    // =========================================================
    // REAL 3D COLLECTOR'S MIDNIGHT-VELVET & GOLD ENVELOPE (Book-like 3D Craft!)
    // =========================================================
    envelopeGroup = new THREE.Group();
    envelopeGroup.position.set(0, 1.9, -1.66);
    cabRig.add(envelopeGroup);

    const envW = 0.98;
    const envH = 0.63;
    const matEnvNavy = new THREE.MeshStandardMaterial({
      color: 0x10203e,
      roughness: 0.48,
      metalness: 0.24,
    });
    const matEnvFront = new THREE.MeshStandardMaterial({
      map: createEnvelopeFaceTexture(),
      roughness: 0.38,
      metalness: 0.26,
      emissive: 0x0a152b,
      emissiveIntensity: 0.48,
    });
    const matEnvGoldLining = new THREE.MeshStandardMaterial({
      color: 0xf6d686,
      metalness: 0.86,
      roughness: 0.2,
      emissive: 0x5c3e0a,
      emissiveIntensity: 0.34,
    });

    // Gleaming beveled brushed-gold outer casing framing the thick velvet envelope
    const envRim = new THREE.Mesh(new THREE.BoxGeometry(envW + 0.032, envH + 0.032, 0.028), matBrass);
    envRim.position.z = -0.008;
    envelopeGroup.add(envRim);

    // Midnight-velvet body facing directly toward the camera (+Z)
    const envBody = new THREE.Mesh(new THREE.BoxGeometry(envW, envH, 0.03), [
      matEnvNavy,
      matEnvNavy,
      matEnvNavy,
      matEnvNavy,
      matEnvFront,
      matEnvNavy,
    ]);
    envBody.position.z = 0.005;
    envelopeGroup.add(envBody);

    // Real Textured 3D Collector's Letter Card tucked cleanly inside the velvet pocket!
    const slipTex = createLetterSlipTexture();
    const matSlipFront = new THREE.MeshStandardMaterial({
      map: slipTex,
      roughness: 0.52,
      metalness: 0.06,
      emissive: 0xffe8b6,
      emissiveIntensity: 0.18,
    });
    const matSlipEdge = new THREE.MeshStandardMaterial({
      color: 0xe6be62,
      metalness: 0.72,
      roughness: 0.28,
    });
    envelopeSlipMesh = new THREE.Mesh(
      new THREE.BoxGeometry(envW * 0.88, envH * 0.88, 0.008),
      [matSlipEdge, matSlipEdge, matSlipEdge, matSlipEdge, matSlipFront, matSlipFront]
    );
    envelopeSlipMesh.position.set(0, 0.0, -0.004);
    envelopeSlipMesh.visible = false;
    envelopeGroup.add(envelopeSlipMesh);

    // Hinged 3D Triangular Flap mounted along top-front edge (swings UP & OPEN toward the viewer!)
    envelopeFlapPivot = new THREE.Group();
    envelopeFlapPivot.position.set(0, envH * 0.5, 0.022);
    envelopeGroup.add(envelopeFlapPivot);

    const flapShape = new THREE.Shape();
    flapShape.moveTo(-envW * 0.5, 0);
    flapShape.lineTo(envW * 0.5, 0);
    flapShape.lineTo(0, -envH * 0.57);
    flapShape.closePath();

    const flapGeo = new THREE.ShapeGeometry(flapShape);

    const matFlapOuter = matEnvNavy.clone();
    matFlapOuter.side = THREE.FrontSide;
    matFlapOuter.emissive = new THREE.Color(0x0c1830);
    matFlapOuter.emissiveIntensity = 0.5;
    const flapOuter = new THREE.Mesh(flapGeo, matFlapOuter);
    flapOuter.position.z = 0.003;
    envelopeFlapPivot.add(flapOuter);

    const matFlapInner = matEnvGoldLining.clone();
    matFlapInner.side = THREE.BackSide;
    const flapInner = new THREE.Mesh(flapGeo.clone(), matFlapInner);
    flapInner.position.z = 0.001;
    envelopeFlapPivot.add(flapInner);

    // Fine gold V-trim edging along the triangular flap sides
    const edgeLen = Math.hypot(envW * 0.5, envH * 0.57);
    const edgeAng = Math.atan2(envH * 0.57, envW * 0.5);

    const flapEdgeL = new THREE.Mesh(new THREE.BoxGeometry(edgeLen, 0.012, 0.007), matBrass);
    flapEdgeL.position.set(-envW * 0.25, -envH * 0.285, 0.005);
    flapEdgeL.rotation.z = -edgeAng;
    envelopeFlapPivot.add(flapEdgeL);

    const flapEdgeR = new THREE.Mesh(new THREE.BoxGeometry(edgeLen, 0.012, 0.007), matBrass);
    flapEdgeR.position.set(envW * 0.25, -envH * 0.285, 0.005);
    flapEdgeR.rotation.z = edgeAng;
    envelopeFlapPivot.add(flapEdgeR);

    // Raised 3D Glossy Crimson Wax Seal ("A&O") framed in a gleaming brushed-gold ring!
    const sealTex = createWaxSealTexture();
    const sealGoldRing = new THREE.Mesh(new THREE.TorusGeometry(0.072, 0.009, 12, 28), matBrass);
    sealGoldRing.position.z = 0.004;
    const sealBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.068, 0.074, 0.018, 28),
      new THREE.MeshStandardMaterial({
        color: 0x9e162e,
        roughness: 0.24,
        metalness: 0.16,
        emissive: 0x420712,
        emissiveIntensity: 0.44,
      })
    );
    sealBase.rotation.x = Math.PI / 2;
    const sealFace = new THREE.Mesh(
      new THREE.CircleGeometry(0.066, 28),
      new THREE.MeshStandardMaterial({
        map: sealTex,
        roughness: 0.24,
        metalness: 0.18,
      })
    );
    sealFace.position.z = 0.01;

    envelopeSealMesh = new THREE.Group();
    envelopeSealMesh.add(sealGoldRing, sealBase, sealFace);
    envelopeSealMesh.position.set(0, -envH * 0.54, 0.012);
    envelopeFlapPivot.add(envelopeSealMesh);

    // Soft warm golden light pulled gently back from the steel arch (eliminates harsh circular hotspot!)
    envelopeGlowLight = new THREE.PointLight(0xffe09a, 1.5, 2.8, 1.8);
    envelopeGlowLight.position.set(0, 1.98, -1.05);
    cabRig.add(envelopeGlowLight);

    // Twin Analog Brass Pressure Gauges with Live Moving Needles!
    [
      { x: -1.18, label: "2026" },
      { x: 1.18, label: "2027" },
    ].forEach(({ x, label }) => {
      const gGroup = new THREE.Group();
      gGroup.position.set(x, 1.72, -1.48);
      gGroup.rotation.x = -0.18;
      cabRig.add(gGroup);

      const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.032, 12, 28), matBrass);
      gGroup.add(bezel);

      const back = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.14, 24), matDarkIron);
      back.rotation.x = Math.PI / 2;
      back.position.z = -0.07;
      gGroup.add(back);

      const dial = new THREE.Mesh(
        new THREE.CircleGeometry(0.195, 24),
        new THREE.MeshStandardMaterial({
          map: createGaugeDialTexture(label),
          emissive: 0xffe49e,
          emissiveIntensity: 0.28,
          roughness: 0.35,
        })
      );
      dial.position.z = 0.01;
      gGroup.add(dial);

      const needlePivot = new THREE.Group();
      needlePivot.position.z = 0.02;
      const needle = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.15, 0.01), new THREE.MeshBasicMaterial({ color: 0x8f1828 }));
      needle.position.y = 0.05;
      needlePivot.add(needle);
      gGroup.add(needlePivot);
      gaugeNeedles.push(needlePivot);
    });

    // Brass Steam Throttle Lever on the Right Console
    const throttleBase = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 0.45), matBrass);
    throttleBase.position.set(1.62, 1.56, -1.28);
    cabRig.add(throttleBase);

    const throttleArm = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.028, 0.52, 12), matBrass);
    throttleArm.position.set(1.62, 1.82, -1.32);
    throttleArm.rotation.x = -0.22;
    cabRig.add(throttleArm);

    const throttleKnob = new THREE.Mesh(new THREE.SphereGeometry(0.062, 16, 12), matMahogany);
    throttleKnob.position.set(1.62, 2.07, -1.38);
    cabRig.add(throttleKnob);

    // =========================================================
    // 4. RISING 3D STEAM FROM THE CHIMNEY AHEAD + 3D FALLING SNOW
    // =========================================================
    steamGroup = new THREE.Group();
    threeScene.add(steamGroup);
    steamTex = createSoftCloudTexture();

    const snowCount = 240;
    const snowPositions = new Float32Array(snowCount * 3);
    for (let i = 0; i < snowCount; i++) {
      snowPositions[i * 3] = (Math.random() - 0.5) * 28;
      snowPositions[i * 3 + 1] = 0.4 + Math.random() * 14;
      snowPositions[i * 3 + 2] = -2 - Math.random() * 44;
    }
    const snowGeoPts = new THREE.BufferGeometry();
    snowGeoPts.setAttribute("position", new THREE.BufferAttribute(snowPositions, 3));
    const snowMatPts = new THREE.PointsMaterial({
      map: steamTex,
      color: 0xeef6ff,
      size: 0.28,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    snowPoints = new THREE.Points(snowGeoPts, snowMatPts);
    threeScene.add(snowPoints);

    resize();
    return true;
  }

  function spawnFrontSteam() {
    if (!steamGroup || !steamTex || prefersReducedMotion) return;
    const mat = new THREE.SpriteMaterial({
      map: steamTex,
      color: 0xffecc6,
      transparent: true,
      opacity: 0.46,
      depthWrite: false,
    });
    const sp = new THREE.Sprite(mat);
    sp.scale.set(0.65, 0.65, 1);
    sp.position.set((Math.random() - 0.5) * 0.14, 3.35, -6.15);
    steamGroup.add(sp);
    steamPuffs.push({
      sprite: sp,
      mat,
      vx: (Math.random() - 0.5) * 0.015,
      vy: 0.036 + Math.random() * 0.016,
      vz: 0.085 + Math.random() * 0.035,
      grow: 0.048,
      life: 0,
      maxLife: 78,
      baseOpacity: 0.46,
    });
  }

  function resize() {
    if (!renderer || !camera) return;
    const w = window.innerWidth;
    const h = window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / Math.max(h, 1);
    camera.fov = w < 680 ? 60 : 48;
    camera.updateProjectionMatrix();
  }

  function animate(now) {
    if (!isActive || !renderer) return;
    rafId = requestAnimationFrame(animate);
    if (document.hidden) {
      lastTime = now;
      return;
    }

    const dt = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;
    const t = now * 0.001;

    // 1. Subtle interactive look-around inside the cab + gentle locomotive rail rhythm
    smoothPointer.x += (pointer.x - smoothPointer.x) * 0.05;
    smoothPointer.y += (pointer.y - smoothPointer.y) * 0.05;

    const bobY = prefersReducedMotion ? 0 : Math.sin(t * 6.2) * 0.014;
    const swayZ = prefersReducedMotion ? 0 : Math.sin(t * 2.1) * 0.004;

    if (cabRig) {
      cabRig.position.y = bobY;
      cabRig.rotation.z = swayZ;
    }

    // Subtle tactile hover lift & scale shimmer on the upright 3D envelope mounted on the boiler arch
    if (envelopeGroup) {
      const hoverLift = camZoomState.hover * 0.022;
      const idleFloat = letterState === "closed" && !prefersReducedMotion ? Math.sin(t * 2.2) * 0.006 : 0;
      envelopeGroup.position.y = 1.89 + hoverLift + idleFloat;
      const sc = 1 + camZoomState.hover * 0.055;
      envelopeGroup.scale.set(sc, sc, 1);
    }
    if (envelopeGlowLight) {
      envelopeGlowLight.intensity = 1.35 + camZoomState.hover * 1.2 + Math.sin(t * 2.4) * 0.18;
    }

    // Smoothly interpolate between Forward Cab View (camZoomState.t = 0) and 2nd Zoom straight toward the Envelope (t = 1)!
    const zt = camZoomState.t;
    const basePosX = smoothPointer.x * 0.24;
    const basePosY = 2.28 + bobY * 0.6 + smoothPointer.y * 0.1;
    const basePosZ = 0.42;

    const zoomPosX = smoothPointer.x * 0.04;
    const zoomPosY = 1.94 + bobY * 0.2;
    const zoomPosZ = -0.34;

    camera.position.set(
      basePosX + (zoomPosX - basePosX) * zt,
      basePosY + (zoomPosY - basePosY) * zt,
      basePosZ + (zoomPosZ - basePosZ) * zt
    );

    const baseLookX = smoothPointer.x * 2.2;
    const baseLookY = 1.88 + smoothPointer.y * 0.9;
    const baseLookZ = -26;

    const zoomLookX = 0;
    const zoomLookY = 1.88;
    const zoomLookZ = -1.71;

    camera.lookAt(
      baseLookX + (zoomLookX - baseLookX) * zt,
      baseLookY + (zoomLookY - baseLookY) * zt,
      baseLookZ + (zoomLookZ - baseLookZ) * zt
    );

    // Keep the clickable hotspot pixel-locked right over the 3D envelope on the mahogany desk!
    if (envelopeHotspot && envelopeGroup && letterState === "closed") {
      camera.updateMatrixWorld();
      envelopeGroup.getWorldPosition(projVec);
      projVec.project(camera);
      const sx = (projVec.x * 0.5 + 0.5) * window.innerWidth;
      const sy = (-projVec.y * 0.5 + 0.5) * window.innerHeight;
      envelopeHotspot.style.left = `${sx.toFixed(1)}px`;
      envelopeHotspot.style.top = `${sy.toFixed(1)}px`;
    }

    if (!prefersReducedMotion) {
      const forwardDist = 9.2 * dt;

      // Scroll wooden sleepers toward the cab
      for (let i = 0; i < sleepers.length; i++) {
        const s = sleepers[i];
        s.position.z += forwardDist;
        if (s.position.z > 2) s.position.z -= SLEEPER_SPAN;
      }

      // Scroll 3D snowy pine forest & glowing wayside lanterns past both windows!
      for (let i = 0; i < forestItems.length; i++) {
        const item = forestItems[i];
        item.position.z += forwardDist;
        if (item.position.z > 4) item.position.z -= FOREST_SPAN;
      }

      // 3D Snowflakes rushing softly toward the windshield
      if (snowPoints) {
        const arr = snowPoints.geometry.attributes.position.array;
        for (let i = 0; i < arr.length; i += 3) {
          arr[i + 1] -= 0.95 * dt;
          arr[i + 2] += 8.4 * dt;
          if (arr[i + 2] > 0.5 || arr[i + 1] < 0.1) {
            arr[i] = (Math.random() - 0.5) * 28;
            arr[i + 1] = 2.5 + Math.random() * 12;
            arr[i + 2] = -36 - Math.random() * 14;
          }
        }
        snowPoints.geometry.attributes.position.needsUpdate = true;
      }

      // Subtle living vibration on the twin brass pressure gauge needles
      gaugeNeedles.forEach((n, idx) => {
        n.rotation.z = -0.5 + idx * 0.9 + Math.sin(t * (2.4 + idx) + idx) * 0.14;
      });

      // Soft steam puffs rising from the front chimney ahead into the night sky
      steamCooldown -= dt;
      if (steamCooldown <= 0) {
        spawnFrontSteam();
        steamCooldown = 0.28;
      }
      for (let i = steamPuffs.length - 1; i >= 0; i--) {
        const p = steamPuffs[i];
        p.life++;
        p.sprite.position.x += p.vx * (dt * 60);
        p.sprite.position.y += p.vy * (dt * 60);
        p.sprite.position.z += p.vz * (dt * 60);
        const sc = p.sprite.scale.x + p.grow * (dt * 60);
        p.sprite.scale.set(sc, sc, 1);
        const frac = p.life / p.maxLife;
        p.mat.opacity = p.baseOpacity * (1 - frac * frac);
        if (p.life >= p.maxLife) {
          steamGroup.remove(p.sprite);
          p.mat.dispose();
          steamPuffs.splice(i, 1);
        }
      }
    }

    renderer.render(threeScene, camera);
  }

  function fireCelebrationSalvo() {
    magicParticles?.celebrate?.("stars");
    magicParticles?.celebrate?.("confetti");
    const w = window.innerWidth;
    const h = window.innerHeight;
    const shots = [
      { x: w * 0.26, y: h * 0.22, delay: 0, phrase: true, grand: true },
      { x: w * 0.74, y: h * 0.2, delay: 240, phrase: true, grand: true },
      { x: w * 0.5, y: h * 0.16, delay: 520, phrase: true, grand: true },
      { x: w * 0.35, y: h * 0.3, delay: 860, phrase: false, grand: false },
      { x: w * 0.65, y: h * 0.28, delay: 1120, phrase: true, grand: false },
    ];
    shots.forEach((s) => {
      setTimeout(() => {
        if (isActive) {
          launchCelebrationFirework(s.x, s.y, { phrase: s.phrase, grand: s.grand });
        }
      }, s.delay);
    });
  }

  function openEnvelopeAndLetter() {
    if (!isActive || letterState !== "closed") return;
    letterState = "opening";
    hydrateLetterContent();
    letterTimeline?.kill();

    if (envelopeHotspot) envelopeHotspot.hidden = true;

    if (prefersReducedMotion) {
      camZoomState.t = 1;
      camZoomState.hover = 0;
      if (envelopeFlapPivot) envelopeFlapPivot.rotation.x = -2.45;
      if (envelopeSealMesh) envelopeSealMesh.scale.setScalar(0.001);
      if (parchmentStage) parchmentStage.hidden = false;
      if (backdropScrim) gsap.set(backdropScrim, { opacity: 1 });
      if (folioWrap) gsap.set(folioWrap, { opacity: 1, y: 0, scale: 1 });
      if (cabinBottomBar) cabinBottomBar.hidden = true;
      letterState = "open";
      return;
    }

    const tl = gsap.timeline({
      onComplete: () => {
        letterState = "open";
      },
    });
    letterTimeline = tl;

    // 1. Gently fade bottom cab bar + execute REAL 2nd 3D camera zoom down onto the console envelope!
    if (cabinBottomBar) {
      tl.to(
        cabinBottomBar,
        {
          opacity: 0,
          y: 12,
          duration: 0.3,
          ease: "power2.in",
          onComplete: () => {
            cabinBottomBar.hidden = true;
          },
        },
        0
      );
    }

    tl.to(camZoomState, { t: 1, hover: 0, duration: 0.96, ease: "power3.inOut" }, 0);

    // 2. Wax seal bursts into golden sparks right as the 2nd zoom arrives close to the envelope!
    tl.add(() => {
      if (!isActive) return;
      burstGoldSparkles(window.innerWidth * 0.5, window.innerHeight * 0.56, 36, "#f8d878");
      burstGoldSparkles(window.innerWidth * 0.5, window.innerHeight * 0.56, 18, "#e64a66");
    }, 0.72);

    if (envelopeSealMesh) {
      tl.to(
        envelopeSealMesh.scale,
        { x: 0.01, y: 0.01, z: 0.01, duration: 0.24, ease: "back.in(1.8)" },
        0.72
      );
    }

    // 3. Real 3D triangular envelope flap swings UP & OPEN with damped elastic settle (like our 3D Book!)
    if (envelopeFlapPivot) {
      tl.to(
        envelopeFlapPivot.rotation,
        { x: -2.85, duration: 0.62, ease: "back.out(1.22)" },
        0.72
      );
    }
    // 4. Real textured 3D Letter Card slides physically UP & OUT of the velvet pocket toward the viewer!
    if (envelopeSlipMesh) {
      tl.add(() => {
        envelopeSlipMesh.visible = true;
        envelopeSlipMesh.position.set(0, 0.02, 0.022);
        envelopeSlipMesh.rotation.set(-0.08, 0, 0);
        envelopeSlipMesh.scale.set(0.96, 0.96, 1);
      }, 0.94);
      tl.to(
        envelopeSlipMesh.position,
        { y: 0.42, z: 0.24, duration: 0.64, ease: "power3.out" },
        0.94
      );
      tl.to(
        envelopeSlipMesh.rotation,
        { x: 0, duration: 0.56, ease: "power2.out" },
        0.98
      );
      tl.to(
        envelopeSlipMesh.scale,
        { x: 1.18, y: 1.18, duration: 0.58, ease: "power2.out" },
        1.02
      );
    }

    // 5. Modern Collector's Letter Sheet unfolds seamlessly 1:1 from the rising 3D letter card!
    tl.add(() => {
      if (!isActive) return;
      const scrollBox = parchmentCard?.querySelector(".letter-scroll-inner");
      if (scrollBox) scrollBox.scrollTop = 0;
      const progBar = document.getElementById("letter-read-progress");
      if (progBar) progBar.style.width = "0%";
      if (parchmentStage) parchmentStage.hidden = false;
      if (backdropScrim) {
        gsap.fromTo(backdropScrim, { opacity: 0 }, { opacity: 1, duration: 0.58, ease: "power2.out" });
      }
      if (folioWrap) {
        gsap.fromTo(
          folioWrap,
          { opacity: 0, y: 54, scale: 0.84 },
          { opacity: 1, y: 0, scale: 1, duration: 0.68, ease: "power3.out" }
        );
      }
      if (parchmentCard) {
        gsap.fromTo(
          parchmentCard,
          { rotateX: 16, rotateY: -5, z: -60 },
          { rotateX: 1.4, rotateY: -1.4, z: 0, duration: 0.86, ease: "power3.out" }
        );
      }
    }, 1.32);

    tl.to({}, { duration: 0.72 });
  }

  function closeLetterBackToCab() {
    if (!isActive || letterState !== "open") return;
    letterState = "closing";
    letterTimeline?.kill();

    if (prefersReducedMotion) {
      if (parchmentStage) parchmentStage.hidden = true;
      if (backdropScrim) gsap.set(backdropScrim, { opacity: 0 });
      if (envelopeFlapPivot) envelopeFlapPivot.rotation.x = 0;
      if (envelopeSlipMesh) {
        envelopeSlipMesh.visible = false;
        envelopeSlipMesh.position.set(0, 0, -0.004);
      }
      if (envelopeSealMesh) envelopeSealMesh.scale.setScalar(1);
      camZoomState.t = 0;
      if (envelopeHotspot) envelopeHotspot.hidden = false;
      if (cabinBottomBar) {
        cabinBottomBar.hidden = false;
        gsap.set(cabinBottomBar, { opacity: 1, y: 0 });
      }
      letterState = "closed";
      return;
    }

    const tl = gsap.timeline({
      onComplete: () => {
        letterState = "closed";
        if (envelopeHotspot && isActive) {
          envelopeHotspot.hidden = false;
          gsap.fromTo(envelopeHotspot, { opacity: 0 }, { opacity: 1, duration: 0.35, ease: "power2.out" });
        }
      },
    });
    letterTimeline = tl;

    if (backdropScrim) {
      tl.to(backdropScrim, { opacity: 0, duration: 0.38, ease: "power2.in" }, 0);
    }
    if (folioWrap) {
      tl.to(
        folioWrap,
        {
          opacity: 0,
          y: 42,
          scale: 0.86,
          duration: 0.38,
          ease: "power2.in",
          onComplete: () => {
            if (parchmentStage) parchmentStage.hidden = true;
          },
        },
        0
      );
    }

    if (envelopeSlipMesh) {
      tl.to(envelopeSlipMesh.position, { y: 0.04, z: -0.004, duration: 0.32, ease: "power2.inOut" }, 0.22);
      tl.add(() => {
        envelopeSlipMesh.visible = false;
      }, 0.54);
    }
    if (envelopeFlapPivot) {
      tl.to(envelopeFlapPivot.rotation, { x: 0, duration: 0.44, ease: "power2.inOut" }, 0.34);
    }
    if (envelopeSealMesh) {
      tl.to(envelopeSealMesh.scale, { x: 1, y: 1, z: 1, duration: 0.3, ease: "back.out(1.6)" }, 0.62);
    }

    // Smooth reverse 3D dolly BACK UP to full forward Conductor's Cab view!
    tl.to(camZoomState, { t: 0, duration: 0.92, ease: "power3.inOut" }, 0.36);

    if (cabinBottomBar) {
      tl.add(() => {
        cabinBottomBar.hidden = false;
      }, 0.68);
      tl.fromTo(
        cabinBottomBar,
        { opacity: 0, y: 12 },
        { opacity: 1, y: 0, duration: 0.45, ease: "power3.out" },
        0.7
      );
    }
  }

  function enter() {
    isActive = true;
    letterState = "closed";
    letterTimeline?.kill();
    camZoomState.t = 0;
    camZoomState.hover = 0;

    hydrateLetterContent();
    sceneEl.hidden = false;
    gsap.set(sceneEl, { opacity: 1, y: 0 });
    if (parchmentStage) parchmentStage.hidden = true;
    if (backdropScrim) gsap.set(backdropScrim, { opacity: 0 });
    if (envelopeHotspot) {
      envelopeHotspot.hidden = false;
      gsap.set(envelopeHotspot, { opacity: 1 });
    }
    if (cabinBottomBar) {
      cabinBottomBar.hidden = false;
      gsap.set(cabinBottomBar, { opacity: 1, y: 0 });
    }

    magicParticles?.setAmbientFocus(null, "#f6d884");

    if (initThreeCabin()) {
      if (envelopeFlapPivot) envelopeFlapPivot.rotation.x = 0;
      if (envelopeSlipMesh) {
        envelopeSlipMesh.visible = false;
        envelopeSlipMesh.position.set(0, 0, -0.004);
      }
      if (envelopeSealMesh) envelopeSealMesh.scale.setScalar(1);
      resize();
      lastTime = performance.now();
      if (!rafId) rafId = requestAnimationFrame(animate);
    }

    showCoachGuide("letter", { delay: 0.36 });
  }

  function hide() {
    isActive = false;
    hideCoachGuide();
    letterTimeline?.kill();
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    renderer?.clear();
    sceneEl.hidden = true;
  }

  function reset() {
    letterState = "closed";
    letterTimeline?.kill();
    camZoomState.t = 0;
    camZoomState.hover = 0;
    if (parchmentStage) parchmentStage.hidden = true;
    if (backdropScrim) gsap.set(backdropScrim, { opacity: 0 });
    if (envelopeHotspot) envelopeHotspot.hidden = false;
    if (cabinBottomBar) {
      cabinBottomBar.hidden = false;
      gsap.set(cabinBottomBar, { opacity: 1, y: 0 });
    }
    if (envelopeFlapPivot) envelopeFlapPivot.rotation.x = 0;
    if (envelopeSlipMesh) {
      envelopeSlipMesh.visible = false;
      envelopeSlipMesh.position.set(0, 0, -0.004);
    }
    if (envelopeSealMesh) envelopeSealMesh.scale.setScalar(1);
  }

  function leaveToHub() {
    letterTimeline?.kill();
    if (prefersReducedMotion) {
      hide();
      onReturnToHub?.();
      return;
    }
    const portalVeil = document.getElementById("portal-transition-veil");
    if (portalVeil) {
      portalVeil.classList.remove("is-fire", "is-gold-mist");
      portalVeil.hidden = false;
      gsap.killTweensOf(portalVeil);
      gsap.fromTo(portalVeil, { opacity: 0 }, { opacity: 1, duration: 0.42, ease: "power2.in" });
    }
    gsap.to(sceneEl, {
      opacity: 0,
      scale: 0.98,
      duration: 0.4,
      ease: "power2.in",
      onComplete: () => {
        hide();
        gsap.set(sceneEl, { opacity: 1, scale: 1 });
        onReturnToHub?.();
      },
    });
  }

  window.addEventListener("resize", () => {
    if (isActive) resize();
  });

  window.addEventListener(
    "pointermove",
    (e) => {
      if (!isActive) return;
      const nx = (e.clientX / window.innerWidth - 0.5) * 2;
      const ny = (0.5 - e.clientY / window.innerHeight) * 2;
      pointer.x = nx;
      pointer.y = ny;

      // Tactile 3D tilt & specular light sheen tracking the pointer across the open collector's letter!
      if (letterState === "open" && parchmentCard && !prefersReducedMotion) {
        const rect = parchmentCard.getBoundingClientRect();
        const lx = Math.max(0, Math.min(100, ((e.clientX - rect.left) / Math.max(rect.width, 1)) * 100));
        const ly = Math.max(0, Math.min(100, ((e.clientY - rect.top) / Math.max(rect.height, 1)) * 100));
        parchmentCard.style.setProperty("--lsheen-x", `${lx.toFixed(1)}%`);
        parchmentCard.style.setProperty("--lsheen-y", `${ly.toFixed(1)}%`);
        gsap.to(parchmentCard, {
          rotateY: nx * 5.2,
          rotateX: ny * 4.2,
          duration: 0.55,
          ease: "power2.out",
          overwrite: "auto",
        });
      }
    },
    { passive: true }
  );

  envelopeHotspot?.addEventListener("mouseenter", () => {
    if (letterState === "closed") gsap.to(camZoomState, { hover: 1, duration: 0.32, ease: "power2.out" });
  });
  envelopeHotspot?.addEventListener("mouseleave", () => {
    if (letterState === "closed") gsap.to(camZoomState, { hover: 0, duration: 0.35, ease: "power2.out" });
  });
  envelopeHotspot?.addEventListener("click", openEnvelopeAndLetter);
  closeLetterBtn?.addEventListener("click", closeLetterBackToCab);
  foldLetterBtn?.addEventListener("click", closeLetterBackToCab);

  const scrollBoxEl = parchmentCard?.querySelector(".letter-scroll-inner");
  const readProgressEl = document.getElementById("letter-read-progress");
  scrollBoxEl?.addEventListener(
    "scroll",
    () => {
      if (!readProgressEl) return;
      const max = scrollBoxEl.scrollHeight - scrollBoxEl.clientHeight;
      const pct = max > 0 ? Math.min(100, (scrollBoxEl.scrollTop / max) * 100) : 0;
      readProgressEl.style.width = `${pct.toFixed(1)}%`;
    },
    { passive: true }
  );

  window.addEventListener("keydown", (e) => {
    if (!isActive || isCoachGuideOpen()) return;
    if (e.key === "Escape" && letterState === "open") closeLetterBackToCab();
  });

  celebrateBtn?.addEventListener("click", fireCelebrationSalvo);
  returnBtn?.addEventListener("click", leaveToHub);
  replayBtn?.addEventListener("click", () => {
    hide();
    onReplay?.();
  });

  return { enter, hide, reset };
}
