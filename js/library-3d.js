import * as THREE from "three";
import { gsap } from "gsap";

/**
 * Vagón 1 — REAL 3D WebGL Pullman Library Coach Interior + Real 3D Express Hardcover Book (Three.js)
 * Intimate dark-mahogany & brushed-brass library carriage moving through a snowy forest:
 *  - Left & right floor-to-ceiling mahogany bookcases filled with gold-spined vintage books
 *  - Curved Pullman timber ceiling with twin hanging warm-amber glass lamps
 *  - Arched rear brass-framed train windows with burgundy velvet curtains looking out at
 *    scrolling 3D snow-capped pines, wayside lanterns & twilight snowfall
 *  - Foreground mahogany & midnight-blue reading desk with warm brass banker's lamp & stacked books
 *  - REAL 3D Express-Train Hardcover Memory Album floating/resting above the desk with:
 *      * Exact 3D Midnight Express palette (Coach Steel-Blue #192d52, Slate Clerestory Roof,
 *        Brushed Brass #efd07a stripes, glowing Arched Pullman Window, Railway Nameplate & Ruby Clasp)
 *      * True 3D thickness, ribbed brass spine, gilded ivory page edges & 2 fluttering 3D flyleaf pages
 *      * Feliz Navidad-inspired smooth-cubic + damped elastic spring 3D opening kinematics & camera swoop!
 */

const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const easeInOutCubic = (t) => {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
};

// Snappy, tactile book-cover swing curve inspired by Feliz Navidad 2026 (`Ae(X)`)
// Starts decisively right on click (zero dead lag!) and settles with a gentle physical bounce.
function coverSwingCurve(p) {
  const u = clamp01(p / 0.84);
  // Blended smooth-start + decisive ease-out so the cover swings past 90deg smoothly by ~42% of timeline
  const eased = u < 0.22
    ? (u / 0.22) * (u / 0.22) * 0.16
    : 0.16 + 0.84 * (1 - Math.pow(1 - (u - 0.22) / 0.78, 2.35));
  if (p > 0.84) {
    const over = p - 0.84;
    return Math.min(1.012, 1 + 0.022 * Math.sin(over * 38) * Math.exp(-over * 14));
  }
  return eased;
}

export function initLibrary3D(canvasId = "library-3d-canvas") {
  const canvas = document.getElementById(canvasId);
  const stageEl = document.getElementById("library-stage");
  if (!canvas) return null;

  let renderer = null;
  let scene = null;
  let camera = null;
  let bookTextures = [];
  let rafId = null;
  let isActive = false;
  let lastTime = 0;

  let coachRig = null;
  let dustPoints = null;
  const hangingLamps = [];
  const exteriorProps = [];
  const pointer = { x: 0, y: 0 };
  const smoothPointer = { x: 0, y: 0 };

  // Real 3D Express Hardcover Book references & animation state
  let bookRig = null;
  let frontCoverPivot = null;
  let claspPivot = null;
  let flyleaf1Pivot = null;
  let flyleaf2Pivot = null;
  let pageBlockLeft = null;
  let bookInnerGlow = null;
  let bookRimLight = null;
  let openTimeline = null;
  const bookAnim = {
    visible: false,
    p: 0, // 0 = closed 3D showcase, 1 = fully opened flat 3D spread
    clasp: 0, // 0 = latched, 1 = unlatched
    hover: 0, // 0..1 smooth hover lift & warm glow
    fade: 1, // 1 = full presence, 0 = gently settled behind HTML spread
    arrival: 1, // 0 -> 1 smooth camera step-in arrival glide into the Library Coach
    fly1: 0, // 0..1 first fluttering ivory flyleaf
    fly2: 0, // 0..1 second fluttering ivory flyleaf
    camFocus: 0, // 0 = showcase 3/4 angle, 1 = level centered reading camera
  };
  let isBookHovered = false;
  const projVec = new THREE.Vector3();

  // Exact 0.83:1 single-page aspect -> 1.66:1 open spread matching CSS `--book-w: calc(var(--book-h) * 1.66)`!
  const BOOK_H = 1.38;
  const BOOK_W = BOOK_H * 0.83;
  const BOOK_T = 0.135;
  const COVER_T = 0.024;
  const EXTERIOR_SPAN = 42;

  // Measured HTML open book rect so the 3D opened spread aligns PIXEL-FOR-PIXEL with `#album-3d-book`!
  let targetBookRect = null;
  let computedOpen = { x: 0, y: 1.9, z: 2.05, scale: 0.72 };
  let computedClosed = { x: 0, y: 1.94, z: 1.92, scale: 0.76 };

  function recomputeBookAlignment() {
    if (!camera) return;
    const vw = Math.max(window.innerWidth, 1);
    const vh = Math.max(window.innerHeight, 1);
    const camY = 1.92;
    const camZ = 4.1;
    const openZ = 2.05;
    const dist = camZ - openZ;
    const visH = 2 * dist * Math.tan((camera.fov * Math.PI) / 360);
    const visW = visH * (vw / vh);

    // Fallback matches `.book-stage` CSS (`--book-h: clamp(404px, 56vh, 484px); --book-w: min(h*1.66, 92vw)`)
    const defaultH = Math.min(484, Math.max(404, vh * 0.56));
    const defaultW = Math.min(defaultH * 1.66, vw * 0.92);
    const rect = targetBookRect && targetBookRect.width > 100 && targetBookRect.height > 100
      ? targetBookRect
      : { cx: vw * 0.5, cy: vh * 0.51, width: defaultW, height: defaultH };

    const targetWorldH = ((rect.height + 24) / vh) * visH;
    const targetWorldW = ((rect.width + 28) / vw) * visW;
    const openScale = Math.min(targetWorldH / BOOK_H, targetWorldW / (BOOK_W * 2));

    const ndcX = (2 * rect.cx) / vw - 1;
    const ndcY = 1 - (2 * rect.cy) / vh;
    const openCenterX = ndcX * (visW * 0.5);
    const openY = camY + ndcY * (visH * 0.5);

    computedOpen = { x: openCenterX, y: openY, z: openZ, scale: openScale };

    // Closed 3D book sits cleanly below the hanging brass lamp & well above the centered bottom prompt!
    const isCompact = vw < 760;
    const maxClosedWorldH = visH * (isCompact ? 0.50 : 0.52);
    const maxClosedWorldW = visW * (isCompact ? 0.66 : 0.36);
    const closedScale = Math.min(openScale * (isCompact ? 0.94 : 0.88), maxClosedWorldH / BOOK_H, maxClosedWorldW / BOOK_W);
    const closedY = openY - (isCompact ? 0.01 : 0.02);

    computedClosed = { x: 0, y: closedY, z: openZ - 0.06, scale: closedScale };
  }

  function createSoftDotTexture() {
    const c = document.createElement("canvas");
    c.width = 64;
    c.height = 64;
    const g = c.getContext("2d");
    const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, "rgba(255, 246, 210, 1)");
    grad.addColorStop(0.42, "rgba(255, 214, 128, 0.55)");
    grad.addColorStop(1, "rgba(255, 192, 92, 0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 64);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function createPageEdgeTexture() {
    const c = document.createElement("canvas");
    c.width = 128;
    c.height = 256;
    const g = c.getContext("2d");
    g.fillStyle = "#f4e6c4";
    g.fillRect(0, 0, 128, 256);
    for (let x = 0; x < 128; x += 4) {
      g.fillStyle = x % 8 === 0 ? "rgba(176, 138, 68, 0.45)" : "rgba(255, 250, 236, 0.65)";
      g.fillRect(x, 0, 2, 256);
    }
    const edgeGrad = g.createLinearGradient(0, 0, 128, 0);
    edgeGrad.addColorStop(0, "rgba(120, 86, 28, 0.3)");
    edgeGrad.addColorStop(0.5, "rgba(255, 244, 206, 0.18)");
    edgeGrad.addColorStop(1, "rgba(120, 86, 28, 0.32)");
    g.fillStyle = edgeGrad;
    g.fillRect(0, 0, 128, 256);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }

  function createInsideEndpaperTexture() {
    const c = document.createElement("canvas");
    c.width = 768;
    c.height = 1024;
    const g = c.getContext("2d");
    const bg = g.createRadialGradient(384, 460, 40, 384, 512, 620);
    bg.addColorStop(0, "#1c335e");
    bg.addColorStop(0.58, "#12203b");
    bg.addColorStop(1, "#0b1222");
    g.fillStyle = bg;
    g.fillRect(0, 0, 768, 1024);

    // Delicate gold-foil inner border & subtle A & O watermark
    g.strokeStyle = "rgba(239, 208, 122, 0.52)";
    g.lineWidth = 4;
    g.strokeRect(42, 42, 684, 940);
    g.strokeStyle = "rgba(239, 208, 122, 0.22)";
    g.lineWidth = 2;
    g.strokeRect(58, 58, 652, 908);

    g.save();
    g.translate(384, 512);
    g.strokeStyle = "rgba(239, 208, 122, 0.16)";
    g.lineWidth = 2;
    g.beginPath();
    g.arc(0, 0, 150, 0, Math.PI * 2);
    g.stroke();
    g.fillStyle = "rgba(239, 208, 122, 0.24)";
    g.font = '600 54px "Cinzel", Georgia, serif';
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText("A & O", 0, -6);
    g.font = '500 22px "Cinzel", Georgia, serif';
    g.fillText("EXPRESO 2026", 0, 56);
    g.restore();

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }

  function createInnerPageTexture(side = "right") {
    const c = document.createElement("canvas");
    c.width = 768;
    c.height = 925;
    const g = c.getContext("2d");

    // Soft rose-ivory Chapter 01 palette so the 3D -> HTML crossfade is virtually invisible!
    const paper = g.createLinearGradient(side === "right" ? 0 : 768, 0, side === "right" ? 768 : 0, 0);
    paper.addColorStop(0, "#ebd3dc");
    paper.addColorStop(0.08, "#fdf3f6");
    paper.addColorStop(0.55, "#fff8f6");
    paper.addColorStop(1, "#f8e2ea");
    g.fillStyle = paper;
    g.fillRect(0, 0, 768, 925);

    // Engraved page hairline border
    g.strokeStyle = "rgba(154, 116, 46, 0.28)";
    g.lineWidth = 3;
    g.strokeRect(36, 36, 696, 853);

    if (side === "left") {
      // Top chapter pill silhouette
      g.fillStyle = "#4b1d3d";
      g.beginPath();
      g.roundRect(64, 58, 320, 44, 22);
      g.fill();

      // Vintage scrapbook white photo mount mat
      g.fillStyle = "#fffdf8";
      g.shadowColor = "rgba(42, 26, 8, 0.15)";
      g.shadowBlur = 18;
      g.shadowOffsetY = 8;
      g.fillRect(72, 134, 608, 636);
      g.shadowColor = "transparent";

      const matGrad = g.createLinearGradient(94, 156, 658, 748);
      matGrad.addColorStop(0, "#3b173c");
      matGrad.addColorStop(1, "#1a0b24");
      g.fillStyle = matGrad;
      g.fillRect(94, 156, 564, 592);
    } else {
      // Soft blush tag + editorial title + golden divider + CTA pill matching Chapter 01
      g.strokeStyle = "rgba(140, 47, 98, 0.35)";
      g.lineWidth = 2;
      g.beginPath();
      g.roundRect(72, 62, 198, 38, 19);
      g.stroke();

      g.fillStyle = "#161f32";
      g.font = '700 54px "Cormorant Garamond", Georgia, serif';
      g.textAlign = "left";
      g.fillText("El Museo de los Sueños", 72, 178);

      g.fillStyle = "rgba(140, 47, 98, 0.55)";
      g.fillRect(72, 248, 250, 2.5);

      g.fillStyle = "rgba(28, 36, 54, 0.58)";
      g.font = 'italic 500 32px "Cormorant Garamond", Georgia, serif';
      g.fillText("Un pingüino, sushi y el inicio de todo…", 72, 430);

      g.fillStyle = "#4b1d3d";
      g.beginPath();
      g.roundRect(72, 652, 286, 54, 27);
      g.fill();

      g.fillStyle = "rgba(128, 96, 40, 0.62)";
      g.font = '600 20px "Cinzel", Georgia, serif';
      g.textAlign = "right";
      g.fillText("A & O", 688, 844);
    }

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }

  /**
   * High-Resolution Express-Train Collector's Hardcover Texture Set (Albedo + Emissive + Metalness)
   * Pulls exact palette & motifs from `js/train-3d.js`:
   *   - Coach Steel Blue (#192d52), Boiler Steel (#12203b), Dark Iron (#0b1222)
   *   - Slate Clerestory Roof (#24385e) + warm glowing clerestory slits
   *   - Brushed Brass (#efd07a / #fff0be) horizontal Pullman stripes & Art-Deco filigree frame
   *   - Official Railway Enamel Nameplate (`EXPRESO NOCTURNO · 2026`)
   *   - Glowing Arched Pullman Window with burgundy velvet drapes & `A & O` crest
   *   - Engraved Express Locomotive silhouette & rails
   */
  function createExpressCoverTextures() {
    const W = 1024;
    const H = 1368;

    const colorCanvas = document.createElement("canvas");
    colorCanvas.width = W;
    colorCanvas.height = H;
    const g = colorCanvas.getContext("2d");

    const emissiveCanvas = document.createElement("canvas");
    emissiveCanvas.width = W;
    emissiveCanvas.height = H;
    const eg = emissiveCanvas.getContext("2d");
    eg.fillStyle = "#000000";
    eg.fillRect(0, 0, W, H);

    const metalCanvas = document.createElement("canvas");
    metalCanvas.width = W;
    metalCanvas.height = H;
    const mg = metalCanvas.getContext("2d");
    mg.fillStyle = "#484848"; // Satin coach steel base
    mg.fillRect(0, 0, W, H);

    // 1. Pullman Coach Steel-Blue Lacquer Base
    const baseGrad = g.createLinearGradient(0, 0, W, H);
    baseGrad.addColorStop(0, "#1e3662");
    baseGrad.addColorStop(0.38, "#192d52");
    baseGrad.addColorStop(0.74, "#12203b");
    baseGrad.addColorStop(1, "#0b1222");
    g.fillStyle = baseGrad;
    g.fillRect(0, 0, W, H);

    // Subtle vertical brushed-steel micro-grain
    g.fillStyle = "rgba(255, 244, 210, 0.025)";
    for (let x = 0; x < W; x += 6) {
      g.fillRect(x, 0, 2, H);
    }

    // Warm golden ambient lantern glow behind central window
    const ambientHalo = g.createRadialGradient(W * 0.53, H * 0.39, 20, W * 0.53, H * 0.39, 430);
    ambientHalo.addColorStop(0, "rgba(245, 190, 88, 0.32)");
    ambientHalo.addColorStop(0.55, "rgba(245, 190, 88, 0.08)");
    ambientHalo.addColorStop(1, "rgba(245, 190, 88, 0)");
    g.fillStyle = ambientHalo;
    g.fillRect(0, 0, W, H);

    // Left spine crease shadow for tactile depth
    const spineShade = g.createLinearGradient(0, 0, 96, 0);
    spineShade.addColorStop(0, "rgba(4, 8, 18, 0.8)");
    spineShade.addColorStop(0.45, "rgba(4, 8, 18, 0.35)");
    spineShade.addColorStop(1, "rgba(4, 8, 18, 0)");
    g.fillStyle = spineShade;
    g.fillRect(0, 0, 96, H);

    // 2. Pullman Slate Clerestory Roof Band (top) + 3 Glowing Clerestory Slits
    const roofGrad = g.createLinearGradient(0, 0, 0, 62);
    roofGrad.addColorStop(0, "#2f4978");
    roofGrad.addColorStop(0.65, "#24385e");
    roofGrad.addColorStop(1, "#13213e");
    g.fillStyle = roofGrad;
    g.fillRect(0, 0, W, 62);

    // Brass roof molding
    const brassH = g.createLinearGradient(0, 0, W, 0);
    brassH.addColorStop(0, "#9e7322");
    brassH.addColorStop(0.25, "#fff0be");
    brassH.addColorStop(0.52, "#efd07a");
    brassH.addColorStop(0.8, "#fff0be");
    brassH.addColorStop(1, "#9e7322");

    g.fillStyle = brassH;
    g.fillRect(0, 60, W, 6);
    mg.fillStyle = "#f2f2f2";
    mg.fillRect(0, 60, W, 6);

    // Twin Horizontal Brushed-Brass Pullman Coach Stripes (top & bottom)
    [82, H - 72].forEach((sy) => {
      g.fillStyle = brassH;
      g.fillRect(0, sy, W, 9);
      mg.fillStyle = "#f4f4f4";
      mg.fillRect(0, sy, W, 9);
      // Tiny brass rivets along stripe
      for (let rx = 74; rx <= W - 64; rx += 92) {
        g.beginPath();
        g.arc(rx, sy + 4.5, 3, 0, Math.PI * 2);
        g.fillStyle = "#fff8dc";
        g.fill();
      }
    });

    // 3 Glowing Clerestory Slits in roof band
    [W * 0.52 - 124, W * 0.52, W * 0.52 + 124].forEach((cx) => {
      const slitGrad = g.createLinearGradient(cx - 42, 0, cx + 42, 0);
      slitGrad.addColorStop(0, "#f5be58");
      slitGrad.addColorStop(0.5, "#fff4ce");
      slitGrad.addColorStop(1, "#f5be58");
      g.fillStyle = slitGrad;
      g.beginPath();
      g.roundRect(cx - 42, 23, 84, 15, 7);
      g.fill();

      eg.fillStyle = "#ffcf70";
      eg.beginPath();
      eg.roundRect(cx - 42, 23, 84, 15, 7);
      eg.fill();
    });

    const centerX = W * 0.525;

    // 3. Subtle Engraved Guilloché Celestial Rings
    g.save();
    g.strokeStyle = "rgba(239, 208, 122, 0.14)";
    g.lineWidth = 2.5;
    g.beginPath();
    g.arc(centerX, H * 0.45, 360, 0, Math.PI * 2);
    g.stroke();
    g.setLineDash([8, 16]);
    g.beginPath();
    g.arc(centerX, H * 0.45, 305, 0, Math.PI * 2);
    g.stroke();
    g.setLineDash([]);
    g.beginPath();
    g.arc(centerX, H * 0.45, 250, 0, Math.PI * 2);
    g.stroke();
    g.restore();

    // 4. Engraved Double Art-Deco Gold Filigree Frame
    const fL = 86;
    const fT = 116;
    const fW = W - 134;
    const fH = H - 216;
    g.strokeStyle = brassH;
    g.lineWidth = 4;
    g.strokeRect(fL, fT, fW, fH);
    mg.strokeStyle = "#f0f0f0";
    mg.lineWidth = 5;
    mg.strokeRect(fL, fT, fW, fH);

    g.strokeStyle = "rgba(239, 208, 122, 0.34)";
    g.lineWidth = 2;
    g.strokeRect(fL + 16, fT + 16, fW - 32, fH - 32);

    // Ornamental Art-Deco corner dots
    [
      [fL + 26, fT + 26],
      [fL + fW - 26, fT + 26],
      [fL + 26, fT + fH - 26],
      [fL + fW - 26, fT + fH - 26],
    ].forEach(([dx, dy]) => {
      g.fillStyle = "#fff0be";
      g.beginPath();
      g.arc(dx, dy, 6, 0, Math.PI * 2);
      g.fill();
    });

    // 5. Official Railway Enamel Nameplate Plaque (`EXPRESO NOCTURNO · 2026`)
    const plW = 540;
    const plH = 62;
    const plX = centerX - plW / 2;
    const plY = 186;
    g.fillStyle = "#101a30";
    g.fillRect(plX, plY, plW, plH);
    g.strokeStyle = brassH;
    g.lineWidth = 5;
    g.strokeRect(plX, plY, plW, plH);
    mg.strokeStyle = "#ffffff";
    mg.lineWidth = 6;
    mg.strokeRect(plX, plY, plW, plH);

    g.strokeStyle = "rgba(239, 208, 122, 0.35)";
    g.lineWidth = 1.5;
    g.strokeRect(plX + 8, plY + 8, plW - 16, plH - 16);

    g.fillStyle = "#fff1c2";
    g.font = '700 24px "Cinzel", Georgia, serif';
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText("EXPRESO NOCTURNO · 2026", centerX, plY + plH / 2 + 2);

    // 6. Glowing Arched Pullman Coach Window Crest with Burgundy Velvet Drapes & `A & O`
    const winW = 248;
    const winH = 304;
    const winX = centerX - winW / 2;
    const winY = 308;
    const winArchR = winW / 2;

    function traceWindowPath(ctx, inset = 0) {
      const x = winX + inset;
      const y = winY + inset;
      const w = winW - inset * 2;
      const h = winH - inset * 2;
      const r = w / 2;
      ctx.beginPath();
      ctx.moveTo(x, y + h - 18);
      ctx.lineTo(x, y + r);
      ctx.arc(x + r, y + r, r, Math.PI, 0, false);
      ctx.lineTo(x + w, y + h - 18);
      ctx.quadraticCurveTo(x + w, y + h, x + w - 18, y + h);
      ctx.lineTo(x + 18, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - 18);
      ctx.closePath();
    }

    // Outer warm window glow on both color & emissive maps
    const winGlow = g.createRadialGradient(centerX, winY + 138, 14, centerX, winY + 150, 178);
    winGlow.addColorStop(0, "#fff5d2");
    winGlow.addColorStop(0.46, "#f5be58");
    winGlow.addColorStop(0.84, "#c27b26");
    winGlow.addColorStop(1, "#7c4712");

    g.save();
    traceWindowPath(g, 0);
    g.fillStyle = winGlow;
    g.fill();
    g.clip();

    // Cozy velvet curtain drapes in upper corners (matching train-3d.js!)
    g.fillStyle = "rgba(64, 18, 24, 0.56)";
    g.beginPath();
    g.moveTo(winX, winY);
    g.lineTo(winX + 74, winY);
    g.quadraticCurveTo(winX + 52, winY + 124, winX, winY + 178);
    g.closePath();
    g.fill();

    g.beginPath();
    g.moveTo(winX + winW, winY);
    g.lineTo(winX + winW - 74, winY);
    g.quadraticCurveTo(winX + winW - 52, winY + 124, winX + winW, winY + 178);
    g.closePath();
    g.fill();

    // Lower sill mullion bar
    g.fillStyle = "rgba(124, 71, 18, 0.45)";
    g.fillRect(winX, winY + winH - 52, winW, 5);
    g.fillStyle = "rgba(255, 244, 206, 0.55)";
    g.fillRect(winX, winY + winH - 47, winW, 3);
    g.restore();

    // Emissive glow strictly inside the Pullman window glass!
    eg.save();
    traceWindowPath(eg, 4);
    const emWin = eg.createRadialGradient(centerX, winY + 138, 12, centerX, winY + 150, 165);
    emWin.addColorStop(0, "#ffe8a6");
    emWin.addColorStop(0.55, "#c98528");
    emWin.addColorStop(1, "#4a2708");
    eg.fillStyle = emWin;
    eg.fill();
    eg.restore();

    // Gleaming Brushed-Brass Window Frame
    traceWindowPath(g, 0);
    g.strokeStyle = brassH;
    g.lineWidth = 10;
    g.stroke();
    traceWindowPath(g, 11);
    g.strokeStyle = "rgba(255, 248, 224, 0.56)";
    g.lineWidth = 2.5;
    g.stroke();

    traceWindowPath(mg, 0);
    mg.strokeStyle = "#ffffff";
    mg.lineWidth = 12;
    mg.stroke();

    // Crisp `A & O` Monogram inside the warm lit window
    g.fillStyle = "#162036";
    g.font = '700 58px "Cinzel", Georgia, serif';
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText("A & O", centerX, winY + 156);

    // 7. Main Gold-Foil Title: "Nuestro 2026"
    const titleGrad = g.createLinearGradient(0, 680, 0, 810);
    titleGrad.addColorStop(0, "#fffaf0");
    titleGrad.addColorStop(0.38, "#fff0be");
    titleGrad.addColorStop(0.72, "#efd07a");
    titleGrad.addColorStop(1, "#b88424");

    g.save();
    g.shadowColor = "rgba(0, 0, 0, 0.65)";
    g.shadowBlur = 18;
    g.shadowOffsetY = 6;
    g.fillStyle = titleGrad;
    g.font = '700 108px "Cormorant Garamond", Georgia, serif';
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText("Nuestro 2026", centerX, 748);
    g.restore();

    mg.fillStyle = "#ffffff";
    mg.font = '700 108px "Cormorant Garamond", Georgia, serif';
    mg.textAlign = "center";
    mg.textBaseline = "middle";
    mg.fillText("Nuestro 2026", centerX, 748);

    eg.fillStyle = "rgba(110, 84, 30, 0.45)";
    eg.font = '700 108px "Cormorant Garamond", Georgia, serif';
    eg.textAlign = "center";
    eg.textBaseline = "middle";
    eg.fillText("Nuestro 2026", centerX, 748);

    // 8. Engraved Express Locomotive Divider riding along Brass Rails
    const locoY = 876;
    g.strokeStyle = "rgba(239, 208, 122, 0.78)";
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(centerX - 270, locoY);
    g.lineTo(centerX - 88, locoY);
    g.moveTo(centerX + 88, locoY);
    g.lineTo(centerX + 270, locoY);
    g.stroke();

    // Stylized Express Locomotive silhouette in gold
    g.save();
    g.translate(centerX - 66, locoY - 38);
    g.scale(3.3, 3.3);
    g.fillStyle = "rgba(239, 208, 122, 0.22)";
    g.strokeStyle = "#f6dc8d";
    g.lineWidth = 1.35;
    g.lineJoin = "round";
    g.lineCap = "round";
    g.beginPath();
    g.moveTo(5, 15.5);
    g.lineTo(31, 15.5);
    g.quadraticCurveTo(36, 15.5, 36, 11.4);
    g.quadraticCurveTo(36, 7.2, 30.8, 6.8);
    g.lineTo(22, 5.9);
    g.lineTo(9.5, 5.9);
    g.quadraticCurveTo(5, 5.9, 5, 10);
    g.closePath();
    g.fill();
    g.stroke();

    g.beginPath();
    g.moveTo(25, 6);
    g.lineTo(25, 3.5);
    g.lineTo(29.4, 3.5);
    g.lineTo(29.4, 6.6);
    g.stroke();

    g.beginPath();
    g.moveTo(10, 10);
    g.lineTo(14.5, 10);
    g.moveTo(18, 10);
    g.lineTo(22.5, 10);
    g.moveTo(26, 10);
    g.lineTo(33, 10);
    g.stroke();

    g.fillStyle = "#fff0be";
    [11.5, 19.5, 28].forEach((wx) => {
      g.beginPath();
      g.arc(wx, 16.6, 1.7, 0, Math.PI * 2);
      g.fill();
    });
    g.beginPath();
    g.moveTo(2.5, 19.6);
    g.lineTo(37.5, 19.6);
    g.stroke();
    g.restore();

    // 9. Subtitle & Footer Motto
    g.fillStyle = "rgba(255, 242, 210, 0.94)";
    g.font = 'italic 600 46px "Cormorant Garamond", Georgia, serif';
    g.textAlign = "center";
    g.fillText("Álbum de Recuerdos", centerX, 998);

    g.fillStyle = "rgba(239, 208, 122, 0.84)";
    g.font = '600 22px "Cinzel", Georgia, serif';
    g.fillText("12 ESTACIONES  ·  UN MISMO VIAJE", centerX, 1068);

    // Decorative bottom star diamond
    g.fillStyle = "#fff0be";
    g.font = '600 26px Georgia, serif';
    g.fillText("✦", centerX, 1146);

    const colorTex = new THREE.CanvasTexture(colorCanvas);
    colorTex.colorSpace = THREE.SRGBColorSpace;
    colorTex.anisotropy = 8;

    const emissiveTex = new THREE.CanvasTexture(emissiveCanvas);
    emissiveTex.colorSpace = THREE.SRGBColorSpace;
    emissiveTex.anisotropy = 4;

    const metalTex = new THREE.CanvasTexture(metalCanvas);
    metalTex.anisotropy = 4;

    return { colorTex, emissiveTex, metalTex };
  }

  function initThree() {
    if (renderer) return true;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        alpha: true,
        antialias: true,
        powerPreference: "high-performance",
      });
    } catch (err) {
      console.warn("[library-3d] WebGL no disponible:", err);
      return false;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.14;
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x111524, 0.034);

    camera = new THREE.PerspectiveCamera(46, window.innerWidth / Math.max(window.innerHeight, 1), 0.1, 80);
    camera.position.set(0, 1.92, 4.1);
    camera.lookAt(0, 1.72, -5.5);

    // =========================================================
    // LIGHTING — Warm Library Amber Lamps + Cool Moonlit Window Rim
    // =========================================================
    const hemi = new THREE.HemisphereLight(0x8cb0e6, 0x261510, 0.96);
    scene.add(hemi);

    const lampLightCenter = new THREE.PointLight(0xffcb74, 9.8, 12, 1.5);
    lampLightCenter.position.set(0, 3.15, 0.6);
    scene.add(lampLightCenter);

    const deskLampLight = new THREE.PointLight(0xffbe5c, 5.6, 6.5, 1.65);
    deskLampLight.position.set(-1.35, 1.25, 2.35);
    scene.add(deskLampLight);

    const moonWindowFill = new THREE.DirectionalLight(0xa8ccf8, 1.2);
    moonWindowFill.position.set(0, 4.5, -14);
    scene.add(moonWindowFill);

    // Dedicated warm key-rim sweeping over the 3D Express Hardcover Book
    bookRimLight = new THREE.PointLight(0xffe6b0, 6.2, 6.8, 1.5);
    bookRimLight.position.set(0.85, 2.45, 3.45);
    scene.add(bookRimLight);

    // =========================================================
    // PBR MATERIALS
    // =========================================================
    const matMahogany = new THREE.MeshStandardMaterial({ color: 0x2b1510, roughness: 0.46, metalness: 0.12 });
    const matMahoganyDark = new THREE.MeshStandardMaterial({ color: 0x1b0d0a, roughness: 0.56, metalness: 0.1 });
    const matVelvet = new THREE.MeshStandardMaterial({ color: 0x5c1121, roughness: 0.84, metalness: 0.05 });
    const matFeltNavy = new THREE.MeshStandardMaterial({ color: 0x101d38, roughness: 0.88, metalness: 0.06 });
    const matCoachBlue = new THREE.MeshStandardMaterial({
      color: 0x192d52,
      metalness: 0.56,
      roughness: 0.3,
    });
    const matDarkIron = new THREE.MeshStandardMaterial({
      color: 0x0b1222,
      metalness: 0.72,
      roughness: 0.34,
    });
    const matBrass = new THREE.MeshStandardMaterial({
      color: 0xefd07a,
      metalness: 0.88,
      roughness: 0.22,
      emissive: 0x3b2808,
      emissiveIntensity: 0.24,
    });
    const matTailRuby = new THREE.MeshStandardMaterial({
      color: 0xff7b7b,
      emissive: 0xff4949,
      emissiveIntensity: 1.9,
      roughness: 0.18,
      metalness: 0.12,
    });
    const matAmberGlass = new THREE.MeshStandardMaterial({
      color: 0xffefc2,
      emissive: 0xffb84c,
      emissiveIntensity: 1.55,
      roughness: 0.22,
    });
    const matPineDark = new THREE.MeshStandardMaterial({ color: 0x0e2038, roughness: 0.88 });
    const matPineSnow = new THREE.MeshStandardMaterial({ color: 0xd8e8fa, roughness: 0.8 });

    const bookColors = [0x6e1828, 0x1b3058, 0x1a4032, 0x4b213b, 0x7c4620, 0x2a243d, 0x8b2832, 0x243b5c];
    const bookMats = bookColors.map(
      (hex) => new THREE.MeshStandardMaterial({ color: hex, roughness: 0.62, metalness: 0.12 })
    );

    coachRig = new THREE.Group();
    scene.add(coachRig);

    // =========================================================
    // 1. COACH SHELL — TIMBER FLOOR, CURVED CEILING & REAR ARCHED WINDOW WALL
    // =========================================================
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 12), matMahoganyDark);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, 0, -0.5);
    coachRig.add(floor);

    const ceiling = new THREE.Mesh(
      new THREE.CylinderGeometry(3.55, 3.55, 11.5, 28, 1, true, 0, Math.PI),
      matMahoganyDark
    );
    ceiling.rotation.z = Math.PI / 2;
    ceiling.rotation.y = Math.PI / 2;
    ceiling.scale.set(1, 0.36, 1);
    ceiling.position.set(0, 3.05, -0.5);
    ceiling.material.side = THREE.BackSide;
    coachRig.add(ceiling);

    [-4.2, -2.0, 0.2, 2.4].forEach((rz) => {
      const rib = new THREE.Mesh(
        new THREE.TorusGeometry(3.46, 0.04, 10, 32, Math.PI),
        matBrass
      );
      rib.scale.set(1, 0.35, 1);
      rib.position.set(0, 3.05, rz);
      coachRig.add(rib);
    });

    const wallZ = -5.4;
    const lowerWall = new THREE.Mesh(new THREE.BoxGeometry(7.2, 1.35, 0.35), matMahogany);
    lowerWall.position.set(0, 0.675, wallZ);
    coachRig.add(lowerWall);

    const upperWall = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.9, 0.35), matMahogany);
    upperWall.position.set(0, 3.55, wallZ);
    coachRig.add(upperWall);

    [-2.95, 0, 2.95].forEach((px, idx) => {
      const w = idx === 1 ? 0.56 : 1.3;
      const pier = new THREE.Mesh(new THREE.BoxGeometry(w, 2.1, 0.36), matMahogany);
      pier.position.set(px, 2.2, wallZ);
      coachRig.add(pier);
    });

    [-1.28, 1.28].forEach((wx) => {
      const topBar = new THREE.Mesh(new THREE.BoxGeometry(2.08, 0.08, 0.4), matBrass);
      topBar.position.set(wx, 3.12, wallZ);
      coachRig.add(topBar);

      const sill = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.09, 0.44), matBrass);
      sill.position.set(wx, 1.35, wallZ);
      coachRig.add(sill);

      [-0.86, 0.86].forEach((dx) => {
        const drape = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 1.82, 12), matVelvet);
        drape.position.set(wx + dx, 2.22, wallZ + 0.16);
        drape.scale.set(1, 1, 0.55);
        coachRig.add(drape);

        const tie = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.02, 8, 16), matBrass);
        tie.rotation.x = Math.PI / 2;
        tie.position.set(wx + dx, 1.92, wallZ + 0.18);
        coachRig.add(tie);
      });
    });

    // =========================================================
    // 2. FLOOR-TO-CEILING MAHOGANY BOOKCASES FILLED WITH GOLD-SPINED BOOKS!
    // =========================================================
    function buildBookcaseWall(sideSign) {
      const wallX = sideSign * 3.18;
      const group = new THREE.Group();
      coachRig.add(group);

      const backPanel = new THREE.Mesh(new THREE.BoxGeometry(0.22, 3.4, 9.6), matMahoganyDark);
      backPanel.position.set(wallX + sideSign * 0.24, 1.7, -0.5);
      group.add(backPanel);

      [-4.8, -2.5, -0.2, 2.1, 4.1].forEach((pz) => {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.38, 3.3, 0.18), matMahogany);
        post.position.set(wallX, 1.68, pz);
        group.add(post);

        const trim = new THREE.Mesh(new THREE.BoxGeometry(0.04, 3.15, 0.06), matBrass);
        trim.position.set(wallX - sideSign * 0.19, 1.68, pz);
        group.add(trim);
      });

      const shelfYs = [0.52, 1.06, 1.6, 2.14, 2.68, 3.16];
      shelfYs.forEach((sy) => {
        const shelf = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.07, 9.4), matMahogany);
        shelf.position.set(wallX, sy, -0.5);
        group.add(shelf);

        const brassRail = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.025, 9.2), matBrass);
        brassRail.position.set(wallX - sideSign * 0.21, sy + 0.12, -0.5);
        group.add(brassRail);
      });

      const bays = [
        [-4.6, -2.7],
        [-2.3, -0.4],
        [0.0, 1.9],
        [2.3, 3.9],
      ];

      for (let s = 0; s < 5; s++) {
        const baseY = shelfYs[s] + 0.035;
        bays.forEach(([zStart, zEnd]) => {
          let cursor = zStart + 0.08;
          while (cursor < zEnd - 0.12) {
            const thick = 0.07 + Math.random() * 0.065;
            const height = 0.28 + Math.random() * 0.16;
            const depth = 0.24 + Math.random() * 0.08;
            const mat = bookMats[Math.floor(Math.random() * bookMats.length)];
            const book = new THREE.Mesh(new THREE.BoxGeometry(depth, height, thick), mat);
            book.position.set(wallX + sideSign * (0.04 - depth * 0.12), baseY + height * 0.5, cursor + thick * 0.5);
            if (Math.random() < 0.12) {
              book.rotation.x = (Math.random() - 0.5) * 0.18;
            }
            group.add(book);

            if (Math.random() < 0.65) {
              const band = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.022, thick * 0.92), matBrass);
              band.position.set(
                book.position.x - sideSign * (depth * 0.5 + 0.005),
                baseY + height * 0.72,
                book.position.z
              );
              group.add(band);
            }

            cursor += thick + 0.015;
          }
        });
      }
    }

    buildBookcaseWall(-1);
    buildBookcaseWall(1);

    // =========================================================
    // 3. TWIN HANGING WARM-AMBER PULLMAN LIBRARY LAMPS
    // =========================================================
    [-2.4, 0.2].forEach((lz) => {
      const pivot = new THREE.Group();
      pivot.position.set(0, 3.82, lz);
      coachRig.add(pivot);

      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.65, 8), matBrass);
      rod.position.y = -0.32;
      pivot.add(rod);

      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.18, 18), matBrass);
      cap.position.y = -0.66;
      pivot.add(cap);

      const shade = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 12), matAmberGlass);
      shade.scale.set(1, 0.78, 1);
      shade.position.y = -0.82;
      pivot.add(shade);

      hangingLamps.push({ pivot, phase: lz });
    });

    // =========================================================
    // 4. FOREGROUND MAHOGANY READING DESK + BRASS BANKER'S LAMP + STACKED BOOKS
    // =========================================================
    const deskTop = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.14, 1.75), matMahogany);
    deskTop.position.set(0, 0.74, 2.15);
    coachRig.add(deskTop);

    const deskInlay = new THREE.Mesh(new THREE.BoxGeometry(4.1, 0.02, 1.38), matFeltNavy);
    deskInlay.position.set(0, 0.815, 2.15);
    coachRig.add(deskInlay);

    const deskRim = new THREE.Mesh(new THREE.BoxGeometry(4.64, 0.04, 1.79), matBrass);
    deskRim.position.set(0, 0.78, 2.15);
    coachRig.add(deskRim);

    const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.05, 16), matBrass);
    lampBase.position.set(-1.58, 0.84, 2.02);
    coachRig.add(lampBase);

    const lampStem = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.03, 0.56, 10), matBrass);
    lampStem.position.set(-1.58, 1.12, 2.02);
    coachRig.add(lampStem);

    const lampShade = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.2, 18, 1, true), matAmberGlass);
    lampShade.position.set(-1.58, 1.42, 2.02);
    lampShade.material.side = THREE.DoubleSide;
    coachRig.add(lampShade);

    [
      { y: 0.86, rot: 0.18, mat: bookMats[0] },
      { y: 0.93, rot: -0.08, mat: bookMats[1] },
    ].forEach(({ y, rot, mat }) => {
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.07, 0.3), mat);
      b.position.set(1.56, y, 2.05);
      b.rotation.y = rot;
      coachRig.add(b);
    });

    // =========================================================
    // 5. REAL 3D EXPRESS-TRAIN HARDCOVER ALBUM BOOK (TRUE 3D OPENING!)
    // =========================================================
    const { colorTex, emissiveTex, metalTex } = createExpressCoverTextures();
    const insideTex = createInsideEndpaperTexture();
    const pageEdgeTex = createPageEdgeTexture();
    const innerLeftTex = createInnerPageTexture("left");
    const innerRightTex = createInnerPageTexture("right");
    bookTextures = [colorTex, emissiveTex, metalTex, insideTex, innerLeftTex, innerRightTex, pageEdgeTex];

    const matCoverFront = new THREE.MeshStandardMaterial({
      map: colorTex,
      emissiveMap: emissiveTex,
      emissive: new THREE.Color(0xffdfa0),
      emissiveIntensity: 0.92,
      metalnessMap: metalTex,
      metalness: 0.78,
      roughness: 0.34,
    });

    const matCoverInside = new THREE.MeshStandardMaterial({
      map: insideTex,
      metalness: 0.32,
      roughness: 0.52,
    });

    const matPageEdge = new THREE.MeshStandardMaterial({
      map: pageEdgeTex,
      roughness: 0.72,
      metalness: 0.08,
    });

    const matInnerRight = new THREE.MeshStandardMaterial({
      map: innerRightTex,
      roughness: 0.78,
      metalness: 0.04,
    });

    const matInnerLeft = new THREE.MeshStandardMaterial({
      map: innerLeftTex,
      roughness: 0.78,
      metalness: 0.04,
    });

    const matFlyleaf = new THREE.MeshStandardMaterial({
      color: 0xfbf2dc,
      roughness: 0.82,
      metalness: 0.03,
      side: THREE.DoubleSide,
    });

    bookRig = new THREE.Group();
    bookRig.position.set(0, 1.72, 1.92);
    bookRig.visible = false;
    coachRig.add(bookRig);

    // Subtle warm golden inner-book glow that blooms ONLY once pages actually open (zero glare on closed cover!)
    bookInnerGlow = new THREE.PointLight(0xffcf72, 0, 3.8, 1.8);
    bookInnerGlow.position.set(-BOOK_W * 0.3, 0.08, 0.28);
    // Keep the light count constant when the book gives way to the HTML pages.
    // Otherwise the room needs a new set of shaders during the handoff.
    coachRig.add(bookInnerGlow);

    // 5a. Thick Hardcover Back Board (Coach Steel-Blue + Brushed Brass edges)
    const backCoverMats = [matBrass, matDarkIron, matBrass, matBrass, matCoverInside, matCoachBlue];
    const backCover = new THREE.Mesh(new THREE.BoxGeometry(BOOK_W, BOOK_H, COVER_T), backCoverMats);
    backCover.position.set(0, 0, -BOOK_T * 0.5 + COVER_T * 0.5);
    bookRig.add(backCover);

    // 5b. Curved Dark-Iron & Brass-Ribbed 3D Book Spine along left edge (-BOOK_W / 2)
    const spineGroup = new THREE.Group();
    spineGroup.position.set(-BOOK_W * 0.5, 0, 0);
    bookRig.add(spineGroup);

    const spineBody = new THREE.Mesh(
      new THREE.CylinderGeometry(BOOK_T * 0.52, BOOK_T * 0.52, BOOK_H, 16, 1, false, Math.PI, Math.PI),
      matDarkIron
    );
    spineGroup.add(spineBody);

    // 5 raised metallic brass spine bands
    [-0.5, -0.25, 0, 0.25, 0.5].forEach((ry) => {
      const band = new THREE.Mesh(
        new THREE.TorusGeometry(BOOK_T * 0.535, 0.011, 8, 20, Math.PI),
        matBrass
      );
      band.rotation.x = Math.PI / 2;
      band.rotation.z = Math.PI / 2;
      band.position.y = ry;
      spineGroup.add(band);
    });

    // 5c. Right Stacked Gilded Ivory Page Block (resting on the back board)
    const blockW = BOOK_W - 0.06;
    const blockH = BOOK_H - 0.07;
    const blockT = BOOK_T - COVER_T * 2;
    const rightBlockMats = [
      matPageEdge,
      matPageEdge,
      matPageEdge,
      matPageEdge,
      matInnerRight,
      matPageEdge,
    ];
    const pageBlockRight = new THREE.Mesh(new THREE.BoxGeometry(blockW, blockH, blockT), rightBlockMats);
    pageBlockRight.position.set(-0.01, 0, 0);
    bookRig.add(pageBlockRight);

    // Silk midnight-blue & gold bookmark ribbon peeking cleanly below the page block
    const ribbon = new THREE.Mesh(
      new THREE.BoxGeometry(0.055, 0.26, 0.008),
      new THREE.MeshStandardMaterial({ color: 0x203a6e, roughness: 0.65, metalness: 0.15 })
    );
    ribbon.position.set(0.14, -BOOK_H * 0.5 - 0.09, -0.01);
    bookRig.add(ribbon);

    // 5d. Hinged Real 3D Front Hardcover Lid (pivots cleanly around the left spine!)
    frontCoverPivot = new THREE.Group();
    frontCoverPivot.position.set(-BOOK_W * 0.5, 0, BOOK_T * 0.5 - COVER_T * 0.5);
    bookRig.add(frontCoverPivot);

    const frontCoverMats = [
      matBrass, // +X right fore-edge
      matDarkIron, // -X spine edge
      matBrass, // +Y top edge
      matBrass, // -Y bottom edge
      matCoverFront, // +Z outer Express-Train cover
      matCoverInside, // -Z inner silk endpaper
    ];
    const frontCoverMesh = new THREE.Mesh(new THREE.BoxGeometry(BOOK_W, BOOK_H, COVER_T), frontCoverMats);
    frontCoverMesh.position.set(BOOK_W * 0.5, 0, 0);
    frontCoverPivot.add(frontCoverMesh);

    // 3D Sculpted Brass Corner Guards on right outer corners of the Front Cover
    [BOOK_H * 0.5 - 0.045, -BOOK_H * 0.5 + 0.045].forEach((cy) => {
      const corner = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, COVER_T + 0.008), matBrass);
      corner.position.set(BOOK_W - 0.045, cy, 0);
      frontCoverPivot.add(corner);
    });

    // Left Page Block attached to inside of Front Cover (appears smoothly past 90deg!)
    const leftBlockMats = [
      matPageEdge,
      matPageEdge,
      matPageEdge,
      matPageEdge,
      matPageEdge,
      matInnerLeft,
    ];
    pageBlockLeft = new THREE.Mesh(new THREE.BoxGeometry(blockW, blockH, blockT * 0.62), leftBlockMats);
    pageBlockLeft.position.set(BOOK_W * 0.5 - 0.01, 0, -(COVER_T * 0.5 + blockT * 0.31));
    pageBlockLeft.visible = false;
    frontCoverPivot.add(pageBlockLeft);

    // 5e. Real 3D Brass Railway Clasp + Glowing Ruby Jewel on right fore-edge
    claspPivot = new THREE.Group();
    claspPivot.position.set(BOOK_W + 0.006, 0, 0);
    frontCoverPivot.add(claspPivot);

    const claspPlate = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.22, 0.036), matBrass);
    claspPlate.position.set(-0.02, 0, 0.008);
    claspPivot.add(claspPlate);

    const rubyJewel = new THREE.Mesh(new THREE.SphereGeometry(0.024, 14, 14), matTailRuby);
    rubyJewel.scale.set(1, 1, 0.65);
    rubyJewel.position.set(-0.018, 0, 0.028);
    claspPivot.add(rubyJewel);

    // 5f. Two Real 3D Fluttering Ivory Flyleaf Pages trailing behind the Front Cover!
    flyleaf1Pivot = new THREE.Group();
    flyleaf1Pivot.position.set(-BOOK_W * 0.5 + 0.02, 0, blockT * 0.5 + 0.004);
    bookRig.add(flyleaf1Pivot);

    const fly1Mesh = new THREE.Mesh(new THREE.PlaneGeometry(blockW - 0.02, blockH - 0.02, 8, 1), matFlyleaf);
    fly1Mesh.position.set((blockW - 0.02) * 0.5, 0, 0);
    flyleaf1Pivot.add(fly1Mesh);
    flyleaf1Pivot.visible = false;

    flyleaf2Pivot = new THREE.Group();
    flyleaf2Pivot.position.set(-BOOK_W * 0.5 + 0.02, 0, blockT * 0.5 + 0.002);
    bookRig.add(flyleaf2Pivot);

    const fly2Mesh = new THREE.Mesh(new THREE.PlaneGeometry(blockW - 0.02, blockH - 0.02, 8, 1), matFlyleaf);
    fly2Mesh.position.set((blockW - 0.02) * 0.5, 0, 0);
    flyleaf2Pivot.add(fly2Mesh);
    flyleaf2Pivot.visible = false;

    // =========================================================
    // 6. SCROLLING EXTERIOR SNOWY FOREST VISIBLE THROUGH THE REAR WINDOWS!
    // =========================================================
    function buildWindowPine(scale = 1) {
      const g = new THREE.Group();
      [
        [1.1, 1.8, 1.2],
        [0.82, 1.45, 2.25],
        [0.54, 1.2, 3.1],
      ].forEach(([r, h, y]) => {
        const c = new THREE.Mesh(new THREE.ConeGeometry(r, h, 7), matPineDark);
        c.position.y = y;
        g.add(c);
        const cap = new THREE.Mesh(new THREE.ConeGeometry(r * 0.78, h * 0.48, 7), matPineSnow);
        cap.position.y = y + h * 0.28;
        g.add(cap);
      });
      g.scale.setScalar(scale);
      return g;
    }

    const dotTex = createSoftDotTexture();
    for (let i = 0; i < 18; i++) {
      const pine = buildWindowPine(0.95 + Math.random() * 0.75);
      pine.position.set(-EXTERIOR_SPAN / 2 + (i / 18) * EXTERIOR_SPAN, 0.35, -8.5 - Math.random() * 5.5);
      scene.add(pine);
      exteriorProps.push({ obj: pine, speed: 3.6 + (pine.position.z < -11 ? -1.1 : 0.8) });
    }

    for (let i = 0; i < 4; i++) {
      const glow = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: dotTex,
          color: 0xffd982,
          transparent: true,
          opacity: 0.85,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      glow.scale.set(1.1, 1.1, 1);
      glow.position.set(-EXTERIOR_SPAN / 2 + i * (EXTERIOR_SPAN / 4), 2.1, -8.2);
      scene.add(glow);
      exteriorProps.push({ obj: glow, speed: 4.5 });
    }

    // =========================================================
    // 7. FLOATING GOLDEN LIBRARY DUST MOTES IN LAMPLIGHT
    // =========================================================
    const dustCount = 90;
    const dustPos = new Float32Array(dustCount * 3);
    for (let i = 0; i < dustCount; i++) {
      dustPos[i * 3] = (Math.random() - 0.5) * 5.4;
      dustPos[i * 3 + 1] = 0.8 + Math.random() * 2.7;
      dustPos[i * 3 + 2] = -4.2 + Math.random() * 7.2;
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute("position", new THREE.BufferAttribute(dustPos, 3));
    const dustMat = new THREE.PointsMaterial({
      map: dotTex,
      color: 0xffe4a0,
      size: 0.085,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    dustPoints = new THREE.Points(dustGeo, dustMat);
    scene.add(dustPoints);

    resize();
    return true;
  }

  function resize() {
    if (!renderer || !camera) return;
    const w = window.innerWidth;
    const h = window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / Math.max(h, 1);
    camera.fov = w < 680 ? 58 : 46;
    camera.updateProjectionMatrix();
    recomputeBookAlignment();
  }

  function setTargetBookRect(rect) {
    if (!rect || rect.width < 80 || rect.height < 80) return;
    targetBookRect = {
      cx: rect.left + rect.width * 0.5,
      cy: rect.top + rect.height * 0.5,
      width: rect.width,
      height: rect.height,
    };
    recomputeBookAlignment();
  }

  function getClosedBookScreenRect() {
    if (!camera || !bookRig || !bookAnim.visible) return null;
    const hw = BOOK_W * 0.52;
    const hh = BOOK_H * 0.52;
    const corners = [
      new THREE.Vector3(-hw, -hh, BOOK_T * 0.5),
      new THREE.Vector3(hw, -hh, BOOK_T * 0.5),
      new THREE.Vector3(-hw, hh, BOOK_T * 0.5),
      new THREE.Vector3(hw, hh, BOOK_T * 0.5),
    ];
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    bookRig.updateWorldMatrix(true, false);
    for (const c of corners) {
      c.applyMatrix4(bookRig.matrixWorld).project(camera);
      const sx = (c.x * 0.5 + 0.5) * window.innerWidth;
      const sy = (-c.y * 0.5 + 0.5) * window.innerHeight;
      if (sx < minX) minX = sx;
      if (sx > maxX) maxX = sx;
      if (sy < minY) minY = sy;
      if (sy > maxY) maxY = sy;
    }
    return {
      left: minX,
      top: minY,
      width: Math.max(120, maxX - minX),
      height: Math.max(160, maxY - minY),
    };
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

    smoothPointer.x += (pointer.x - smoothPointer.x) * 0.06;
    smoothPointer.y += (pointer.y - smoothPointer.y) * 0.06;

    const targetHover = isBookHovered && bookAnim.visible && bookAnim.p < 0.05 ? 1 : 0;
    bookAnim.hover += (targetHover - bookAnim.hover) * 0.1;

    const bob = prefersReducedMotion ? 0 : Math.sin(t * 5.2) * 0.006;
    const sway = prefersReducedMotion ? 0 : Math.sin(t * 1.8) * 0.0024;
    // Keep coachRig level during the final 3D -> HTML open handoff so edges lock pixel-perfect!
    const handoffLock = clamp01(bookAnim.p * 1.4);

    if (coachRig) {
      coachRig.position.y = bob * (1 - handoffLock * 0.85);
      coachRig.rotation.z = sway * (1 - handoffLock);
    }

    // Update Real 3D Express Hardcover Book Kinematics (PIXEL-LOCKED to `#album-3d-book` when open!)
    if (bookRig && bookAnim.visible) {
      const p = bookAnim.p;
      const swing = coverSwingCurve(p);
      const centerGlide = easeInOutCubic(clamp01(p / 0.88));
      const hoverFloat = bookAnim.hover * 0.04;
      const idleFloat = prefersReducedMotion ? 0 : Math.sin(t * 1.55) * 0.016 * (1 - centerGlide);

      const curScale = THREE.MathUtils.lerp(computedClosed.scale, computedOpen.scale, centerGlide);
      // When open (`centerGlide = 1`), spine sits at `computedOpen.x`, so bookRig (whose right page center is +BOOK_W/2 from spine) sits at `computedOpen.x + BOOK_W * 0.5 * curScale`!
      const posX = THREE.MathUtils.lerp(computedClosed.x, computedOpen.x + BOOK_W * 0.5 * curScale, centerGlide);
      const posY = THREE.MathUtils.lerp(computedClosed.y + idleFloat + hoverFloat, computedOpen.y, centerGlide);
      const posZ = THREE.MathUtils.lerp(computedClosed.z + bookAnim.hover * 0.06, computedOpen.z, centerGlide);

      bookRig.position.set(posX, posY, posZ);

      // Interactive 3D tilt when closed; aligns dead-square (0,0,0) facing camera as it opens!
      const closedRotX = -0.10 + smoothPointer.y * 0.08 - bookAnim.hover * 0.035;
      const closedRotY = 0.20 + smoothPointer.x * 0.14 - bookAnim.hover * 0.05;
      const closedRotZ = -0.014 + smoothPointer.x * 0.014;

      bookRig.rotation.set(
        THREE.MathUtils.lerp(closedRotX, 0, centerGlide),
        THREE.MathUtils.lerp(closedRotY, 0, centerGlide),
        THREE.MathUtils.lerp(closedRotZ, 0, centerGlide)
      );

      bookRig.scale.setScalar(curScale);

      // Front hardcover hinged swing (0 -> -178deg with Feliz Navidad damped-elastic settle!)
      if (frontCoverPivot) {
        frontCoverPivot.rotation.y = -swing * Math.PI * 0.99;
      }

      // Show left stacked pages smoothly as cover crosses 90deg!
      if (pageBlockLeft) {
        pageBlockLeft.visible = swing > 0.48;
      }

      // Brass ruby clasp unlatches cleanly at start of opening
      if (claspPivot) {
        claspPivot.rotation.y = bookAnim.clasp * 1.45;
      }

      // Two real 3D ivory flyleaf pages flutter gracefully across the spine behind the cover!
      if (flyleaf1Pivot) {
        flyleaf1Pivot.visible = bookAnim.fly1 > 0.01 && bookAnim.fly1 < 0.99;
        flyleaf1Pivot.rotation.y = -easeInOutCubic(bookAnim.fly1) * Math.PI * 0.97;
      }
      if (flyleaf2Pivot) {
        flyleaf2Pivot.visible = bookAnim.fly2 > 0.01 && bookAnim.fly2 < 0.99;
        flyleaf2Pivot.rotation.y = -easeInOutCubic(bookAnim.fly2) * Math.PI * 0.96;
      }

      // Warm golden light blooming gently ONLY after the cover opens past ~40deg (never washes out closed cover!)
      if (bookInnerGlow) {
        bookInnerGlow.position.set(-BOOK_W * 0.3, 0.08, 0.28);
        bookRig.updateMatrix();
        bookInnerGlow.position.applyMatrix4(bookRig.matrix);
        const innerOpen = clamp01((swing - 0.24) / 0.55);
        bookInnerGlow.intensity = Math.sin(innerOpen * Math.PI * 0.85) * 3.4 * bookAnim.fade;
      }

      if (bookRimLight) {
        bookRimLight.position.set(
          0.95 + smoothPointer.x * 1.15,
          2.65 + smoothPointer.y * 0.45,
          3.65
        );
        bookRimLight.intensity = (4.2 + bookAnim.hover * 1.4) * bookAnim.fade;
      }
    }

    // Smooth camera arrival glide + level reading lock during open handoff!
    const arr = easeInOutCubic(bookAnim.arrival);
    const camF = bookAnim.camFocus;
    const parallaxScale = bookAnim.visible ? (1 - camF) : 1;
    const arrOffsetZ = (1 - arr) * 0.62;
    const camX = THREE.MathUtils.lerp(smoothPointer.x * 0.16 * parallaxScale, smoothPointer.x * 0.32 * parallaxScale, camF);
    const camY = 1.92 + smoothPointer.y * 0.1 * parallaxScale + bob * 0.4 * (1 - handoffLock);
    const camZ = 4.1 + arrOffsetZ;
    const lookX = smoothPointer.x * 0.42 * parallaxScale;
    const lookY = THREE.MathUtils.lerp(1.92 + smoothPointer.y * 0.14 * parallaxScale, 1.92, camF);
    const lookZ = -5.5;

    camera.position.set(camX, camY, camZ);
    camera.lookAt(lookX, lookY, lookZ);

    if (!prefersReducedMotion) {
      hangingLamps.forEach((l) => {
        l.pivot.rotation.z = Math.sin(t * 1.9 + l.phase) * 0.045;
      });

      for (let i = 0; i < exteriorProps.length; i++) {
        const ep = exteriorProps[i];
        ep.obj.position.x -= ep.speed * dt;
        if (ep.obj.position.x < -EXTERIOR_SPAN / 2) {
          ep.obj.position.x += EXTERIOR_SPAN;
        }
      }

      if (dustPoints) {
        const arr = dustPoints.geometry.attributes.position.array;
        for (let i = 0; i < arr.length; i += 3) {
          arr[i + 1] += 0.06 * dt;
          arr[i] += Math.sin(t * 0.9 + i) * 0.0012;
          if (arr[i + 1] > 3.5) arr[i + 1] = 0.85;
        }
        dustPoints.geometry.attributes.position.needsUpdate = true;
      }
    }

    if (!bookAnim.visible && bookInnerGlow) bookInnerGlow.intensity = 0;
    renderer.render(scene, camera);
  }

  function getBookScreenCenter() {
    if (!camera || !bookRig) {
      return { x: window.innerWidth * 0.5, y: window.innerHeight * 0.48 };
    }
    bookRig.getWorldPosition(projVec);
    projVec.project(camera);
    return {
      x: (projVec.x * 0.5 + 0.5) * window.innerWidth,
      y: (-projVec.y * 0.5 + 0.5) * window.innerHeight,
    };
  }

  function setBookHovered(hovered) {
    isBookHovered = Boolean(hovered);
  }

  /**
   * Real 3D Feliz Navidad-style Book Opening Sequence:
   *  1. Unlatch brass ruby clasp + warm inner glow
   *  2. Damped-elastic 3D cover swing (0 -> -176deg) + 2 fluttering ivory flyleaf pages + camera swoop
   *  3. Seamless handoff (`onRevealPages`) right as the 3D spread settles flat, then hide 3D book cleanly!
   */
  function openBook3D({ onRevealPages, onComplete } = {}) {
    openTimeline?.kill();

    if (prefersReducedMotion || !bookRig) {
      bookAnim.visible = false;
      bookAnim.p = 1;
      bookAnim.camFocus = 1;
      if (bookRig) bookRig.visible = false;
      onRevealPages?.();
      onComplete?.();
      return;
    }

    isBookHovered = false;
    const tl = gsap.timeline({
      onComplete: () => {
        bookAnim.visible = false;
        if (bookRig) bookRig.visible = false;
        onComplete?.();
      },
    });
    openTimeline = tl;

    tl.to(bookAnim, { clasp: 1, duration: 0.16, ease: "power2.out" }, 0)
      .to(bookAnim, { p: 1, duration: 0.98, ease: "none" }, 0.04)
      .to(bookAnim, { camFocus: 1, duration: 0.94, ease: "power2.inOut" }, 0.04)
      .to(bookAnim, { fly1: 1, duration: 0.72, ease: "power2.inOut" }, 0.16)
      .to(bookAnim, { fly2: 1, duration: 0.72, ease: "power2.inOut" }, 0.26)
      .add(() => {
        onRevealPages?.();
      }, 0.86)
      .to(bookAnim, { fade: 0, duration: 0.34, ease: "power2.out" }, 0.96);
  }

  function hideBook3D() {
    openTimeline?.kill();
    bookAnim.visible = false;
    bookAnim.p = 1;
    bookAnim.camFocus = 1;
    if (bookRig) bookRig.visible = false;
  }

  window.addEventListener("resize", () => {
    if (isActive) resize();
  });

  window.addEventListener(
    "pointermove",
    (e) => {
      if (!isActive) return;
      pointer.x = (e.clientX / window.innerWidth - 0.5) * 2;
      pointer.y = (0.5 - e.clientY / window.innerHeight) * 2;
    },
    { passive: true }
  );

  function enter({ showBook = true } = {}) {
    isActive = true;
    openTimeline?.kill();
    gsap.killTweensOf(bookAnim);
    if (stageEl) stageEl.hidden = false;
    if (initThree()) {
      resize();
      bookAnim.visible = Boolean(showBook);
      bookAnim.p = showBook ? 0 : 1;
      bookAnim.clasp = showBook ? 0 : 1;
      bookAnim.fly1 = 0;
      bookAnim.fly2 = 0;
      bookAnim.fade = 1;
      bookAnim.hover = 0;
      bookAnim.camFocus = showBook ? 0 : 1;
      bookAnim.arrival = prefersReducedMotion ? 1 : 0;
      isBookHovered = false;
      if (bookRig) {
        bookRig.visible = Boolean(showBook);
      }
      if (!prefersReducedMotion) {
        // Silky forward step-in glide into the Pullman Library Coach synchronized with the portal mist parting!
        gsap.to(bookAnim, { arrival: 1, duration: 1.18, delay: 0.06, ease: "power3.out" });
      }
      lastTime = performance.now();
      if (!rafId) rafId = requestAnimationFrame(animate);
    }
  }

  function hide() {
    isActive = false;
    openTimeline?.kill();
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    renderer?.clear();
    if (stageEl) stageEl.hidden = true;
  }

  async function prepare() {
    if (isActive || renderer || !initThree()) return;
    await renderer.compileAsync(scene, camera);
    // Upload at most one cover or page per idle period, including hidden pages.
    for (const texture of bookTextures) {
      await new Promise(resolve => window.requestIdleCallback(() => resolve()));
      if (document.hidden) return;
      renderer.initTexture(texture);
    }
  }

  return {
    prepare,
    enter,
    hide,
    openBook3D,
    hideBook3D,
    setBookHovered,
    getBookScreenCenter,
    setTargetBookRect,
    getClosedBookScreenRect,
  };
}
