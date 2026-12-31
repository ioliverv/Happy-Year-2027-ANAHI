import { gsap } from "gsap";
import { CONTENT } from "./content.js";
import { burstGoldSparkles, launchCelebrationFirework, fadeFireworkPhrases } from "./sky.js";

/**
 * Cinema-Grade Interactive Particle Countdown (2026 -> 10..1 -> 2027)
 * Restored original spring-physics stardust engine with upgraded fluidity:
 * - Pre-rendered radial glow sprites + additive blending ("lighter") for luminous stardust bloom
 * - Natural elastic spring physics with polar-angle matching & delta-time smoothing for silky flow
 * - Interactive pointer/touch fairy-dust ripple on idle "2026" and finale "2027"
 * - Continuous metallic shimmer wave across the numeral
 * - Multi-stage ascending New Year rockets on reveal of "2027"
 * - Seamless particle-to-ticket formation into the exact golden boarding pass bounds
 */

const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function initParticleCountdown({ getTicketBounds, onTicketMaterialize, onEnterTicket, onStartCountdown } = {}) {
  const sceneEl = document.getElementById("scene-countdown");
  const canvas = document.getElementById("particle-countdown-canvas");
  const captionEl = document.getElementById("countdown-caption");
  const kickerEl = document.getElementById("countdown-kicker");
  const ruleEl = document.getElementById("countdown-rule");
  const subnoteEl = document.getElementById("countdown-subnote");
  const startBtn = document.getElementById("countdown-start-btn");
  const statusEl = document.getElementById("countdown-status");
  const ticketBtn = document.getElementById("countdown-ticket-btn");

  if (!sceneEl || !canvas || !startBtn || !ticketBtn) return null;

  const ctx = canvas.getContext("2d");
  const offCanvas = document.createElement("canvas");
  const offCtx = offCanvas.getContext("2d", { willReadFrequently: true });

  // Original pre-rendered glow sprites for clean, luminous stardust bloom
  const sprites = {
    gold: createGlowSprite("255, 246, 210", "242, 198, 92", "205, 142, 42"),
    white: createGlowSprite("255, 255, 255", "232, 242, 255", "146, 192, 255"),
    champagne: createGlowSprite("255, 253, 242", "255, 224, 148", "222, 168, 72"),
    ice: createGlowSprite("255, 255, 255", "198, 228, 255", "110, 168, 245"),
  };

  let width = 0;
  let height = 0;
  let dpr = 1;
  let centerX = 0;
  let centerY = 0;
  let haloRadius = 0;

  let particles = [];
  let microSparks = [];
  let floatingDust = [];
  let rafId = null;
  let fireworksTimer = null;
  let isActive = false;
  let currentPhase = "idle"; // idle | counting | celebrated | exiting
  let currentText = "2026";
  let currentColorMode = "silver-gold";
  let countdownTimers = [];
  let countdownStartMs = 0;
  let lastCountdownNumber = -1;
  let lastFrameMs = 0;
  const COUNTDOWN_STEP_MS = 1040;

  // Countdown circular dial state (silky draw-in entrance + master-clock synced sweep!)
  const dialState = {
    visible: 1,
    dialAlpha: 0,
    scale: 0.86,
    rotOffset: -0.32,
    drawSweep: 0,
    progress: 1,
  };

  // Pointer interaction state (fairy-dust ripple)
  const pointer = { x: -9999, y: -9999, active: false };

  function buildRibbonMarkup(label) {
    return `<span class="ribbon-tail ribbon-tail-l" aria-hidden="true"></span><span class="ribbon-tail ribbon-tail-r" aria-hidden="true"></span><span class="ribbon-face">${label}</span>`;
  }

  // Hydrate copy from CONTENT
  if (kickerEl) {
    const k = CONTENT.countdown.idleKicker || "";
    kickerEl.textContent = k;
    kickerEl.hidden = !k;
  }
  if (captionEl) {
    captionEl.innerHTML = buildRibbonMarkup(CONTENT.countdown.idleHeading);
    captionEl.classList.add("is-ribbon");
    captionEl.classList.remove("is-celebrate");
  }
  if (subnoteEl) subnoteEl.textContent = CONTENT.countdown.idleSubheading;
  startBtn.textContent = CONTENT.countdown.startCta;
  ticketBtn.innerHTML = `<svg class="countdown-cta-icon" viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M10 1.8L11.7 7.3L17.2 9L11.7 10.7L10 16.2L8.3 10.7L2.8 9L8.3 7.3L10 1.8Z" fill="currentColor"/><path d="M15.8 13.2L16.5 15.2L18.5 15.9L16.5 16.6L15.8 18.6L15.1 16.6L13.1 15.9L15.1 15.2L15.8 13.2Z" fill="currentColor" opacity="0.72"/></svg><span>${CONTENT.countdown.openTicketCta}</span><svg class="countdown-cta-icon countdown-cta-icon-right" viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M10 1.8L11.7 7.3L17.2 9L11.7 10.7L10 16.2L8.3 10.7L2.8 9L8.3 7.3L10 1.8Z" fill="currentColor"/><path d="M15.8 13.2L16.5 15.2L18.5 15.9L16.5 16.6L15.8 18.6L15.1 16.6L13.1 15.9L15.1 15.2L15.8 13.2Z" fill="currentColor" opacity="0.72"/></svg>`;

  function createGlowSprite(inner, mid, outer) {
    const size = 48;
    const c = document.createElement("canvas");
    c.width = size;
    c.height = size;
    const gctx = c.getContext("2d");
    const r = size / 2;
    const grad = gctx.createRadialGradient(r, r, 0, r, r, r);
    grad.addColorStop(0, `rgba(${inner}, 1)`);
    grad.addColorStop(0.22, `rgba(${inner}, 0.9)`);
    grad.addColorStop(0.45, `rgba(${mid}, 0.46)`);
    grad.addColorStop(0.75, `rgba(${outer}, 0.12)`);
    grad.addColorStop(1, `rgba(${outer}, 0)`);
    gctx.fillStyle = grad;
    gctx.fillRect(0, 0, size, size);
    return c;
  }

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    offCanvas.width = width;
    offCanvas.height = height;
    centerX = width / 2;
    centerY = height * (width < 680 ? 0.4 : 0.415);
    haloRadius =
      width < 680
        ? Math.min(width * 0.41, height * 0.24, 170)
        : Math.min(width * 0.21, height * 0.3, 215);

    if (isActive && currentPhase !== "exiting" && particles.length > 0) {
      morphToText(currentText, { colorMode: currentColorMode, scatter: 0.15, swirl: 0 });
    }
    buildFloatingDust();
  }

  function buildFloatingDust() {
    const count = width < 680 ? 28 : 44;
    floatingDust = [];
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.3;
      const spreadX = width < 680 ? width * 0.44 : Math.min(width * 0.36, 440);
      const spreadY = width < 680 ? height * 0.17 : Math.min(height * 0.21, 185);
      const distFactor = 0.68 + Math.random() * 0.58;
      floatingDust.push({
        baseAngle: ang,
        orbitSpeed: (Math.random() * 0.00018 + 0.00007) * (i % 2 === 0 ? 1 : -1),
        rx: spreadX * distFactor,
        ry: spreadY * distFactor,
        bobAmp: Math.random() * 9 + 4,
        bobSpeed: Math.random() * 0.0014 + 0.0008,
        phase: Math.random() * Math.PI * 2,
        size: Math.random() * 11 + 6,
        isStar: i % 4 === 0,
        sprite: i % 3 === 0 ? "gold" : i % 3 === 1 ? "champagne" : "ice",
      });
    }
  }

  function drawMiniStar(x, y, outerR, rotation, color, alpha) {
    const innerR = outerR * 0.24;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rotation);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const r = i % 2 === 0 ? outerR : innerR;
      const a = (Math.PI / 4) * i;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawYearDustAndCountdownCircle(time) {
    if (dialState.visible <= 0.01) return;
    const isFinal = currentPhase === "celebrated";

    // 1. Floating stardust particles drifting softly around "2026" & "2027" (no oval cutting the year!)
    const dustAlpha = dialState.visible * Math.max(0.28, 1 - dialState.dialAlpha * 0.72);
    if (dustAlpha > 0.01) {
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      for (let i = 0; i < floatingDust.length; i++) {
        const d = floatingDust[i];
        const ang = d.baseAngle + time * d.orbitSpeed;
        const x = centerX + Math.cos(ang) * d.rx;
        const y = centerY + Math.sin(ang) * d.ry + Math.sin(time * d.bobSpeed + d.phase) * d.bobAmp;
        const tw = 0.4 + 0.6 * Math.pow(0.5 + 0.5 * Math.sin(time * 0.0028 + d.phase), 2);
        const spImg = sprites[isFinal ? "gold" : d.sprite];
        const glowS = d.size * (isFinal ? 1.4 : 1.15);
        ctx.globalAlpha = dustAlpha * tw * (isFinal ? 0.62 : 0.48);
        ctx.drawImage(spImg, x - glowS / 2, y - glowS / 2, glowS, glowS);

        if (d.isStar) {
          drawMiniStar(
            x,
            y,
            isFinal ? 3.8 : 2.9,
            time * 0.0004 + d.phase,
            isFinal ? "#fff2c2" : "#eaf3ff",
            dustAlpha * tw * 0.75
          );
        }
      }
      ctx.restore();
    }

    // 2. Classic circular celestial clock dial ONLY during the 10 -> 1 countdown!
    if (dialState.dialAlpha > 0.01) {
      const r = haloRadius * dialState.scale;
      const startA = -Math.PI / 2;
      const sweepFrac = Math.min(1, Math.max(0.001, dialState.drawSweep));

      ctx.save();
      ctx.translate(centerX, centerY);
      ctx.globalAlpha = dialState.visible * dialState.dialAlpha;

      // Subtle outer circle & inner dashed orbit (softly breathing in with scale & rotation)
      ctx.save();
      ctx.rotate(dialState.rotOffset);
      ctx.strokeStyle = "rgba(232, 240, 255, 0.16)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(0, 0, r, startA, startA + Math.PI * 2 * sweepFrac);
      ctx.stroke();

      ctx.save();
      ctx.setLineDash([2, 10]);
      ctx.strokeStyle = "rgba(246, 214, 128, 0.15)";
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.91, startA, startA + Math.PI * 2 * sweepFrac);
      ctx.stroke();
      ctx.restore();

      // 60 fine celestial tick marks (progressive reveal synced to drawSweep!)
      const visibleTicks = Math.floor(60 * sweepFrac);
      for (let i = 0; i < visibleTicks; i++) {
        const a = (Math.PI * 2 * i) / 60 - Math.PI / 2;
        const isMajor = i % 6 === 0;
        const inner = r * (isMajor ? 0.94 : 0.97);
        const outer = r * (isMajor ? 1.04 : 1.01);
        ctx.strokeStyle = isMajor
          ? "rgba(246, 214, 128, 0.58)"
          : "rgba(220, 234, 255, 0.22)";
        ctx.lineWidth = isMajor ? 1.6 : 0.8;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * inner, Math.sin(a) * inner);
        ctx.lineTo(Math.cos(a) * outer, Math.sin(a) * outer);
        ctx.stroke();
      }
      ctx.restore();

      // Smooth golden arc: draws 0->360 on silky entrance, then sweeps cleanly with countdown progress
      const activeArcFrac = sweepFrac < 0.999 ? sweepFrac : Math.max(0.001, dialState.progress);
      const endA = startA + Math.PI * 2 * activeArcFrac;
      ctx.strokeStyle = dialState.progress < 0.35 ? "#ffd97d" : "#f6e4ad";
      ctx.lineWidth = 2.4;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.arc(0, 0, r, startA, endA);
      ctx.stroke();

      // Glowing lead bead tracing the arc tip
      const bx = Math.cos(endA) * r;
      const by = Math.sin(endA) * r;
      const bead = ctx.createRadialGradient(bx, by, 0, bx, by, 15);
      bead.addColorStop(0, "rgba(255, 252, 235, 0.95)");
      bead.addColorStop(0.4, "rgba(242, 198, 92, 0.52)");
      bead.addColorStop(1, "rgba(242, 198, 92, 0)");
      ctx.fillStyle = bead;
      ctx.beginPath();
      ctx.arc(bx, by, 15, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }
  }

  function sampleTextPoints(text) {
    offCtx.clearRect(0, 0, width, height);

    const isMobile = width < 680;
    const isLong = text.length > 2;
    let fontSize;
    if (isLong) {
      fontSize = isMobile
        ? Math.min(width * 0.285, 148)
        : Math.min(width * 0.185, height * 0.34, 260);
    } else {
      fontSize = isMobile
        ? Math.min(width * 0.44, 215)
        : Math.min(width * 0.23, height * 0.38, 285);
    }

    offCtx.save();
    offCtx.fillStyle = "#ffffff";
    offCtx.textAlign = "center";
    offCtx.textBaseline = "middle";
    offCtx.font = `700 ${Math.round(fontSize)}px "Cinzel", Georgia, serif`;
    offCtx.lineWidth = Math.max(2, fontSize * 0.014);
    offCtx.strokeStyle = "#ffffff";
    offCtx.strokeText(text, centerX, centerY);
    offCtx.fillText(text, centerX, centerY);
    offCtx.restore();

    // Read only the numeral band, keeping the original sampling grid aligned.
    const gap = isLong ? 4 : 5;
    const top = Math.max(0, Math.floor((centerY - fontSize) / gap) * gap);
    const bottom = Math.min(height, Math.ceil(centerY + fontSize));
    const data = offCtx.getImageData(0, top, width, bottom - top).data;
    const points = [];
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;

    for (let y = top; y < bottom; y += gap) {
      for (let x = 0; x < width; x += gap) {
        if (data[((y - top) * width + x) * 4 + 3] > 130) {
          const px = x + (Math.random() - 0.5) * (gap * 0.55);
          const py = y + (Math.random() - 0.5) * (gap * 0.55);
          if (px < minX) minX = px;
          if (px > maxX) maxX = px;
          if (py < minY) minY = py;
          if (py > maxY) maxY = py;
          points.push({ x: px, y: py });
        }
      }
    }

    // Optically center the sampled glyph bounding box dead-center inside the clock dial!
    if (points.length > 0 && Number.isFinite(minX)) {
      const shiftX = centerX - (minX + maxX) * 0.5;
      const shiftY = centerY - (minY + maxY) * 0.5;
      for (let i = 0; i < points.length; i++) {
        points[i].x += shiftX;
        points[i].y += shiftY;
      }
    }

    // Evenly trim if over cap before angle sorting (keeps natural airy density!)
    const maxCount = isMobile ? 1200 : 1950;
    let selected = points;
    if (points.length > maxCount) {
      selected = [];
      const stride = points.length / maxCount;
      for (let i = 0; i < maxCount; i++) {
        selected.push(points[Math.floor(i * stride)]);
      }
    }

    // Sort by polar angle around center so particles glide fluidly without messy crisscrossing
    for (const point of selected) {
      const dx = point.x - centerX;
      const dy = point.y - centerY;
      point.angle = Math.atan2(dy, dx);
      point.radiusSq = dx * dx + dy * dy;
    }
    selected.sort((a, b) => Math.abs(a.angle - b.angle) > 0.08
      ? a.angle - b.angle : a.radiusSq - b.radiusSq);

    return selected;
  }

  function pickSprite(colorMode) {
    const roll = Math.random();
    if (colorMode === "gold-grand") {
      if (roll < 0.45) return "gold";
      if (roll < 0.85) return "champagne";
      return "white";
    }
    if (colorMode === "count-warm") {
      if (roll < 0.55) return "champagne";
      if (roll < 0.85) return "gold";
      return "white";
    }
    if (colorMode === "count") {
      if (roll < 0.5) return "white";
      if (roll < 0.8) return "champagne";
      return "ice";
    }
    // silver-gold for initial 2026
    if (roll < 0.42) return "white";
    if (roll < 0.72) return "ice";
    return "champagne";
  }

  function createParticle(x, y, colorMode, isAmbient = false) {
    const isHero = Math.random() < 0.16;
    return {
      x: isAmbient ? centerX + (Math.random() - 0.5) * width * 0.7 : x,
      y: isAmbient ? centerY + (Math.random() - 0.5) * height * 0.5 : y,
      px: x,
      py: y,
      tx: x,
      ty: y,
      vx: 0,
      vy: 0,
      size: isHero ? Math.random() * 5.0 + 5.6 : Math.random() * 3.2 + 3.2,
      coreR: isHero ? Math.random() * 0.85 + 1.0 : Math.random() * 0.52 + 0.52,
      sprite: pickSprite(colorMode),
      alpha: isAmbient ? 0 : 0.9,
      targetAlpha: isAmbient ? 0 : 0.92,
      ease: Math.random() * 0.036 + 0.056,
      friction: Math.random() * 0.045 + 0.78,
      phase: Math.random() * Math.PI * 2,
      isSpare: isAmbient,
      isHero,
    };
  }

  function spawnMicroSparks(x, y, count, color = "#ffe7a3") {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = Math.random() * 4.2 + 1.1;
      microSparks.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 0.35,
        alpha: Math.random() * 0.65 + 0.3,
        decay: Math.random() * 0.022 + 0.014,
        r: Math.random() * 1.4 + 0.6,
        color,
      });
    }
  }

  function morphToText(
    text,
    { colorMode = "silver-gold", scatter = 0, swirl = 0 } = {}
  ) {
    currentText = text;
    currentColorMode = colorMode;

    const points = sampleTextPoints(text);
    const needed = points.length;

    while (particles.length < needed) {
      const angle = Math.random() * Math.PI * 2;
      const dist = Math.random() * Math.min(width, height) * 0.45 + 60;
      const sx = centerX + Math.cos(angle) * dist;
      const sy = centerY + Math.sin(angle) * dist;
      particles.push(createParticle(sx, sy, colorMode, true));
    }

    // Keep active particles near the front sorted by angle so each digit morphs smoothly in-place
    for (const p of particles) p.sortAngle = Math.atan2(p.y - centerY, p.x - centerX);
    particles.sort((a, b) => {
      if (a.isSpare !== b.isSpare) return a.isSpare ? 1 : -1;
      return a.sortAngle - b.sortAngle;
    });

    for (let i = 0; i < needed; i++) {
      const p = particles[i];
      p.tx = points[i].x;
      p.ty = points[i].y;
      p.isSpare = false;
      p.targetAlpha = p.isHero ? 0.98 : Math.random() * 0.24 + 0.72;
      p.sprite = pickSprite(colorMode);
      p.ease = Math.random() * 0.036 + 0.056;
      p.friction = Math.random() * 0.045 + 0.78;

      if (scatter > 0 || swirl > 0) {
        const dx = p.x - centerX;
        const dy = p.y - centerY;
        const ang = Math.atan2(dy, dx);
        const impulse = (Math.random() * 4.8 + 2.4) * scatter;
        p.vx += Math.cos(ang) * impulse - Math.sin(ang) * swirl * 5.2;
        p.vy += Math.sin(ang) * impulse + Math.cos(ang) * swirl * 5.2;
      }
    }

    // Float surplus particles softly out into the night sky as gentle living stardust
    for (let i = needed; i < particles.length; i++) {
      const p = particles[i];
      p.isSpare = true;
      const ringAng = Math.random() * Math.PI * 2;
      const ringR = haloRadius * (1.1 + Math.random() * 1.15);
      p.tx = centerX + Math.cos(ringAng) * ringR * (width < 680 ? 1.1 : 1.65);
      p.ty = centerY + Math.sin(ringAng) * ringR * 0.8;
      p.targetAlpha = Math.random() * 0.2 + 0.06;
      p.sprite = pickSprite(colorMode);
      p.ease = 0.028;
      p.friction = 0.84;
    }
  }

  function sampleTicketPoints(bounds) {
    const { left, top, width: w, height: h, seamOffset, isVertical } = bounds;
    const points = [];
    const radius = isVertical ? 20 : 22;

    const pushLine = (x1, y1, x2, y2, step, jitter = 1.4) => {
      const len = Math.hypot(x2 - x1, y2 - y1);
      const steps = Math.max(2, Math.round(len / step));
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        points.push({
          x: x1 + (x2 - x1) * t + (Math.random() - 0.5) * jitter,
          y: y1 + (y2 - y1) * t + (Math.random() - 0.5) * jitter,
          edge: true,
        });
      }
    };

    const pushRoundedRect = (rx, ry, rw, rh, rad, step, jitter = 1.5) => {
      const r = Math.min(rad, rw / 2, rh / 2);
      pushLine(rx + r, ry, rx + rw - r, ry, step, jitter);
      pushLine(rx + rw, ry + r, rx + rw, ry + rh - r, step, jitter);
      pushLine(rx + rw - r, ry + rh, rx + r, ry + rh, step, jitter);
      pushLine(rx, ry + rh - r, rx, ry + r, step, jitter);

      const corners = [
        [rx + r, ry + r, Math.PI, Math.PI * 1.5],
        [rx + rw - r, ry + r, Math.PI * 1.5, Math.PI * 2],
        [rx + rw - r, ry + rh - r, 0, Math.PI * 0.5],
        [rx + r, ry + rh - r, Math.PI * 0.5, Math.PI],
      ];
      corners.forEach(([cx, cy, a0, a1]) => {
        const segs = 10;
        for (let i = 0; i <= segs; i++) {
          const a = a0 + ((a1 - a0) * i) / segs;
          points.push({
            x: cx + Math.cos(a) * r + (Math.random() - 0.5) * jitter,
            y: cy + Math.sin(a) * r + (Math.random() - 0.5) * jitter,
            edge: true,
          });
        }
      });
    };

    const outerStep = isVertical ? 5 : 5.6;
    pushRoundedRect(left, top, w, h, radius, outerStep, 1.8);
    pushRoundedRect(left + 12, top + 12, w - 24, h - 24, 13, outerStep * 1.9, 1.2);

    if (isVertical) {
      pushLine(left + 16, top + seamOffset, left + w - 16, top + seamOffset, 7.5, 1.2);
    } else {
      pushLine(left + seamOffset, top + 18, left + seamOffset, top + h - 18, 7.5, 1.2);
    }

    const fillCount = isVertical ? 480 : 820;
    for (let i = 0; i < fillCount; i++) {
      points.push({
        x: left + 16 + Math.random() * (w - 32),
        y: top + 16 + Math.random() * (h - 32),
        edge: false,
      });
    }

    for (let i = points.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = points[i];
      points[i] = points[j];
      points[j] = tmp;
    }

    return points;
  }

  function dissolveOut() {
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      const ang = Math.atan2(p.y - centerY, p.x - centerX) + (Math.random() - 0.5) * 0.5;
      const speed = Math.random() * 8 + 3;
      p.isSpare = true;
      p.tx = p.x + Math.cos(ang) * (180 + Math.random() * 200);
      p.ty = p.y + Math.sin(ang) * (140 + Math.random() * 160) - 40;
      p.vx += Math.cos(ang) * speed;
      p.vy += Math.sin(ang) * speed - 1.2;
      p.targetAlpha = 0;
      p.ease = 0.022;
    }
  }

  function render(time) {
    if (!isActive) return;
    if (document.hidden) {
      lastFrameMs = performance.now();
      rafId = requestAnimationFrame(render);
      return;
    }

    const nowPerf = performance.now();
    const dtMs = lastFrameMs ? Math.min(nowPerf - lastFrameMs, 32) : 16.67;
    lastFrameMs = nowPerf;
    const dtScale = dtMs / 16.67;

    ctx.clearRect(0, 0, width, height);

    // 1. Master-clock sync for countdown circle + digits (zero drift!)
    if (currentPhase === "counting") {
      const totalMs = COUNTDOWN_STEP_MS * 10;
      const elapsed = nowPerf - countdownStartMs;
      if (elapsed >= 0) {
        dialState.progress = Math.max(0, 1 - elapsed / totalMs);
        if (elapsed >= totalMs) {
          dialState.progress = 0;
          triggerGrand2027();
        } else {
          const nextNum = 10 - Math.floor(elapsed / COUNTDOWN_STEP_MS);
          if (nextNum !== lastCountdownNumber && nextNum >= 1 && nextNum <= 10) {
            lastCountdownNumber = nextNum;
            const mode = nextNum <= 3 ? "gold-grand" : nextNum <= 5 ? "count-warm" : "count";
            morphToText(String(nextNum), {
              colorMode: mode,
              scatter: nextNum <= 3 ? 0.62 : 0.36,
              swirl: nextNum === 10 ? 0.65 : nextNum <= 3 ? 0.36 : 0.2,
            });
            if (nextNum <= 3) {
              spawnMicroSparks(centerX, centerY, 24, "#ffe8a3");
            }
          }
        }
      }
    }

    // 2. Soft atmospheric bloom behind the particle numeral (cached sprite — zero per-frame gradients!)
    const isGrand = currentColorMode === "gold-grand";
    const glowR = width < 680 ? (isGrand ? 210 : 165) : isGrand ? 340 : 250;
    ctx.save();
    ctx.globalAlpha = isGrand ? 0.24 : 0.14;
    ctx.drawImage(
      isGrand ? sprites.gold : sprites.ice,
      centerX - glowR,
      centerY - glowR,
      glowR * 2,
      glowR * 2
    );
    ctx.restore();

    // 2.5 Floating stardust particles around years + circular dial during 10..1 countdown
    drawYearDustAndCountdownCircle(time);

    // 3. Shimmer wave sweeping horizontally across the particle text every ~4.2s
    const waveCycle = (time % 4200) / 4200;
    const waveX = centerX - width * 0.42 + waveCycle * width * 0.84;

    // 4. Additive-blended glowing spring particles + fluid motion trails
    ctx.save();
    ctx.globalCompositeOperation = "lighter";

    ctx.lineCap = "round";
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      p.px = p.x;
      p.py = p.y;

      const swayX = p.isSpare ? Math.sin(time * 0.001 + p.phase) * 3 : Math.sin(time * 0.0019 + p.phase) * 0.9;
      const swayY = p.isSpare ? Math.cos(time * 0.0009 + p.phase) * 3 : Math.cos(time * 0.0016 + p.phase) * 0.9;

      // Gentle fairy-dust pointer repulsion
      let repX = 0;
      let repY = 0;
      if (pointer.active && !p.isSpare) {
        const pdx = p.x - pointer.x;
        const pdy = p.y - pointer.y;
        const distSq = pdx * pdx + pdy * pdy;
        const repR = 86;
        if (distSq < repR * repR && distSq > 1) {
          const dist = Math.sqrt(distSq);
          const force = (1 - dist / repR) * 26;
          repX = (pdx / dist) * force;
          repY = (pdy / dist) * force;
        }
      }

      const dx = p.tx + swayX + repX - p.x;
      const dy = p.ty + swayY + repY - p.y;
      const frictionStep = Math.pow(p.friction, dtScale);
      p.vx = (p.vx + dx * p.ease * dtScale) * frictionStep;
      p.vy = (p.vy + dy * p.ease * dtScale) * frictionStep;
      p.x += p.vx * dtScale;
      p.y += p.vy * dtScale;
      p.alpha += (p.targetAlpha - p.alpha) * Math.min(1, 0.09 * dtScale);

      if (p.alpha <= 0.02) continue;

      const stepX = p.x - p.px;
      const stepY = p.y - p.py;
      const stepSq = stepX * stepX + stepY * stepY;
      const shimmerDist = Math.abs(p.x - waveX);
      const shimmerBoost =
        !p.isSpare && shimmerDist < 70 ? (1 - shimmerDist / 70) * 0.45 : 0;
      const twinkle = 0.78 + 0.22 * Math.sin(time * 0.0042 + p.phase * 2.3);
      const drawAlpha = Math.min(1, p.alpha * twinkle + shimmerBoost);

      // Silky capped comet motion trail while particles glide between numerals
      if (!p.isSpare && stepSq > 1.8 * 1.8) {
        const stepLen = Math.sqrt(stepSq);
        const tailLen = Math.min(9.5, stepLen * 1.4);
        const nx = (p.x - p.px) / stepLen;
        const ny = (p.y - p.py) / stepLen;
        ctx.globalAlpha = Math.min(0.45, drawAlpha * 0.36);
        ctx.strokeStyle =
          p.sprite === "ice" ? "#cfe6ff" : p.sprite === "white" ? "#ffffff" : "#ffdf8c";
        ctx.lineWidth = p.coreR * 1.35;
        ctx.beginPath();
        ctx.moveTo(p.x - nx * tailLen, p.y - ny * tailLen);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();
      }

      p.drawAlpha = drawAlpha;
      p.glowSize = p.size * (1.82 + shimmerBoost * 1.05);
    }

    // Additive blending allows consecutive image draws without switching
    // between canvas paths and textures for every single particle.
    for (const p of particles) {
      if (p.alpha <= 0.02) continue;
      const spriteImg = sprites[p.sprite];
      const glowSize = p.glowSize;
      ctx.globalAlpha = p.drawAlpha * (p.isHero ? 0.88 : 0.58);
      ctx.drawImage(spriteImg, p.x - glowSize / 2, p.y - glowSize / 2, glowSize, glowSize);
    }
    for (const p of particles) {
      // Bright pinpoint stardust core
      if (!p.isSpare && p.alpha > 0.02) {
        ctx.globalAlpha = p.drawAlpha * 0.85;
        ctx.fillStyle = p.sprite === "gold" ? "#fff5d2" : "#ffffff";
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.coreR, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Extra crackling golden micro-sparks
    for (let i = microSparks.length - 1; i >= 0; i--) {
      const m = microSparks[i];
      m.vx *= Math.pow(0.95, dtScale);
      m.vy = m.vy * Math.pow(0.95, dtScale) + 0.04 * dtScale;
      m.x += m.vx * dtScale;
      m.y += m.vy * dtScale;
      m.alpha -= m.decay * dtScale;
      if (m.alpha <= 0) {
        microSparks.splice(i, 1);
        continue;
      }
      ctx.globalAlpha = m.alpha;
      ctx.fillStyle = m.color;
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();

    rafId = requestAnimationFrame(render);
  }

  function clearTimers() {
    countdownTimers.forEach((id) => clearTimeout(id));
    countdownTimers = [];
    if (fireworksTimer) {
      clearInterval(fireworksTimer);
      fireworksTimer = null;
    }
    gsap.killTweensOf(dialState);
  }

  function startCelebrationFireworks() {
    // Dazzling multi-wave New Year 2027 grand salvo across the entire sky!
    const salvo = [
      { delay: 0, x: 0.18, y: 0.22, phrase: true, grand: true },
      { delay: 80, x: 0.82, y: 0.2, phrase: false, grand: true },
      { delay: 220, x: 0.5, y: 0.14, phrase: true, grand: true },
      { delay: 380, x: 0.32, y: 0.25, phrase: false, grand: false },
      { delay: 460, x: 0.68, y: 0.23, phrase: true, grand: false },
      { delay: 680, x: 0.12, y: 0.3, phrase: false, grand: false },
      { delay: 760, x: 0.88, y: 0.28, phrase: false, grand: false },
      { delay: 980, x: 0.4, y: 0.18, phrase: true, grand: true },
      { delay: 1120, x: 0.62, y: 0.17, phrase: false, grand: true },
      { delay: 1380, x: 0.24, y: 0.2, phrase: true, grand: false },
    ];

    salvo.forEach((s) => {
      const id = setTimeout(() => {
        if (!isActive || currentPhase === "exiting") return;
        launchCelebrationFirework(width * s.x, height * s.y, {
          phrase: s.phrase,
          grand: s.grand,
        });
      }, s.delay);
      countdownTimers.push(id);
    });

    // Vibrant continuous fireworks show (frequent pairs + periodic sky phrases)
    let count = 0;
    fireworksTimer = setInterval(() => {
      if (!isActive || currentPhase === "exiting") {
        clearInterval(fireworksTimer);
        fireworksTimer = null;
        return;
      }
      launchCelebrationFirework(
        width * (0.1 + Math.random() * 0.8),
        height * (0.11 + Math.random() * 0.26),
        { phrase: count % 3 === 0, grand: count % 4 === 0 }
      );
      // Frequent twin companion rocket on the opposite side of the sky!
      if (count % 2 === 0) {
        const twinId = setTimeout(() => {
          if (!isActive || currentPhase === "exiting") return;
          launchCelebrationFirework(
            width * (0.12 + Math.random() * 0.76),
            height * (0.13 + Math.random() * 0.28),
            { phrase: false, grand: false }
          );
        }, 160);
        countdownTimers.push(twinId);
      }

      count++;
      if (count >= 22) {
        clearInterval(fireworksTimer);
        fireworksTimer = setInterval(() => {
          if (!isActive || currentPhase === "exiting") return;
          launchCelebrationFirework(
            width * (0.12 + Math.random() * 0.76),
            height * (0.12 + Math.random() * 0.26),
            { phrase: count % 2 === 0, grand: count % 3 === 0 }
          );
          if (Math.random() < 0.55) {
            const extraId = setTimeout(() => {
              if (!isActive || currentPhase === "exiting") return;
              launchCelebrationFirework(
                width * (0.14 + Math.random() * 0.72),
                height * (0.14 + Math.random() * 0.26)
              );
            }, 220);
            countdownTimers.push(extraId);
          }
          count++;
        }, 820);
      }
    }, 390);
  }

  function triggerGrand2027() {
    if (currentPhase === "celebrated" || currentPhase === "exiting") return;
    currentPhase = "celebrated";

    // Smoothly expand & fade out countdown clock circle so "2027" floats freely among golden stardust!
    gsap.to(dialState, {
      dialAlpha: 0,
      scale: 1.16,
      duration: 0.78,
      ease: "power2.out",
    });

    burstGoldSparkles(centerX, centerY, 72);
    spawnMicroSparks(centerX, centerY, 60, "#fff4cc");
    morphToText("2027", {
      colorMode: "gold-grand",
      scatter: 1.55,
      swirl: 1.05,
    });

    startCelebrationFireworks();

    if (statusEl) {
      gsap.to(statusEl, {
        opacity: 0,
        duration: 0.35,
        onComplete: () => {
          statusEl.hidden = true;
        },
      });
    }

    if (kickerEl) {
      const ck = CONTENT.countdown.celebrateKicker || "";
      kickerEl.textContent = ck;
      kickerEl.hidden = !ck;
    }
    if (ruleEl) ruleEl.hidden = false;
    if (captionEl && subnoteEl) {
      captionEl.classList.remove("is-ribbon");
      captionEl.classList.add("is-celebrate");
      const nameLine = CONTENT.countdown.celebrateName;
      const ribbonHtml = `<span class="celebrate-ribbon-bar">${buildRibbonMarkup(CONTENT.countdown.celebrateHeading)}</span>`;
      if (nameLine) {
        captionEl.innerHTML = `${ribbonHtml}<span class="celebrate-name-sig"><i class="sig-line" aria-hidden="true"></i><span class="celebrate-name-line">${nameLine}</span><i class="sig-line" aria-hidden="true"></i></span>`;
      } else {
        captionEl.innerHTML = ribbonHtml;
      }
      subnoteEl.textContent = CONTENT.countdown.celebrateSubheading;
      captionEl.hidden = false;
      subnoteEl.hidden = false;
      gsap.fromTo(
        [kickerEl?.hidden ? null : kickerEl, captionEl, ruleEl, subnoteEl].filter(Boolean),
        { opacity: 0, y: 18 },
        { opacity: 1, y: 0, duration: 0.9, stagger: 0.1, ease: "power3.out", delay: 0.35 }
      );
    }

    const btnId = setTimeout(() => {
      ticketBtn.hidden = false;
      gsap.fromTo(
        ticketBtn,
        { opacity: 0, y: 16, scale: 0.94 },
        { opacity: 1, y: 0, scale: 1, duration: 0.8, ease: "power3.out" }
      );
    }, 1700);
    countdownTimers.push(btnId);
  }

  function startCountdownSequence() {
    if (currentPhase !== "idle") return;
    currentPhase = "counting";
    lastCountdownNumber = -1;
    dialState.progress = 1;
    dialState.dialAlpha = 0;
    dialState.scale = 0.86;
    dialState.rotOffset = -0.32;
    dialState.drawSweep = 0;
    // Give the celestial clock a smooth 0.76s draw-in runway right as "10" forms!
    countdownStartMs = performance.now() + 760;
    onStartCountdown?.();

    // Silky astronomical draw-in: gentle fade + breath-in scale + smooth 360° golden trace
    gsap.to(dialState, {
      dialAlpha: 1,
      duration: 0.98,
      ease: "power2.out",
    });
    gsap.to(dialState, {
      scale: 1,
      rotOffset: 0,
      duration: 1.08,
      ease: "power3.out",
    });
    gsap.to(dialState, {
      drawSweep: 1,
      duration: 0.76,
      ease: "power2.inOut",
    });

    gsap.to([startBtn, kickerEl, captionEl, ruleEl, subnoteEl].filter(Boolean), {
      opacity: 0,
      y: -12,
      duration: 0.38,
      ease: "power2.in",
      onComplete: () => {
        startBtn.hidden = true;
        if (kickerEl) kickerEl.hidden = true;
        if (ruleEl) ruleEl.hidden = true;
        if (subnoteEl) subnoteEl.hidden = true;
        if (captionEl) captionEl.hidden = true;
        if (statusEl) {
          const msg = (CONTENT.countdown.countingStatus || "").trim();
          if (msg) {
            const crownSvg = `<svg class="countdown-crown-icon" viewBox="0 0 24 18" fill="none" aria-hidden="true"><path d="M2.5 14L4 5.5L8.6 9.6L12 3.5L15.4 9.6L20 5.5L21.5 14H2.5Z" stroke="currentColor" stroke-width="1.35" stroke-linejoin="round"/><path d="M4.5 16.5H19.5" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/><circle cx="12" cy="2.6" r="1.1" fill="currentColor"/><circle cx="3.6" cy="4.8" r="0.95" fill="currentColor"/><circle cx="20.4" cy="4.8" r="0.95" fill="currentColor"/></svg>`;
            statusEl.hidden = false;
            statusEl.innerHTML = `${crownSvg}<span>${msg}</span>${crownSvg}`;
            gsap.fromTo(
              statusEl,
              { opacity: 0, y: 10 },
              { opacity: 1, y: 0, duration: 0.55, ease: "power2.out" }
            );
          } else {
            statusEl.hidden = true;
            statusEl.innerHTML = "";
          }
        }
      },
    });
  }

  function transitionToTicket() {
    if (currentPhase === "exiting") return;
    currentPhase = "exiting";
    clearTimers();
    fadeFireworkPhrases();

    if (prefersReducedMotion) {
      stop();
      onEnterTicket?.({ forged: false });
      return;
    }

    const bounds = getTicketBounds?.();
    const uiEls = [kickerEl, captionEl, ruleEl, subnoteEl, ticketBtn, statusEl].filter(Boolean);
    gsap.to(uiEls, {
      opacity: 0,
      y: -12,
      duration: 0.36,
      ease: "power2.in",
      onComplete: () => {
        uiEls.forEach((el) => {
          el.hidden = true;
        });
      },
    });

    if (!bounds) {
      gsap.to(dialState, { visible: 0, duration: 0.35, ease: "power2.in" });
      dissolveOut();
      setTimeout(() => {
        stop();
        onEnterTicket?.({ forged: false });
      }, 680);
      return;
    }

    gsap.to(dialState, { visible: 0, duration: 0.35, ease: "power2.in" });

    // Spring-morph the 2027 stardust directly into the golden boarding ticket silhouette!
    const ticketPts = sampleTicketPoints(bounds);
    while (particles.length < ticketPts.length) {
      const ang = Math.random() * Math.PI * 2;
      const dist = Math.random() * 140 + 40;
      particles.push(
        createParticle(
          centerX + Math.cos(ang) * dist,
          centerY + Math.sin(ang) * dist,
          "gold-grand",
          true
        )
      );
    }

    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      if (i < ticketPts.length) {
        const pt = ticketPts[i];
        p.tx = pt.x;
        p.ty = pt.y;
        p.isSpare = false;
        p.sprite = pt.edge ? (Math.random() < 0.65 ? "gold" : "champagne") : "champagne";
        p.targetAlpha = pt.edge ? 0.96 : 0.72;
        p.ease = Math.random() * 0.032 + 0.062;
        p.friction = Math.random() * 0.04 + 0.78;
        const ang = Math.atan2(p.y - centerY, p.x - centerX);
        p.vx += Math.cos(ang) * (Math.random() * 3.5 + 1.5);
        p.vy += Math.sin(ang) * (Math.random() * 3.5 + 1.5);
      } else {
        p.isSpare = true;
        p.targetAlpha = 0;
      }
    }

    setTimeout(() => {
      if (!isActive) return;
      burstGoldSparkles(bounds.left + bounds.width / 2, bounds.top + bounds.height / 2, 32);
      onTicketMaterialize?.();
    }, 880);

    setTimeout(() => {
      if (!isActive) return;
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.isSpare = true;
        p.tx = p.x + (Math.random() - 0.5) * 40;
        p.ty = p.y - (Math.random() * 80 + 30);
        p.targetAlpha = 0;
        p.ease = 0.025;
      }
      gsap.to(canvas, {
        opacity: 0,
        duration: 0.68,
        ease: "power2.out",
        onComplete: () => {
          stop();
          onEnterTicket?.({ forged: true });
        },
      });
    }, 1220);
  }

  function handlePointerMove(e) {
    pointer.x = e.clientX;
    pointer.y = e.clientY;
    pointer.active = true;
  }

  function handlePointerLeave() {
    pointer.active = false;
  }

  function start() {
    clearTimers();
    isActive = true;
    currentPhase = "idle";
    lastCountdownNumber = -1;
    countdownStartMs = 0;
    lastFrameMs = 0;
    dialState.visible = 1;
    dialState.dialAlpha = 0;
    dialState.scale = 0.86;
    dialState.rotOffset = -0.32;
    dialState.drawSweep = 0;
    dialState.progress = 1;
    sceneEl.hidden = false;
    canvas.hidden = false;
    gsap.killTweensOf(canvas);
    gsap.set(canvas, { opacity: prefersReducedMotion ? 1 : 0 });
    microSparks = [];
    particles = [];

    if (kickerEl) {
      const k = CONTENT.countdown.idleKicker || "";
      kickerEl.textContent = k;
      kickerEl.hidden = !k;
    }
    if (captionEl) {
      captionEl.hidden = false;
      captionEl.classList.add("is-ribbon");
      captionEl.classList.remove("is-celebrate");
      captionEl.innerHTML = buildRibbonMarkup(CONTENT.countdown.idleHeading);
    }
    if (ruleEl) ruleEl.hidden = false;
    if (subnoteEl) {
      subnoteEl.hidden = false;
      subnoteEl.textContent = CONTENT.countdown.idleSubheading;
    }
    if (statusEl) statusEl.hidden = true;
    startBtn.hidden = false;
    ticketBtn.hidden = true;

    resize();

    if (prefersReducedMotion) {
      gsap.set([kickerEl, captionEl, ruleEl, subnoteEl, startBtn].filter(Boolean), { opacity: 1, y: 0 });
      morphToText("2026", { colorMode: "silver-gold" });
      particles.forEach((p) => {
        p.x = p.tx;
        p.y = p.ty;
        p.alpha = p.targetAlpha;
      });
      render(0);
      return;
    }

    morphToText("2026", { colorMode: "silver-gold", scatter: 1.0, swirl: 0.65 });
    gsap.to(canvas, { opacity: 1, duration: 0.72, ease: "power2.out" });

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        if (isActive && currentPhase === "idle" && currentText === "2026") {
          morphToText("2026", { colorMode: "silver-gold", scatter: 0.1 });
        }
      });
    }

    gsap.fromTo(
      [kickerEl, captionEl, ruleEl, subnoteEl, startBtn].filter(Boolean),
      { opacity: 0, y: 18 },
      { opacity: 1, y: 0, duration: 0.9, stagger: 0.09, ease: "power3.out", delay: 0.25 }
    );

    if (rafId) cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(render);
  }

  function stop() {
    clearTimers();
    isActive = false;
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    ctx.clearRect(0, 0, width, height);
    canvas.hidden = true;
    sceneEl.hidden = true;
  }

  window.addEventListener("resize", () => {
    if (isActive) resize();
  });
  window.addEventListener("pointermove", handlePointerMove, { passive: true });
  window.addEventListener("pointerleave", handlePointerLeave);
  startBtn.addEventListener("click", startCountdownSequence);
  ticketBtn.addEventListener("click", transitionToTicket);

  start();

  return {
    replay: start,
    stop,
  };
}
