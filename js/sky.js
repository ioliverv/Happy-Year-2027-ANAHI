import { CONTENT } from "./content.js";

/**
 * Canvas 2D Luminous Starry Night Sky
 * Inspired by the original 2026 twilight-blue sky (#1B2735 -> #090A0F), elevated with:
 * - Multi-layered twinkling stars (ice-blue, pearl, champagne gold)
 * - Occasional 4-point diffraction sparkle stars
 * - Graceful diagonal shooting stars with tapered glowing tails
 * - Gentle falling stardust, soft bokeh orbs, and tiny twinkling starlets
 * - Golden sparkle bursts emitted from the ticket punch hole & perforation tear seam
 */

let canvas = null;
let ctx = null;
let width = 0;
let height = 0;
let dpr = 1;

let stars = [];
let glintStars = [];
let shootingStars = [];
let fallingMotes = [];
let embers = [];
let rockets = [];
let bursts = [];
let flashes = [];
let fireworkTexts = [];
let phraseCursor = 0;
let lastSkyTime = 0;
let rafId = null;

// Pre-rendered glow sprites & cached HiDPI phrase canvases (ZERO per-frame shadowBlur or radial gradients!)
let glowSprites = null;
const phraseSpriteCache = new Map();
const MAX_BURSTS = 420;

function createSkyGlowSprite(rgbInner, rgbOuter) {
  const size = 64;
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const gctx = c.getContext("2d");
  const r = size / 2;
  const grad = gctx.createRadialGradient(r, r, 0, r, r, r);
  grad.addColorStop(0, `rgba(${rgbInner}, 1)`);
  grad.addColorStop(0.28, `rgba(${rgbInner}, 0.65)`);
  grad.addColorStop(0.62, `rgba(${rgbOuter}, 0.2)`);
  grad.addColorStop(1, `rgba(${rgbOuter}, 0)`);
  gctx.fillStyle = grad;
  gctx.fillRect(0, 0, size, size);
  return c;
}

function getGlowSprites() {
  if (!glowSprites) {
    glowSprites = {
      gold: createSkyGlowSprite("255, 250, 230", "242, 196, 92"),
      ice: createSkyGlowSprite("255, 255, 255", "164, 210, 255"),
      rose: createSkyGlowSprite("255, 246, 250", "246, 174, 198"),
    };
  }
  return glowSprites;
}

function getPhraseSprite(text, fontSize, isIce) {
  const key = `${text}|${fontSize}|${isIce ? 1 : 0}`;
  const cached = phraseSpriteCache.get(key);
  if (cached) return cached;

  const scaleDpr = Math.min(window.devicePixelRatio || 1, 2);
  const padX = 36;
  const padY = 28;
  const measureC = document.createElement("canvas");
  const mctx = measureC.getContext("2d");
  mctx.font = `600 ${fontSize}px "Cinzel", Georgia, serif`;
  if ("letterSpacing" in mctx) mctx.letterSpacing = "0.14em";
  const textW = Math.ceil(mctx.measureText(text).width);

  const logicalW = textW + padX * 2;
  const logicalH = Math.ceil(fontSize * 1.6) + padY * 2;

  const off = document.createElement("canvas");
  off.width = Math.ceil(logicalW * scaleDpr);
  off.height = Math.ceil(logicalH * scaleDpr);
  const octx = off.getContext("2d");
  octx.setTransform(scaleDpr, 0, 0, scaleDpr, 0, 0);
  octx.textAlign = "center";
  octx.textBaseline = "middle";
  octx.font = `600 ${fontSize}px "Cinzel", Georgia, serif`;
  if ("letterSpacing" in octx) octx.letterSpacing = "0.14em";

  const cx = logicalW / 2;
  const cy = logicalH / 2;
  const halfH = fontSize * 0.65;
  const grad = octx.createLinearGradient(0, cy - halfH, 0, cy + halfH);
  if (isIce) {
    grad.addColorStop(0, "#ffffff");
    grad.addColorStop(0.5, "#e6f2ff");
    grad.addColorStop(1, "#bcd8ff");
  } else {
    grad.addColorStop(0, "#fffdf5");
    grad.addColorStop(0.48, "#fce8b2");
    grad.addColorStop(1, "#e2b254");
  }

  // Baked once into offscreen sprite: deep contrast shadow + warm golden outer bloom!
  octx.shadowColor = "rgba(6, 12, 26, 0.85)";
  octx.shadowBlur = 12;
  octx.shadowOffsetY = 3;
  octx.fillStyle = grad;
  octx.fillText(text, cx, cy);

  octx.shadowOffsetY = 0;
  octx.shadowColor = isIce ? "rgba(176, 214, 255, 0.58)" : "rgba(244, 204, 108, 0.62)";
  octx.shadowBlur = 16;
  octx.fillText(text, cx, cy);

  const entry = { canvas: off, w: logicalW, h: logicalH };
  phraseSpriteCache.set(key, entry);
  return entry;
}

const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function initSky() {
  canvas = document.getElementById("sky-canvas");
  if (!canvas) return;
  ctx = canvas.getContext("2d");

  resize();
  window.addEventListener("resize", resize);

  seedScene();

  if (prefersReducedMotion) {
    renderFrame(0);
    return;
  }

  rafId = requestAnimationFrame(loop);
}

function resize() {
  if (!canvas) return;
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  width = window.innerWidth;
  height = window.innerHeight;
  canvas.width = Math.floor(width * dpr);
  canvas.height = Math.floor(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (stars.length > 0) seedScene();
}

function seedScene() {
  const isMobile = width < 680;
  seedStars(isMobile ? 160 : 250);
  seedGlintStars(isMobile ? 14 : 24);
  seedShootingStars(isMobile ? 3 : 4);
  seedFallingMotes(isMobile ? 42 : 70);
  seedEmbers(isMobile ? 12 : 20);
}

function seedStars(count) {
  const palette = [
    "255, 255, 255",   // crisp white
    "214, 232, 255",   // ice blue
    "255, 245, 220",   // warm pearl
    "255, 226, 152",   // champagne gold
  ];
  stars = [];
  for (let i = 0; i < count; i++) {
    const roll = Math.random();
    const color =
      roll < 0.48 ? palette[0] : roll < 0.74 ? palette[1] : roll < 0.9 ? palette[2] : palette[3];
    stars.push({
      x: Math.random() * width,
      y: Math.random() * height * 0.9,
      r: Math.random() < 0.12 ? Math.random() * 1.1 + 1.1 : Math.random() * 0.95 + 0.35,
      baseAlpha: Math.random() * 0.62 + 0.25,
      phase: Math.random() * Math.PI * 2,
      speed: Math.random() * 0.0022 + 0.0007,
      color: `rgb(${color})`,
    });
  }
}

function seedGlintStars(count) {
  glintStars = [];
  for (let i = 0; i < count; i++) {
    const isGold = Math.random() < 0.42;
    glintStars.push({
      x: Math.random() * width,
      y: Math.random() * height * 0.78,
      size: Math.random() * 4.5 + 3.2,
      phase: Math.random() * Math.PI * 2,
      speed: Math.random() * 0.0018 + 0.0008,
      color: isGold ? "255, 230, 160" : "230, 242, 255",
      rotation: Math.random() * 0.12 - 0.06,
    });
  }
}

function seedShootingStars(count) {
  shootingStars = [];
  for (let i = 0; i < count; i++) {
    shootingStars.push(createShootingStar(i * 110 + Math.random() * 180));
  }
}

function createShootingStar(initialDelay = 0) {
  const angle = Math.PI * (0.16 + Math.random() * 0.14); // graceful diagonal down-right
  const speed = Math.random() * 6.5 + 7.5;
  const isGold = Math.random() < 0.45;
  return {
    x: -80 + Math.random() * (width * 0.72),
    y: -40 + Math.random() * (height * 0.38),
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    len: Math.random() * 130 + 95,
    width: Math.random() * 1.4 + 1.1,
    alpha: 0,
    life: 0,
    maxLife: Math.random() * 48 + 44,
    delay: initialDelay > 0 ? initialDelay : 120 + Math.random() * 340,
    active: false,
    color: isGold ? "255, 234, 174" : "228, 242, 255",
    tailColor: isGold ? "236, 200, 117" : "150, 194, 255",
  };
}

function seedFallingMotes(count) {
  fallingMotes = [];
  for (let i = 0; i < count; i++) {
    fallingMotes.push(createFallingMote(true));
  }
}

function createFallingMote(randomY = false) {
  const roll = Math.random();
  // Mix of crisp soft falling snowflakes, subtle bokeh orbs, and delicate golden starlets
  const kind = roll < 0.62 ? "snow" : roll < 0.84 ? "bokeh" : "sparkle";
  const isSnow = kind === "snow";
  const isGold = !isSnow && Math.random() < 0.56;
  const color = isSnow
    ? Math.random() < 0.72
      ? "246, 251, 255"
      : "218, 236, 255"
    : isGold
      ? "255, 228, 152"
      : "226, 240, 255";

  return {
    kind,
    x: Math.random() * width,
    y: randomY ? Math.random() * height : -20 - Math.random() * 40,
    r:
      kind === "bokeh"
        ? Math.random() * 3.8 + 2.2
        : kind === "sparkle"
          ? Math.random() * 3.0 + 2.4
          : Math.random() * 1.9 + 1.0,
    vy:
      kind === "bokeh"
        ? Math.random() * 0.45 + 0.22
        : kind === "sparkle"
          ? Math.random() * 0.6 + 0.32
          : Math.random() * 0.85 + 0.36,
    driftAmp: Math.random() * 0.42 + 0.16,
    driftSpeed: Math.random() * 0.0015 + 0.0005,
    windX: Math.random() * 0.24 - 0.06,
    phase: Math.random() * Math.PI * 2,
    rotation: Math.random() * Math.PI,
    rotSpeed: (Math.random() - 0.5) * 0.016,
    alpha:
      kind === "bokeh"
        ? Math.random() * 0.2 + 0.08
        : kind === "sparkle"
          ? Math.random() * 0.52 + 0.28
          : Math.random() * 0.48 + 0.32,
    color,
  };
}

function seedEmbers(count) {
  embers = [];
  for (let i = 0; i < count; i++) {
    embers.push(createEmber(true));
  }
}

function createEmber(randomY = false) {
  return {
    x: Math.random() * width,
    y: randomY ? height * (0.72 + Math.random() * 0.28) : height + 10,
    vx: (Math.random() - 0.5) * 0.24,
    vy: -(Math.random() * 0.3 + 0.12),
    r: Math.random() * 1.5 + 0.6,
    alpha: Math.random() * 0.42 + 0.14,
    phase: Math.random() * Math.PI * 2,
  };
}

/**
 * Emit a circular burst of luminous sparkles at viewport coordinates (x, y).
 * Optional accentColor blends the active station's signature hue into the burst.
 */
export function burstGoldSparkles(x, y, count = 28, accentColor = null) {
  if (prefersReducedMotion || !ctx) return;
  const palette = accentColor
    ? [accentColor, accentColor, "#fff8e6", "#ffffff", "#f6d78e"]
    : ["#fff5d4", "#ecc875", "#f6d78e", "#dcecff"];
  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.35;
    const speed = Math.random() * 3.8 + 1.2;
    bursts.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 0.6,
      r: Math.random() * 2.1 + 0.8,
      alpha: 1,
      decay: Math.random() * 0.02 + 0.014,
      color: palette[Math.floor(Math.random() * palette.length)],
      gravity: 0.055,
    });
  }
}

/**
 * Launch an ascending golden New Year rocket from the horizon that arcs up
 * and bursts into cascading weeping-willow champagne sparks, crackle glints,
 * and optional glowing New Year phrases blooming right out of the explosion!
 */
export function launchCelebrationFirework(targetX, targetY, { phrase = false, grand = false } = {}) {
  if (prefersReducedMotion || !ctx) return;
  const startX = targetX + (Math.random() - 0.5) * 180;
  const startY = height * 0.97;
  // Smooth, natural curved ballistic ascent duration in seconds (FPS-independent!)
  const duration = 0.68 + Math.random() * 0.28;
  const styles = ["willow", "chrysanthemum", "ice-gold", "rose-gold", "double-ring"];
  const style = styles[Math.floor(Math.random() * styles.length)];

  let resolvedPhrase = "";
  if (typeof phrase === "string" && phrase.trim()) {
    resolvedPhrase = phrase.trim();
  } else if (phrase === true) {
    const list = CONTENT.countdown?.fireworkPhrases || [];
    if (list.length > 0) {
      resolvedPhrase = list[phraseCursor % list.length];
      phraseCursor++;
    }
  }

  // Slight organic wind bend at mid-flight so rockets arc gracefully like real fireworks
  const ctrlX = (startX + targetX) * 0.5 + (Math.random() - 0.5) * 85;
  const ctrlY = Math.min(startY, targetY) + Math.abs(startY - targetY) * 0.24;

  rockets.push({
    x: startX,
    y: startY,
    startX,
    startY,
    ctrlX,
    ctrlY,
    targetX,
    targetY,
    age: 0,
    duration,
    style,
    grand,
    phrase: resolvedPhrase,
    trail: [],
    sparkTimer: 0,
    color: style === "ice-gold" ? "#e6f2ff" : style === "rose-gold" ? "#ffd8e4" : "#ffe6a6",
  });
}

function spawnFireworkPhrase(x, y, text, style) {
  if (!text) return;
  const isMobile = width < 680;
  const isTablet = width >= 680 && width < 960;
  // Keep sky clean & readable: max 3 phrases floating simultaneously
  if (fireworkTexts.length >= (isMobile ? 2 : 3)) return;

  const fontSize = isMobile ? 15 : isTablet ? 17 : 21;
  const sprite = getPhraseSprite(text, fontSize, style === "ice-gold");
  const marginX = Math.max(isMobile ? 96 : 140, Math.ceil(sprite.w * 0.5) + 18);
  let safeX = Math.max(marginX, Math.min(width - marginX, x));
  const safeY = Math.max(66, Math.min(height * 0.42, y));

  // Keep the center-top sky completely clear so phrases never collide with the "Feliz Año Nuevo / Anahí" banner!
  const centerBlockW = isMobile ? 140 : isTablet ? 210 : 285;
  if (Math.abs(safeX - width * 0.5) < centerBlockW && safeY < Math.max(210, height * 0.3)) {
    const pushRight = safeX >= width * 0.5;
    if (isMobile || marginX * 2 + centerBlockW > width) {
      return;
    }
    safeX = pushRight
      ? Math.min(width - marginX, width * 0.5 + centerBlockW + 48)
      : Math.max(marginX, width * 0.5 - centerBlockW - 48);
    safeX = Math.max(marginX, Math.min(width - marginX, safeX));
  }

  // Avoid stacking two phrases directly on top of each other
  const tooClose = fireworkTexts.some(
    (ft) => ft.age < ft.duration * 0.72 && Math.hypot(ft.x - safeX, ft.y - safeY) < (isMobile ? 130 : 210)
  );
  if (tooClose) return;

  fireworkTexts.push({
    x: safeX,
    y: safeY,
    sprite,
    age: 0,
    duration: 3.1,
    vy: -26,
  });
}

function detonateFirework(x, y, style, phrase = "", grand = false) {
  const palettes = {
    willow: ["#fff9e6", "#f8d882", "#e6b450", "#cc8f32"],
    chrysanthemum: ["#ffffff", "#fff2c6", "#f6ce70", "#ffe4b8"],
    "ice-gold": ["#ffffff", "#e0f0ff", "#a9cdff", "#f6d98c"],
    "rose-gold": ["#fff8fb", "#ffd6e2", "#f6afc4", "#ffe4a6"],
    "double-ring": ["#fffdf2", "#ffe496", "#f0be58", "#dceeff"],
  };
  const palette = palettes[style] || palettes.willow;
  const spriteKey = style === "ice-gold" ? "ice" : style === "rose-gold" ? "rose" : "gold";
  const scaleMult = grand ? 1.18 : 1;
  const isWillow = style === "willow";
  const shellCount = Math.round((isWillow ? 48 : 44) * scaleMult);

  // Soft warm atmospheric sky glow right on detonation (uses cached sprite!)
  flashes.push({
    x,
    y,
    r: grand ? 165 : 120,
    alpha: grand ? 0.34 : 0.24,
    spriteKey,
  });

  // Respect smooth particle budget so frame times stay locked 60/120fps even during grand salvos
  if (bursts.length > MAX_BURSTS - shellCount) {
    bursts.splice(0, Math.min(bursts.length, bursts.length + shellCount - MAX_BURSTS));
  }

  // 3D volumetric spherical projection so bursts bloom naturally in depth
  for (let i = 0; i < shellCount; i++) {
    const theta = Math.random() * Math.PI * 2;
    const cosPhi = Math.random() * 2 - 1;
    const sinPhi = Math.sqrt(Math.max(0, 1 - cosPhi * cosPhi));
    const speedMag = (isWillow ? 3.8 + Math.random() * 2.1 : 4.4 + Math.random() * 1.9) * scaleMult;
    const vx = Math.cos(theta) * sinPhi * speedMag;
    const vy = Math.sin(theta) * sinPhi * speedMag - 0.35;
    const color = palette[Math.floor(Math.random() * palette.length)];

    bursts.push({
      x,
      y,
      vx,
      vy,
      r: isWillow ? Math.random() * 1.4 + 0.95 : Math.random() * 1.7 + 1.0,
      alpha: 1,
      age: 0,
      maxAge: isWillow ? 1.8 + Math.random() * 0.65 : 1.3 + Math.random() * 0.5,
      drag: isWillow ? 0.962 : 0.954,
      gravity: isWillow ? 0.056 : 0.044,
      color,
      spriteKey,
      trail: [{ x, y }],
      maxTrail: isWillow ? 8 : 6,
      isFirework: true,
      twinkle: Math.random() < 0.55,
      phase: Math.random() * Math.PI * 2,
    });
  }

  // Secondary inner pearl-gold crown for double-ring & grand bursts
  if (style === "double-ring" || grand) {
    const innerRing = 22;
    for (let i = 0; i < innerRing; i++) {
      const angle = (Math.PI * 2 * i) / innerRing + (Math.random() - 0.5) * 0.08;
      const speed = (2.4 + Math.random() * 0.65) * scaleMult;
      bursts.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 0.2,
        r: Math.random() * 1.35 + 0.9,
        alpha: 1,
        age: 0,
        maxAge: 1.1 + Math.random() * 0.32,
        drag: 0.952,
        gravity: 0.036,
        color: "#fff8de",
        spriteKey: "gold",
        trail: [{ x, y }],
        maxTrail: 5,
        isFirework: true,
        twinkle: true,
        phase: Math.random() * Math.PI * 2,
      });
    }
  }

  if (phrase) {
    spawnFireworkPhrase(x, y, phrase, style);
  }
}

/**
 * Emit golden sparkles along a perforation seam from (x1, y1) to (x2, y2).
 */
export function burstSeamSparkles(x1, y1, x2, y2, count = 42) {
  if (prefersReducedMotion || !ctx) return;
  const palette = ["#fff5d4", "#ecc875", "#f6d78e", "#ffffff"];
  for (let i = 0; i < count; i++) {
    const t = Math.random();
    const x = x1 + (x2 - x1) * t;
    const y = y1 + (y2 - y1) * t;
    bursts.push({
      x,
      y,
      vx: (Math.random() - 0.35) * 3.4,
      vy: (Math.random() - 0.6) * 2.6,
      r: Math.random() * 2 + 0.7,
      alpha: 1,
      decay: Math.random() * 0.018 + 0.012,
      color: palette[Math.floor(Math.random() * palette.length)],
      gravity: 0.045,
    });
  }
}

function drawFourPointStar(x, y, outerR, rotation, colorStr, alpha) {
  const innerR = outerR * 0.22;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotation);
  ctx.fillStyle = `rgba(${colorStr}, ${alpha.toFixed(3)})`;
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

function loop(time) {
  renderFrame(time);
  rafId = requestAnimationFrame(loop);
}

function renderFrame(time) {
  if (!ctx) return;
  if (document.hidden) {
    lastSkyTime = time;
    return;
  }
  const dt = lastSkyTime ? Math.min((time - lastSkyTime) / 1000, 0.05) : 0.0167;
  lastSkyTime = time;
  const gSprites = getGlowSprites();
  ctx.clearRect(0, 0, width, height);

  // 1. Background twinkling stars
  for (let i = 0; i < stars.length; i++) {
    const s = stars[i];
    const twinkle = prefersReducedMotion
      ? 1
      : 0.5 + 0.5 * Math.sin(time * s.speed + s.phase);
    const alpha = s.baseAlpha * twinkle;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = s.color;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.globalAlpha = 1;
  // 2. Signature 4-point sparkle stars (cached glow sprite — zero per-frame radial gradients!)
  for (let i = 0; i < glintStars.length; i++) {
    const g = glintStars[i];
    const pulse = prefersReducedMotion
      ? 0.85
      : 0.35 + 0.65 * Math.pow(0.5 + 0.5 * Math.sin(time * g.speed + g.phase), 2);
    const size = g.size * (0.72 + 0.38 * pulse);
    const haloR = size * 2.1;
    ctx.save();
    ctx.globalAlpha = 0.32 * pulse;
    ctx.drawImage(
      g.color.startsWith("255") ? gSprites.gold : gSprites.ice,
      g.x - haloR,
      g.y - haloR,
      haloR * 2,
      haloR * 2
    );
    ctx.restore();

    drawFourPointStar(g.x, g.y, size, g.rotation, g.color, 0.88 * pulse);
  }

  // 3. Shooting stars with smooth tapered gradient tails
  if (!prefersReducedMotion) {
    for (let i = 0; i < shootingStars.length; i++) {
      const ss = shootingStars[i];
      if (!ss.active) {
        ss.delay--;
        if (ss.delay <= 0) {
          ss.active = true;
        }
        continue;
      }

      ss.x += ss.vx;
      ss.y += ss.vy;
      ss.life++;

      const progress = ss.life / ss.maxLife;
      if (progress < 0.2) {
        ss.alpha = progress / 0.2;
      } else if (progress > 0.7) {
        ss.alpha = Math.max(0, (1 - progress) / 0.3);
      } else {
        ss.alpha = 1;
      }

      const norm = Math.hypot(ss.vx, ss.vy);
      const tailX = ss.x - (ss.vx / norm) * ss.len;
      const tailY = ss.y - (ss.vy / norm) * ss.len;

      const grad = ctx.createLinearGradient(ss.x, ss.y, tailX, tailY);
      grad.addColorStop(0, `rgba(${ss.color}, ${(0.92 * ss.alpha).toFixed(3)})`);
      grad.addColorStop(0.28, `rgba(${ss.tailColor}, ${(0.45 * ss.alpha).toFixed(3)})`);
      grad.addColorStop(1, `rgba(${ss.tailColor}, 0)`);

      ctx.save();
      ctx.strokeStyle = grad;
      ctx.lineWidth = ss.width;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(ss.x, ss.y);
      ctx.lineTo(tailX, tailY);
      ctx.stroke();

      // Tiny bright star head (cached sprite)
      ctx.globalAlpha = 0.92 * ss.alpha;
      const headSp = ss.color.startsWith("255") ? gSprites.gold : gSprites.ice;
      ctx.drawImage(headSp, ss.x - 8, ss.y - 8, 16, 16);
      ctx.restore();

      if (ss.life >= ss.maxLife || ss.x > width + 180 || ss.y > height + 180) {
        shootingStars[i] = createShootingStar(0);
      }
    }
  }

  // 4. Gently falling stardust, bokeh orbs & twinkling starlets
  for (let i = 0; i < fallingMotes.length; i++) {
    const m = fallingMotes[i];
    if (!prefersReducedMotion) {
      m.y += m.vy;
      m.x += m.windX + Math.sin(time * m.driftSpeed + m.phase) * m.driftAmp;
      m.rotation += m.rotSpeed;

      if (m.y > height + 24 || m.x < -30 || m.x > width + 30) {
        fallingMotes[i] = createFallingMote(false);
        continue;
      }
    }

    const flicker = prefersReducedMotion
      ? 1
      : 0.62 + 0.38 * Math.sin(time * 0.0028 + m.phase);
    // Soft fade near bottom horizon so particles melt gracefully into the hills
    const fadeBottom = Math.min(1, Math.max(0, (height - m.y) / (height * 0.16)));
    const alpha = m.alpha * flicker * fadeBottom;
    if (alpha <= 0.01) continue;

    if (m.kind === "bokeh") {
      const br = m.r * 2.25;
      ctx.save();
      ctx.globalAlpha = alpha * 0.86;
      const sp = m.color.startsWith("255") ? gSprites.gold : gSprites.ice;
      ctx.drawImage(sp, m.x - br, m.y - br, br * 2, br * 2);
      ctx.restore();
    } else if (m.kind === "sparkle") {
      drawFourPointStar(m.x, m.y, m.r, m.rotation, m.color, alpha);
    } else {
      ctx.fillStyle = `rgba(${m.color}, ${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 5. Warm rising lantern embers near bottom tracks
  for (let i = 0; i < embers.length; i++) {
    const e = embers[i];
    if (!prefersReducedMotion) {
      e.x += e.vx + Math.sin(time * 0.001 + e.phase) * 0.14;
      e.y += e.vy;
      if (e.y < height * 0.66) {
        embers[i] = createEmber(false);
        continue;
      }
    }
    const heightRatio = Math.max(0, (e.y - height * 0.66) / (height * 0.34));
    const a = e.alpha * Math.sin(heightRatio * Math.PI);
    if (a <= 0.01) continue;
    ctx.fillStyle = `rgba(255, 224, 146, ${a.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // 6. Ascending firework rockets along graceful curved ballistic arcs (1 polyline + cached glow sprite!)
  const dt60 = dt * 60;
  if (rockets.length > 0) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.lineCap = "round";
    for (let i = rockets.length - 1; i >= 0; i--) {
      const rk = rockets[i];
      rk.age += dt;
      const t = Math.min(1, rk.age / rk.duration);
      const u = 1 - Math.pow(1 - t, 2.35);
      const inv = 1 - u;
      rk.x = inv * inv * rk.startX + 2 * inv * u * rk.ctrlX + u * u * rk.targetX;
      rk.y = inv * inv * rk.startY + 2 * inv * u * rk.ctrlY + u * u * rk.targetY;
      rk.trail.push({ x: rk.x, y: rk.y });
      if (rk.trail.length > 10) rk.trail.shift();

      // Single fast curved polyline for rocket trail
      if (rk.trail.length > 1) {
        ctx.strokeStyle = rk.color;
        ctx.globalAlpha = 0.62;
        ctx.lineWidth = 1.75;
        ctx.beginPath();
        ctx.moveTo(rk.trail[0].x, rk.trail[0].y);
        for (let j = 1; j < rk.trail.length; j++) {
          ctx.lineTo(rk.trail[j].x, rk.trail[j].y);
        }
        ctx.stroke();
      }

      // Fast GPU cached glow sprite for rocket head (zero createRadialGradient!)
      ctx.globalAlpha = 0.92;
      ctx.drawImage(gSprites.gold, rk.x - 9, rk.y - 9, 18, 18);

      if (rk.age >= rk.duration) {
        detonateFirework(rk.targetX, rk.targetY, rk.style, rk.phrase, rk.grand);
        rockets.splice(i, 1);
      }
    }
    ctx.restore();
  }

  // 6.5 Soft sky illumination flashes (cached glow sprite, zero per-frame gradient allocations!)
  if (flashes.length > 0) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (let i = flashes.length - 1; i >= 0; i--) {
      const f = flashes[i];
      f.alpha *= Math.pow(0.06, dt);
      f.r += 32 * dt;
      if (f.alpha <= 0.008) {
        flashes.splice(i, 1);
        continue;
      }
      ctx.globalAlpha = f.alpha;
      const sp = gSprites[f.spriteKey] || gSprites.gold;
      ctx.drawImage(sp, f.x - f.r, f.y - f.r, f.r * 2, f.r * 2);
    }
    ctx.restore();
  }

  // 7. Ultra-fluid curved firework ember trails (1 single polyline stroke + 1 glow sprite per spark!)
  if (bursts.length > 0) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.lineCap = "round";
    for (let i = bursts.length - 1; i >= 0; i--) {
      const p = bursts[i];
      const dragPow = Math.pow(p.drag ?? 0.965, dt60);
      p.vx *= dragPow;
      p.vy = p.vy * dragPow + p.gravity * dt60;
      p.x += p.vx * dt60;
      p.y += p.vy * dt60;

      if (p.isFirework) {
        p.age += dt;
        const lifeT = p.age / p.maxAge;
        if (lifeT >= 1) {
          bursts.splice(i, 1);
          continue;
        }
        p.alpha = lifeT < 0.15 ? 1 : Math.pow(1 - (lifeT - 0.15) / 0.85, 1.5);
      } else {
        p.alpha -= (p.decay ?? 0.016) * dt60;
        if (p.alpha <= 0) {
          bursts.splice(i, 1);
          continue;
        }
      }

      if (p.trail) {
        const point = p.trail.length >= (p.maxTrail || 6) ? p.trail.shift() : {};
        point.x = p.x;
        point.y = p.y;
        p.trail.push(point);
      }

      const flicker =
        p.twinkle && p.alpha < 0.65
          ? 0.45 + 0.55 * Math.sin(time * 0.022 + p.phase)
          : p.twinkle
            ? 0.84 + 0.16 * Math.sin(time * 0.018 + p.phase)
            : 1;
      const drawAlpha = Math.max(0, p.alpha * flicker);

      // ONE smooth continuous curved ribbon stroke (8x faster than per-segment stroking!)
      if (p.trail && p.trail.length > 1) {
        ctx.globalAlpha = drawAlpha * 0.56;
        ctx.strokeStyle = p.color;
        ctx.lineWidth = p.r * 1.15;
        ctx.beginPath();
        ctx.moveTo(p.trail[0].x, p.trail[0].y);
        for (let j = 1; j < p.trail.length; j++) {
          ctx.lineTo(p.trail[j].x, p.trail[j].y);
        }
        ctx.stroke();
      }

      // Fast GPU cached glow sprite head for firework sparks (zero multi-arc overhead!)
      if (p.isFirework) {
        const sp = gSprites[p.spriteKey] || gSprites.gold;
        const gs = p.r * 5.2;
        ctx.globalAlpha = drawAlpha * 0.92;
        ctx.drawImage(sp, p.x - gs / 2, p.y - gs / 2, gs, gs);
      } else {
        ctx.globalAlpha = drawAlpha;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  // 8. Pre-cached luxury gold Cinzel phrases (SINGLE GPU drawImage per phrase, ZERO shadowBlur!)
  if (fireworkTexts.length > 0) {
    ctx.save();
    for (let i = fireworkTexts.length - 1; i >= 0; i--) {
      const ft = fireworkTexts[i];
      ft.age += dt;
      const t = ft.age / ft.duration;
      if (t >= 1) {
        fireworkTexts.splice(i, 1);
        continue;
      }

      ft.y += ft.vy * dt;
      ft.vy *= Math.pow(0.42, dt);

      let alpha;
      let scale;
      if (t < 0.22) {
        const p = t / 0.22;
        const eased = 1 - Math.pow(1 - p, 4);
        alpha = eased;
        scale = 0.8 + 0.22 * eased;
      } else if (t < 0.72) {
        const p = (t - 0.22) / 0.5;
        alpha = 1;
        scale = 1.02 - p * 0.02;
      } else {
        const p = (t - 0.72) / 0.28;
        const eased = p * p * (3 - 2 * p);
        alpha = 1 - eased;
        scale = 1 + eased * 0.035;
      }

      const sp = ft.sprite;
      const dw = sp.w * scale;
      const dh = sp.h * scale;
      ctx.globalAlpha = Math.max(0, Math.min(1, alpha * 0.96));
      ctx.drawImage(sp.canvas, ft.x - dw / 2, ft.y - dh / 2, dw, dh);
    }
    ctx.restore();
  }
}

/**
 * Gently accelerate fade-out of any lingering sky firework phrases when transitioning scenes.
 */
export function fadeFireworkPhrases() {
  for (let i = 0; i < fireworkTexts.length; i++) {
    const ft = fireworkTexts[i];
    const minAge = ft.duration * 0.74;
    if (ft.age < minAge) ft.age = minAge;
  }
}

export function destroySky() {
  if (rafId) cancelAnimationFrame(rafId);
}
