import { gsap } from "gsap";
import { CONTENT } from "./content.js";
import { burstGoldSparkles } from "./sky.js";
import { showCoachGuide, hideCoachGuide, isCoachGuideOpen } from "./coach-guide.js";

/**
 * Express Hub Scene (#scene-hub)
 * Interactive 5-Coach 3D Midnight Express chapter selector:
 *   0 — Vagón 1: Recuerdos de nuestro 2026 (12 meses)
 *   1 — Vagón 2: Lo que cumplimos en 2026 (abanico 3D)
 *   2 — Vagón 3: Nuevas promesas 2027 (12 ventanas reales 3D)
 *   3 — Vagón 4: Una canción para ti
 *   4 — Vagón 5: Una carta para este año
 * Free exploration — enter any coach in any order; returning from a chapter
 * seals it with a gold ✓ and gently advances focus to the next coach.
 */

const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const COACH_ICONS = {
  memories: `<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 6.2C4 5.2 4.8 4.5 5.8 4.6C8.1 4.9 10.3 5.7 12 7.1C13.7 5.7 15.9 4.9 18.2 4.6C19.2 4.5 20 5.2 20 6.2V17.2C20 18.1 19.3 18.8 18.4 18.8C16.1 18.9 13.9 19.6 12 20.8C10.1 19.6 7.9 18.9 5.6 18.8C4.7 18.8 4 18.1 4 17.2V6.2Z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M12 7.1V20.5" stroke="currentColor" stroke-width="1.35"/><path d="M8 9.8H9.6M14.4 9.8H16" stroke="currentColor" stroke-width="1.25" stroke-linecap="round"/></svg>`,
  fulfilled: `<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><rect x="7.6" y="4" width="8.8" height="13.8" rx="1.8" stroke="currentColor" stroke-width="1.5"/><path d="M5.6 6.8L3.9 7.6C3.2 8 2.9 8.8 3.3 9.6L6.6 17.4" stroke="currentColor" stroke-width="1.35" stroke-linecap="round"/><path d="M18.4 6.8L20.1 7.6C20.8 8 21.1 8.8 20.7 9.6L17.4 17.4" stroke="currentColor" stroke-width="1.35" stroke-linecap="round"/><path d="M12 8.2L12.9 10.2L14.9 11.1L12.9 12L12 14L11.1 12L9.1 11.1L11.1 10.2L12 8.2Z" fill="currentColor"/></svg>`,
  promises: `<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 3L14.1 9.2L20.3 11.3L14.1 13.4L12 19.6L9.9 13.4L3.7 11.3L9.9 9.2L12 3Z" stroke="currentColor" stroke-width="1.45" stroke-linejoin="round"/><path d="M18.2 4.2L18.8 5.6L20.2 6.2L18.8 6.8L18.2 8.2L17.6 6.8L16.2 6.2L17.6 5.6L18.2 4.2Z" fill="currentColor"/><circle cx="6" cy="17.6" r="1.15" fill="currentColor"/></svg>`,
  song: `<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="8.2" stroke="currentColor" stroke-width="1.5"/><circle cx="12" cy="12" r="2.7" stroke="currentColor" stroke-width="1.4"/><circle cx="12" cy="12" r="0.85" fill="currentColor"/><path d="M12 6.6A5.4 5.4 0 0 1 17.4 12" stroke="currentColor" stroke-width="1.25" stroke-linecap="round" opacity="0.85"/><path d="M12 17.4A5.4 5.4 0 0 1 6.6 12" stroke="currentColor" stroke-width="1.25" stroke-linecap="round" opacity="0.55"/></svg>`,
  letter: `<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><rect x="3.4" y="5.6" width="17.2" height="12.8" rx="2" stroke="currentColor" stroke-width="1.5"/><path d="M4.2 6.6L12 12.8L19.8 6.6" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/><circle cx="12" cy="12.6" r="2" fill="currentColor"/></svg>`,
};

export const HUB_COACHES = [
  { id: "memories", num: "1", place: "Vagón I", title: "Recuerdos de 2026", subtitle: "Un año a tu lado", color: "#f6d88c" },
  { id: "fulfilled", num: "2", place: "Vagón II", title: "Deseos de 2026", subtitle: "Logrados y faltantes", color: "#f28da2" },
  { id: "promises", num: "3", place: "Vagón III", title: "Promesas para 2027", subtitle: "12 nuevos deseos", color: "#ffe49e" },
  { id: "song", num: "4", place: "Carbón", title: "Una canción", subtitle: "Me acuerdo de ti", color: "#9cc8ff" },
  { id: "letter", num: "5", place: "Cabina", title: "Tu carta", subtitle: "La primera de 2027", color: "#f8dfb0" },
];

export function initHubScene({ train3D, magicParticles, onSelectCoach, onLaunchFinale } = {}) {
  const sceneEl = document.getElementById("scene-hub");
  const pinsLayer = document.getElementById("hub-pins-layer");
  const expressStage = document.getElementById("express-stage");
  const headerEl = sceneEl?.querySelector(".hub-header");
  const kickerEl = document.getElementById("hub-kicker");
  const titleEl = document.getElementById("hub-title");
  const subtitleEl = document.getElementById("hub-subtitle");
  const dockEl = document.getElementById("hub-normal-dock") || sceneEl?.querySelector(".hub-bottom-dock");
  const finaleDockEl = document.getElementById("hub-finale-dock");
  const finaleBtn = document.getElementById("hub-finale-btn");
  const finaleBtnLabel = document.getElementById("hub-finale-btn-label");
  const reopenCoachesBtn = document.getElementById("hub-reopen-coaches-btn");
  const backToFinaleBtn = document.getElementById("hub-back-to-finale-btn");
  const prevBtn = document.getElementById("hub-prev-btn");
  const nextBtn = document.getElementById("hub-next-btn");
  const enterBtn = document.getElementById("hub-enter-btn");
  const enterLabel = document.getElementById("hub-enter-label");
  const overviewToggle = document.getElementById("hub-overview-btn");
  const hubFxBtn = document.getElementById("hub-fx-btn");
  const pillsContainer = document.getElementById("hub-coach-pills");
  const progressText = document.getElementById("hub-progress-text");
  const progressPips = Array.from(document.querySelectorAll("#hub-progress-pips .hp-pip"));
  const yearEmblemEl = document.getElementById("hub-year-emblem");

  if (!sceneEl || !pinsLayer || !enterBtn) return null;

  let isActive = false;
  let isTransitioning = false;
  let focusedIdx = 0;
  let isOverview = window.innerWidth >= 920;
  let visited = new Set();
  let browsingCoachesInFinale = false;
  let pinButtons = [];
  let pillButtons = [];
  let trackRaf = null;

  function isFinaleMode() {
    return visited.size >= HUB_COACHES.length && !browsingCoachesInFinale;
  }

  function stopTracking() {
    if (trackRaf) {
      cancelAnimationFrame(trackRaf);
      trackRaf = null;
    }
    pinsLayer.hidden = true;
  }

  function syncPins() {
    if (!isActive) {
      stopTracking();
      return;
    }
    const rects = train3D?.getHubCoachScreenRects?.() || [];
    const vw = window.innerWidth;
    for (let i = 0; i < pinButtons.length; i++) {
      const btn = pinButtons[i];
      const r = rects[i];
      if (!btn || !r) continue;
      const offScreen = r.x < -70 || r.x > vw + 70;
      // Stagger coal tender (#3) slightly higher vs conductor cab (#4) so adjacent plaques breathe cleanly
      const extraLift = isOverview ? (i === 3 ? 46 : i === 4 ? 18 : 24) : 28;
      btn.style.left = `${r.x.toFixed(1)}px`;
      btn.style.top = `${Math.max(134, r.roofY - extraLift).toFixed(1)}px`;
      btn.style.opacity = offScreen ? "0" : "1";
      btn.style.pointerEvents = offScreen ? "none" : "auto";
    }
    trackRaf = requestAnimationFrame(syncPins);
  }

  function startTracking() {
    stopTracking();
    pinsLayer.hidden = false;
    trackRaf = requestAnimationFrame(syncPins);
  }

  function updateUI() {
    const finaleActive = isFinaleMode();
    const allVisited = visited.size >= HUB_COACHES.length;
    const finaleCopy = CONTENT.finale || {};
    const coach = HUB_COACHES[focusedIdx];

    if (kickerEl) {
      if (finaleActive) {
        kickerEl.hidden = false;
        kickerEl.textContent = `✦  ${finaleCopy.hubKicker || "Todos los vagones recorridos"}  ✦`;
      } else {
        kickerEl.hidden = true;
        kickerEl.textContent = "";
      }
    }
    if (titleEl) {
      titleEl.textContent = finaleActive
        ? finaleCopy.hubTitle || "Bienvenidos a nuestro 2027"
        : "Anahí & Oliver";
    }
    if (yearEmblemEl) {
      yearEmblemEl.hidden = finaleActive;
    }
    if (subtitleEl) {
      subtitleEl.textContent = finaleActive
        ? finaleCopy.hubSubtitle ||
          "Cada vagón guardó un pedazo de nuestra historia. Ahora empieza el mejor capítulo."
        : "Elige un vagón para empezar";
    }
    if (finaleBtnLabel && finaleCopy.hubCta) {
      finaleBtnLabel.textContent = finaleCopy.hubCta;
    }

    if (dockEl) dockEl.hidden = finaleActive;
    if (finaleDockEl) finaleDockEl.hidden = !finaleActive;
    if (backToFinaleBtn) backToFinaleBtn.hidden = !(allVisited && !finaleActive);

    if (enterLabel && coach) {
      enterLabel.textContent = `Entrar · ${coach.title}`;
    }
    if (overviewToggle) {
      overviewToggle.textContent = isOverview ? "Acercar vagón" : "Ver todo el tren";
    }
    if (progressText) {
      progressText.innerHTML = `<strong>${visited.size}</strong><span class="hp-slash"> / ${HUB_COACHES.length}</span> vagones`;
    }
    progressPips.forEach((pip, i) => {
      pip.classList.toggle("is-lit", i < visited.size);
    });
    pinButtons.forEach((btn, i) => {
      btn.classList.toggle("is-focused", i === focusedIdx);
      btn.classList.toggle("is-visited", visited.has(i));
    });
    pillButtons.forEach((btn, i) => {
      btn.classList.toggle("is-active", i === focusedIdx);
      btn.classList.toggle("is-visited", visited.has(i));
    });
  }

  function launchFinale() {
    if (!isActive || isTransitioning) return;
    isTransitioning = true;
    stopTracking();

    const btnRect = finaleBtn?.getBoundingClientRect();
    if (btnRect) {
      burstGoldSparkles(btnRect.left + btnRect.width / 2, btnRect.top + btnRect.height / 2, 42, "#ffe69c");
    }
    train3D?.setThemeColors?.({ smoke: "#ffe49e", ember: "#fff6cc", rim: "#f6d88c" });
    train3D?.pulseTravel?.(1);
    train3D?.emitCardBirthPlume?.();

    if (prefersReducedMotion) {
      hide();
      isTransitioning = false;
      onLaunchFinale?.();
      return;
    }

    gsap.to(sceneEl, {
      opacity: 0,
      y: -14,
      duration: 0.48,
      ease: "power2.in",
      onComplete: () => {
        hide();
        gsap.set(sceneEl, { opacity: 1, y: 0 });
        isTransitioning = false;
        onLaunchFinale?.();
      },
    });
  }

  function focusCoach(idx, { pulse = true, overview = isOverview } = {}) {
    focusedIdx = (idx + HUB_COACHES.length) % HUB_COACHES.length;
    isOverview = overview && window.innerWidth >= 920;
    const coach = HUB_COACHES[focusedIdx];
    updateUI();
    train3D?.setHubCoach?.(focusedIdx, { overview: isOverview, duration: 0.92 });
    if (pulse && coach) {
      train3D?.setThemeColors?.({ smoke: coach.color, ember: "#ffe8a3", rim: coach.color });
      train3D?.pulseTravel?.(1);
    }
  }

  function launchCoach(idx) {
    if (!isActive || isTransitioning || isCoachGuideOpen()) return;
    isTransitioning = true;
    focusedIdx = idx;
    const coach = HUB_COACHES[idx];
    updateUI();

    const pin = pinButtons[idx];
    if (pin) {
      const r = pin.getBoundingClientRect();
      burstGoldSparkles(r.left + r.width / 2, r.top + r.height / 2, 28, coach.color);
    }

    stopTracking();
    train3D?.setThemeColors?.({ smoke: coach.color, ember: "#ffe8a3", rim: coach.color });

    if (prefersReducedMotion) {
      hide();
      isTransitioning = false;
      onSelectCoach?.(coach.id, idx);
      return;
    }

    // Hybrid cinema behavior:
    // - Vagón 1 (Recuerdos) zooms into Coach 1's golden window, then enters the 12-station stage!
    // - Vagón 2 (Lo cumplido) zooms into Coach 2 -> enters the warm 3D Library Coach interior!
    // - Carbón (Una canción) zooms deep into the firebox -> luxury fire & vinyl world!
    // - Conductor (Carta 2027) zooms into the cab window -> real 3D front-view locomotive cab!
    const isFirePortal = coach.id === "song";
    const isCabinPortal = coach.id === "letter";
    const isLibraryPortal = coach.id === "fulfilled";
    const isCoachBoarding = coach.id === "memories";
    const portalVeil = document.getElementById("portal-transition-veil");

    if ((isFirePortal || isCabinPortal || isLibraryPortal || isCoachBoarding) && train3D?.zoomIntoSection && portalVeil) {
      gsap.to(sceneEl, { opacity: 0, y: -12, duration: 0.3, ease: "power2.in" });

      portalVeil.classList.remove("is-fire", "is-gold-mist");
      if (isFirePortal) portalVeil.classList.add("is-fire");
      else if (isCoachBoarding) portalVeil.classList.add("is-gold-mist");

      portalVeil.hidden = false;
      gsap.killTweensOf(portalVeil);
      gsap.fromTo(
        portalVeil,
        { opacity: 0 },
        { opacity: 1, duration: 0.56, delay: 0.46, ease: "power2.in" }
      );

      if (isFirePortal) {
        train3D?.setThemeColors?.({ smoke: "#f59b42", ember: "#ff6b35", rim: "#ff8c42" });
        setTimeout(() => {
          burstGoldSparkles(window.innerWidth * 0.5, window.innerHeight * 0.52, 42, "#ff9e42");
          burstGoldSparkles(window.innerWidth * 0.5, window.innerHeight * 0.54, 28, "#ff5c38");
        }, 540);
      }

      train3D.zoomIntoSection(idx, () => {
        hide();
        gsap.set(sceneEl, { opacity: 1, y: 0 });
        if (expressStage) {
          expressStage.hidden = true;
          gsap.set(expressStage, { opacity: 0 });
        }
        train3D.hide();
        isTransitioning = false;
        onSelectCoach?.(coach.id, idx);
        // Wait 2 painted frames so the new WebGL interior draws its first clean frame behind the veil (ZERO flash/cut!)
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            gsap.to(portalVeil, {
              opacity: 0,
              duration: 0.72,
              delay: 0.08,
              ease: "power2.out",
              onComplete: () => {
                portalVeil.hidden = true;
                portalVeil.classList.remove("is-fire", "is-gold-mist");
              },
            });
          });
        });
      });
      return;
    }

    // Chapter 3 (Promesas 2027) glides seamlessly straight into the 12-window exterior view — ZERO black blink!
    train3D?.setCameraMode?.("wishes", { duration: 1.05 });
    train3D?.pulseTravel?.(1);

    gsap.to(sceneEl, {
      opacity: 0,
      y: -12,
      duration: 0.42,
      delay: 0.12,
      ease: "power2.in",
      onComplete: () => {
        hide();
        gsap.set(sceneEl, { opacity: 1, y: 0 });
        isTransitioning = false;
        onSelectCoach?.(coach.id, idx);
      },
    });
  }

  function buildControls() {
    pinsLayer.innerHTML = "";
    pinButtons = HUB_COACHES.map((c, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "hub-coach-pin";
      btn.style.setProperty("--pin-accent", c.color);
      btn.style.setProperty("--pin-delay", `${(idx * 0.72).toFixed(2)}s`);
      btn.setAttribute("aria-label", `Vagón ${c.num}: ${c.title}`);
      btn.innerHTML = `
        <span class="hub-pin-frame" aria-hidden="true"></span>
        <span class="hub-pin-sheen" aria-hidden="true"></span>
        <span class="hub-pin-emblem" aria-hidden="true">
          ${COACH_ICONS[c.id] || ""}
        </span>
        <span class="hub-pin-meta">
          <strong class="hub-pin-title">${c.title}</strong>
          <span class="hub-pin-sub">${c.subtitle}</span>
        </span>
        <span class="hub-pin-seal" aria-hidden="true" title="Visitado">✓</span>
        <span class="hub-pin-pointer" aria-hidden="true"></span>
        <span class="hub-pin-stem" aria-hidden="true"><i class="hub-pin-jewel"></i></span>
      `;
      btn.addEventListener("mouseenter", () => {
        if (!isActive || isTransitioning) return;
        focusedIdx = idx;
        updateUI();
        train3D?.setHubCoach?.(idx, { overview: isOverview, duration: 0.72 });
      });
      btn.addEventListener("click", () => launchCoach(idx));
      pinsLayer.appendChild(btn);
      return btn;
    });

    if (pillsContainer) {
      pillsContainer.innerHTML = "";
      pillButtons = HUB_COACHES.map((c, idx) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "hub-pill-btn";
        btn.setAttribute("aria-label", `Vagón ${c.num}: ${c.title}`);
        btn.innerHTML = `<span class="hub-pill-num">${c.num}</span><span class="hub-pill-label">${c.title}</span><span class="hub-pill-check" aria-hidden="true">✓</span>`;
        btn.addEventListener("click", () => {
          if (idx === focusedIdx) launchCoach(idx);
          else focusCoach(idx, { pulse: true, overview: false });
        });
        pillsContainer.appendChild(btn);
        return btn;
      });
    }
  }

  function enter({ fromIndex = -1, markVisited = false, arrival = false, showCoaches = false } = {}) {
    if (isActive && arrival) return;
    isActive = true;
    isTransitioning = false;
    if (markVisited && fromIndex >= 0) {
      visited.add(fromIndex);
      // Suggest the next unvisited coach (wrapping gently from 1..5)
      let nextIdx = (fromIndex + 1) % HUB_COACHES.length;
      for (let step = 1; step <= HUB_COACHES.length; step++) {
        const candidate = (fromIndex + step) % HUB_COACHES.length;
        if (!visited.has(candidate)) {
          nextIdx = candidate;
          break;
        }
      }
      focusedIdx = nextIdx;
    }

    if (showCoaches) {
      browsingCoachesInFinale = true;
    } else if (visited.size >= HUB_COACHES.length) {
      browsingCoachesInFinale = false;
    }

    const finaleActive = isFinaleMode();
    isOverview = finaleActive ? true : window.innerWidth >= 920;
    sceneEl.hidden = false;
    gsap.set(sceneEl, { opacity: 1, y: 0 });
    magicParticles?.setAmbientFocus(null, finaleActive ? "#ffe49e" : "#ecc875");

    const isReverseZoom =
      !arrival &&
      !prefersReducedMotion &&
      (fromIndex === 0 || fromIndex === 1 || fromIndex === 3 || fromIndex === 4);
    const portalVeil = document.getElementById("portal-transition-veil");

    if (expressStage) {
      expressStage.hidden = false;
      gsap.killTweensOf(expressStage);
      if (isReverseZoom) {
        gsap.set(expressStage, { opacity: 1 });
      } else {
        gsap.to(expressStage, { opacity: 1, duration: arrival ? 1.35 : 0.75, ease: "power2.out" });
      }
    }

    train3D?.setWishesMode?.(false);
    const coach = HUB_COACHES[focusedIdx];
    train3D?.setThemeColors?.({
      smoke: finaleActive ? "#ffe49e" : arrival ? "#f4e3ba" : coach?.color || "#f4e3ba",
      ember: "#ffe8a3",
      rim: finaleActive ? "#ffe69e" : coach?.color || "#ecc875",
    });

    updateUI();

    if (arrival) {
      train3D?.enter?.({ initialMode: "hub", forceRoll: true });
      train3D?.setHubCoach?.(focusedIdx, { overview: isOverview, duration: 0 });
      // Show the Orient-Express Luxury Welcome Invitation once on first arrival before exploring the 5 coaches!
      showCoachGuide("hub", { delay: 1.05 });
    } else if (isReverseZoom && train3D?.zoomOutFromSection) {
      // Smoothly dolly camera OUT from inside the section we just left back to the full snowy Express!
      train3D.zoomOutFromSection(fromIndex, {
        nextIndex: focusedIdx,
        overview: isOverview,
        duration: 1.22,
      });
      if (portalVeil) {
        portalVeil.classList.remove("is-fire", "is-gold-mist");
        if (fromIndex === 3) portalVeil.classList.add("is-fire");
        else if (fromIndex === 0) portalVeil.classList.add("is-gold-mist");
        portalVeil.hidden = false;
        gsap.killTweensOf(portalVeil);
        gsap.set(portalVeil, { opacity: 1 });
        // Hold veil for 2 painted frames so the 3D Express paints its first zoom-out frame before dissolving!
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            gsap.to(portalVeil, {
              opacity: 0,
              duration: 0.82,
              delay: 0.06,
              ease: "power2.out",
              onComplete: () => {
                portalVeil.hidden = true;
                portalVeil.classList.remove("is-fire", "is-gold-mist");
              },
            });
          });
        });
      }
      if (finaleActive) {
        setTimeout(() => {
          if (isActive) {
            train3D?.emitCardBirthPlume?.();
            burstGoldSparkles(window.innerWidth * 0.5, window.innerHeight * 0.36, 36, "#ffe49e");
          }
        }, 950);
      } else if (markVisited) {
        setTimeout(() => {
          if (isActive) {
            const pin = pinButtons[focusedIdx];
            if (pin) {
              const r = pin.getBoundingClientRect();
              burstGoldSparkles(r.left + r.width / 2, r.top + r.height / 2, 22, coach?.color || "#ffe49e");
            }
          }
        }, 1050);
      }
    } else {
      train3D?.enter?.({ initialMode: "hub", skipRoll: true });
      train3D?.setHubCoach?.(focusedIdx, { overview: isOverview, duration: 0.95 });
      if (finaleActive) {
        setTimeout(() => {
          if (isActive) {
            train3D?.emitCardBirthPlume?.();
            burstGoldSparkles(window.innerWidth * 0.5, window.innerHeight * 0.36, 36, "#ffe49e");
          }
        }, 560);
      } else if (markVisited) {
        setTimeout(() => {
          if (isActive) {
            train3D?.pulseTravel?.(1);
            const pin = pinButtons[focusedIdx];
            if (pin) {
              const r = pin.getBoundingClientRect();
              burstGoldSparkles(r.left + r.width / 2, r.top + r.height / 2, 22, coach?.color || "#ffe49e");
            }
          }
        }, 620);
      }
    }

    if (finaleActive) {
      stopTracking();
    } else {
      startTracking();
    }

    if (!prefersReducedMotion) {
      const uiDelay = arrival ? 0.85 : isReverseZoom ? 0.56 : 0.15;
      if (headerEl) {
        gsap.fromTo(
          headerEl,
          { opacity: 0, y: 16 },
          { opacity: 1, y: 0, duration: 0.72, delay: uiDelay, ease: "power3.out" }
        );
      }
      const activeDock = finaleActive ? finaleDockEl : dockEl;
      if (activeDock) {
        gsap.fromTo(
          activeDock,
          { opacity: 0, y: 18, scale: finaleActive ? 0.94 : 1 },
          { opacity: 1, y: 0, scale: 1, duration: 0.76, delay: uiDelay + 0.14, ease: "power3.out" }
        );
      }
      if (!finaleActive && pinsLayer) {
        gsap.killTweensOf(pinsLayer);
        gsap.fromTo(
          pinsLayer,
          { opacity: 0 },
          { opacity: 1, duration: 0.56, delay: isReverseZoom ? 0.66 : arrival ? 1.05 : 0.34, ease: "power2.out" }
        );
      }
    }
  }

  function hide() {
    isActive = false;
    hideCoachGuide();
    stopTracking();
    sceneEl.hidden = true;
  }

  function reset() {
    visited.clear();
    browsingCoachesInFinale = false;
    focusedIdx = 0;
    isOverview = window.innerWidth >= 920;
    updateUI();
  }

  prevBtn?.addEventListener("click", () => focusCoach(focusedIdx - 1, { pulse: true, overview: isOverview }));
  nextBtn?.addEventListener("click", () => focusCoach(focusedIdx + 1, { pulse: true, overview: isOverview }));
  enterBtn?.addEventListener("click", () => launchCoach(focusedIdx));
  overviewToggle?.addEventListener("click", () => {
    isOverview = !isOverview;
    updateUI();
    train3D?.setHubCoach?.(focusedIdx, { overview: isOverview, duration: 0.92 });
  });
  hubFxBtn?.addEventListener("click", () => {
    magicParticles?.celebrate?.("confetti");
  });
  finaleBtn?.addEventListener("click", launchFinale);
  reopenCoachesBtn?.addEventListener("click", () => {
    browsingCoachesInFinale = true;
    updateUI();
    startTracking();
    if (!prefersReducedMotion && dockEl) {
      gsap.fromTo(dockEl, { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.45, ease: "power3.out" });
    }
  });
  backToFinaleBtn?.addEventListener("click", () => {
    browsingCoachesInFinale = false;
    isOverview = true;
    updateUI();
    stopTracking();
    train3D?.setHubCoach?.(focusedIdx, { overview: true, duration: 0.85 });
    if (!prefersReducedMotion && finaleDockEl) {
      gsap.fromTo(finaleDockEl, { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.45, ease: "power3.out" });
    }
  });

  window.addEventListener("resize", () => {
    if (!isActive) return;
    if (window.innerWidth < 920 && isOverview && !isFinaleMode()) {
      isOverview = false;
      updateUI();
      train3D?.setHubCoach?.(focusedIdx, { overview: false, duration: 0.45 });
    }
  });

  window.addEventListener("keydown", (e) => {
    if (!isActive || isTransitioning || isCoachGuideOpen()) return;
    if (isFinaleMode()) {
      if (e.key === "Enter") launchFinale();
      return;
    }
    if (e.key === "ArrowLeft") focusCoach(focusedIdx - 1, { pulse: true, overview: isOverview });
    if (e.key === "ArrowRight") focusCoach(focusedIdx + 1, { pulse: true, overview: isOverview });
    if (e.key === "Enter") launchCoach(focusedIdx);
  });

  buildControls();
  updateUI();

  return {
    enter,
    hide,
    reset,
  };
}
