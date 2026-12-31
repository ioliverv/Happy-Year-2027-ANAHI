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
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smoothstep = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
function coverSwingEase(p) {
  const u = clamp01(p / 0.44);
  const eased = u * u * (3 - 2 * u);
  if (p > 0.44) {
    const over = p - 0.44;
    return Math.min(1.035, 1 + 0.032 * Math.sin(over * 42) * Math.exp(-over * 12));
  }
  return eased;
}

export function initLetterScene({ onReturnToHub, magicParticles } = {}) {
  const sceneEl = document.getElementById("scene-letter");
  const canvas = document.getElementById("letter-cabin-canvas");
  const kickerEl = document.getElementById("letter-kicker");
  const subtitleEl = document.getElementById("letter-subtitle");
  const headerTopEl = sceneEl?.querySelector(".cabin-hud-top");
  const envelopeHotspot = document.getElementById("cabin-envelope-hotspot");
  const dragHintEl = document.getElementById("card3d-drag-hint");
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
  const readCardBtn = document.getElementById("letter-read-card-btn");
  const closeCardBtn = document.getElementById("letter-close-card-btn");
  const celebrateBtn = document.getElementById("letter-celebrate-btn");
  const returnBtn = document.getElementById("letter-return-btn");

  if (!sceneEl || !canvas) return null;

  const cfg = CONTENT.letter || {};
  if (kickerEl) kickerEl.textContent = "Rumbo al 2027";

  function hydrateLetterContent() {
    if (dateLabelEl && cfg.dateLabel) dateLabelEl.textContent = cfg.dateLabel;
    if (salutationEl && cfg.salutation) salutationEl.textContent = cfg.salutation;
    if (closingEl) {
      const closingTxt = (cfg.closing || "").trim();
      closingEl.textContent = closingTxt;
      closingEl.hidden = !closingTxt;
    }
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

  // Interactive 3D Pop-Up Card State ("closed" | "opening" | "open" | "reading" | "closing")
  let letterState = "closed";
  let envelopeGroup = null;
  let coverPivot = null;
  let dioramaRoot = null;
  let frontFlapPivot = null;
  let leftWingPivot = null;
  let rightWingPivot = null;
  let topStarMesh = null;
  let miniSmokePuffs = [];
  let miniOrbitStars = [];
  let miniTrainGroup = null;
  let miniDioramaStage = null;
  let recessFrame = null;
  let marqueeMeshes = [];
  let dioramaLayers = [];
  let cardConfettiMesh = null;
  let cardConfettiData = [];
  let confettiTriggered = false;
  let hasDraggedBook = false;
  let envelopeGlowLight = null;
  const CARD_W = 0.98;
  const CARD_H = 0.65;
  const camZoomState = { t: 0, hover: 0, p: 0, read: 0, starSpin: 0 };
  const cardDrag = {
    active: false,
    lastX: 0,
    lastY: 0,
    rotY: 0,
    rotX: 0,
    targetRotY: 0,
    targetRotX: 0,
    zoom: 1,
    targetZoom: 1,
  };
  const projVec = new THREE.Vector3();
  const dummyObj = new THREE.Object3D();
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

  function makeCardCanvasTex(w, h, drawFn) {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const g = c.getContext("2d");
    drawFn(g, w, h);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }

  // 1b. Engraved Collector's Book Back Cover (visible when you rotate the mini-book 360°!)
  function createBookBackTexture() {
    return makeCardCanvasTex(768, 512, (g, w, h) => {
      const bg = g.createLinearGradient(0, 0, w, h);
      bg.addColorStop(0, "#121f3d");
      bg.addColorStop(0.5, "#0a1226");
      bg.addColorStop(1, "#060b18");
      g.fillStyle = bg;
      g.fillRect(0, 0, w, h);

      g.strokeStyle = "#efd07d";
      g.lineWidth = 6;
      g.strokeRect(22, 22, w - 44, h - 44);
      g.strokeStyle = "rgba(246, 220, 146, 0.44)";
      g.lineWidth = 2;
      g.strokeRect(36, 36, w - 72, h - 72);

      // Central engraved gold crest
      g.strokeStyle = "#f2d17c";
      g.lineWidth = 3;
      g.beginPath();
      g.arc(w / 2, h / 2 - 14, 72, 0, Math.PI * 2);
      g.stroke();
      g.strokeStyle = "rgba(242, 209, 124, 0.45)";
      g.lineWidth = 1.5;
      g.setLineDash([4, 6]);
      g.beginPath();
      g.arc(w / 2, h / 2 - 14, 86, 0, Math.PI * 2);
      g.stroke();
      g.setLineDash([]);

      g.fillStyle = "#fce7ae";
      g.font = '700 44px "Cinzel", Georgia, serif';
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText("A&O", w / 2, h / 2 - 18);

      g.fillStyle = "#e6be66";
      g.font = '600 18px "Cinzel", Georgia, serif';
      g.fillText("✦  2027  ✦", w / 2, h / 2 + 24);

      g.fillStyle = "rgba(255, 244, 212, 0.84)";
      g.font = 'italic 600 26px "Cormorant Garamond", Georgia, serif';
      g.fillText("Hecho con todo mi cariño para Anahí", w / 2, h - 76);
    });
  }

  // 1. Quilted Midnight & Gold Foil Inner Lining (back of cover + outer wings)
  function createQuiltedLiningTexture() {
    return makeCardCanvasTex(512, 340, (g, w, h) => {
      const grad = g.createLinearGradient(0, 0, w, h);
      grad.addColorStop(0, "#15254a");
      grad.addColorStop(0.5, "#0d1834");
      grad.addColorStop(1, "#081024");
      g.fillStyle = grad;
      g.fillRect(0, 0, w, h);

      g.strokeStyle = "rgba(240, 206, 120, 0.16)";
      g.lineWidth = 1.2;
      const step = 30;
      for (let x = -h; x < w + h; x += step) {
        g.beginPath();
        g.moveTo(x, 0);
        g.lineTo(x + h, h);
        g.stroke();
        g.beginPath();
        g.moveTo(x + h, 0);
        g.lineTo(x, h);
        g.stroke();
      }
      g.strokeStyle = "#e8c266";
      g.lineWidth = 5;
      g.strokeRect(14, 14, w - 28, h - 28);
      g.strokeStyle = "rgba(248, 224, 154, 0.45)";
      g.lineWidth = 1.5;
      g.strokeRect(24, 24, w - 48, h - 48);
    });
  }

  // 2. Signature Shadowbox Cover inspired by Feliz Navidad 2026 (obsidian/midnight + gold sunbursts + illuminated arch!)
  function createPopCardCoverTexture() {
    return makeCardCanvasTex(1024, 680, (g, w, h) => {
      const bg = g.createLinearGradient(0, 0, w, h);
      bg.addColorStop(0, "#111a33");
      bg.addColorStop(0.5, "#0a1124");
      bg.addColorStop(1, "#060a16");
      g.fillStyle = bg;
      g.fillRect(0, 0, w, h);

      // Warm golden radial sheen behind the central arched window
      const glow = g.createRadialGradient(w * 0.5, h * 0.5, 42, w * 0.5, h * 0.5, 360);
      glow.addColorStop(0, "rgba(255, 220, 126, 0.28)");
      glow.addColorStop(0.55, "rgba(240, 190, 92, 0.08)");
      glow.addColorStop(1, "rgba(240, 190, 92, 0)");
      g.fillStyle = glow;
      g.fillRect(0, 0, w, h);

      // Double champagne-gold Art-Deco outer border
      g.strokeStyle = "#f2cf78";
      g.lineWidth = 7;
      g.strokeRect(24, 24, w - 48, h - 48);
      g.strokeStyle = "rgba(246, 220, 146, 0.48)";
      g.lineWidth = 2;
      g.strokeRect(42, 42, w - 84, h - 84);

      // Gold sunburst corner rays (iconic Feliz Navidad 2026 detail!)
      const corners = [
        [54, 54, 0, Math.PI * 0.5],
        [w - 54, 54, Math.PI * 0.5, Math.PI],
        [w - 54, h - 54, Math.PI, Math.PI * 1.5],
        [54, h - 54, Math.PI * 1.5, Math.PI * 2],
      ];
      g.strokeStyle = "rgba(246, 214, 128, 0.62)";
      g.lineWidth = 2.4;
      corners.forEach(([cx, cy, a0, a1]) => {
        for (let i = 0; i <= 6; i++) {
          const ang = a0 + ((a1 - a0) * i) / 6;
          const len = i % 2 === 0 ? 74 : 46;
          g.beginPath();
          g.moveTo(cx, cy);
          g.lineTo(cx + Math.cos(ang) * len, cy + Math.sin(ang) * len);
          g.stroke();
        }
        g.fillStyle = "#fce4a2";
        g.beginPath();
        g.arc(cx, cy, 5.5, 0, Math.PI * 2);
        g.fill();
      });

      // Central Arched Theater Window with Velvet Curtains & Warm 2027 Glow
      const ax = w * 0.5;
      const archW = 340;
      const archTopY = 148;
      const archBotY = 532;
      const archR = archW * 0.5;
      const archCenterY = archTopY + archR;

      g.save();
      g.beginPath();
      g.arc(ax, archCenterY, archR, Math.PI, 0);
      g.lineTo(ax + archR, archBotY);
      g.lineTo(ax - archR, archBotY);
      g.closePath();
      g.clip();

      const sky = g.createRadialGradient(ax, archCenterY + 34, 14, ax, archCenterY + 34, 240);
      sky.addColorStop(0, "#fff2c6");
      sky.addColorStop(0.42, "#354e84");
      sky.addColorStop(1, "#0b142c");
      g.fillStyle = sky;
      g.fillRect(ax - archR, archTopY, archW, archBotY - archTopY);

      // Crimson-burgundy velvet drapes framing inside the window arch
      g.fillStyle = "#6e1326";
      g.beginPath();
      g.moveTo(ax - archR, archTopY);
      g.quadraticCurveTo(ax - archR + 72, archCenterY + 55, ax - archR + 20, archBotY);
      g.lineTo(ax - archR, archBotY);
      g.closePath();
      g.fill();

      g.beginPath();
      g.moveTo(ax + archR, archTopY);
      g.quadraticCurveTo(ax + archR - 72, archCenterY + 55, ax + archR - 20, archBotY);
      g.lineTo(ax + archR, archBotY);
      g.closePath();
      g.fill();

      // Golden twinkle stars inside arch
      g.fillStyle = "#fff8dc";
      [[ax - 70, 232], [ax + 78, 224], [ax - 44, 274], [ax + 52, 268], [ax, 206]].forEach(([sx, sy], idx) => {
        g.beginPath();
        g.arc(sx, sy, idx === 4 ? 4.2 : 2.5, 0, Math.PI * 2);
        g.fill();
      });

      // Glowing 2027 gold foil centerpiece
      const yrGrad = g.createLinearGradient(0, 290, 0, 410);
      yrGrad.addColorStop(0, "#fff9de");
      yrGrad.addColorStop(0.5, "#f5cc66");
      yrGrad.addColorStop(1, "#c88d22");
      g.fillStyle = yrGrad;
      g.font = '700 104px "Cinzel", Georgia, serif';
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.shadowColor = "rgba(255, 214, 108, 0.85)";
      g.shadowBlur = 22;
      g.fillText("2027", ax, 358);
      g.shadowBlur = 0;

      g.fillStyle = "#fff6db";
      g.font = '600 18px "Cinzel", Georgia, serif';
      g.fillText("✦  FELIZ AÑO NUEVO  ✦", ax, 438);
      g.restore();

      // Gold rim tracing the arch opening
      g.strokeStyle = "#f7dc92";
      g.lineWidth = 6;
      g.beginPath();
      g.arc(ax, archCenterY, archR, Math.PI, 0);
      g.lineTo(ax + archR, archBotY);
      g.lineTo(ax - archR, archBotY);
      g.closePath();
      g.stroke();

      // Header & footer foil inscriptions
      g.fillStyle = "#fce7ae";
      g.font = '700 28px "Cinzel", Georgia, serif';
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText("✦   PARA ANAHÍ   ✦", ax, 96);

      g.fillStyle = "#fff4d2";
      g.font = 'italic 600 42px "Cormorant Garamond", Georgia, serif';
      g.fillText("Anahí & Oliver", ax, 594);
    });
  }

  // 3. Pop-Up Layer 1: Starry Night Sky + Crescent Moon + Golden Fireworks
  function createPopSkyLayerTexture() {
    return makeCardCanvasTex(768, 480, (g, w, h) => {
      const bg = g.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, "#0c1836");
      bg.addColorStop(0.65, "#192d5c");
      bg.addColorStop(1, "#2a447c");
      g.fillStyle = bg;
      g.fillRect(0, 0, w, h);

      // Crescent moon
      g.save();
      g.fillStyle = "#fff6d4";
      g.shadowColor = "rgba(255, 226, 134, 0.85)";
      g.shadowBlur = 24;
      g.beginPath();
      g.arc(140, 108, 38, 0, Math.PI * 2);
      g.fill();
      g.shadowBlur = 0;
      g.fillStyle = "#102046";
      g.beginPath();
      g.arc(156, 100, 34, 0, Math.PI * 2);
      g.fill();
      g.restore();

      // Starburst fireworks
      const bursts = [
        { x: 610, y: 112, r: 58, col: "#ffe394" },
        { x: 384, y: 86, r: 44, col: "#ffd2a6" },
        { x: 520, y: 174, r: 34, col: "#fff5ce" },
      ];
      bursts.forEach(({ x, y, r, col }) => {
        g.strokeStyle = col;
        g.lineWidth = 2;
        for (let i = 0; i < 16; i++) {
          const a = (i / 16) * Math.PI * 2;
          g.beginPath();
          g.moveTo(x + Math.cos(a) * 8, y + Math.sin(a) * 8);
          g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
          g.stroke();
        }
      });

      // Tiny sparkling stars
      g.fillStyle = "#fff9e2";
      for (let i = 0; i < 42; i++) {
        const sx = ((i * 193) % (w - 40)) + 20;
        const sy = ((i * 97) % (h - 140)) + 18;
        g.beginPath();
        g.arc(sx, sy, (i % 3) * 0.9 + 1.1, 0, Math.PI * 2);
        g.fill();
      }
    });
  }

  // 4. Pop-Up Layer 2: Scalloped Gold Proscenium Arch + Velvet Theater Curtains (transparent cutout center!)
  function createPopProsceniumTexture() {
    return makeCardCanvasTex(768, 480, (g, w, h) => {
      g.clearRect(0, 0, w, h);

      // Left & right sculpted burgundy-velvet curtains with gold trim
      const drawCurtain = (left) => {
        const grad = g.createLinearGradient(left ? 0 : w, 0, left ? 160 : w - 160, 0);
        grad.addColorStop(0, "#4c0b19");
        grad.addColorStop(0.6, "#881930");
        grad.addColorStop(1, "#5c1020");
        g.fillStyle = grad;
        g.beginPath();
        if (left) {
          g.moveTo(0, 0);
          g.lineTo(174, 0);
          g.quadraticCurveTo(106, h * 0.52, 134, h);
          g.lineTo(0, h);
        } else {
          g.moveTo(w, 0);
          g.lineTo(w - 174, 0);
          g.quadraticCurveTo(w - 106, h * 0.52, w - 134, h);
          g.lineTo(w, h);
        }
        g.closePath();
        g.fill();
        g.strokeStyle = "#f2cf78";
        g.lineWidth = 4;
        g.stroke();
      };
      drawCurtain(true);
      drawCurtain(false);

      // Top scalloped gold-rimmed midnight banner arch
      g.fillStyle = "#0e1a36";
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(w, 0);
      g.lineTo(w, 96);
      g.quadraticCurveTo(w * 0.5, 146, 0, 96);
      g.closePath();
      g.fill();

      g.strokeStyle = "#f4d37e";
      g.lineWidth = 5;
      g.beginPath();
      g.moveTo(0, 94);
      g.quadraticCurveTo(w * 0.5, 144, w, 94);
      g.stroke();

      g.fillStyle = "#fff3cf";
      g.font = '700 28px "Cinzel", Georgia, serif';
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText("✦  FELIZ AÑO NUEVO 2027  ✦", w * 0.5, 56);
    });
  }

  // 5. Pop-Up Layer 3: Die-Cut Paper 2027 Midnight Express Locomotive + Glowing Windows + Nameplate
  function createPopTrainCutoutTexture() {
    return makeCardCanvasTex(768, 440, (g, w, h) => {
      g.clearRect(0, 0, w, h);

      // Golden 2027 floating over the train
      const yr = g.createLinearGradient(0, 42, 0, 148);
      yr.addColorStop(0, "#fff8db");
      yr.addColorStop(0.55, "#f3c862");
      yr.addColorStop(1, "#c2861c");
      g.fillStyle = yr;
      g.font = '700 108px "Cinzel", Georgia, serif';
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.shadowColor = "rgba(255, 212, 108, 0.72)";
      g.shadowBlur = 18;
      g.fillText("2027", w * 0.5, 114);
      g.shadowBlur = 0;

      // Midnight Express paper-craft train silhouette
      g.save();
      g.translate(w * 0.5, 286);

      g.fillStyle = "#14274f";
      g.strokeStyle = "#f4d482";
      g.lineWidth = 4;
      g.beginPath();
      g.roundRect(-245, -58, 300, 96, 10);
      g.fill();
      g.stroke();

      g.fillStyle = "#0c1936";
      g.beginPath();
      g.roundRect(50, -46, 162, 84, 12);
      g.fill();
      g.stroke();

      g.fillStyle = "#0a142b";
      g.fillRect(156, -94, 30, 50);
      g.strokeRect(156, -94, 30, 50);
      g.fillStyle = "#f0d07a";
      g.beginPath();
      g.arc(112, -48, 18, Math.PI, 0);
      g.fill();

      for (let i = 0; i < 4; i++) {
        const wx = -220 + i * 67;
        const wg = g.createRadialGradient(wx + 21, -14, 3, wx + 21, -14, 32);
        wg.addColorStop(0, "#fffef0");
        wg.addColorStop(0.55, "#ffd472");
        wg.addColorStop(1, "#c8791c");
        g.fillStyle = wg;
        g.beginPath();
        g.roundRect(wx, -38, 42, 46, [18, 18, 4, 4]);
        g.fill();
        g.strokeStyle = "#f7dc92";
        g.lineWidth = 2.2;
        g.stroke();
      }

      const beam = g.createRadialGradient(224, -10, 3, 224, -10, 62);
      beam.addColorStop(0, "rgba(255, 252, 224, 0.96)");
      beam.addColorStop(0.45, "rgba(255, 214, 114, 0.42)");
      beam.addColorStop(1, "rgba(255, 214, 114, 0)");
      g.fillStyle = beam;
      g.beginPath();
      g.arc(224, -10, 62, 0, Math.PI * 2);
      g.fill();

      [-196, -118, -28, 82, 136, 184].forEach((cx) => {
        g.fillStyle = "#091224";
        g.strokeStyle = "#f2d27e";
        g.lineWidth = 3;
        g.beginPath();
        g.arc(cx, 44, 18, 0, Math.PI * 2);
        g.fill();
        g.stroke();
      });
      g.restore();

      // Snowy foreground ribbon + nameplate
      g.fillStyle = "#edf4fc";
      g.beginPath();
      g.moveTo(28, h);
      g.quadraticCurveTo(w * 0.28, h - 54, w * 0.5, h - 42);
      g.quadraticCurveTo(w * 0.72, h - 54, w - 28, h);
      g.closePath();
      g.fill();

      g.fillStyle = "#0d1a34";
      g.strokeStyle = "#f4d482";
      g.lineWidth = 2.5;
      g.beginPath();
      g.roundRect(w / 2 - 165, h - 46, 330, 34, 17);
      g.fill();
      g.stroke();
      g.fillStyle = "#fff4d2";
      g.font = '700 16px "Cinzel", Georgia, serif';
      g.fillText("✦  ANAHÍ & OLIVER · 2027  ✦", w / 2, h - 29);
    });
  }

  // 6. Tri-Fold Archival Cotton Parchment Sheet Texture (Crisp, dark, high-contrast ink + heart & star motif!)
  function createParchmentPanelTexture(panelKind) {
    return makeCardCanvasTex(512, 460, (g, w, h) => {
      const bg = g.createLinearGradient(0, 0, w, h);
      bg.addColorStop(0, "#fffdf8");
      bg.addColorStop(0.55, "#f9f0dc");
      bg.addColorStop(1, "#eedbb6");
      g.fillStyle = bg;
      g.fillRect(0, 0, w, h);

      // Recessed inner window frame effect + double engraved gold & burgundy border
      g.strokeStyle = "rgba(84, 52, 14, 0.22)";
      g.lineWidth = 10;
      g.strokeRect(5, 5, w - 10, h - 10);

      g.strokeStyle = "#b88224";
      g.lineWidth = 4.5;
      g.strokeRect(16, 16, w - 32, h - 32);
      g.strokeStyle = "rgba(138, 22, 44, 0.65)";
      g.lineWidth = 2;
      g.strokeRect(27, 27, w - 54, h - 54);

      if (panelKind === "left") {
        const cr = g.createLinearGradient(w - 22, 0, w, 0);
        cr.addColorStop(0, "rgba(96, 62, 16, 0)");
        cr.addColorStop(1, "rgba(96, 62, 16, 0.24)");
        g.fillStyle = cr;
        g.fillRect(w - 22, 0, 22, h);
      } else if (panelKind === "right") {
        const cr = g.createLinearGradient(0, 0, 22, 0);
        cr.addColorStop(0, "rgba(96, 62, 16, 0.24)");
        cr.addColorStop(1, "rgba(96, 62, 16, 0)");
        g.fillStyle = cr;
        g.fillRect(0, 0, 22, h);
      }

      // Corner star ornaments
      g.fillStyle = "#a36c14";
      g.font = '700 20px "Cinzel", Georgia, serif';
      g.textAlign = "center";
      g.textBaseline = "middle";
      [[44, 44], [w - 44, 44], [44, h - 44], [w - 44, h - 44]].forEach(([sx, sy]) => {
        g.fillText("✦", sx, sy);
      });

      const drawHeart = (cx, cy, size, fillCol, strokeCol) => {
        g.save();
        g.translate(cx, cy);
        g.beginPath();
        g.moveTo(0, size * 0.35);
        g.bezierCurveTo(-size * 0.55, -size * 0.12, -size * 0.95, -size * 0.62, -size * 0.45, -size * 0.88);
        g.bezierCurveTo(-size * 0.18, -size * 1.02, 0, -size * 0.72, 0, -size * 0.52);
        g.bezierCurveTo(0, -size * 0.72, size * 0.18, -size * 1.02, size * 0.45, -size * 0.88);
        g.bezierCurveTo(size * 0.95, -size * 0.62, size * 0.55, -size * 0.12, 0, size * 0.35);
        g.closePath();
        g.fillStyle = fillCol;
        g.fill();
        if (strokeCol) {
          g.strokeStyle = strokeCol;
          g.lineWidth = 2.5;
          g.stroke();
        }
        g.restore();
      };

      const drawWrapped = (text, cx, startY, maxW, lineH) => {
        const words = text.split(" ");
        let line = "";
        let y = startY;
        for (let i = 0; i < words.length; i++) {
          const test = line ? `${line} ${words[i]}` : words[i];
          if (g.measureText(test).width > maxW && line) {
            g.fillText(line, cx, y);
            line = words[i];
            y += lineH;
          } else {
            line = test;
          }
        }
        if (line) g.fillText(line, cx, y);
        return y + lineH;
      };

      if (panelKind === "left") {
        g.fillStyle = "#7c1328";
        g.font = '700 22px "Cinzel", Georgia, serif';
        g.fillText("✦  NUESTRO 2026  ✦", w / 2, 76);

        g.strokeStyle = "rgba(164, 114, 30, 0.55)";
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(100, 102);
        g.lineTo(w - 100, 102);
        g.stroke();

        g.fillStyle = "#1a1004";
        g.font = 'italic 600 30px "Cormorant Garamond", Georgia, serif';
        let y = 148;
        y = drawWrapped("¡Feliz Año Nuevo, Anahí!", w / 2, y, w - 88, 38) + 16;
        g.font = 'italic 600 26px "Cormorant Garamond", Georgia, serif';
        y = drawWrapped(
          "Qué diferente comenzó este año para nosotros y qué hermoso es terminarlo siendo novios.",
          w / 2, y, w - 88, 34
        ) + 12;

        drawHeart(w / 2, h - 56, 22, "#9a1830", "#d49c36");
      } else if (panelKind === "center") {
        // Crown star + ruby heart emblem at top center!
        drawHeart(w / 2, 86, 30, "#9b1730", "#e6b856");
        g.fillStyle = "#fff4d2";
        g.font = '700 16px "Cinzel", Georgia, serif';
        g.fillText("✦", w / 2, 70);

        g.fillStyle = "#6e4306";
        g.font = '700 28px "Cinzel", Georgia, serif';
        g.fillText("ANAHÍ & OLIVER", w / 2, 134);

        g.fillStyle = "#7f1428";
        g.font = 'italic 700 31px "Cormorant Garamond", Georgia, serif';
        g.fillText("Gracias por mi 2026, bonita.", w / 2, 178);

        g.strokeStyle = "rgba(164, 114, 30, 0.65)";
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(96, 206);
        g.lineTo(w - 96, 206);
        g.stroke();

        g.fillStyle = "#180f04";
        g.font = 'italic 600 26px "Cormorant Garamond", Georgia, serif';
        let y = 248;
        y = drawWrapped(
          "Si estás leyendo esto, ya recorriste este viaje que preparé pensando en ti...",
          w / 2, y, w - 84, 34
        ) + 14;
        g.fillStyle = "#6b420a";
        g.font = '700 19px "Cinzel", Georgia, serif';
        g.fillText("✦  TOCA «LEER CARTA»  ✦", w / 2, h - 62);
      } else {
        g.fillStyle = "#7c1328";
        g.font = '700 22px "Cinzel", Georgia, serif';
        g.fillText("✦  SIEMPRE TÚ  ✦", w / 2, 76);

        g.strokeStyle = "rgba(164, 114, 30, 0.55)";
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(100, 102);
        g.lineTo(w - 100, 102);
        g.stroke();

        g.fillStyle = "#1a1004";
        g.font = 'italic 600 28px "Cormorant Garamond", Georgia, serif';
        let y = 144;
        y = drawWrapped("Porque eras tú.", w / 2, y, w - 88, 36) + 4;
        y = drawWrapped("Porque sigues siendo tú.", w / 2, y, w - 88, 36) + 4;
        drawWrapped("Y porque quiero que siempre seas tú.", w / 2, y, w - 88, 34);

        g.fillStyle = "#851429";
        g.font = '400 72px "Great Vibes", Georgia, serif';
        g.fillText("Oliver", w / 2, h - 78);
      }
    });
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
    // REAL 3D COLLECTOR'S POP-UP MINI-BOOK (Inspired by Feliz Navidad 2026)
    // Mounted cleanly inside the intact Conductor's Cabin — spins 360°!
    // =========================================================
    envelopeGroup = new THREE.Group();
    envelopeGroup.position.set(0, 1.9, -1.64);
    envelopeGroup.rotation.x = Math.PI * 0.5 - 0.12;
    cabRig.add(envelopeGroup);

    const liningTex = createQuiltedLiningTexture();
    const matLining = new THREE.MeshStandardMaterial({
      map: liningTex,
      roughness: 0.74,
      metalness: 0.14,
      emissive: 0x0b152c,
      emissiveIntensity: 0.28,
    });
    const matGoldEdge = new THREE.MeshStandardMaterial({
      color: 0xf2d380,
      metalness: 0.84,
      roughness: 0.26,
      emissive: 0x452d08,
      emissiveIntensity: 0.26,
    });
    const matBookBack = new THREE.MeshStandardMaterial({
      map: createBookBackTexture(),
      roughness: 0.55,
      metalness: 0.22,
      emissive: 0x0d1730,
      emissiveIntensity: 0.24,
    });
    const matGildedPages = new THREE.MeshStandardMaterial({
      color: 0xf6e6be,
      roughness: 0.42,
      metalness: 0.35,
    });

    // Base Hardcover Board + Thick Gilded Page Block + Engraved Back Cover
    const baseBoard = new THREE.Mesh(
      new THREE.BoxGeometry(CARD_W, 0.022, CARD_H),
      [matGoldEdge, matGoldEdge, matLining, matBookBack, matGoldEdge, matGoldEdge]
    );
    baseBoard.position.set(0, 0.011, 0);
    envelopeGroup.add(baseBoard);

    // Gilded inner page block lip giving unmistakable mini-book thickness!
    const pageBlock = new THREE.Mesh(
      new THREE.BoxGeometry(CARD_W - 0.03, 0.012, CARD_H - 0.03),
      [matGildedPages, matGildedPages, matLining, matGildedPages, matGildedPages, matGildedPages]
    );
    pageBlock.position.set(0, 0.024, 0);
    envelopeGroup.add(pageBlock);

    // Sculpted Curved Book Spine along the rear hinge (Z = -CARD_H / 2) with 5 Raised Gold Ribs!
    const spineMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.024, 0.024, CARD_W + 0.008, 16),
      new THREE.MeshStandardMaterial({ color: 0x0e1936, roughness: 0.46, metalness: 0.32 })
    );
    spineMesh.rotation.z = Math.PI / 2;
    spineMesh.position.set(0, 0.022, -CARD_H / 2 - 0.004);
    envelopeGroup.add(spineMesh);

    [-0.36, -0.18, 0, 0.18, 0.36].forEach((rx) => {
      const rib = new THREE.Mesh(new THREE.TorusGeometry(0.025, 0.0045, 8, 18), matGoldEdge);
      rib.rotation.y = Math.PI / 2;
      rib.position.set(rx, 0.022, -CARD_H / 2 - 0.004);
      envelopeGroup.add(rib);
    });

    // Brass Corner Book Protectors on the base board
    [
      [-CARD_W / 2, -CARD_H / 2],
      [CARD_W / 2, -CARD_H / 2],
      [-CARD_W / 2, CARD_H / 2],
      [CARD_W / 2, CARD_H / 2],
    ].forEach(([cx, cz]) => {
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.028, 0.055), matGoldEdge);
      cap.position.set(cx * 0.96, 0.014, cz * 0.94);
      envelopeGroup.add(cap);
    });

    // Front 3D Shadowbox Cover hinged along rear book spine (Z = -CARD_H / 2)
    coverPivot = new THREE.Group();
    coverPivot.position.set(0, 0.032, -CARD_H / 2);
    envelopeGroup.add(coverPivot);

    const coverFrontTex = createPopCardCoverTexture();
    const matCoverFront = new THREE.MeshStandardMaterial({
      map: coverFrontTex,
      roughness: 0.46,
      metalness: 0.24,
      emissive: 0x162444,
      emissiveIntensity: 0.36,
    });

    const coverSlab = new THREE.Mesh(
      new THREE.BoxGeometry(CARD_W, 0.018, CARD_H),
      [matGoldEdge, matGoldEdge, matCoverFront, matLining, matGoldEdge, matGoldEdge]
    );
    coverSlab.position.set(0, 0.009, CARD_H / 2);
    coverPivot.add(coverSlab);

    // 26 Real 3D Glowing Golden Marquee Bulbs framing the arched cover window!
    marqueeMeshes = [];
    const bulbGeo = new THREE.SphereGeometry(0.0085, 8, 6);
    const bulbMat = new THREE.MeshStandardMaterial({
      color: 0xfff8dc,
      emissive: 0xffcc5c,
      emissiveIntensity: 2.1,
      roughness: 0.2,
    });
    const archRx = 0.165;
    const archCz = CARD_H * 0.47;
    for (let i = 0; i < 14; i++) {
      const ang = Math.PI + (Math.PI * i) / 13;
      const b = new THREE.Mesh(bulbGeo, bulbMat.clone());
      b.position.set(Math.cos(ang) * archRx, 0.02, archCz + Math.sin(ang) * archRx);
      coverPivot.add(b);
      marqueeMeshes.push(b);
    }
    for (let i = 1; i <= 6; i++) {
      const bz = archCz + (i / 6) * 0.21;
      [-archRx, archRx].forEach((bx) => {
        const b = new THREE.Mesh(bulbGeo, bulbMat.clone());
        b.position.set(bx, 0.02, bz);
        coverPivot.add(b);
        marqueeMeshes.push(b);
      });
    }

    // =========================================================
    // RICH 3D POP-UP MINIATURE DIORAMA (Real 3D Train, Pines, Lamps, Curtains, Moon & Star!)
    // =========================================================
    dioramaRoot = new THREE.Group();
    dioramaRoot.position.set(0, 0.032, -CARD_H * 0.44);
    envelopeGroup.add(dioramaRoot);

    dioramaLayers = [];
    const makePopLayer = (tex, w, h, zOff, yBase, transparent = true) => {
      const pivot = new THREE.Group();
      pivot.position.set(0, yBase, zOff);
      const mesh = new THREE.Mesh(
        new THREE.PlaneGeometry(w, h),
        new THREE.MeshStandardMaterial({
          map: tex,
          transparent,
          alphaTest: transparent ? 0.08 : 0,
          side: THREE.DoubleSide,
          roughness: 0.62,
          metalness: 0.1,
          emissive: 0x1d2b4c,
          emissiveIntensity: 0.34,
        })
      );
      mesh.position.y = h * 0.5;
      pivot.add(mesh);
      dioramaRoot.add(pivot);
      dioramaLayers.push({ pivot, zOff });
      return pivot;
    };

    // Layer 0: Starry Night Sky Backdrop with Fireworks
    makePopLayer(createPopSkyLayerTexture(), CARD_W * 0.88, CARD_H * 0.78, 0.015, 0, false);
    // Layer 1: Scalloped Proscenium Arch ("FELIZ AÑO NUEVO 2027") & Curtains
    const proscLayer = makePopLayer(createPopProsceniumTexture(), CARD_W * 0.91, CARD_H * 0.82, 0.085, 0, true);

    // Sculpted 3D Velvet Side Curtain Pillars giving true physical theater depth!
    const matVelvetRed = new THREE.MeshStandardMaterial({
      color: 0x7c162b,
      roughness: 0.66,
      metalness: 0.12,
      emissive: 0x26050c,
      emissiveIntensity: 0.3,
    });
    [-CARD_W * 0.42, CARD_W * 0.42].forEach((cx) => {
      const drape = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.048, CARD_H * 0.78, 12), matVelvetRed);
      drape.position.set(cx, CARD_H * 0.39, 0.012);
      proscLayer.add(drape);
      const tassel = new THREE.Mesh(new THREE.TorusGeometry(0.042, 0.008, 8, 16), matGoldEdge);
      tassel.rotation.x = Math.PI / 2;
      tassel.position.set(cx, CARD_H * 0.32, 0.012);
      proscLayer.add(tassel);
    });

    // Spinning Extruded 3D Gold Topper Star crowning the Proscenium Arch!
    const starShape = new THREE.Shape();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? 0.048 : 0.02;
      const a = (i * Math.PI) / 5 - Math.PI / 2;
      const sx = Math.cos(a) * r;
      const sy = Math.sin(a) * r;
      if (i === 0) starShape.moveTo(sx, sy);
      else starShape.lineTo(sx, sy);
    }
    starShape.closePath();
    topStarMesh = new THREE.Mesh(
      new THREE.ExtrudeGeometry(starShape, { depth: 0.014, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.004 }),
      new THREE.MeshStandardMaterial({
        color: 0xffe494,
        metalness: 0.88,
        roughness: 0.18,
        emissive: 0xd6961e,
        emissiveIntensity: 0.68,
      })
    );
    topStarMesh.position.set(0, CARD_H * 0.87, 0.01);
    proscLayer.add(topStarMesh);

    // Layer 2: REAL 3D MINIATURE STAGE (Compact snowy platform kept cleanly behind the front parchment window!)
    miniDioramaStage = new THREE.Group();
    miniDioramaStage.position.set(0, 0, 0.155);
    dioramaRoot.add(miniDioramaStage);
    dioramaLayers.push({ pivot: miniDioramaStage, zOff: 0.155 });

    // Sculpted 3D Snowy Hill Base (compact depth so it NEVER overlaps the front letter window!)
    const miniSnowMat = new THREE.MeshStandardMaterial({
      color: 0xeef5ff,
      roughness: 0.65,
      metalness: 0.06,
      emissive: 0x2a3b5e,
      emissiveIntensity: 0.22,
    });
    const hillMain = new THREE.Mesh(new THREE.CylinderGeometry(0.41, 0.43, 0.022, 24), miniSnowMat);
    hillMain.scale.set(1.0, 1, 0.3);
    hillMain.position.set(0, 0.011, 0);
    miniDioramaStage.add(hillMain);

    [-0.26, 0.26].forEach((hx) => {
      const mound = new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 10), miniSnowMat);
      mound.scale.set(1.15, 0.34, 0.52);
      mound.position.set(hx, 0.016, -0.045);
      miniDioramaStage.add(mound);
    });

    // Twin Gleaming Mini Golden Rails across the snowy stage
    [-0.024, 0.024].forEach((rz) => {
      const mRail = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.006, 0.007), matGoldEdge);
      mRail.position.set(0, 0.025, 0.01 + rz);
      miniDioramaStage.add(mRail);
    });

    // REAL 3D MINIATURE MIDNIGHT EXPRESS TRAIN (Coach + Locomotive + Boiler + Chimney + Warm Windows + Headlamp!)
    miniTrainGroup = new THREE.Group();
    miniTrainGroup.position.set(0.01, 0.028, 0.01);
    miniDioramaStage.add(miniTrainGroup);

    const matMiniNavy = new THREE.MeshStandardMaterial({
      color: 0x162b59,
      roughness: 0.36,
      metalness: 0.48,
      emissive: 0x0a1632,
      emissiveIntensity: 0.34,
    });
    const matMiniGlowWin = new THREE.MeshBasicMaterial({ color: 0xffe492 });

    // Passenger Coach (left)
    const mCoach = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.092, 0.072), matMiniNavy);
    mCoach.position.set(-0.14, 0.064, 0);
    miniTrainGroup.add(mCoach);
    const mCoachRoof = new THREE.Mesh(new THREE.BoxGeometry(0.256, 0.014, 0.082), matGoldEdge);
    mCoachRoof.position.set(-0.14, 0.114, 0);
    miniTrainGroup.add(mCoachRoof);

    // 4 Glowing Coach Windows (front & back!)
    for (let i = 0; i < 4; i++) {
      const wx = -0.22 + i * 0.052;
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.038, 0.076), matMiniGlowWin);
      win.position.set(wx, 0.068, 0);
      miniTrainGroup.add(win);
    }

    // Coupling bar
    const mCoupler = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.012, 0.016), matGoldEdge);
    mCoupler.position.set(-0.005, 0.032, 0);
    miniTrainGroup.add(mCoupler);

    // Locomotive Cab + Cylindrical Boiler + Brass Dome + Chimney + Headlamp (right)
    const mCab = new THREE.Mesh(new THREE.BoxGeometry(0.092, 0.105, 0.074), matMiniNavy);
    mCab.position.set(0.055, 0.07, 0);
    miniTrainGroup.add(mCab);
    const mCabWin = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.042, 0.078), matMiniGlowWin);
    mCabWin.position.set(0.055, 0.082, 0);
    miniTrainGroup.add(mCabWin);
    const mCabRoof = new THREE.Mesh(new THREE.BoxGeometry(0.106, 0.014, 0.084), matGoldEdge);
    mCabRoof.position.set(0.055, 0.125, 0);
    miniTrainGroup.add(mCabRoof);

    const mBoiler = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.145, 16), matMiniNavy);
    mBoiler.rotation.z = Math.PI / 2;
    mBoiler.position.set(0.165, 0.064, 0);
    miniTrainGroup.add(mBoiler);

    [0.12, 0.165, 0.21].forEach((bx) => {
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.037, 0.004, 8, 16), matGoldEdge);
      band.rotation.y = Math.PI / 2;
      band.position.set(bx, 0.064, 0);
      miniTrainGroup.add(band);
    });

    const mDome = new THREE.Mesh(new THREE.SphereGeometry(0.019, 12, 10), matGoldEdge);
    mDome.position.set(0.145, 0.104, 0);
    miniTrainGroup.add(mDome);

    const mChimney = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.012, 0.056, 12), matDarkIron);
    mChimney.position.set(0.205, 0.118, 0);
    miniTrainGroup.add(mChimney);
    const mChimRim = new THREE.Mesh(new THREE.TorusGeometry(0.016, 0.004, 8, 12), matGoldEdge);
    mChimRim.rotation.x = Math.PI / 2;
    mChimRim.position.set(0.205, 0.145, 0);
    miniTrainGroup.add(mChimRim);

    const mHeadlamp = new THREE.Mesh(new THREE.SphereGeometry(0.014, 10, 8), matLampBulb);
    mHeadlamp.position.set(0.242, 0.068, 0);
    miniTrainGroup.add(mHeadlamp);

    // 6 Brass Wheel Pairs
    [-0.22, -0.14, -0.06, 0.06, 0.14, 0.21].forEach((wx) => {
      [-0.036, 0.036].forEach((wz) => {
        const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.008, 12), matGoldEdge);
        wheel.rotation.x = Math.PI / 2;
        wheel.position.set(wx, 0.018, wz);
        miniTrainGroup.add(wheel);
      });
    });

    // 3 Soft Rising 3D Miniature Smoke Puffs floating above the mini locomotive chimney!
    miniSmokePuffs = [];
    const matMiniSmoke = new THREE.MeshBasicMaterial({
      color: 0xfff5dc,
      transparent: true,
      opacity: 0.72,
    });
    for (let i = 0; i < 3; i++) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(0.018 + i * 0.006, 10, 8), matMiniSmoke.clone());
      puff.position.set(0.205 - i * 0.032, 0.175 + i * 0.036, 0);
      miniTrainGroup.add(puff);
      miniSmokePuffs.push({ mesh: puff, phase: i * 2.1 });
    }

    // 8 REAL 3D SNOWY PINE TREES surrounding the mini train in multi-depth layers!
    const buildMiniPine = (sc) => {
      const g = new THREE.Group();
      const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.011, 0.035, 6), matMahogany);
      tr.position.y = 0.018;
      g.add(tr);
      [
        [0.052, 0.072, 0.062],
        [0.04, 0.064, 0.106],
        [0.026, 0.052, 0.142],
      ].forEach(([r, h, y]) => {
        const c = new THREE.Mesh(new THREE.ConeGeometry(r, h, 8), matPineDark);
        c.position.y = y;
        g.add(c);
        const cap = new THREE.Mesh(new THREE.ConeGeometry(r * 0.76, h * 0.48, 8), miniSnowMat);
        cap.position.y = y + h * 0.28;
        g.add(cap);
      });
      g.scale.setScalar(sc);
      return g;
    };

    [
      [-0.34, -0.05, 1.08],
      [-0.27, -0.07, 1.24],
      [-0.17, -0.06, 0.96],
      [-0.36, 0.04, 0.85],
      [0.34, -0.05, 1.12],
      [0.27, -0.07, 1.26],
      [0.18, -0.06, 0.92],
      [0.36, 0.04, 0.82],
    ].forEach(([px, pz, sc]) => {
      const pine = buildMiniPine(sc);
      pine.position.set(px, 0.02, pz);
      miniDioramaStage.add(pine);
    });

    // 2 Glowing Vintage Mini Brass Lampposts flanking the train!
    [-0.31, 0.31].forEach((lx) => {
      const lp = new THREE.Group();
      lp.position.set(lx, 0.022, 0.075);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.008, 0.145, 8), matGoldEdge);
      pole.position.y = 0.072;
      lp.add(pole);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.015, 10, 8), matLampBulb);
      bulb.position.y = 0.15;
      lp.add(bulb);
      const hat = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.018, 8), matGoldEdge);
      hat.position.y = 0.168;
      lp.add(hat);
      miniDioramaStage.add(lp);
    });

    // Floating 3D Golden "2027" Emblem Plaque suspended above the snowy pines!
    const badge2027Tex = makeCardCanvasTex(384, 144, (g, w, h) => {
      g.clearRect(0, 0, w, h);
      const grad = g.createLinearGradient(0, 18, 0, 126);
      grad.addColorStop(0, "#fffbe0");
      grad.addColorStop(0.5, "#f5cc64");
      grad.addColorStop(1, "#c4881c");
      g.fillStyle = grad;
      g.font = '700 106px "Cinzel", Georgia, serif';
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.shadowColor = "rgba(255, 214, 108, 0.85)";
      g.shadowBlur = 16;
      g.fillText("2027", w / 2, h / 2 + 4);
    });
    const badge2027 = new THREE.Mesh(
      new THREE.PlaneGeometry(0.36, 0.135),
      new THREE.MeshBasicMaterial({ map: badge2027Tex, transparent: true, side: THREE.DoubleSide })
    );
    badge2027.position.set(0, 0.285, -0.02);
    miniDioramaStage.add(badge2027);

    // 2 Tiny Floating 3D Ruby-Gold Hearts gently bobbing beside "2027"
    miniOrbitStars = [];
    const heart3DShape = new THREE.Shape();
    heart3DShape.moveTo(0, -0.016);
    heart3DShape.bezierCurveTo(-0.024, 0.002, -0.026, 0.022, -0.011, 0.024);
    heart3DShape.bezierCurveTo(-0.004, 0.025, 0, 0.018, 0, 0.014);
    heart3DShape.bezierCurveTo(0, 0.018, 0.004, 0.025, 0.011, 0.024);
    heart3DShape.bezierCurveTo(0.026, 0.022, 0.024, 0.002, 0, -0.016);
    const heart3DGeo = new THREE.ExtrudeGeometry(heart3DShape, {
      depth: 0.008,
      bevelEnabled: true,
      bevelSize: 0.002,
      bevelThickness: 0.002,
    });
    const heart3DMat = new THREE.MeshStandardMaterial({
      color: 0xd92646,
      emissive: 0x7a0d22,
      emissiveIntensity: 0.65,
      metalness: 0.35,
      roughness: 0.25,
    });
    [-0.22, 0.22].forEach((sx, idx) => {
      const ht = new THREE.Mesh(heart3DGeo, heart3DMat);
      ht.position.set(sx, 0.285, -0.01);
      miniDioramaStage.add(ht);
      miniOrbitStars.push({ mesh: ht, baseX: sx, baseY: 0.285, phase: idx * Math.PI });
    });

    // Front Engraved Brass Stand Plaque ("✦ ANAHÍ & OLIVER ✦") — raised cleanly ABOVE the snow!
    const plaqueTex = makeCardCanvasTex(640, 128, (g, w, h) => {
      const bg = g.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, "#14203b");
      bg.addColorStop(1, "#090f20");
      g.fillStyle = bg;
      g.fillRect(0, 0, w, h);
      g.strokeStyle = "#f5d47e";
      g.lineWidth = 7;
      g.strokeRect(6, 6, w - 12, h - 12);
      g.fillStyle = "#fff5d4";
      g.font = '700 44px "Cinzel", Georgia, serif';
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText("✦  ANAHÍ & OLIVER  ✦", w / 2, h / 2 + 2);
    });
    const frontPlaqueGroup = new THREE.Group();
    frontPlaqueGroup.position.set(0, 0.056, 0.095);
    frontPlaqueGroup.rotation.x = -0.18;
    const frontPlaque = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.056, 0.014),
      [
        matGoldEdge,
        matGoldEdge,
        matGoldEdge,
        matGoldEdge,
        new THREE.MeshBasicMaterial({ map: plaqueTex }),
        matGoldEdge,
      ]
    );
    frontPlaqueGroup.add(frontPlaque);
    // Twin brass stand feet lifting the plaque cleanly above the snowbank!
    [-0.14, 0.14].forEach((fx) => {
      const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.008, 0.036, 8), matGoldEdge);
      foot.position.set(fx, -0.032, 0);
      frontPlaqueGroup.add(foot);
    });
    miniDioramaStage.add(frontPlaqueGroup);

    // =========================================================
    // RECESSED WINDOW FRAME + FOREGROUND 3D TRI-FOLD COTTON PARCHMENT SHEET
    // Seated cleanly in its own sunken jewel-box frame (ZERO overlap with snow or train!)
    // =========================================================
    const centerSheetW = CARD_W * 0.46;
    const wingW = CARD_W * 0.32;
    const sheetH = CARD_H * 0.41;

    // Raised beveled gold window casing around the lower half creating a tactile sunken window look!
    const winCenterZ = 0.045 + sheetH * 0.5;
    const matRecessRail = new THREE.MeshStandardMaterial({
      color: 0x101c38,
      roughness: 0.48,
      metalness: 0.45,
    });
    recessFrame = new THREE.Group();
    recessFrame.position.set(0, 0.034, winCenterZ);
    recessFrame.visible = false;
    envelopeGroup.add(recessFrame);

    // Top & bottom raised window sills with gleaming gold trim
    [-(sheetH * 0.5 + 0.014), sheetH * 0.5 + 0.014].forEach((rz) => {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(CARD_W * 0.92, 0.018, 0.022), matRecessRail);
      bar.position.set(0, 0.004, rz);
      recessFrame.add(bar);
      const lip = new THREE.Mesh(new THREE.BoxGeometry(CARD_W * 0.93, 0.005, 0.008), matGoldEdge);
      lip.position.set(0, 0.014, rz);
      recessFrame.add(lip);
    });
    // Left & right outer window jambs framing the sunken bed
    [-CARD_W * 0.455, CARD_W * 0.455].forEach((rx) => {
      const jamb = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.018, sheetH + 0.05), matRecessRail);
      jamb.position.set(rx, 0.004, 0);
      recessFrame.add(jamb);
      const lip = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.005, sheetH + 0.052), matGoldEdge);
      lip.position.set(rx, 0.014, 0);
      recessFrame.add(lip);
    });
    // Dark velvet sunken floor inset inside the window frame
    const sunkenWell = new THREE.Mesh(
      new THREE.PlaneGeometry(CARD_W * 0.88, sheetH + 0.012),
      new THREE.MeshStandardMaterial({ color: 0x070d1c, roughness: 0.9, metalness: 0.08 })
    );
    sunkenWell.rotation.x = -Math.PI / 2;
    sunkenWell.position.set(0, -0.002, 0);
    recessFrame.add(sunkenWell);

    const makeSheetMat = (tex) =>
      new THREE.MeshStandardMaterial({
        map: tex,
        roughness: 0.72,
        metalness: 0.02,
        emissive: 0xfff0d4,
        emissiveIntensity: 0.05,
      });

    const matCenterTex = makeSheetMat(createParchmentPanelTexture("center"));
    const matLeftTex = makeSheetMat(createParchmentPanelTexture("left"));
    const matRightTex = makeSheetMat(createParchmentPanelTexture("right"));

    frontFlapPivot = new THREE.Group();
    frontFlapPivot.position.set(0, 0.036, 0.045);
    envelopeGroup.add(frontFlapPivot);

    const centerSheet = new THREE.Mesh(
      new THREE.BoxGeometry(centerSheetW, 0.005, sheetH),
      [matGoldEdge, matGoldEdge, matCenterTex, matLining, matGoldEdge, matGoldEdge]
    );
    centerSheet.position.set(0, 0, sheetH * 0.5);
    frontFlapPivot.add(centerSheet);

    leftWingPivot = new THREE.Group();
    leftWingPivot.position.set(-centerSheetW * 0.5, 0, sheetH * 0.5);
    frontFlapPivot.add(leftWingPivot);
    const leftSheet = new THREE.Mesh(
      new THREE.BoxGeometry(wingW, 0.0045, sheetH),
      [matGoldEdge, matGoldEdge, matLeftTex, matLining, matGoldEdge, matGoldEdge]
    );
    leftSheet.position.set(-wingW * 0.5, 0, 0);
    leftWingPivot.add(leftSheet);

    rightWingPivot = new THREE.Group();
    rightWingPivot.position.set(centerSheetW * 0.5, 0, sheetH * 0.5);
    frontFlapPivot.add(rightWingPivot);
    const rightSheet = new THREE.Mesh(
      new THREE.BoxGeometry(wingW, 0.0045, sheetH),
      [matGoldEdge, matGoldEdge, matRightTex, matLining, matGoldEdge, matGoldEdge]
    );
    rightSheet.position.set(wingW * 0.5, 0, 0);
    rightWingPivot.add(rightSheet);

    // 72 3D Golden Confetti Diamonds erupting from the Pop-Up Mini-Book!
    const confCount = 72;
    const confGeo = new THREE.PlaneGeometry(0.024, 0.024);
    const confMat = new THREE.MeshStandardMaterial({
      color: 0xffdf80,
      metalness: 0.78,
      roughness: 0.22,
      emissive: 0x8a5c0c,
      emissiveIntensity: 0.35,
      side: THREE.DoubleSide,
    });
    cardConfettiMesh = new THREE.InstancedMesh(confGeo, confMat, confCount);
    cardConfettiMesh.visible = false;
    envelopeGroup.add(cardConfettiMesh);
    cardConfettiData = Array.from({ length: confCount }, () => ({
      pos: new THREE.Vector3(),
      vel: new THREE.Vector3(),
      rot: new THREE.Euler(),
      vrot: new THREE.Vector3(),
      life: 0,
      maxLife: 1,
    }));

    // Soft elevated studio fill light (clean, even warm shimmer — zero glare blotch!)
    envelopeGlowLight = new THREE.PointLight(0xffe4aa, 1.15, 4.5, 1.6);
    envelopeGlowLight.position.set(0.35, 2.55, -0.55);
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

    // Smoothly frame & unfold the 3D Pop-Up Mini-Book inside the intact Conductor's Cabin!
    const p = camZoomState.p;
    const zt = camZoomState.t;
    const readT = camZoomState.read;
    const isPortrait = window.innerWidth / Math.max(window.innerHeight, 1) < 0.82;

    cardDrag.rotY += (cardDrag.targetRotY - cardDrag.rotY) * 0.09;
    cardDrag.rotX += (cardDrag.targetRotX - cardDrag.rotX) * 0.09;
    cardDrag.zoom += (cardDrag.targetZoom - cardDrag.zoom) * 0.09;

    if (envelopeGroup) {
      const hoverLift = camZoomState.hover * 0.022 * (1 - zt);
      const idleFloat = letterState === "closed" && !prefersReducedMotion ? Math.sin(t * 2.2) * 0.006 : 0;

      const closedY = 1.9 + hoverLift + idleFloat;
      const closedZ = -1.64;
      // Generous balanced framing: whole mini-book + topper star + tri-fold sheet stay 100% inside viewport!
      const openY = isPortrait ? 1.74 : 1.69;
      const openZ = isPortrait ? -1.36 : -1.16;

      envelopeGroup.position.set(
        0,
        closedY + (openY - closedY) * zt + readT * 0.04,
        closedZ + (openZ - closedZ) * zt + readT * 0.12
      );

      const closedRotX = Math.PI * 0.5 - 0.12;
      const openRotX = 0.28;
      const readRotX = 0.88;
      const baseRotX = closedRotX + (openRotX - closedRotX) * zt;
      envelopeGroup.rotation.set(
        baseRotX + (readRotX - baseRotX) * readT + cardDrag.rotX * zt * (1 - readT),
        cardDrag.rotY * zt * (1 - readT),
        0
      );

      const openScale = (isPortrait ? 0.58 : 0.86) * cardDrag.zoom;
      const sc = (1 + camZoomState.hover * 0.055 * (1 - zt)) * (1 + (openScale - 1) * zt);
      envelopeGroup.scale.setScalar(sc);
    }

    // Pop-up cover 90° elastic swing + real 3D miniature stage stand-up + tri-fold cotton parchment!
    if (coverPivot) {
      const swing = coverSwingEase(p);
      coverPivot.rotation.x = -swing * (Math.PI * 0.5);
    }
    if (dioramaRoot) {
      dioramaRoot.visible = p > 0.04;
      if (recessFrame) recessFrame.visible = p > 0.06;
      dioramaLayers.forEach(({ pivot }, idx) => {
        const layerPop = smoothstep(0.14 + idx * 0.07, 0.64 + idx * 0.09, p);
        pivot.rotation.x = -Math.PI * 0.5 * (1 - layerPop);
        pivot.scale.y = Math.max(0.001, layerPop);
      });
      if (topStarMesh) {
        topStarMesh.rotation.y = t * 1.2 + camZoomState.starSpin;
        const starSc = Math.max(0.001, smoothstep(0.42, 0.82, p));
        topStarMesh.scale.setScalar(starSc);
      }
      // Animate miniature train gentle chug, rising smoke puffs & orbiting gold stars!
      if (!prefersReducedMotion && p > 0.5) {
        if (miniTrainGroup) {
          miniTrainGroup.position.y = 0.028 + Math.sin(t * 7.5) * 0.0018;
        }
        miniSmokePuffs.forEach((sp, i) => {
          const cyc = (t * 0.9 + sp.phase) % 1;
          sp.mesh.position.set(0.205 - cyc * 0.095, 0.155 + cyc * 0.095, Math.sin(t * 2 + i) * 0.008);
          const sc = 0.55 + cyc * 0.95;
          sp.mesh.scale.setScalar(sc);
          sp.mesh.material.opacity = (1 - cyc) * 0.72;
        });
        miniOrbitStars.forEach((st) => {
          st.mesh.position.y = st.baseY + Math.sin(t * 2.4 + st.phase) * 0.016;
          st.mesh.rotation.y = t * 2.1 + st.phase;
        });
      }
    }
    if (frontFlapPivot && leftWingPivot && rightWingPivot) {
      const flapOpen = smoothstep(0.24, 0.72, p);
      const wingOpen = smoothstep(0.46, 0.92, p);
      frontFlapPivot.visible = p > 0.14;
      const restCurl = 0.04 * (1 - readT);
      frontFlapPivot.rotation.x = -Math.PI * (1 - flapOpen) + restCurl;
      leftWingPivot.rotation.z = -(Math.PI - 0.06) * (1 - wingOpen) - 0.07 * (1 - readT);
      rightWingPivot.rotation.z = (Math.PI - 0.06) * (1 - wingOpen) + 0.07 * (1 - readT);
    }

    // Marquee bulbs twinkling gently around the arched cover window
    marqueeMeshes.forEach((b, idx) => {
      const pulse = 1.45 + 0.85 * Math.sin(t * 3.4 + idx * 0.55);
      b.material.emissiveIntensity = pulse;
    });

    // Update 3D Confetti bursts
    if (cardConfettiMesh && cardConfettiMesh.visible) {
      let alive = 0;
      for (let i = 0; i < cardConfettiData.length; i++) {
        const c = cardConfettiData[i];
        if (c.life <= 0) {
          dummyObj.scale.setScalar(0);
          dummyObj.updateMatrix();
          cardConfettiMesh.setMatrixAt(i, dummyObj.matrix);
          continue;
        }
        alive++;
        c.life -= dt;
        c.vel.y -= 1.2 * dt;
        c.pos.addScaledVector(c.vel, dt);
        c.rot.x += c.vrot.x * dt;
        c.rot.y += c.vrot.y * dt;
        c.rot.z += c.vrot.z * dt;
        const fade = clamp01(c.life / 0.55);
        dummyObj.position.copy(c.pos);
        dummyObj.rotation.copy(c.rot);
        dummyObj.scale.setScalar(fade);
        dummyObj.updateMatrix();
        cardConfettiMesh.setMatrixAt(i, dummyObj.matrix);
      }
      cardConfettiMesh.instanceMatrix.needsUpdate = true;
      if (alive === 0) cardConfettiMesh.visible = false;
    }

    if (envelopeGlowLight) {
      envelopeGlowLight.intensity = 1.05 + camZoomState.hover * 0.5 + zt * 0.45 + Math.sin(t * 2.4) * 0.1;
    }

    // Keep the intact Conductor's Cabin & Snowy Forest framed beautifully behind the mini-book!
    const basePosX = smoothPointer.x * 0.24;
    const basePosY = 2.28 + bobY * 0.6 + smoothPointer.y * 0.1;
    const basePosZ = 0.42;

    const zoomPosX = smoothPointer.x * 0.04;
    const zoomPosY = (isPortrait ? 2.22 : 2.18) + bobY * 0.15;
    const zoomPosZ = isPortrait ? 0.48 : 0.42;

    camera.position.set(
      basePosX + (zoomPosX - basePosX) * zt,
      basePosY + (zoomPosY - basePosY) * zt,
      basePosZ + (zoomPosZ - basePosZ) * zt
    );

    const baseLookX = smoothPointer.x * 2.2;
    const baseLookY = 1.88 + smoothPointer.y * 0.9;
    const baseLookZ = -26;

    const zoomLookX = 0;
    const zoomLookY = isPortrait ? 1.88 : 1.86;
    const zoomLookZ = isPortrait ? -1.36 : -1.16;

    camera.lookAt(
      baseLookX + (zoomLookX - baseLookX) * zt,
      baseLookY + (zoomLookY - baseLookY) * zt,
      baseLookZ + (zoomLookZ - baseLookZ) * zt
    );

    // Keep the clickable hotspot pixel-locked right over the closed 3D Card on the mahogany desk!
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

  function burstCard3DConfetti() {
    if (!cardConfettiMesh || prefersReducedMotion) return;
    cardConfettiMesh.visible = true;
    for (let i = 0; i < cardConfettiData.length; i++) {
      const c = cardConfettiData[i];
      c.pos.set((Math.random() - 0.5) * 0.48, 0.16 + Math.random() * 0.22, (Math.random() - 0.5) * 0.24);
      c.vel.set((Math.random() - 0.5) * 0.95, 0.55 + Math.random() * 0.85, (Math.random() - 0.5) * 0.85);
      c.rot.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI);
      c.vrot.set((Math.random() - 0.5) * 8, (Math.random() - 0.5) * 8, (Math.random() - 0.5) * 8);
      c.maxLife = 1.6 + Math.random() * 1.1;
      c.life = c.maxLife;
    }
  }

  function syncCardControlsUI() {
    const isClosed = letterState === "closed";
    const isOpen = letterState === "open";
    const isReading = letterState === "reading";
    if (envelopeHotspot) envelopeHotspot.hidden = !isClosed;
    if (dragHintEl) dragHintEl.hidden = !isOpen || hasDraggedBook;
    if (readCardBtn) readCardBtn.hidden = !isOpen;
    if (closeCardBtn) closeCardBtn.hidden = !isOpen;
    if (cabinBottomBar) {
      cabinBottomBar.hidden = isReading;
      if (!isReading) gsap.set(cabinBottomBar, { opacity: 1, y: 0 });
    }
    if (headerTopEl) headerTopEl.style.opacity = isReading ? "0" : "1";
    if (subtitleEl) {
      subtitleEl.style.opacity = isClosed ? "1" : "0";
      subtitleEl.style.maxHeight = isClosed ? "80px" : "0px";
      subtitleEl.style.paddingBottom = isClosed ? "10px" : "0px";
    }
    canvas.style.pointerEvents = isOpen ? "auto" : "none";
    canvas.style.cursor = isOpen ? "grab" : "default";
  }

  function fireCelebrationSalvo() {
    if (letterState === "open") {
      burstCard3DConfetti();
      gsap.to(camZoomState, { starSpin: camZoomState.starSpin + Math.PI * 2, duration: 1.3, ease: "back.out(1.3)" });
    }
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
    confettiTriggered = false;
    hydrateLetterContent();
    letterTimeline?.kill();
    cardDrag.targetRotX = 0;
    cardDrag.targetRotY = 0;

    if (envelopeHotspot) envelopeHotspot.hidden = true;

    if (prefersReducedMotion) {
      camZoomState.t = 1;
      camZoomState.p = 1;
      camZoomState.hover = 0;
      letterState = "open";
      syncCardControlsUI();
      return;
    }

    const tl = gsap.timeline({
      onUpdate: () => {
        if (!confettiTriggered && camZoomState.p >= 0.38) {
          confettiTriggered = true;
          burstCard3DConfetti();
          burstGoldSparkles(window.innerWidth * 0.5, window.innerHeight * 0.5, 34, "#f8d878");
          magicParticles?.celebrate?.("stars");
        }
      },
      onComplete: () => {
        letterState = "open";
        syncCardControlsUI();
      },
    });
    letterTimeline = tl;

    // 1. Card glides forward & reclines gently inside the intact Conductor's Cabin with subtle 3/4 showcase angle!
    cardDrag.targetZoom = 1;
    tl.to(camZoomState, { t: 1, hover: 0, duration: 0.92, ease: "power3.inOut" }, 0);
    // 2. Cover opens 90° lifting the 3D Miniature Pop-Up Stage + Tri-Fold Cotton Parchment unfolds!
    tl.to(camZoomState, { p: 1, duration: 1.95, ease: "power2.inOut" }, 0.36);
    tl.to(cardDrag, { targetRotY: -0.2, duration: 1.2, ease: "power2.out" }, 1.1);
  }

  function openLetterReadingMode() {
    if (!isActive || letterState !== "open") return;
    letterState = "reading";
    letterTimeline?.kill();
    hydrateLetterContent();
    syncCardControlsUI();
    cardDrag.targetRotX = 0;
    cardDrag.targetRotY = 0;

    const scrollBox = parchmentCard?.querySelector(".letter-scroll-inner");
    if (scrollBox) scrollBox.scrollTop = 0;
    const progBar = document.getElementById("letter-read-progress");
    if (progBar) progBar.style.width = "0%";

    if (prefersReducedMotion) {
      camZoomState.read = 1;
      if (parchmentStage) parchmentStage.hidden = false;
      if (backdropScrim) gsap.set(backdropScrim, { opacity: 1 });
      if (folioWrap) gsap.set(folioWrap, { opacity: 1, y: 0, scale: 1 });
      return;
    }

    const tl = gsap.timeline();
    letterTimeline = tl;

    tl.to(camZoomState, { read: 1, duration: 0.72, ease: "power3.inOut" }, 0);

    tl.add(() => {
      if (!isActive || letterState !== "reading") return;
      if (parchmentStage) parchmentStage.hidden = false;
      if (backdropScrim) {
        gsap.fromTo(backdropScrim, { opacity: 0 }, { opacity: 1, duration: 0.48, ease: "power2.out" });
      }
      if (folioWrap) {
        gsap.fromTo(
          folioWrap,
          { opacity: 0, y: 42, scale: 0.88 },
          { opacity: 1, y: 0, scale: 1, duration: 0.58, ease: "power3.out" }
        );
      }
      if (parchmentCard) {
        gsap.fromTo(
          parchmentCard,
          { rotateX: 12, rotateY: 0 },
          { rotateX: 0, rotateY: 0, duration: 0.64, ease: "power3.out" }
        );
      }
    }, 0.36);
  }

  function returnFromReadingToPopUp() {
    if (!isActive || letterState !== "reading") return;
    letterTimeline?.kill();

    if (prefersReducedMotion) {
      if (parchmentStage) parchmentStage.hidden = true;
      camZoomState.read = 0;
      letterState = "open";
      syncCardControlsUI();
      return;
    }

    const tl = gsap.timeline({
      onComplete: () => {
        letterState = "open";
        syncCardControlsUI();
      },
    });
    letterTimeline = tl;

    if (backdropScrim) {
      tl.to(backdropScrim, { opacity: 0, duration: 0.32, ease: "power2.in" }, 0);
    }
    if (folioWrap) {
      tl.to(
        folioWrap,
        {
          opacity: 0,
          y: 28,
          scale: 0.9,
          duration: 0.34,
          ease: "power2.in",
          onComplete: () => {
            if (parchmentStage) parchmentStage.hidden = true;
          },
        },
        0
      );
    }
    tl.to(camZoomState, { read: 0, duration: 0.68, ease: "power3.inOut" }, 0.14);
  }

  function closeLetterBackToCab() {
    if (!isActive || letterState !== "open") return;
    letterState = "closing";
    letterTimeline?.kill();
    cardDrag.targetRotX = 0;
    cardDrag.targetRotY = 0;

    if (prefersReducedMotion) {
      camZoomState.p = 0;
      camZoomState.t = 0;
      camZoomState.read = 0;
      letterState = "closed";
      syncCardControlsUI();
      return;
    }

    const tl = gsap.timeline({
      onComplete: () => {
        letterState = "closed";
        syncCardControlsUI();
        if (envelopeHotspot && isActive) {
          gsap.fromTo(envelopeHotspot, { opacity: 0 }, { opacity: 1, duration: 0.32, ease: "power2.out" });
        }
      },
    });
    letterTimeline = tl;

    tl.to(camZoomState, { p: 0, duration: 1.32, ease: "power2.inOut" }, 0);
    tl.to(camZoomState, { t: 0, duration: 0.96, ease: "power3.inOut" }, 0.56);
  }

  function enter() {
    isActive = true;
    letterState = "closed";
    letterTimeline?.kill();
    camZoomState.t = 0;
    camZoomState.p = 0;
    camZoomState.read = 0;
    camZoomState.hover = 0;
    camZoomState.starSpin = 0;
    cardDrag.rotX = 0;
    cardDrag.rotY = 0;
    cardDrag.targetRotX = 0;
    cardDrag.targetRotY = 0;
    cardDrag.zoom = 1;
    cardDrag.targetZoom = 1;
    hasDraggedBook = false;

    hydrateLetterContent();
    sceneEl.hidden = false;
    gsap.set(sceneEl, { opacity: 1, y: 0 });
    if (parchmentStage) parchmentStage.hidden = true;
    if (backdropScrim) gsap.set(backdropScrim, { opacity: 0 });
    syncCardControlsUI();

    magicParticles?.setAmbientFocus(null, "#f6d884");

    if (initThreeCabin()) {
      if (cardConfettiMesh) cardConfettiMesh.visible = false;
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
    camZoomState.p = 0;
    camZoomState.read = 0;
    camZoomState.hover = 0;
    if (parchmentStage) parchmentStage.hidden = true;
    if (backdropScrim) gsap.set(backdropScrim, { opacity: 0 });
    syncCardControlsUI();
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

  canvas.addEventListener("pointerdown", (e) => {
    if (!isActive || letterState !== "open" || isCoachGuideOpen()) return;
    cardDrag.active = true;
    cardDrag.lastX = e.clientX;
    cardDrag.lastY = e.clientY;
    canvas.style.cursor = "grabbing";
  });

  window.addEventListener("pointerup", () => {
    if (!cardDrag.active) return;
    cardDrag.active = false;
    if (letterState === "open") canvas.style.cursor = "grab";
  });

  window.addEventListener(
    "pointermove",
    (e) => {
      if (!isActive) return;
      const nx = (e.clientX / window.innerWidth - 0.5) * 2;
      const ny = (0.5 - e.clientY / window.innerHeight) * 2;
      pointer.x = nx;
      pointer.y = ny;

      if (cardDrag.active && letterState === "open") {
        const dx = e.clientX - cardDrag.lastX;
        const dy = e.clientY - cardDrag.lastY;
        cardDrag.lastX = e.clientX;
        cardDrag.lastY = e.clientY;
        if (!hasDraggedBook && (Math.abs(dx) > 2 || Math.abs(dy) > 2)) {
          hasDraggedBook = true;
          if (dragHintEl) dragHintEl.hidden = true;
        }
        // Full 360° free mini-book rotation around Y + comfortable X tilt!
        cardDrag.targetRotY += dx * 0.0085;
        cardDrag.targetRotX = Math.max(-0.28, Math.min(0.62, cardDrag.targetRotX + dy * 0.006));
      }

      // Tactile 3D tilt & specular light sheen tracking the pointer across the open collector's letter!
      if (letterState === "reading" && parchmentCard && !prefersReducedMotion) {
        const rect = parchmentCard.getBoundingClientRect();
        const lx = Math.max(0, Math.min(100, ((e.clientX - rect.left) / Math.max(rect.width, 1)) * 100));
        const ly = Math.max(0, Math.min(100, ((e.clientY - rect.top) / Math.max(rect.height, 1)) * 100));
        parchmentCard.style.setProperty("--lsheen-x", `${lx.toFixed(1)}%`);
        parchmentCard.style.setProperty("--lsheen-y", `${ly.toFixed(1)}%`);
        gsap.to(parchmentCard, {
          rotateY: nx * 4.2,
          rotateX: ny * 3.4,
          duration: 0.55,
          ease: "power2.out",
          overwrite: "auto",
        });
      }
    },
    { passive: true }
  );

  canvas.addEventListener(
    "wheel",
    (e) => {
      if (!isActive || letterState !== "open" || isCoachGuideOpen()) return;
      e.preventDefault();
      cardDrag.targetZoom = Math.max(0.76, Math.min(1.34, cardDrag.targetZoom - e.deltaY * 0.0007));
    },
    { passive: false }
  );

  envelopeHotspot?.addEventListener("mouseenter", () => {
    if (letterState === "closed") gsap.to(camZoomState, { hover: 1, duration: 0.32, ease: "power2.out" });
  });
  envelopeHotspot?.addEventListener("mouseleave", () => {
    if (letterState === "closed") gsap.to(camZoomState, { hover: 0, duration: 0.35, ease: "power2.out" });
  });
  envelopeHotspot?.addEventListener("click", openEnvelopeAndLetter);
  readCardBtn?.addEventListener("click", openLetterReadingMode);
  closeCardBtn?.addEventListener("click", closeLetterBackToCab);
  closeLetterBtn?.addEventListener("click", returnFromReadingToPopUp);
  foldLetterBtn?.addEventListener("click", returnFromReadingToPopUp);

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
    if (e.key === "Escape") {
      if (letterState === "reading") returnFromReadingToPopUp();
      else if (letterState === "open") closeLetterBackToCab();
    }
  });

  celebrateBtn?.addEventListener("click", fireCelebrationSalvo);
  returnBtn?.addEventListener("click", leaveToHub);

  return { enter, hide, reset, prepare: () => !isActive && initThreeCabin() && renderer.compileAsync(threeScene, camera) };
}
