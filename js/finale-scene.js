import { gsap } from "gsap";
import { CONTENT } from "./content.js";
import { burstGoldSparkles, launchCelebrationFirework } from "./sky.js";

/**
 * Grand Finale 2027 Scene (#scene-finale)
 * One-by-one smoke-forged minimalist phrases emerging straight from the 3D locomotive's
 * accelerating chimney steam high in the starry sky, culminating in
 * "Feliz 2027, te quiero, Anahí" followed by the 3D frontal orbit headlamp rush!
 */

const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const SMOKE_PALETTE = ["#ffe49e", "#f7d4dc", "#ffd588", "#d6e8ff", "#fce3a6"];

export function initFinaleScene({ train3D, magicParticles, onReturnToHub, onReplay } = {}) {
  const sceneEl = document.getElementById("scene-finale");
  const expressStage = document.getElementById("express-stage");
  const kickerEl = document.getElementById("finale-kicker");
  const titleEl = document.getElementById("finale-title");
  const subtitleEl = document.getElementById("finale-subtitle");
  const poeticStage = document.getElementById("finale-cards-stage");
  const celebrateBtn = document.getElementById("finale-celebrate-btn");
  const replayBtn = document.getElementById("finale-replay-cards-btn");
  const hubBtn = document.getElementById("finale-hub-btn");
  const restartBtn = document.getElementById("finale-restart-btn");
  const headerEl = sceneEl?.querySelector(".finale-header");
  const controlsEl = sceneEl?.querySelector(".finale-controls");

  if (!sceneEl || !poeticStage) return null;

  let isActive = false;
  let isRushingOut = false;
  let sequenceTl = null;
  let skySparkleInterval = null;

  function clearSequence() {
    sequenceTl?.kill();
    sequenceTl = null;
    if (skySparkleInterval) {
      clearInterval(skySparkleInterval);
      skySparkleInterval = null;
    }
  }

  function hydrateCopy() {
    const f = CONTENT.finale || {};
    if (kickerEl) kickerEl.textContent = `✦  ${f.sceneKicker || "2026 ✦ 2027"}  ✦`;
    if (titleEl) titleEl.textContent = f.sceneTitle || "Y empezamos nuestro 2027";
    if (subtitleEl) {
      const sub = (f.sceneSubtitle || "").trim();
      subtitleEl.textContent = sub;
      subtitleEl.hidden = !sub;
    }
  }

  function buildSlideNodes() {
    const f = CONTENT.finale || {};
    const lines = f.lines || [
      "Gracias por este año tan hermoso.",
      "Gracias por cada momento a tu lado y por compartirme tanto de ti.",
      "Por cada sonrisa, cada abrazo y cada recuerdo que hoy guardo en mi corazón.",
      "Contigo descubrí lo bonito que es querer de verdad.",
      "Simplemente, gracias por hacer de este el mejor año de mi vida.",
      "No sé todo lo que nos trae este año, pero sí sé que quiero vivirlo contigo.",
      "Gracias por elegirme y por ser mi novia.",
    ];

    const slides = lines.map((txt) => ({
      kind: "line",
      hold: 2.75,
      html: `
        <div class="finale-star-rule" aria-hidden="true"><span></span><i>✦</i><span></span></div>
        <p class="finale-line">${txt}</p>
      `,
    }));

    // Dedicated luminous "¡Feliz 2027!" slide with fireworks!
    slides.push({
      kind: "newyear",
      hold: 3.1,
      html: `
        <div class="finale-star-rule" aria-hidden="true"><span></span><i>✦</i><span></span></div>
        <p class="finale-newyear-hero">${f.newYearLine || "¡Feliz 2027!"}</p>
      `,
    });

    // Dedicated "Te quiero, Anahí" climax slide with golden calligraphy & confetti!
    slides.push({
      kind: "love",
      hold: 3.5,
      html: `
        <div class="finale-star-rule" aria-hidden="true"><span></span><i>✦</i><span></span></div>
        <p class="finale-climax">
          <span class="finale-climax-prefix">${f.lovePrefix || "Te quiero,"}</span>
          <span class="finale-climax-name">${f.loveName || "Anahí"}</span>
        </p>
      `,
    });

    // Dedicated final signature slide "Con todo mi cariño y amor, Oliver" right before the 3D train rush!
    slides.push({
      kind: "signoff",
      hold: 2.9,
      html: `
        <div class="finale-star-rule" aria-hidden="true"><span></span><i>✦</i><span></span></div>
        <div class="finale-signoff-slide">
          <span class="finale-signoff-prefix">${f.signoffPrefix || "Con todo mi cariño y amor,"}</span>
          <span class="finale-signoff-name">${f.signoffName || "Oliver"}</span>
        </div>
      `,
    });

    return slides;
  }

  function playSmokePhraseSequence() {
    clearSequence();
    const slides = buildSlideNodes();

    const mountSlide = (slideData) => {
      poeticStage.innerHTML = "";
      const wrap = document.createElement("div");
      wrap.className = "finale-slide";
      wrap.innerHTML = slideData.html;
      if (slideData.kind === "love" || slideData.kind === "newyear") {
        wrap.addEventListener("click", triggerCelebrationBurst);
      }
      poeticStage.appendChild(wrap);
      return wrap;
    };

    if (prefersReducedMotion) {
      mountSlide(slides[slides.length - 1]);
      return;
    }

    const tl = gsap.timeline();
    sequenceTl = tl;

    slides.forEach((slideData, idx) => {
      const col = SMOKE_PALETTE[idx % SMOKE_PALETTE.length];
      const holdDur = slideData.hold || 2.8;
      const isGrand = slideData.kind === "newyear" || slideData.kind === "love";

      tl.add(() => {
        if (!isActive) return;

        // 1. Locomotive pulses speed & releases a luminous puff of golden steam from its chimney!
        train3D?.setThemeColors?.({ smoke: col, ember: "#fff7d6", rim: col });
        train3D?.pulseTravel?.(1);
        train3D?.emitCardBirthPlume?.();

        const slideEl = mountSlide(slideData);
        const stageRect = poeticStage.getBoundingClientRect();
        const chimney = train3D?.getChimneyScreenPos?.() || {
          x: window.innerWidth * 0.68,
          y: window.innerHeight * 0.72,
        };

        // 2. Stardust sweeps upward from the 3D chimney tip to sculpt the phrase in the sky!
        burstGoldSparkles(chimney.x, chimney.y, isGrand ? 30 : 18, col);
        magicParticles?.forgeCardOutline?.(stageRect, { originPos: chimney, colorHex: col });

        const targetCx = stageRect.left + stageRect.width * 0.5;
        const targetCy = stageRect.top + stageRect.height * 0.5;
        const offsetX = Math.max(-180, Math.min(180, (chimney.x - targetCx) * 0.28));
        const offsetY = Math.max(40, Math.min(130, (chimney.y - targetCy) * 0.26));

        // 3. Phrase materializes smoothly out of the rising chimney vapor!
        gsap.fromTo(
          slideEl,
          {
            opacity: 0,
            x: offsetX,
            y: offsetY,
            scale: 0.78,
            filter: "blur(10px)",
          },
          {
            opacity: 1,
            x: 0,
            y: 0,
            scale: 1,
            filter: "blur(0px)",
            duration: 1.1,
            ease: "power3.out",
            clearProps: "filter",
          }
        );

        if (slideData.kind === "newyear") {
          burstGoldSparkles(targetCx, targetCy, 32, "#ffe6a0");
          launchCelebrationFirework(window.innerWidth * 0.22, window.innerHeight * 0.22, { phrase: false, grand: true });
          launchCelebrationFirework(window.innerWidth * 0.78, window.innerHeight * 0.2, { phrase: false, grand: true });
        } else if (slideData.kind === "love") {
          burstGoldSparkles(targetCx, targetCy, 36, "#ffd8e4");
          magicParticles?.celebrate?.("confetti");
          launchCelebrationFirework(window.innerWidth * 0.5, window.innerHeight * 0.16, { phrase: false, grand: true });
        } else if (slideData.kind === "signoff") {
          magicParticles?.celebrate?.("stars");
        }
      });

      // Hold gently so Anahí reads each phrase cleanly in the starry sky
      tl.to({}, { duration: 1.1 + holdDur });

      // 4. Dissolve gently upward into vapor & stardust before the next phrase forms!
      tl.add(() => {
        if (!isActive) return;
        const curEl = poeticStage.querySelector(".finale-slide");
        if (!curEl) return;
        gsap.to(curEl, {
          opacity: 0,
          y: -26,
          scale: 1.03,
          filter: "blur(9px)",
          duration: 0.82,
          ease: "power2.in",
        });
      });

      tl.to({}, { duration: 0.88 });
    });

    // 5. After the final "Feliz 2027, te quiero, Anahí" dissolves into starlight ->
    //    3D camera orbits around in front of the locomotive, speeds up into blinding golden light & resets!
    tl.add(() => {
      if (isActive && !isRushingOut) {
        triggerFinaleTrainRushToStart();
      }
    });

    skySparkleInterval = setInterval(() => {
      if (!isActive || document.hidden || isRushingOut) return;
      const sx = window.innerWidth * (0.16 + Math.random() * 0.68);
      const sy = window.innerHeight * (0.14 + Math.random() * 0.24);
      const col = SMOKE_PALETTE[Math.floor(Math.random() * SMOKE_PALETTE.length)];
      burstGoldSparkles(sx, sy, 18, col);
    }, 2800);
  }

  function triggerCelebrationBurst() {
    train3D?.pulseTravel?.(1);
    train3D?.emitCardBirthPlume?.();
    magicParticles?.celebrate?.("confetti");
    magicParticles?.celebrate?.("stars");
    const shots = [
      [0.22, 0.22, "#ffe69c", true],
      [0.5, 0.16, "#f7c6d4", true],
      [0.78, 0.22, "#fff2c6", true],
    ];
    shots.forEach(([rx, ry, col, grand], i) => {
      setTimeout(() => {
        if (isActive) {
          launchCelebrationFirework(window.innerWidth * rx, window.innerHeight * ry, { phrase: false, grand });
          burstGoldSparkles(window.innerWidth * rx, window.innerHeight * ry, 28, col);
        }
      }, i * 210);
    });
  }

  function triggerFinaleTrainRushToStart() {
    if (!isActive || isRushingOut) return;
    isRushingOut = true;
    clearSequence();

    if (prefersReducedMotion || !train3D?.playFinaleFrontOrbitRush) {
      hide();
      onReplay?.();
      return;
    }

    const uiEls = [headerEl, controlsEl, poeticStage].filter(Boolean);
    gsap.killTweensOf(uiEls);
    gsap.to(uiEls, {
      opacity: 0,
      y: -14,
      duration: 0.62,
      ease: "power2.in",
    });

    train3D.playFinaleFrontOrbitRush({
      onWhiteout: () => {
        hide();
        onReplay?.();
      },
      onComplete: () => {
        isRushingOut = false;
      },
    });
  }

  function enter() {
    if (isActive) return;
    isActive = true;
    isRushingOut = false;
    hydrateCopy();
    poeticStage.innerHTML = "";
    gsap.set([headerEl, controlsEl, poeticStage].filter(Boolean), { opacity: 1, y: 0 });

    sceneEl.hidden = false;
    gsap.set(sceneEl, { opacity: 1, y: 0 });

    if (expressStage) {
      expressStage.hidden = false;
      gsap.set(expressStage, { opacity: 1 });
    }

    train3D?.setWishesMode?.(false);
    train3D?.setWishTrainAllLit?.(true);
    train3D?.setThemeColors?.({ smoke: "#ffe49e", ember: "#fff6cc", rim: "#f6d88c" });
    train3D?.enter?.({ initialMode: "stage", skipRoll: true });
    train3D?.setCameraMode?.("stage", { duration: 1.0 });

    magicParticles?.setAmbientFocus?.(null, "#ffe49e");

    if (!prefersReducedMotion) {
      if (headerEl) {
        gsap.fromTo(headerEl, { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration: 0.78, ease: "power3.out" });
      }
      if (controlsEl) {
        gsap.fromTo(controlsEl, { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.72, delay: 0.25, ease: "power3.out" });
      }
    }

    setTimeout(() => {
      if (isActive && !isRushingOut) playSmokePhraseSequence();
    }, 520);
  }

  function hide() {
    isActive = false;
    isRushingOut = false;
    clearSequence();
    gsap.killTweensOf([headerEl, controlsEl, poeticStage].filter(Boolean));
    poeticStage.innerHTML = "";
    sceneEl.hidden = true;
  }

  function exitSmoothly(afterFn) {
    if (!isActive) return;
    clearSequence();
    if (prefersReducedMotion) {
      hide();
      afterFn?.();
      return;
    }
    const uiEls = [headerEl, controlsEl, poeticStage].filter(Boolean);
    gsap.killTweensOf(uiEls);
    gsap.to(uiEls, {
      opacity: 0,
      y: -12,
      duration: 0.36,
      ease: "power2.in",
      onComplete: () => {
        hide();
        afterFn?.();
      },
    });
  }

  celebrateBtn?.addEventListener("click", triggerCelebrationBurst);
  replayBtn?.addEventListener("click", () => {
    if (isRushingOut) return;
    playSmokePhraseSequence();
  });
  hubBtn?.addEventListener("click", () => {
    exitSmoothly(() => onReturnToHub?.({ showCoaches: true }));
  });
  restartBtn?.addEventListener("click", () => {
    triggerFinaleTrainRushToStart();
  });

  return { enter, hide };
}
