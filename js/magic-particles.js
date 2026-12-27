/**
 * Persistent Magic Stardust & Particle-Forming Engine
 * Keeps the signature particle-formation aesthetic alive after the countdown:
 * 1. Dissolves the torn golden ticket into glowing stardust particles that sweep down
 *    and sculpt the silhouette of the Midnight Express locomotive & coaches as the 3D train arrives!
 * 2. Traces each station card's silhouette in themed starlight when it emerges from the 3D smoke.
 * 3. Keeps delicate luminous stardust & 4-point sparkles continuously floating around
 *    both the active station card AND the 3D train below, tinted to each month's palette.
 */

const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function initMagicParticles(canvasId = "magic-particles-canvas") {
  const canvas = document.getElementById(canvasId);
  if (!canvas) return null;

  const ctx = canvas.getContext("2d");

  let width = 0;
  let height = 0;
  let dpr = 1;
  let isActive = false;
  let rafId = null;
  let lastMs = 0;

  let particles = [];
  let fxParticles = [];
  let mode = "idle"; // idle | forming-train | forming-card | ambient
  let modeTimer = 0;
  let activeCardRect = null;
  let themeHex = "#ecc875";

  const pointer = { x: -9999, y: -9999, active: false };

  // Pre-rendered radial glow & lantern sprites (zero per-frame gradient allocations!)
  const sprites = {
    gold: createGlowSprite("255, 248, 220", "242, 198, 92", "205, 142, 42"),
    white: createGlowSprite("255, 255, 255", "228, 240, 255", "146, 192, 255"),
    theme: createGlowSprite("255, 248, 224", "236, 200, 117", "205, 142, 42"),
    lantern: createLanternSprite(),
  };

  function createLanternSprite() {
    const c = document.createElement("canvas");
    c.width = 96;
    c.height = 112;
    const g = c.getContext("2d");
    const cx = 48;
    const cy = 56;
    const s = 48;
    const lg = g.createRadialGradient(cx, cy + s * 0.18, s * 0.1, cx, cy, s * 0.95);
    lg.addColorStop(0, "#fffdf2");
    lg.addColorStop(0.42, "#ffe28e");
    lg.addColorStop(0.85, "#e69632");
    lg.addColorStop(1, "#b86218");
    g.fillStyle = lg;
    g.beginPath();
    g.moveTo(cx - s * 0.48, cy - s * 0.62);
    g.quadraticCurveTo(cx, cy - s * 0.82, cx + s * 0.48, cy - s * 0.62);
    g.lineTo(cx + s * 0.34, cy + s * 0.62);
    g.quadraticCurveTo(cx, cy + s * 0.74, cx - s * 0.34, cy + s * 0.62);
    g.closePath();
    g.fill();
    return c;
  }

  function hexToRgbTuple(hex) {
    const clean = (hex || "#ecc875").replace("#", "").trim();
    const full = clean.length === 3 ? clean.split("").map((c) => c + c).join("") : clean;
    const n = parseInt(full, 16);
    if (Number.isNaN(n)) return [236, 200, 117];
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  function createGlowSprite(inner, mid, outer) {
    const size = 48;
    const c = document.createElement("canvas");
    c.width = size;
    c.height = size;
    const gctx = c.getContext("2d");
    const r = size / 2;
    const grad = gctx.createRadialGradient(r, r, 0, r, r, r);
    grad.addColorStop(0, `rgba(${inner}, 1)`);
    grad.addColorStop(0.24, `rgba(${inner}, 0.85)`);
    grad.addColorStop(0.5, `rgba(${mid}, 0.42)`);
    grad.addColorStop(0.78, `rgba(${outer}, 0.12)`);
    grad.addColorStop(1, `rgba(${outer}, 0)`);
    gctx.fillStyle = grad;
    gctx.fillRect(0, 0, size, size);
    return c;
  }

  function setThemeColor(hex) {
    if (!hex || hex === themeHex) return;
    themeHex = hex;
    const [r, g, b] = hexToRgbTuple(hex);
    const bright = `${Math.min(255, Math.round(r * 0.45 + 145))}, ${Math.min(255, Math.round(g * 0.45 + 145))}, ${Math.min(255, Math.round(b * 0.45 + 145))}`;
    const mid = `${r}, ${g}, ${b}`;
    const outer = `${Math.round(r * 0.72)}, ${Math.round(g * 0.72)}, ${Math.round(b * 0.72)}`;
    sprites.theme = createGlowSprite(bright, mid, outer);
  }

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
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

  function pickAmbientSlot(index, total) {
    // Split persistent floating stardust harmoniously around BOTH the station card & the 3D train!
    const isTrainBand = !activeCardRect || index % 2 === 0;
    if (isTrainBand) {
      // Gently float & drift around the 3D Midnight Express along the lower stage
      const x = width * (0.06 + Math.random() * 0.88);
      const y = height * (0.62 + Math.random() * 0.32);
      return { x, y, zone: "train" };
    }

    // Orbit gently around the perimeter of the active station card!
    const r = activeCardRect;
    const pad = 26 + Math.random() * 44;
    const side = index % 4;
    let x, y;
    if (side === 0) {
      // Top edge halo
      x = r.left - pad * 0.4 + Math.random() * (r.width + pad * 0.8);
      y = r.top - (8 + Math.random() * 34);
    } else if (side === 1) {
      // Bottom edge halo
      x = r.left - pad * 0.4 + Math.random() * (r.width + pad * 0.8);
      y = r.bottom + (8 + Math.random() * 30);
    } else if (side === 2) {
      // Left edge halo
      x = r.left - (10 + Math.random() * 42);
      y = r.top - 10 + Math.random() * (r.height + 20);
    } else {
      // Right edge halo
      x = r.right + (10 + Math.random() * 42);
      y = r.top - 10 + Math.random() * (r.height + 20);
    }
    return {
      x: Math.max(16, Math.min(width - 16, x)),
      y: Math.max(16, Math.min(height - 16, y)),
      zone: "card",
    };
  }

  /**
   * Sample stylized points of the Midnight Express silhouette (locomotive + tender + 2 coaches)
   * aligned directly over the 3D hero train's viewport position!
   */
  function sampleTrainSilhouettePoints(count) {
    const pts = [];
    const isMobile = width < 680;
    const trainW = isMobile ? width * 0.9 : Math.min(width * 0.78, 1060);
    const trainH = isMobile ? trainW * 0.24 : Math.min(height * 0.28, trainW * 0.22);
    const leftX = (width - trainW) * 0.5;
    const baseY = height * (isMobile ? 0.77 : 0.79);

    const addRect = (rx, ry, rw, rh, n) => {
      const perim = 2 * (rw + rh);
      for (let i = 0; i < n; i++) {
        const d = (i / Math.max(1, n)) * perim;
        let x, y;
        if (d < rw) {
          x = rx + d;
          y = ry;
        } else if (d < rw + rh) {
          x = rx + rw;
          y = ry + (d - rw);
        } else if (d < 2 * rw + rh) {
          x = rx + rw - (d - rw - rh);
          y = ry + rh;
        } else {
          x = rx;
          y = ry + rh - (d - 2 * rw - rh);
        }
        pts.push({
          x: x + (Math.random() - 0.5) * 3.5,
          y: y + (Math.random() - 0.5) * 3.5,
          isGold: true,
        });
      }
    };

    const addCircle = (cx, cy, rad, n) => {
      for (let i = 0; i < n; i++) {
        const a = (Math.PI * 2 * i) / Math.max(1, n);
        pts.push({
          x: cx + Math.cos(a) * rad + (Math.random() - 0.5) * 2,
          y: cy + Math.sin(a) * rad + (Math.random() - 0.5) * 2,
          isGold: true,
        });
      }
    };

    // 1. Rear Pullman Coach
    addRect(leftX, baseY - trainH * 0.88, trainW * 0.25, trainH * 0.64, Math.round(count * 0.19));
    // 2. Main Pullman Coach
    addRect(leftX + trainW * 0.27, baseY - trainH * 0.88, trainW * 0.25, trainH * 0.64, Math.round(count * 0.19));
    // 3. Coal Tender
    addRect(leftX + trainW * 0.54, baseY - trainH * 0.68, trainW * 0.11, trainH * 0.44, Math.round(count * 0.09));
    // 4. Locomotive Cab
    addRect(leftX + trainW * 0.66, baseY - trainH * 0.96, trainW * 0.1, trainH * 0.72, Math.round(count * 0.11));
    // 5. Locomotive Cylindrical Boiler
    addRect(leftX + trainW * 0.76, baseY - trainH * 0.78, trainW * 0.18, trainH * 0.5, Math.round(count * 0.14));
    // 6. Flared Chimney & rising golden steam curl
    addRect(leftX + trainW * 0.87, baseY - trainH * 1.12, trainW * 0.04, trainH * 0.34, Math.round(count * 0.05));
    // 7. Glowing Wheels along the track baseline
    const wheelXs = [0.06, 0.18, 0.33, 0.45, 0.59, 0.73, 0.82, 0.9];
    const perWheel = Math.max(5, Math.round((count * 0.15) / wheelXs.length));
    wheelXs.forEach((f, idx) => {
      const r = idx >= 5 ? trainH * 0.13 : trainH * 0.095;
      addCircle(leftX + trainW * f, baseY - r, r, perWheel);
    });
    // 8. Golden track line shimmer beneath the wheels
    const railPts = Math.max(16, count - pts.length);
    for (let i = 0; i < railPts; i++) {
      const frac = i / Math.max(1, railPts - 1);
      pts.push({
        x: leftX - trainW * 0.05 + frac * (trainW * 1.1),
        y: baseY + (Math.random() - 0.5) * 3,
        isGold: i % 2 === 0,
      });
    }

    return pts.slice(0, count);
  }

  /**
   * Sample rounded-rectangle perimeter points around a station card rect
   */
  function sampleRectPerimeter(rect, count) {
    const pts = [];
    const { left, top, width: w, height: h } = rect;
    const perim = 2 * (w + h);
    for (let i = 0; i < count; i++) {
      const d = (i / Math.max(1, count)) * perim;
      let x, y;
      if (d < w) {
        x = left + d;
        y = top;
      } else if (d < w + h) {
        x = left + w;
        y = top + (d - w);
      } else if (d < 2 * w + h) {
        x = left + w - (d - w - h);
        y = top + h;
      } else {
        x = left;
        y = top + h - (d - 2 * w - h);
      }
      pts.push({
        x: x + (Math.random() - 0.5) * 6,
        y: y + (Math.random() - 0.5) * 6,
      });
    }
    return pts;
  }

  function createMagicParticle(x, y, spriteKey = "gold") {
    const isHero = Math.random() < 0.2;
    return {
      x,
      y,
      px: x,
      py: y,
      tx: x,
      ty: y,
      vx: (Math.random() - 0.5) * 1.6,
      vy: (Math.random() - 0.5) * 1.6,
      size: isHero ? Math.random() * 5.2 + 5.8 : Math.random() * 3.4 + 3.2,
      coreR: isHero ? Math.random() * 0.75 + 0.85 : Math.random() * 0.45 + 0.45,
      sprite: spriteKey,
      alpha: 0,
      targetAlpha: isHero ? 0.92 : Math.random() * 0.28 + 0.52,
      ease: Math.random() * 0.035 + 0.055,
      friction: Math.random() * 0.04 + 0.8,
      phase: Math.random() * Math.PI * 2,
      driftX: (Math.random() - 0.5) * 14,
      driftY: -(Math.random() * 12 + 4),
      isHero,
      isStar: Math.random() < 0.22,
      isAmbient: false,
    };
  }

  function ensureRunning() {
    if (prefersReducedMotion) return;
    if (!isActive) {
      isActive = true;
      canvas.hidden = false;
      resize();
      lastMs = performance.now();
      rafId = requestAnimationFrame(render);
    }
  }

  /**
   * Release particles smoothly into persistent ambient floating stardust around the cards & 3D train!
   */
  function transitionToAmbient() {
    mode = "ambient";
    const ambientCount = width < 680 ? 64 : 92;

    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      if (i < ambientCount) {
        const slot = pickAmbientSlot(i, ambientCount);
        p.tx = slot.x;
        p.ty = slot.y;
        p.isAmbient = true;
        p.sprite = i % 3 === 0 ? "theme" : i % 3 === 1 ? "gold" : "white";
        p.targetAlpha = p.isHero ? 0.72 : Math.random() * 0.24 + 0.34;
        p.ease = 0.022 + Math.random() * 0.015;
        p.friction = 0.88;
      } else {
        // Extra morph particles drift gently upward and fade cleanly away
        p.isAmbient = false;
        p.tx = p.x + (Math.random() - 0.5) * 120;
        p.ty = p.y - (60 + Math.random() * 110);
        p.targetAlpha = 0;
        p.ease = 0.02;
        p.friction = 0.88;
      }
    }

    // Trim faded surplus after a clean beat so idle loop only ticks ~92 tiny particles!
    setTimeout(() => {
      if (mode === "ambient" && particles.length > ambientCount) {
        particles.length = ambientCount;
      }
    }, 1500);
  }

  /**
   * PHASE A: Dissolve the torn golden ticket into sparkling stardust that sweeps down
   * and forms the glowing silhouette of the 3D Midnight Express train!
   */
  function morphTicketToTrain(ticketRect) {
    if (prefersReducedMotion) return;
    ensureRunning();
    activeCardRect = null;
    mode = "forming-train";
    modeTimer = 0;

    const count = width < 680 ? 240 : 400;
    const trainPts = sampleTrainSilhouettePoints(count);

    particles = [];
    for (let i = 0; i < count; i++) {
      // Spawn right inside the fading golden ticket rectangle!
      const sx = ticketRect
        ? ticketRect.left + Math.random() * ticketRect.width
        : width * 0.5 + (Math.random() - 0.5) * 360;
      const sy = ticketRect
        ? ticketRect.top + Math.random() * ticketRect.height
        : height * 0.45 + (Math.random() - 0.5) * 180;

      const p = createMagicParticle(sx, sy, i % 4 === 0 ? "white" : "gold");
      const pt = trainPts[i];
      p.tx = pt.x;
      p.ty = pt.y;
      p.alpha = 0.2 + Math.random() * 0.5;
      p.targetAlpha = p.isHero ? 0.96 : 0.72;
      p.ease = 0.044 + Math.random() * 0.032;
      p.friction = 0.81 + Math.random() * 0.03;
      // Gentle swirling launch impulse as the ticket dissolves into stardust
      p.vx = (Math.random() - 0.5) * 5.2;
      p.vy = (Math.random() - 0.35) * 4.2;
      particles.push(p);
    }
  }

  /**
   * PHASE B: Trace an arriving station card's perimeter with themed starlight particles
   * coming from the chimney smoke, then disperse softly around the card & 3D train!
   */
  function forgeCardOutline(cardRect, { originPos, colorHex } = {}) {
    if (prefersReducedMotion || !cardRect) return;
    ensureRunning();
    if (colorHex) setThemeColor(colorHex);
    activeCardRect = cardRect;
    mode = "forming-card";
    modeTimer = 0;

    const ringCount = width < 680 ? 110 : 175;
    const targetPts = sampleRectPerimeter(cardRect, ringCount);
    const ox = originPos?.x ?? width * 0.65;
    const oy = originPos?.y ?? height * 0.74;

    while (particles.length < ringCount) {
      particles.push(
        createMagicParticle(
          ox + (Math.random() - 0.5) * 30,
          oy + (Math.random() - 0.5) * 30,
          "theme"
        )
      );
    }

    for (let i = 0; i < ringCount; i++) {
      const p = particles[i];
      const pt = targetPts[i];
      // Launch ~65% from chimney steam mouth & pull remaining ambient dust smoothly to frame the card!
      if (i % 3 !== 0) {
        p.x = ox + (Math.random() - 0.5) * 36;
        p.y = oy + (Math.random() - 0.5) * 36;
        p.px = p.x;
        p.py = p.y;
      }
      p.tx = pt.x;
      p.ty = pt.y;
      p.isAmbient = false;
      p.sprite = i % 3 === 0 ? "gold" : i % 5 === 0 ? "white" : "theme";
      p.alpha = Math.max(p.alpha, 0.35);
      p.targetAlpha = p.isHero ? 0.94 : 0.76;
      p.ease = 0.068 + Math.random() * 0.036;
      p.friction = 0.78 + Math.random() * 0.03;
      const ang = Math.atan2(pt.y - oy, pt.x - ox);
      p.vx = Math.cos(ang) * (2.5 + Math.random() * 3.5);
      p.vy = Math.sin(ang) * (2.5 + Math.random() * 3.5);
    }
  }

  /**
   * Update active card rect (or clear it when admiring the train in hero mode)
   */
  function setAmbientFocus(cardRect = null, colorHex = null) {
    if (colorHex) setThemeColor(colorHex);
    activeCardRect = cardRect;
    if (isActive && mode === "ambient") {
      const total = particles.length;
      for (let i = 0; i < total; i++) {
        const slot = pickAmbientSlot(i, total);
        particles[i].tx = slot.x;
        particles[i].ty = slot.y;
        particles[i].sprite = i % 3 === 0 ? "theme" : i % 3 === 1 ? "gold" : "white";
      }
    }
  }

  function render(now) {
    if (!isActive) return;
    rafId = requestAnimationFrame(render);
    if (document.hidden) {
      lastMs = now;
      return;
    }

    const dt = lastMs ? Math.min((now - lastMs) / 1000, 0.05) : 0.0167;
    lastMs = now;
    const dt60 = dt * 60;

    // Auto-release train/card formation into serene persistent floating stardust!
    if (mode === "forming-train") {
      modeTimer += dt;
      if (modeTimer >= 1.55) {
        transitionToAmbient();
      }
    } else if (mode === "forming-card") {
      modeTimer += dt;
      if (modeTimer >= 0.88) {
        transitionToAmbient();
      }
    }

    ctx.clearRect(0, 0, width, height);
    ctx.save();
    ctx.globalCompositeOperation = "lighter";

    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      p.px = p.x;
      p.py = p.y;

      const swayAmp = p.isAmbient ? 14 : 1.4;
      const swayX = Math.sin(now * 0.0012 + p.phase) * swayAmp;
      const swayY = Math.cos(now * 0.001 + p.phase * 1.3) * (p.isAmbient ? 10 : 1.4);

      // Gentle fairy-dust pointer swirl around the floating particles
      let repX = 0;
      let repY = 0;
      if (pointer.active && p.isAmbient) {
        const pdx = p.x - pointer.x;
        const pdy = p.y - pointer.y;
        const distSq = pdx * pdx + pdy * pdy;
        const repR = 96;
        if (distSq < repR * repR && distSq > 1) {
          const dist = Math.sqrt(distSq);
          const force = (1 - dist / repR) * 26;
          repX = (pdx / dist) * force;
          repY = (pdy / dist) * force;
        }
      }

      const dx = p.tx + swayX + repX - p.x;
      const dy = p.ty + swayY + repY - p.y;
      const fric = Math.pow(p.friction, dt60);
      p.vx = (p.vx + dx * p.ease * dt60) * fric;
      p.vy = (p.vy + dy * p.ease * dt60) * fric;
      p.x += p.vx * dt60;
      p.y += p.vy * dt60;
      p.alpha += (p.targetAlpha - p.alpha) * Math.min(1, 0.08 * dt60);

      if (p.alpha <= 0.015) continue;

      const twinkle = 0.65 + 0.35 * Math.sin(now * 0.0038 + p.phase * 2.1);
      const drawAlpha = p.alpha * twinkle;
      const spImg = sprites[p.sprite] || sprites.gold;
      const glowS = p.size * (p.isAmbient ? 2.15 : 1.9);

      ctx.globalAlpha = drawAlpha * (p.isHero ? 0.82 : 0.56);
      ctx.drawImage(spImg, p.x - glowS / 2, p.y - glowS / 2, glowS, glowS);

      if (p.isStar && (p.isAmbient || p.isHero)) {
        drawMiniStar(
          p.x,
          p.y,
          p.isHero ? 3.6 : 2.6,
          now * 0.0005 + p.phase,
          p.sprite === "white" ? "#eef6ff" : "#fff7dc",
          drawAlpha * 0.78
        );
      } else {
        ctx.globalAlpha = drawAlpha * 0.72;
        ctx.fillStyle = p.sprite === "white" ? "#ffffff" : "#fff6d8";
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.coreR, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();
    updateAndDrawFx(dt, dt60, now);
  }

  function ensureRunning() {
    if (prefersReducedMotion) return false;
    if (!isActive) {
      isActive = true;
      canvas.hidden = false;
      resize();
      lastMs = performance.now();
      rafId = requestAnimationFrame(render);
    }
    return true;
  }

  /**
   * Launch bespoke 60fps celebratory visual spectacle over ANY scene:
   *   "confetti" — 3D tumbling metallic champagne-gold & platinum-silver confetti (Hub / Finale)
   *   "petals"   — Silky velvet rose petals & golden star sparkles (Vagón 1 · Recuerdos)
   *   "stars"    — Diagonal falling golden & silver shooting stars with comet trails (Vagón 2 · Deseos 2026)
   *   "lanterns" — Warm glowing sky lanterns drifting gently upward (Vagón 3 · Promesas 2027)
   *   "notes"    — Floating luminous golden musical notes & warm embers (Vagón 4 · Canción)
   */
  function celebrate(type = "confetti") {
    if (!ensureRunning()) return;
    const cap = 260;
    if (fxParticles.length > cap) fxParticles.splice(0, fxParticles.length - cap);

    if (type === "confetti") {
      const palette = ["#fae4a0", "#e6bc58", "#fff6d8", "#e8effa", "#c4d2e8", "#ffffff", "#d9a23b"];
      const count = 96;
      for (let i = 0; i < count; i++) {
        fxParticles.push({
          kind: "confetti",
          x: width * (0.04 + Math.random() * 0.92),
          y: -18 - Math.random() * height * 0.42,
          vx: (Math.random() - 0.5) * 2.2,
          vy: 1.9 + Math.random() * 2.8,
          w: 6 + Math.random() * 7,
          h: 3.5 + Math.random() * 4.5,
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 0.14,
          flip: Math.random() * Math.PI * 2,
          vflip: 0.08 + Math.random() * 0.14,
          swayPhase: Math.random() * Math.PI * 2,
          color: palette[Math.floor(Math.random() * palette.length)],
          alpha: 0.95,
          life: 0,
          maxLife: 3.4 + Math.random() * 2.4,
        });
      }
      return;
    }

    if (type === "petals") {
      const palette = ["#e85d7c", "#f5a6bc", "#d63858", "#fce0ea", "#f6d884", "#ffecf2"];
      const count = 64;
      for (let i = 0; i < count; i++) {
        const isSpark = i % 3 === 0;
        fxParticles.push({
          kind: isSpark ? "spark" : "petal",
          x: width * (0.03 + Math.random() * 0.94),
          y: -16 - Math.random() * height * 0.35,
          vx: (Math.random() - 0.5) * 1.4,
          vy: isSpark ? 1.2 + Math.random() * 1.6 : 1.1 + Math.random() * 1.9,
          size: isSpark ? 3.5 + Math.random() * 3.5 : 7 + Math.random() * 7,
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 0.055,
          flip: Math.random() * Math.PI * 2,
          vflip: 0.04 + Math.random() * 0.06,
          swayPhase: Math.random() * Math.PI * 2,
          color: palette[Math.floor(Math.random() * palette.length)],
          alpha: 0.92,
          life: 0,
          maxLife: 4.2 + Math.random() * 2.6,
        });
      }
      return;
    }

    if (type === "stars") {
      const palette = ["#fff6d4", "#f8da82", "#e8f2ff", "#ffe596", "#ffffff"];
      const count = 38;
      for (let i = 0; i < count; i++) {
        const speed = 4.2 + Math.random() * 5.2;
        const angle = Math.PI * (0.28 + Math.random() * 0.24);
        fxParticles.push({
          kind: "shootingStar",
          x: width * (-0.05 + Math.random() * 0.95),
          y: -24 - Math.random() * height * 0.45,
          vx: Math.cos(angle) * speed * (Math.random() < 0.25 ? -0.4 : 1),
          vy: Math.sin(angle) * speed,
          size: 4.2 + Math.random() * 4.5,
          tail: 28 + Math.random() * 44,
          rot: Math.random() * Math.PI,
          vrot: 0.05 + Math.random() * 0.06,
          color: palette[Math.floor(Math.random() * palette.length)],
          alpha: 0.98,
          life: 0,
          maxLife: 2.2 + Math.random() * 1.8,
        });
      }
      return;
    }

    if (type === "lanterns") {
      const count = 24;
      for (let i = 0; i < count; i++) {
        fxParticles.push({
          kind: "lantern",
          x: width * (0.06 + Math.random() * 0.88),
          y: height + 24 + Math.random() * height * 0.36,
          vx: (Math.random() - 0.5) * 0.55,
          vy: -(1.1 + Math.random() * 1.35),
          size: 13 + Math.random() * 11,
          swayPhase: Math.random() * Math.PI * 2,
          alpha: 0.94,
          life: 0,
          maxLife: 5.5 + Math.random() * 3.0,
        });
      }
      return;
    }

    if (type === "notes") {
      const glyphs = ["♪", "♫", "✦", "♪", "♫"];
      const palette = ["#ffe69e", "#ffba66", "#fff6d8", "#f6c96a", "#ff9e52"];
      const count = 42;
      for (let i = 0; i < count; i++) {
        fxParticles.push({
          kind: "note",
          x: width * (0.1 + Math.random() * 0.8),
          y: height * (0.72 + Math.random() * 0.34),
          vx: (Math.random() - 0.5) * 0.9,
          vy: -(1.4 + Math.random() * 2.0),
          size: 15 + Math.random() * 13,
          glyph: glyphs[Math.floor(Math.random() * glyphs.length)],
          swayPhase: Math.random() * Math.PI * 2,
          rot: (Math.random() - 0.5) * 0.35,
          color: palette[Math.floor(Math.random() * palette.length)],
          alpha: 0.95,
          life: 0,
          maxLife: 3.6 + Math.random() * 2.2,
        });
      }
    }
  }

  function updateAndDrawFx(dtSec, dt60, now) {
    if (fxParticles.length === 0) return;
    ctx.save();
    for (let i = fxParticles.length - 1; i >= 0; i--) {
      const f = fxParticles[i];
      f.life += dtSec;
      const progress = f.life / f.maxLife;
      const fadeOut = progress > 0.72 ? Math.max(0, 1 - (progress - 0.72) / 0.28) : 1;
      const a = f.alpha * fadeOut;

      if (progress >= 1 || a <= 0.01) {
        fxParticles.splice(i, 1);
        continue;
      }

      if (f.kind === "confetti") {
        f.swayPhase += 0.045 * dt60;
        f.x += (f.vx + Math.sin(f.swayPhase) * 0.95) * dt60;
        f.y += f.vy * dt60;
        f.rot += f.vrot * dt60;
        f.flip += f.vflip * dt60;
        if (f.y > height + 30) {
          fxParticles.splice(i, 1);
          continue;
        }
        const scaleX = Math.cos(f.flip);
        ctx.save();
        ctx.translate(f.x, f.y);
        ctx.rotate(f.rot);
        ctx.scale(scaleX, 1);
        ctx.globalAlpha = a;
        ctx.fillStyle = f.color;
        ctx.fillRect(-f.w * 0.5, -f.h * 0.5, f.w, f.h);
        if (Math.abs(scaleX) > 0.72) {
          ctx.fillStyle = "rgba(255,255,255,0.45)";
          ctx.fillRect(-f.w * 0.5, -f.h * 0.5, f.w * 0.45, f.h);
        }
        ctx.restore();
      } else if (f.kind === "petal") {
        f.swayPhase += 0.032 * dt60;
        f.x += (f.vx + Math.sin(f.swayPhase) * 1.15) * dt60;
        f.y += f.vy * dt60;
        f.rot += f.vrot * dt60;
        f.flip += f.vflip * dt60;
        if (f.y > height + 30) {
          fxParticles.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.translate(f.x, f.y);
        ctx.rotate(f.rot);
        ctx.scale(0.55 + 0.45 * Math.abs(Math.cos(f.flip)), 1);
        ctx.globalAlpha = a * 0.92;
        ctx.fillStyle = f.color;
        const s = f.size;
        ctx.beginPath();
        ctx.moveTo(0, -s * 0.6);
        ctx.bezierCurveTo(s * 0.75, -s * 0.4, s * 0.65, s * 0.55, 0, s * 0.7);
        ctx.bezierCurveTo(-s * 0.65, s * 0.55, -s * 0.75, -s * 0.4, 0, -s * 0.6);
        ctx.fill();
        ctx.restore();
      } else if (f.kind === "spark") {
        f.swayPhase += 0.04 * dt60;
        f.x += (f.vx + Math.sin(f.swayPhase) * 0.6) * dt60;
        f.y += f.vy * dt60;
        f.rot += f.vrot * dt60;
        drawMiniStar(f.x, f.y, f.size, f.rot, "#fff3cc", a * 0.92);
      } else if (f.kind === "shootingStar") {
        f.x += f.vx * dt60;
        f.y += f.vy * dt60;
        f.rot += f.vrot * dt60;
        if (f.y > height + 60 || f.x > width + 80 || f.x < -80) {
          fxParticles.splice(i, 1);
          continue;
        }
        const spd = Math.hypot(f.vx, f.vy) || 1;
        const tx = f.x - (f.vx / spd) * f.tail;
        const ty = f.y - (f.vy / spd) * f.tail;
        const grad = ctx.createLinearGradient(f.x, f.y, tx, ty);
        grad.addColorStop(0, f.color);
        grad.addColorStop(1, "rgba(255, 240, 190, 0)");
        ctx.save();
        ctx.globalAlpha = a * 0.86;
        ctx.strokeStyle = grad;
        ctx.lineWidth = 2.1;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(f.x, f.y);
        ctx.lineTo(tx, ty);
        ctx.stroke();
        ctx.restore();
        ctx.globalAlpha = a * 0.75;
        ctx.drawImage(sprites.gold, f.x - f.size * 2.4, f.y - f.size * 2.4, f.size * 4.8, f.size * 4.8);
        drawMiniStar(f.x, f.y, f.size, f.rot, f.color, a);
      } else if (f.kind === "lantern") {
        f.swayPhase += 0.025 * dt60;
        f.x += (f.vx + Math.sin(f.swayPhase) * 0.45) * dt60;
        f.y += f.vy * dt60;
        if (f.y < -60) {
          fxParticles.splice(i, 1);
          continue;
        }
        const flicker = 0.86 + 0.14 * Math.sin(now * 0.008 + f.swayPhase * 4);
        const s = f.size;
        ctx.save();
        ctx.globalAlpha = a * 0.78 * flicker;
        ctx.drawImage(sprites.gold, f.x - s * 2.3, f.y - s * 2.1, s * 4.6, s * 4.6);
        ctx.globalAlpha = a * 0.94;
        const lw = s * 2;
        const lh = s * (112 / 48);
        ctx.drawImage(sprites.lantern, f.x - lw * 0.5, f.y - lh * 0.5, lw, lh);
        ctx.restore();
      } else if (f.kind === "note") {
        f.swayPhase += 0.038 * dt60;
        f.x += (f.vx + Math.sin(f.swayPhase) * 0.85) * dt60;
        f.y += f.vy * dt60;
        if (f.y < -40) {
          fxParticles.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.globalAlpha = a * 0.55;
        ctx.drawImage(sprites.gold, f.x - f.size * 1.4, f.y - f.size * 1.4, f.size * 2.8, f.size * 2.8);
        ctx.translate(f.x, f.y);
        ctx.rotate(f.rot + Math.sin(f.swayPhase) * 0.12);
        ctx.globalAlpha = a;
        ctx.fillStyle = f.color;
        ctx.font = `600 ${Math.round(f.size)}px "Cormorant Garamond", Georgia, serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(f.glyph, 0, 0);
        ctx.restore();
      }
    }
    ctx.restore();
  }

  function stop() {
    isActive = false;
    mode = "idle";
    activeCardRect = null;
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    particles = [];
    fxParticles = [];
    ctx.clearRect(0, 0, width, height);
    canvas.hidden = true;
  }

  function handlePointerMove(e) {
    pointer.x = e.clientX;
    pointer.y = e.clientY;
    pointer.active = true;
  }

  function handlePointerLeave() {
    pointer.active = false;
  }

  window.addEventListener("resize", () => {
    if (!isActive) return;
    resize();
  });
  window.addEventListener("pointermove", handlePointerMove, { passive: true });
  window.addEventListener("pointerleave", handlePointerLeave);

  return {
    morphTicketToTrain,
    forgeCardOutline,
    setAmbientFocus,
    setThemeColor,
    celebrate,
    stop,
  };
}
