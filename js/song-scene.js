import { gsap } from "gsap";
import { CONTENT } from "./content.js";
import { burstGoldSparkles } from "./sky.js";
import { pauseBackgroundForFeature, resumeBackgroundFromFeature } from "./audio.js";
import { showCoachGuide, hideCoachGuide } from "./coach-guide.js";

/**
 * Chapter 4 — Coal Car World: "Una canción para ti" (#scene-song)
 * Full-screen atmospheric volcanic charcoal & firebox world:
 *  - Organic volumetric firelight plumes (zero geometric triangles!)
 *  - Glowing molten coal bed breathing along the bottom edge
 *  - Drifting firelit ash flakes (cenizas) + rising golden embers (brasas)
 *  - Centered spinning collector's vinyl with brass tonearm & zero outer box
 */

const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function formatTime(sec) {
  const s = Math.max(0, Math.floor(sec || 0));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, "0")}`;
}

export function initSongScene({ onReturnToHub, magicParticles } = {}) {
  const sceneEl = document.getElementById("scene-song");
  const fireCanvas = document.getElementById("song-fire-canvas");
  const kickerEl = document.getElementById("song-kicker");
  const titleEl = document.getElementById("song-title");
  const subtitleEl = document.getElementById("song-subtitle");
  const flActiveWrap = document.getElementById("fl-active-wrap");
  const flActiveEl = document.getElementById("fl-active");
  const flSubEl = document.getElementById("fl-sub");
  const playBtn = document.getElementById("song-play-btn");
  const playIcon = document.getElementById("song-play-icon");
  const pauseIcon = document.getElementById("song-pause-icon");
  const scrubBar = document.getElementById("song-scrub-bar");
  const scrubFill = document.getElementById("song-scrub-fill");
  const timeCurEl = document.getElementById("song-time-cur");
  const timeDurEl = document.getElementById("song-time-dur");
  const returnBtn = document.getElementById("song-return-btn");

  if (!sceneEl || !playBtn) return null;

  const cfg = CONTENT.song || {};
  const lyrics = Array.isArray(cfg.lyrics) ? cfg.lyrics : [];
  const durationFallback = cfg.demoDuration || 42;

  let isActive = false;
  let isPlaying = false;
  let currentTime = 0;
  let duration = durationFallback;
  let featureAudio = null;
  let rafId = null;
  let fireRafId = null;
  let lastTick = 0;
  let activeLyricIdx = -1;
  let flareClassTimer = null;
  let ambientWordSparkTimer = 0;

  // Optional local MP3 player if Oliver sets CONTENT.song.source = "local"
  if (cfg.source === "local" && cfg.localSrc) {
    featureAudio = new Audio(cfg.localSrc);
    featureAudio.preload = "metadata";
    featureAudio.addEventListener("loadedmetadata", () => {
      if (Number.isFinite(featureAudio.duration) && featureAudio.duration > 0) {
        duration = featureAudio.duration;
        updateTimeUI();
      }
    });
    featureAudio.addEventListener("ended", () => {
      pausePlayback({ resumeBg: true });
      currentTime = 0;
      activeLyricIdx = -1;
      updateTimeUI();
      syncLyrics({ force: true, animate: false });
      triggerHearthFlare();
      magicParticles?.celebrate?.("notes");
      showCoachGuide("songDone", { force: true, delay: 0.45 });
    });
  }

  // =========================================================
  // REAL-TIME 60FPS VOLUMETRIC FIRE, MOLTEN COAL BED & ASH WORLD
  // Pre-rendered offscreen glow sprites (ZERO per-frame gradient allocations!)
  // =========================================================
  const fireCtx = fireCanvas?.getContext("2d") || null;
  const fireSurge = { val: 0 };
  const surgeParticles = [];

  function makeRadialSprite(stops) {
    const size = 96;
    const c = document.createElement("canvas");
    c.width = size;
    c.height = size;
    const g = c.getContext("2d");
    const r = size / 2;
    const grad = g.createRadialGradient(r, r, 0, r, r, r);
    stops.forEach(([offset, color]) => grad.addColorStop(offset, color));
    g.fillStyle = grad;
    g.fillRect(0, 0, size, size);
    return c;
  }

  const fireSprites = {
    crimson: makeRadialSprite([
      [0, "rgba(224, 60, 22, 1)"],
      [0.5, "rgba(156, 26, 12, 0.48)"],
      [1, "rgba(60, 8, 6, 0)"],
    ]),
    amber: makeRadialSprite([
      [0, "rgba(255, 152, 44, 1)"],
      [0.48, "rgba(218, 74, 22, 0.46)"],
      [1, "rgba(80, 14, 6, 0)"],
    ]),
    gold: makeRadialSprite([
      [0, "rgba(255, 228, 138, 1)"],
      [0.42, "rgba(248, 146, 44, 0.48)"],
      [1, "rgba(110, 28, 8, 0)"],
    ]),
    coal: makeRadialSprite([
      [0, "rgba(255, 202, 96, 1)"],
      [0.45, "rgba(226, 70, 22, 0.62)"],
      [1, "rgba(30, 6, 4, 0)"],
    ]),
    emberHot: makeRadialSprite([
      [0, "rgba(255, 252, 232, 1)"],
      [0.36, "rgba(255, 168, 56, 0.72)"],
      [1, "rgba(226, 62, 20, 0)"],
    ]),
    emberBokeh: makeRadialSprite([
      [0, "rgba(255, 210, 122, 0.85)"],
      [0.55, "rgba(244, 108, 34, 0.42)"],
      [1, "rgba(210, 48, 16, 0)"],
    ]),
  };

  function emitLyricEmbers(count = 26) {
    if (prefersReducedMotion || !flActiveWrap) return;
    const r = flActiveWrap.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) return;
    if (surgeParticles.length > 260) surgeParticles.splice(0, surgeParticles.length - 160);

    for (let i = 0; i < count; i++) {
      const isAsh = i % 3 === 0;
      const sx = r.left + Math.random() * r.width;
      const sy = r.top + r.height * (0.25 + Math.random() * 0.65);
      if (isAsh) {
        surgeParticles.push({
          kind: "ash",
          x: sx,
          y: sy,
          vx: (Math.random() - 0.45) * 1.1,
          vy: -(0.85 + Math.random() * 1.8),
          w: 2.4 + Math.random() * 4.0,
          h: 1.2 + Math.random() * 2.2,
          rot: Math.random() * Math.PI * 2,
          vRot: (Math.random() - 0.5) * 0.08,
          swayPhase: Math.random() * Math.PI * 2,
          lit: true,
          life: 0,
          maxLife: 1.6 + Math.random() * 1.5,
        });
      } else {
        surgeParticles.push({
          kind: "spark",
          x: sx,
          y: sy,
          vx: (Math.random() - 0.5) * 1.65,
          vy: -(1.4 + Math.random() * 2.9),
          r: 1.4 + Math.random() * 2.4,
          swayPhase: Math.random() * Math.PI * 2,
          life: 0,
          maxLife: 1.1 + Math.random() * 1.2,
        });
      }
    }
  }

  function triggerHearthFlare() {
    if (prefersReducedMotion) return;
    sceneEl.classList.add("is-flaring");
    clearTimeout(flareClassTimer);
    flareClassTimer = setTimeout(() => sceneEl.classList.remove("is-flaring"), 2400);

    gsap.killTweensOf(fireSurge);
    gsap.timeline()
      .to(fireSurge, { val: 1, duration: 0.42, ease: "power2.out" })
      .to(fireSurge, { val: 0, duration: 3.1, ease: "power2.inOut" });

    emitLyricEmbers(34);

    // Erupt molten sparks & rising volcanic ash clouds straight from the coal bed!
    const w = window.innerWidth;
    const h = window.innerHeight;
    if (surgeParticles.length > 220) surgeParticles.splice(0, surgeParticles.length - 120);

    for (let i = 0; i < 64; i++) {
      surgeParticles.push({
        kind: "spark",
        x: w * (0.04 + Math.random() * 0.92),
        y: h + 10 + Math.random() * 48,
        vx: (Math.random() - 0.5) * 2.8,
        vy: -(3.4 + Math.random() * 6.2),
        r: 2.2 + Math.random() * 3.8,
        swayPhase: Math.random() * Math.PI * 2,
        life: 0,
        maxLife: 1.8 + Math.random() * 1.9,
      });
    }

    for (let i = 0; i < 52; i++) {
      surgeParticles.push({
        kind: "ash",
        x: w * (0.02 + Math.random() * 0.96),
        y: h + 8 + Math.random() * 60,
        vx: (Math.random() - 0.42) * 2.1,
        vy: -(1.8 + Math.random() * 3.6),
        w: 3.2 + Math.random() * 6.2,
        h: 1.6 + Math.random() * 3.2,
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.09,
        swayPhase: Math.random() * Math.PI * 2,
        lit: Math.random() < 0.62,
        life: 0,
        maxLife: 2.8 + Math.random() * 2.4,
      });
    }
  }

  // 1. Sculpted charcoal mounds along the bottom edge with glowing molten fissures
  const coalMounds = Array.from({ length: 28 }, (_, i) => ({
    xFrac: (i / 27) + (Math.random() - 0.5) * 0.03,
    rx: 42 + Math.random() * 56,
    ry: 16 + Math.random() * 28,
    glowPhase: Math.random() * Math.PI * 2,
    hot: Math.random() < 0.62,
  }));

  // 2. Soft volumetric fire-plume puffs rising & dissolving organically (NO triangles!)
  const firePlumes = Array.from({ length: 34 }, () => ({
    x: Math.random(),
    y: 0.72 + Math.random() * 0.34,
    r: 44 + Math.random() * 88,
    vy: 0.0014 + Math.random() * 0.0022,
    swayAmp: 0.0007 + Math.random() * 0.0011,
    phase: Math.random() * Math.PI * 2,
    kind: Math.random() < 0.42 ? "crimson" : Math.random() < 0.75 ? "amber" : "gold",
  }));

  // 3. Drifting ash flakes (cenizas) with tumbling rotation & faint firelit edge
  const ashFlakes = Array.from({ length: 48 }, () => ({
    x: Math.random(),
    y: Math.random(),
    w: 2.2 + Math.random() * 4.8,
    h: 1.2 + Math.random() * 2.6,
    vx: 0.00015 + Math.random() * 0.00045,
    vy: -(0.00025 + Math.random() * 0.0007),
    rot: Math.random() * Math.PI * 2,
    vRot: (Math.random() - 0.5) * 0.04,
    phase: Math.random() * Math.PI * 2,
    alpha: 0.22 + Math.random() * 0.38,
    lit: Math.random() < 0.45,
  }));

  // 4. Crisp glowing embers (brasas) spiraling freely through the dark firebox
  const embers = Array.from({ length: 68 }, () => ({
    x: Math.random(),
    y: Math.random(),
    vx: (Math.random() - 0.38) * 0.00055,
    vy: 0.00075 + Math.random() * 0.0022,
    r: 0.9 + Math.random() * 2.4,
    bokeh: Math.random() < 0.24,
    phase: Math.random() * Math.PI * 2,
    alpha: 0.45 + Math.random() * 0.55,
  }));

  function resizeFireCanvas() {
    if (!fireCanvas || !fireCtx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const h = window.innerHeight;
    fireCanvas.width = Math.round(w * dpr);
    fireCanvas.height = Math.round(h * dpr);
    fireCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function renderFireFrame(now) {
    if (!isActive || !fireCtx) {
      fireRafId = null;
      return;
    }
    fireRafId = requestAnimationFrame(renderFireFrame);
    if (document.hidden) return;

    const w = window.innerWidth;
    const h = window.innerHeight;
    const t = now * 0.001;
    const surge = fireSurge.val;
    // Gentle musical swell during chorus & bridge emotional peaks
    const chorusBoost =
      isPlaying && ((currentTime >= 52 && currentTime <= 94) || (currentTime >= 113 && currentTime <= 168))
        ? 0.24
        : 0;
    const energy =
      (isPlaying ? 1.24 + chorusBoost + Math.sin(t * 4.4) * 0.09 : 0.94 + Math.sin(t * 1.9) * 0.04) +
      surge * 0.95;

    fireCtx.clearRect(0, 0, w, h);

    // 1. Volumetric drifting firelight & molten heat haze (pre-rendered sprites — zero GC!)
    fireCtx.save();
    fireCtx.globalCompositeOperation = "lighter";

    const speedBoost = 1 + surge * 1.35;
    const ceilingY = 0.46 - surge * 0.22;

    for (let i = 0; i < firePlumes.length; i++) {
      const p = firePlumes[i];
      p.y -= p.vy * (isPlaying ? 1.32 : 0.92) * speedBoost;
      p.x += Math.sin(t * 1.7 + p.phase) * p.swayAmp * (1 + surge * 0.6);
      if (p.y < ceilingY) {
        p.y = 1.06 + Math.random() * 0.08;
        p.x = 0.05 + Math.random() * 0.9;
      }

      const span = 1.06 - ceilingY;
      const life = Math.max(0, Math.min(1, (p.y - ceilingY) / span));
      const px = p.x * w;
      const py = p.y * h;
      const pr = p.r * (0.65 + (1 - life) * 0.72) * (1 + surge * 0.34) * (w < 700 ? 0.72 : 1);
      const a = Math.min(0.88, Math.sin(life * Math.PI) * 0.24 * energy);
      if (a <= 0.01) continue;

      const sp = fireSprites[p.kind] || fireSprites.amber;
      fireCtx.globalAlpha = a;
      fireCtx.drawImage(sp, px - pr, py - pr, pr * 2, pr * 2);
    }
    fireCtx.restore();

    // 2. Sculpted Burning Coal Bed Silhouettes along the bottom horizon
    for (let i = 0; i < coalMounds.length; i++) {
      const m = coalMounds[i];
      const cx = m.xFrac * w;
      const cy = h + 6;
      const glowPulse = 0.65 + 0.35 * Math.sin(t * 2.4 + m.glowPhase);

      if (m.hot || surge > 0.15) {
        const rad = m.rx * (1.15 + surge * 0.38);
        fireCtx.save();
        fireCtx.globalCompositeOperation = "lighter";
        fireCtx.globalAlpha = Math.min(0.92, 0.38 * glowPulse * energy);
        fireCtx.drawImage(fireSprites.coal, cx - rad, cy - m.ry * 0.5 - rad, rad * 2, rad * 2);
        fireCtx.restore();
      }

      // Dark obsidian charcoal lump with warm backlit rim
      fireCtx.fillStyle = "#110707";
      fireCtx.beginPath();
      fireCtx.ellipse(cx, cy, m.rx, m.ry, 0, Math.PI, Math.PI * 2);
      fireCtx.fill();
    }

    // 3. Drifting Ash Flakes (Cenizas) floating across the warm dark air
    for (let i = 0; i < ashFlakes.length; i++) {
      const a = ashFlakes[i];
      a.x += (a.vx + Math.sin(t * 1.2 + a.phase) * 0.00028) * (1 + surge * 0.8);
      a.y += a.vy * (isPlaying ? 1.25 : 0.85) * (1 + surge * 1.55);
      a.rot += a.vRot * (1 + surge * 0.9);
      if (a.y < -0.04) {
        a.y = 1.04;
        a.x = Math.random();
      }
      if (a.x > 1.04) a.x = -0.04;
      if (a.x < -0.04) a.x = 1.04;

      const ax = a.x * w;
      const ay = a.y * h;
      const flutter = 0.45 + 0.55 * Math.abs(Math.cos(t * 2.1 + a.phase));

      fireCtx.save();
      fireCtx.translate(ax, ay);
      fireCtx.rotate(a.rot);
      fireCtx.scale(1, flutter);
      fireCtx.fillStyle = a.lit || surge > 0.25
        ? `rgba(242, 176, 120, ${Math.min(0.88, a.alpha * (0.72 + surge * 0.45)).toFixed(3)})`
        : `rgba(128, 112, 108, ${(a.alpha * 0.58).toFixed(3)})`;
      fireCtx.beginPath();
      fireCtx.ellipse(0, 0, a.w, a.h, 0, 0, Math.PI * 2);
      fireCtx.fill();
      fireCtx.restore();
    }

    // 4. Rising Glowing Embers (Brasas) with bokeh depth-of-field
    fireCtx.save();
    fireCtx.globalCompositeOperation = "lighter";
    for (let i = 0; i < embers.length; i++) {
      const e = embers[i];
      e.y -= e.vy * (isPlaying ? 1.48 : 0.95) * (1 + surge * 1.5);
      e.x += e.vx + Math.sin(t * 2.4 + e.phase) * 0.00042;
      if (e.y < -0.04) {
        e.y = 1.03;
        e.x = 0.04 + Math.random() * 0.92;
      }
      if (e.x > 1.04) e.x = -0.04;
      if (e.x < -0.04) e.x = 1.04;

      const sx = e.x * w;
      const sy = e.y * h;
      const twinkle = 0.72 + 0.28 * Math.sin(t * 7.5 + e.phase);
      const fade = Math.min(1, (e.y + 0.04) * 2.2) * Math.min(1, (1.04 - e.y) * 5);
      const rad = e.bokeh ? e.r * 5.2 : e.r * 2.8;
      fireCtx.globalAlpha = Math.min(1, e.alpha * fade * twinkle * (e.bokeh ? 0.55 : 0.95) * (1 + surge * 0.35));
      fireCtx.drawImage(e.bokeh ? fireSprites.emberBokeh : fireSprites.emberHot, sx - rad, sy - rad, rad * 2, rad * 2);
    }
    fireCtx.restore();

    // 4.5 Continuous subtle sparks drifting upward from the active fire-forged lyric while playing!
    if (isPlaying && flActiveWrap) {
      ambientWordSparkTimer += 0.0167;
      if (ambientWordSparkTimer >= 0.16) {
        ambientWordSparkTimer = 0;
        emitLyricEmbers(2);
      }
    }

    // 5. Active Hearth-Flare Surge Sparks & Billowing Ash Flakes (from "Avivar el fuego ✦")
    if (surgeParticles.length > 0) {
      for (let i = surgeParticles.length - 1; i >= 0; i--) {
        const sp = surgeParticles[i];
        sp.life += 0.0167;
        const p = sp.life / sp.maxLife;
        if (p >= 1 || sp.y < -40) {
          surgeParticles.splice(i, 1);
          continue;
        }
        const fadeOut = p > 0.65 ? Math.max(0, 1 - (p - 0.65) / 0.35) : 1;
        sp.swayPhase += 0.055;
        sp.x += sp.vx + Math.sin(sp.swayPhase) * 1.15;
        sp.y += sp.vy;
        sp.vy *= 0.992;

        if (sp.kind === "spark") {
          fireCtx.save();
          fireCtx.globalCompositeOperation = "lighter";
          fireCtx.globalAlpha = fadeOut * 0.95;
          const rad = sp.r * 3.4;
          fireCtx.drawImage(fireSprites.emberHot, sp.x - rad, sp.y - rad, rad * 2, rad * 2);
          fireCtx.strokeStyle = `rgba(255, 224, 152, ${(fadeOut * 0.75).toFixed(3)})`;
          fireCtx.lineWidth = Math.max(1.1, sp.r * 0.42);
          fireCtx.lineCap = "round";
          fireCtx.beginPath();
          fireCtx.moveTo(sp.x, sp.y);
          fireCtx.lineTo(sp.x - sp.vx * 3.2, sp.y - sp.vy * 3.2);
          fireCtx.stroke();
          fireCtx.restore();
        } else {
          sp.rot += sp.vRot;
          const fl = 0.4 + 0.6 * Math.abs(Math.cos(sp.swayPhase * 1.4));
          fireCtx.save();
          fireCtx.translate(sp.x, sp.y);
          fireCtx.rotate(sp.rot);
          fireCtx.scale(1, fl);
          fireCtx.fillStyle = sp.lit
            ? `rgba(255, 178, 108, ${(fadeOut * 0.78).toFixed(3)})`
            : `rgba(118, 96, 92, ${(fadeOut * 0.64).toFixed(3)})`;
          fireCtx.beginPath();
          fireCtx.ellipse(0, 0, sp.w, sp.h, 0, 0, Math.PI * 2);
          fireCtx.fill();
          fireCtx.restore();
        }
      }
    }
  }

  function startFireLoop() {
    if (!fireCtx || prefersReducedMotion) return;
    resizeFireCanvas();
    if (!fireRafId) fireRafId = requestAnimationFrame(renderFireFrame);
  }

  function stopFireLoop() {
    if (fireRafId) {
      cancelAnimationFrame(fireRafId);
      fireRafId = null;
    }
    if (fireCtx && fireCanvas) {
      fireCtx.clearRect(0, 0, fireCanvas.width, fireCanvas.height);
    }
  }

  window.addEventListener("resize", () => {
    if (isActive) resizeFireCanvas();
  });

  function resolveLyricIndex(sec) {
    if (!lyrics.length) return -1;
    let idx = 0;
    for (let i = 0; i < lyrics.length; i++) {
      if (sec >= (lyrics[i].time ?? 0)) idx = i;
      else break;
    }
    return idx;
  }

  function renderActiveLyric(idx, { animate = true } = {}) {
    if (!flActiveEl) return;
    if (idx < 0 || idx >= lyrics.length) {
      flActiveEl.textContent = "All of Me";
      if (flSubEl) flSubEl.textContent = "Presiona reproducir para escuchar…";
      return;
    }

    const curItem = lyrics[idx];

    // Build fire-forged word spans so each word ignites like molten embers!
    const words = String(curItem.text || "").trim().split(/\s+/).filter(Boolean);
    flActiveEl.innerHTML = "";
    const wordSpans = words.map((word) => {
      const span = document.createElement("span");
      span.className = "fl-word";
      span.textContent = word;
      flActiveEl.appendChild(span);
      return span;
    });

    if (flSubEl) {
      flSubEl.textContent = curItem.sub || "";
    }

    if (animate && !prefersReducedMotion) {
      gsap.killTweensOf(wordSpans);
      gsap.fromTo(
        wordSpans,
        { opacity: 0, y: 14, scale: 0.92, filter: "blur(6px) brightness(1.9)" },
        {
          opacity: 1,
          y: 0,
          scale: 1,
          filter: "blur(0px) brightness(1)",
          duration: 0.62,
          stagger: 0.048,
          ease: "power3.out",
          clearProps: "filter",
        }
      );
      if (flSubEl && curItem.sub) {
        gsap.killTweensOf(flSubEl);
        gsap.fromTo(
          flSubEl,
          { opacity: 0, y: 8 },
          { opacity: 1, y: 0, duration: 0.58, delay: 0.22, ease: "power2.out" }
        );
      }
      // Subtle ember pulse from the burning words right as the new verse ignites!
      emitLyricEmbers(22);
    }
  }

  function syncLyrics({ force = false, animate = true } = {}) {
    const nextIdx = resolveLyricIndex(currentTime);
    if (!force && nextIdx === activeLyricIdx) return;
    activeLyricIdx = nextIdx;
    renderActiveLyric(nextIdx, { animate });
  }

  function hydrate() {
    if (kickerEl) kickerEl.textContent = `✦  ${cfg.kicker || "Vagón de carbón · Una canción"}  ✦`;
    if (titleEl) titleEl.textContent = cfg.title || "Una canción para ti";
    if (subtitleEl) subtitleEl.textContent = cfg.subtitle || "";
    updateTimeUI();
    syncLyrics({ force: true, animate: false });
  }

  function updateTimeUI() {
    const pct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;
    if (scrubFill) scrubFill.style.width = `${pct.toFixed(2)}%`;
    if (timeCurEl) timeCurEl.textContent = formatTime(currentTime);
    if (timeDurEl) timeDurEl.textContent = formatTime(duration);
  }

  function tick(now) {
    if (!isPlaying || !isActive) return;
    const dt = Math.min((now - lastTick) / 1000, 0.1);
    lastTick = now;

    if (featureAudio) {
      currentTime = featureAudio.currentTime || 0;
    } else {
      currentTime += dt;
      if (currentTime >= duration) currentTime = 0;
    }
    updateTimeUI();
    syncLyrics({ animate: true });
    rafId = requestAnimationFrame(tick);
  }

  function setPlayingUI(playing) {
    sceneEl.classList.toggle("is-playing", playing);
    if (playIcon) playIcon.hidden = playing;
    if (pauseIcon) pauseIcon.hidden = !playing;
    playBtn.setAttribute("aria-label", playing ? "Pausar canción" : "Reproducir canción");
  }

  function startPlayback() {
    if (isPlaying) return;
    isPlaying = true;
    setPlayingUI(true);
    if (featureAudio) {
      pauseBackgroundForFeature();
      featureAudio.currentTime = currentTime;
      featureAudio.play().catch(() => {});
    }
    const r = playBtn.getBoundingClientRect();
    burstGoldSparkles(r.left + r.width / 2, r.top + r.height / 2, 22, "#ffae48");
    lastTick = performance.now();
    rafId = requestAnimationFrame(tick);
  }

  function pausePlayback({ resumeBg = true } = {}) {
    if (!isPlaying) return;
    isPlaying = false;
    setPlayingUI(false);
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    if (featureAudio) {
      featureAudio.pause();
      if (resumeBg) resumeBackgroundFromFeature();
    }
  }

  function seekTo(sec) {
    currentTime = Math.max(0, Math.min(duration, sec));
    if (featureAudio) featureAudio.currentTime = currentTime;
    updateTimeUI();
    syncLyrics({ force: true, animate: true });
  }

  function enter() {
    isActive = true;
    sceneEl.hidden = false;
    gsap.set(sceneEl, { opacity: 1, y: 0 });
    magicParticles?.setAmbientFocus(null, "#f59b42");
    startFireLoop();
    syncLyrics({ force: true, animate: false });

    if (!prefersReducedMotion) {
      gsap.fromTo(
        sceneEl.querySelector(".song-shell"),
        { opacity: 0, y: 20, scale: 0.96 },
        { opacity: 1, y: 0, scale: 1, duration: 0.72, ease: "power3.out" }
      );
    }

    showCoachGuide("song", { delay: 0.36 });
  }

  function hide() {
    hideCoachGuide();
    clearTimeout(flareClassTimer);
    sceneEl.classList.remove("is-flaring");
    pausePlayback({ resumeBg: true });
    stopFireLoop();
    surgeParticles.length = 0;
    fireSurge.val = 0;
    isActive = false;
    sceneEl.hidden = true;
  }

  function reset() {
    pausePlayback({ resumeBg: false });
    currentTime = 0;
    activeLyricIdx = -1;
    updateTimeUI();
    syncLyrics({ force: true, animate: false });
  }

  playBtn.addEventListener("click", () => {
    if (isPlaying) pausePlayback({ resumeBg: true });
    else startPlayback();
  });

  document.getElementById("song-fx-btn")?.addEventListener("click", () => {
    triggerHearthFlare();
    magicParticles?.celebrate?.("notes");
  });

  scrubBar?.addEventListener("click", (e) => {
    const r = scrubBar.getBoundingClientRect();
    const frac = Math.max(0, Math.min(1, (e.clientX - r.left) / Math.max(r.width, 1)));
    seekTo(frac * duration);
  });

  returnBtn?.addEventListener("click", () => {
    pausePlayback({ resumeBg: true });
    if (prefersReducedMotion) {
      hide();
      onReturnToHub?.();
      return;
    }
    const portalVeil = document.getElementById("portal-transition-veil");
    if (portalVeil) {
      portalVeil.classList.remove("is-gold-mist");
      portalVeil.classList.add("is-fire");
      portalVeil.hidden = false;
      gsap.killTweensOf(portalVeil);
      gsap.fromTo(portalVeil, { opacity: 0 }, { opacity: 1, duration: 0.42, ease: "power2.in" });
    }
    const songShell = sceneEl.querySelector(".song-shell");
    if (songShell) {
      gsap.to(songShell, { opacity: 0, scale: 0.96, y: -8, duration: 0.38, ease: "power2.in" });
    }
    gsap.to(sceneEl, {
      opacity: 0,
      duration: 0.42,
      ease: "power2.in",
      onComplete: () => {
        hide();
        gsap.set(sceneEl, { opacity: 1 });
        if (songShell) gsap.set(songShell, { opacity: 1, scale: 1, y: 0 });
        onReturnToHub?.();
      },
    });
  });

  hydrate();

  return { enter, hide, reset };
}
