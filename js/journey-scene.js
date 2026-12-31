import { gsap } from "gsap";
import { CONTENT } from "./content.js";
import { initTrain3D } from "./train-3d.js";
import { initLibrary3D } from "./library-3d.js";
import { burstGoldSparkles } from "./sky.js";
import { showCoachGuide, hideCoachGuide, isCoachGuideOpen } from "./coach-guide.js";

/**
 * Step 2: Silky-Smooth Full-Screen 3D Train + Steam-Born Station Cards
 * Uses GPU-only transforms + lightweight mist veil + cohesive GSAP timelines
 * for butter-smooth 60fps transitions with zero pop-in or blur stutter.
 */

const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * 12 Bespoke Fine-Line Engraved Watermarks (240x240) & Mini Crest Icons (24x24)
 * representing Anahí & Oliver's real 2026 journey from Jan (Birthday) to Dec (6 Months / Winter).
 */
const MOTIF_WATERMARKS = {
  birthday: `
    <path d="M52 162h136v30H52zM66 130h108v32H66z" stroke="currentColor" stroke-width="2" />
    <path d="M66 144c10 8 20 8 30 0s20-8 30 0 20 8 30 0 12-6 18 0" stroke="currentColor" stroke-width="1.8" />
    <path d="M120 96v34M96 106v24M144 106v24" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
    <path d="M120 68c8 10 8 20 0 26-8-6-8-16 0-26zM96 84c6 7 6 14 0 19-6-5-6-12 0-19zM144 84c6 7 6 14 0 19-6-5-6-12 0-19z" stroke="currentColor" stroke-width="1.8" />
    <path d="M52 72l4 10 10 4-10 4-4 10-4-10-10-4 10-4zM186 78l3 8 8 3-8 3-3 8-3-8-8-3 8-3z" fill="currentColor" />`,
  valentine: `
    <path d="M114 176C72 146 44 120 44 88c0-22 17-38 38-38 14 0 26 8 32 20 6-12 18-20 32-20 21 0 38 16 38 38 0 32-28 58-70 88z" stroke="currentColor" stroke-width="2.1" />
    <path d="M138 188c-26-18-44-34-44-54 0-14 10-24 23-24 9 0 16 5 21 13 5-8 12-13 21-13 13 0 23 10 23 24 0 20-18 36-44 54z" stroke="currentColor" stroke-width="1.5" stroke-dasharray="4 4" />
    <path d="M58 170l126-114" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" opacity="0.7" />`,
  flowers: `
    <circle cx="120" cy="108" r="18" stroke="currentColor" stroke-width="2" />
    <path d="M120 42c16 14 16 36 0 48-16-12-16-34 0-48zM120 126c16 12 16 34 0 48-16-14-16-36 0-48zM54 108c14-16 36-16 48 0-12 16-34 16-48 0zM138 108c12-16 34-16 48 0-14 16-36 16-48 0z" stroke="currentColor" stroke-width="1.9" />
    <path d="M74 62c20 2 34 16 34 34-18 0-32-14-34-34zM166 62c-2 20-16 34-34 34 0-18 14-32 34-34zM74 154c2-20 16-34 34-34 0 18-14 32-34 34zM166 154c-20-2-34-16-34-34 18 0 32 14 34 34z" stroke="currentColor" stroke-width="1.5" />
    <path d="M120 174v44M120 198c-16-2-28-10-34-20M120 206c16-2 28-10 34-20" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />`,
  clouds: `
    <path d="M62 154h118c18 0 30-12 30-28 0-15-11-26-26-28-5-22-24-38-48-38-21 0-39 13-46 32-19 2-34 16-34 34 0 16 12 28 28 28z" stroke="currentColor" stroke-width="2" />
    <path d="M148 164v-46l30-8v42" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" />
    <circle cx="141" cy="166" r="7" stroke="currentColor" stroke-width="1.9" />
    <circle cx="171" cy="156" r="7" stroke="currentColor" stroke-width="1.9" />
    <path d="M78 190c-10-7-17-14-17-22 0-6 4-10 10-10 4 0 6 2 7 5 1-3 3-5 7-5 6 0 10 4 10 10 0 8-7 15-17 22z" stroke="currentColor" stroke-width="1.6" />`,
  rain: `
    <path d="M64 112h112c16 0 28-11 28-26s-11-25-26-26c-5-19-22-33-43-33-19 0-35 12-41 29-17 2-30 14-30 30 0 15 11 26 26 26z" stroke="currentColor" stroke-width="2" />
    <path d="M84 134l-10 24M116 138l-10 28M148 134l-10 24M176 138l-10 24M98 174l-8 20M136 178l-8 20M166 174l-8 20" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
    <circle cx="120" cy="120" r="96" stroke="currentColor" stroke-width="0.9" stroke-dasharray="3 7" />`,
  couple: `
    <circle cx="120" cy="120" r="94" stroke="currentColor" stroke-width="1.2" stroke-dasharray="3 6" />
    <path d="M120 36l14 48 48 14-48 14-14 48-14-48-48-14 48-14z" stroke="currentColor" stroke-width="1.9" />
    <path d="M120 132c-16-11-26-21-26-32 0-8 6-14 14-14 5 0 9 3 12 8 3-5 7-8 12-8 8 0 14 6 14 14 0 11-10 21-26 32z" stroke="currentColor" stroke-width="2" />
    <path d="M68 182c16-14 34-14 52 0s36 14 52 0" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" />`,
  month1: `
    <path d="M74 44h92M74 196h92M86 44v26c0 24 34 38 34 50s-34 26-34 50v26M154 44v26c0 24-34 38-34 50s34 26 34 50v26" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
    <path d="M98 182h44l-22-30z" stroke="currentColor" stroke-width="1.6" />
    <circle cx="120" cy="120" r="98" stroke="currentColor" stroke-width="1" stroke-dasharray="2 6" />`,
  spiderman: `
    <path d="M120 28v184M28 120h184M54 54l132 132M186 54L54 186" stroke="currentColor" stroke-width="1.4" />
    <path d="M120 56l45 19 19 45-19 45-45 19-45-19-19-45 19-45z" stroke="currentColor" stroke-width="1.5" />
    <path d="M120 82l27 11 11 27-11 27-27 11-27-11-11-27 11-27z" stroke="currentColor" stroke-width="1.4" />
    <path d="M120 138c-13-9-22-17-22-27 0-7 5-12 12-12 4 0 8 2 10 6 2-4 6-6 10-6 7 0 12 5 12 12 0 10-9 18-22 27z" stroke="currentColor" stroke-width="2.1" />`,
  month3: `
    <circle cx="120" cy="120" r="92" stroke="currentColor" stroke-width="1.2" stroke-dasharray="4 6" />
    <path d="M98 148c-18-13-30-25-30-39 0-10 7-18 17-18 6 0 11 4 13 9 2-5 7-9 13-9 10 0 17 8 17 18 0 14-12 26-30 39z" stroke="currentColor" stroke-width="2" />
    <path d="M148 168c-18-13-30-25-30-39 0-10 7-18 17-18 6 0 11 4 13 9 2-5 7-9 13-9 10 0 17 8 17 18 0 14-12 26-30 39z" stroke="currentColor" stroke-width="2" />
    <path d="M62 66l4 9 9 4-9 4-4 9-4-9-9-4 9-4zM176 74l3 7 7 3-7 3-3 7-3-7-7-3 7-3z" fill="currentColor" />`,
  halloween: `
    <path d="M150 50a68 68 0 1 0 36 120 56 56 0 1 1-36-120z" stroke="currentColor" stroke-width="2.1" />
    <path d="M158 76l5 13 13 5-13 5-5 13-5-13-13-5 13-5zM186 126l3 8 8 3-8 3-3 8-3-8-8-3 8-3z" fill="currentColor" />
    <circle cx="120" cy="120" r="96" stroke="currentColor" stroke-width="1" stroke-dasharray="3 6" />`,
  sea: `
    <path d="M36 154c16-14 32-14 48 0s32 14 48 0 32-14 48 0 20 10 28 4" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" />
    <path d="M36 178c16-14 32-14 48 0s32 14 48 0 32-14 48 0 20 10 28 4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
    <path d="M66 130a54 54 0 0 1 108 0" stroke="currentColor" stroke-width="1.8" />
    <path d="M74 66l32 14 36-22 30 20" stroke="currentColor" stroke-width="1.4" stroke-dasharray="3 4" />
    <circle cx="74" cy="66" r="3.5" fill="currentColor" /><circle cx="106" cy="80" r="3.5" fill="currentColor" />
    <circle cx="142" cy="58" r="4" fill="currentColor" /><circle cx="172" cy="78" r="3.5" fill="currentColor" />`,
  winter: `
    <path d="M120 34l18 40h-14l24 44h-18l28 50H82l28-50H92l24-44h-14z" stroke="currentColor" stroke-width="2" stroke-linejoin="round" />
    <path d="M112 168h16v24h-16z" stroke="currentColor" stroke-width="1.8" />
    <path d="M120 14l4 10 10 4-10 4-4 10-4-10-10-4 10-4z" fill="currentColor" />
    <circle cx="120" cy="116" r="96" stroke="currentColor" stroke-width="1" stroke-dasharray="3 6" />`,
};

const MOTIF_ICONS = {
  birthday: `<svg viewBox="0 0 24 24" fill="none"><path d="M4 19h16v-5H4v5zm2-5v-3h12v3M12 11V7" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><path d="M12 3.5c1.6 1.5 1.6 3.1 0 4.2-1.6-1.1-1.6-2.7 0-4.2z" fill="currentColor"/></svg>`,
  valentine: `<svg viewBox="0 0 24 24" fill="none"><path d="M12 20.5C6.8 16.8 3.5 13.7 3.5 9.6c0-2.8 2.1-4.8 4.7-4.8 1.7 0 3.1.9 3.8 2.3.7-1.4 2.1-2.3 3.8-2.3 2.6 0 4.7 2 4.7 4.8 0 4.1-3.3 7.2-8.5 10.9z" fill="currentColor"/></svg>`,
  flowers: `<svg viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="2.6" fill="currentColor"/><path d="M12 4.2c1.8 1.6 1.8 4 0 5.2-1.8-1.2-1.8-3.6 0-5.2zm0 10.4c1.8 1.2 1.8 3.6 0 5.2-1.8-1.6-1.8-4 0-5.2zM4.2 12c1.6-1.8 4-1.8 5.2 0-1.2 1.8-3.6 1.8-5.2 0zm10.4 0c1.2-1.8 3.6-1.8 5.2 0-1.6 1.8-4 1.8-5.2 0z" stroke="currentColor" stroke-width="1.5"/></svg>`,
  clouds: `<svg viewBox="0 0 24 24" fill="none"><path d="M7 18h10.5a3.5 3.5 0 0 0 .4-7A5 5 0 0 0 8.2 9.4 3.8 3.8 0 0 0 7 18z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>`,
  rain: `<svg viewBox="0 0 24 24" fill="none"><path d="M12 3.5C9.2 7.8 6.5 11.2 6.5 14.5a5.5 5.5 0 0 0 11 0c0-3.3-2.7-6.7-5.5-11z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>`,
  couple: `<svg viewBox="0 0 24 24" fill="none"><path d="M12 2.5l2.5 7 7 2.5-7 2.5-2.5 7-2.5-7-7-2.5 7-2.5z" fill="currentColor"/></svg>`,
  month1: `<svg viewBox="0 0 24 24" fill="none"><path d="M7 4h10M7 20h10M8.5 4v3.2c0 2.4 3.5 3.8 3.5 4.8s-3.5 2.4-3.5 4.8V20m7-16v3.2c0 2.4-3.5 3.8-3.5 4.8s3.5 2.4 3.5 4.8V20" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>`,
  spiderman: `<svg viewBox="0 0 24 24" fill="none"><path d="M12 3v18M3 12h18M5.6 5.6l12.8 12.8M18.4 5.6L5.6 18.4" stroke="currentColor" stroke-width="1.5"/><circle cx="12" cy="12" r="5.5" stroke="currentColor" stroke-width="1.5"/></svg>`,
  month3: `<svg viewBox="0 0 24 24" fill="none"><path d="M9.5 17.5C6.2 15.2 4 13.1 4 10.4c0-1.9 1.4-3.3 3.2-3.3 1.1 0 2 .6 2.3 1.5.3-.9 1.2-1.5 2.3-1.5 1.8 0 3.2 1.4 3.2 3.3 0 2.7-2.2 4.8-5.5 7.1z" fill="currentColor"/><path d="M15.8 19.5c-2.5-1.7-4.2-3.3-4.2-5.3 0-1.4 1.1-2.5 2.4-2.5.8 0 1.5.4 1.8 1.1.3-.7 1-1.1 1.8-1.1 1.3 0 2.4 1.1 2.4 2.5 0 2-1.7 3.6-4.2 5.3z" stroke="currentColor" stroke-width="1.5"/></svg>`,
  halloween: `<svg viewBox="0 0 24 24" fill="none"><path d="M15.5 4.5a7.5 7.5 0 1 0 4 13.8A6.3 6.3 0 1 1 15.5 4.5z" fill="currentColor"/></svg>`,
  sea: `<svg viewBox="0 0 24 24" fill="none"><path d="M3 15c2-2 4-2 6 0s4 2 6 0 4-2 6 0M3 19c2-2 4-2 6 0s4 2 6 0 4-2 6 0" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><path d="M12 5l1.2 3 3 1.2-3 1.2L12 13.4l-1.2-3-3-1.2 3-1.2z" fill="currentColor"/></svg>`,
  winter: `<svg viewBox="0 0 24 24" fill="none"><path d="M12 3l3.6 6.5h-2.2l4.1 6.5H14l4 5H6l4-5H6.5l4.1-6.5H8.4L12 3z" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><circle cx="12" cy="3" r="1.4" fill="currentColor"/></svg>`,
};

export function initJourneyScene({ onComplete, onReturnToHub, magicParticles, train3D: sharedTrain3D } = {}) {
  const sceneEl = document.getElementById("scene-journey");
  const seasonTintEl = document.getElementById("sky-season-tint");
  const heroOverlay = document.getElementById("train-hero-overlay");
  const heroStartBtn = document.getElementById("train-hero-start-btn");
  const routeBar = sceneEl?.querySelector(".route-bar");
  const routeBarTrack = document.getElementById("route-bar-track");
  const routeBarFill = document.getElementById("route-bar-fill");
  const routeTrainMarker = document.getElementById("route-train-marker");
  const albumBook = document.getElementById("album-3d-book");
  const albumHotspot = document.getElementById("album-3d-hotspot");
  const albumClosedHud = document.getElementById("album-closed-hud");
  const albumCoverHubBtn = document.getElementById("album-cover-hub-btn");
  const stationStage = document.getElementById("book-stage") || sceneEl?.querySelector(".station-stage");
  const cardEl = document.getElementById("station-card");
  const mistVeilEl = document.getElementById("station-mist-veil");
  const turningLeafEl = document.getElementById("book-turning-leaf");
  const bookFolioEl = document.getElementById("book-folio-num");
  const photoImg = document.getElementById("station-photo-img");
  const photoPlaceholder = document.getElementById("station-photo-placeholder");
  const mcCoverArt = document.getElementById("mc-cover-art");
  const mcCoverKicker = document.getElementById("mc-cover-kicker");
  const mcCoverTitle = document.getElementById("mc-cover-title");
  const mcCoverPill = document.getElementById("mc-cover-pill");
  const phNumber = document.getElementById("placeholder-number");
  const phMonth = document.getElementById("placeholder-month");
  const pillText = document.getElementById("station-pill-text");
  const motifIconEl = document.getElementById("station-motif-icon");
  const watermarkEl = document.getElementById("postcard-watermark");
  const tagSlot = document.getElementById("station-tag-slot");
  const titleEl = document.getElementById("station-title");
  const dateLineEl = document.getElementById("station-date-line");
  const noteTextEl = document.getElementById("station-note-text");
  const noteLinesEl = document.getElementById("note-placeholder-lines");
  const readMoreBtn = document.getElementById("station-read-more-btn");
  const linksRowEl = document.getElementById("station-links-row");
  // Root-level Full-Memory Reader Modal (Option A)
  const mrBackdrop = document.getElementById("memory-reader-backdrop");
  const mrCard = document.getElementById("memory-reader-card");
  const mrCloseBtn = document.getElementById("mr-close-btn");
  const mrBackBtn = document.getElementById("mr-back-btn");
  const mrPrevBtn = document.getElementById("mr-prev-btn");
  const mrNextBtn = document.getElementById("mr-next-btn");
  const mrMotifIcon = document.getElementById("mr-motif-icon");
  const mrPillText = document.getElementById("mr-pill-text");
  const mrPhotoImg = document.getElementById("mr-photo-img");
  const mrPhotoFallback = document.getElementById("mr-photo-fallback");
  const mrFallbackArt = document.getElementById("mr-fallback-art");
  const mrFallbackNum = document.getElementById("mr-fallback-num");
  const mrFallbackMonth = document.getElementById("mr-fallback-month");
  const mrLinksRow = document.getElementById("mr-links-row");
  const mrTag = document.getElementById("mr-tag");
  const mrFolio = document.getElementById("mr-folio");
  const mrTitle = document.getElementById("mr-title");
  const mrDate = document.getElementById("mr-date");
  const mrScrollArea = document.getElementById("mr-scroll-area");
  const mrNote = document.getElementById("mr-note");
  const controlsBar = sceneEl?.querySelector(".journey-controls");
  const prevBtn = document.getElementById("journey-prev-btn");
  const nextBtn = document.getElementById("journey-next-btn");
  const nextBtnLabel = document.getElementById("journey-next-label");
  const counterEl = document.getElementById("journey-counter");
  const hubBackBtn = document.getElementById("journey-hub-btn");
  const expressStage = document.getElementById("express-stage");

  if (!sceneEl || !cardEl || !routeBarTrack || !prevBtn || !nextBtn) return null;

  const train3D = sharedTrain3D || initTrain3D("express-3d-canvas");
  const library3D = initLibrary3D("library-3d-canvas");

  const stations = CONTENT.stations || [];
  let currentIndex = 0;
  let isActive = false;
  let isTransitioning = false;
  let isHeroMode = true;
  let hasOpenedAlbum = false;
  let stopButtons = [];
  let activeTimeline = null;

  function buildRouteBar() {
    routeBarTrack.querySelectorAll(".route-stop-btn").forEach((n) => n.remove());
    stopButtons = stations.map((st, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "route-stop-btn";
      btn.setAttribute("aria-label", `Estación ${st.number}: ${st.monthName}`);
      btn.innerHTML = `
        <span class="route-stop-dot" aria-hidden="true"></span>
        <span class="route-stop-label route-stop-full">${st.monthShort}</span>
        <span class="route-stop-label route-stop-initial">${st.monthInitial}</span>
      `;
      btn.addEventListener("click", () => {
        if (!isActive || isTransitioning || idx === currentIndex) return;
        goToStation(idx);
      });
      routeBarTrack.appendChild(btn);
      return btn;
    });
  }

  function updateRouteUI(index, { immediate = false } = {}) {
    const firstBtn = stopButtons[0];
    const targetBtn = stopButtons[index];

    if (firstBtn && targetBtn && routeBarTrack.offsetWidth > 0) {
      const firstX = firstBtn.offsetLeft + firstBtn.offsetWidth * 0.5;
      const targetX = targetBtn.offsetLeft + targetBtn.offsetWidth * 0.5;
      const fillWidth = Math.max(0, targetX - firstX);
      const dur = immediate || prefersReducedMotion ? 0 : 0.68;

      routeBarFill.style.left = `${firstX.toFixed(1)}px`;
      gsap.to(routeBarFill, {
        width: fillWidth,
        duration: dur,
        ease: "power3.out",
        overwrite: "auto",
      });

      if (routeTrainMarker) {
        gsap.to(routeTrainMarker, {
          left: targetX,
          duration: dur,
          ease: "power3.out",
          overwrite: "auto",
        });
      }
    }

    stopButtons.forEach((btn, i) => {
      btn.classList.toggle("is-active", i === index);
      btn.classList.toggle("is-visited", i < index);
      btn.setAttribute("aria-current", i === index ? "step" : "false");
    });

    const num = String(index + 1).padStart(2, "0");
    const total = String(stations.length).padStart(2, "0");
    if (counterEl) counterEl.textContent = `${num} / ${total}`;

    prevBtn.disabled = index === 0;
    if (nextBtnLabel) {
      nextBtnLabel.textContent =
        index === stations.length - 1 ? "Seguimos con el viaje" : "Siguiente página";
    }
  }

  function applyStationSmokeTheme(st) {
    if (!st) return;
    train3D?.setThemeColors({
      smoke: st.smokeColor || st.accent || "#dbeafe",
      ember: st.emberColor || "#ffe49e",
      rim: st.accent || "#ecc875",
    });
  }

  function hydrateStation(index) {
    const st = stations[index];
    if (!st) return;

    const accent = st.accent || "#ecc875";
    const smokeColor = st.smokeColor || accent;

    cardEl.style.setProperty("--station-accent", accent);
    cardEl.style.setProperty("--smoke-color", smokeColor);
    if (st.cardBg) cardEl.style.setProperty("--card-bg", st.cardBg);
    if (st.cardBorder) cardEl.style.setProperty("--card-border", st.cardBorder);
    if (st.cardGlow) cardEl.style.setProperty("--card-glow", st.cardGlow);
    if (st.frameBg) cardEl.style.setProperty("--frame-bg", st.frameBg);
    if (st.inkAccent) cardEl.style.setProperty("--ink-accent", st.inkAccent);
    if (st.pillBg) cardEl.style.setProperty("--pill-bg", st.pillBg);

    if (routeBar) {
      routeBar.style.setProperty("--route-accent", accent);
    }

    if (seasonTintEl) {
      seasonTintEl.style.setProperty("--season-bg", st.skyTint || "transparent");
      seasonTintEl.classList.add("is-visible");
    }

    applyStationSmokeTheme(st);

    if (motifIconEl) {
      motifIconEl.innerHTML = MOTIF_ICONS[st.motifKey] || MOTIF_ICONS.couple;
    }
    if (watermarkEl) {
      watermarkEl.innerHTML = MOTIF_WATERMARKS[st.motifKey] || MOTIF_WATERMARKS.couple;
    }

    if (pillText) {
      pillText.innerHTML = `<span class="sp-cap">Cap. ${st.number}</span><span class="sp-sep" aria-hidden="true"></span><span class="sp-month">${st.monthName} 2026</span>`;
    }
    if (bookFolioEl) bookFolioEl.textContent = `Pág. ${st.number} · 2026`;
    if (tagSlot) tagSlot.textContent = st.tag || st.motifLabel || "";

    if (st.photo) {
      if (photoImg) {
        photoImg.src = st.photo;
        photoImg.alt = st.title || `Recuerdo de ${st.monthName}`;
        photoImg.hidden = false;
      }
      if (photoPlaceholder) photoPlaceholder.hidden = true;
    } else {
      if (photoImg) {
        photoImg.hidden = true;
        photoImg.removeAttribute("src");
      }
      if (photoPlaceholder) {
        photoPlaceholder.hidden = false;
        const primaryLink = Array.isArray(st.links) ? st.links.find((l) => l && l.url) : null;
        if (photoPlaceholder.tagName === "A") {
          if (primaryLink) {
            photoPlaceholder.href = primaryLink.url;
            photoPlaceholder.setAttribute("aria-label", `Abrir recuerdo: ${primaryLink.label}`);
          } else {
            photoPlaceholder.removeAttribute("href");
          }
        }
        if (mcCoverArt) {
          mcCoverArt.innerHTML = MOTIF_WATERMARKS[st.motifKey] || MOTIF_WATERMARKS.couple;
        }
        if (mcCoverKicker) {
          mcCoverKicker.textContent = primaryLink
            ? `PORTADA DEL RECUERDO · ${st.number}`
            : `RECUERDO · 2026`;
        }
        if (mcCoverTitle) {
          mcCoverTitle.textContent = st.motifLabel || primaryLink?.label || st.monthName;
        }
        if (mcCoverPill) {
          mcCoverPill.hidden = !primaryLink;
        }
      }
      if (phNumber) phNumber.textContent = st.number;
      if (phMonth) phMonth.textContent = st.monthName.toUpperCase();
    }

    const hasTitle = Boolean(st.title && st.title.trim());
    if (titleEl) {
      titleEl.textContent = hasTitle ? st.title : `Título · ${st.monthName}`;
      titleEl.classList.toggle("is-placeholder", !hasTitle);
    }

    const hasDate = Boolean(st.datePlace && st.datePlace.trim());
    if (dateLineEl) {
      dateLineEl.textContent = hasDate ? st.datePlace : "Fecha · Lugar (editable)";
      dateLineEl.classList.toggle("is-placeholder", !hasDate);
    }

    const hasNote = Boolean(st.personalNote && st.personalNote.trim());
    const hasPhrase = Boolean(st.shortPhrase && st.shortPhrase.trim());
    if (noteTextEl) {
      if (hasPhrase) {
        noteTextEl.textContent = `“${st.shortPhrase.trim()}”`;
        noteTextEl.classList.remove("is-placeholder");
      } else if (hasNote) {
        const firstSentence = st.personalNote.trim().split(/(?<=[.!?])\s+/)[0] || st.personalNote.trim();
        noteTextEl.textContent = `“${firstSentence}”`;
        noteTextEl.classList.remove("is-placeholder");
      } else {
        noteTextEl.textContent = "Una frase bonita de este mes…";
        noteTextEl.classList.add("is-placeholder");
      }
    }
    if (noteLinesEl) {
      noteLinesEl.hidden = hasPhrase || hasNote;
    }
    if (readMoreBtn) {
      readMoreBtn.hidden = !hasNote;
    }

    // Render clickable links to that month's real 2026 LoveVault card(s)
    if (linksRowEl) {
      linksRowEl.innerHTML = "";
      const links = Array.isArray(st.links) ? st.links.filter((l) => l && l.url) : [];
      links.forEach((item) => {
        const a = document.createElement("a");
        a.className = "station-memory-link";
        a.href = item.url;
        a.target = "_blank";
        a.rel = "noopener noreferrer";
        a.innerHTML = `
          <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <path d="M2.2 4.2h11.6v7.6H2.2z" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/>
            <path d="M2.4 4.5L8 8.8l5.6-4.3" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
          <span>${item.label}</span>
          <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <path d="M5 11L11 5M11 5H6.4M11 5V9.6" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
        `;
        linksRowEl.appendChild(a);
      });
    }

    updateRouteUI(index);
  }

  /**
   * Synchronously measure target rect while card stays invisible (opacity: 0),
   * then animate GPU-smooth emergence straight out of the 3D chimney steam cloud!
   * Guarantees ZERO 1-frame flash/double-pop!
   */
  function runCardSteamBirth() {
    gsap.killTweensOf(cardEl);
    gsap.set(cardEl, { opacity: 0, x: 0, y: 0, scale: 1, rotation: 0 });
    const cardRect = cardEl.getBoundingClientRect();
    const cardCenterX = cardRect.left + cardRect.width / 2;
    const cardCenterY = cardRect.top + cardRect.height / 2;

    const chimneyPos = train3D?.getChimneyScreenPos() || {
      x: window.innerWidth * 0.68,
      y: window.innerHeight * 0.72,
    };

    const startDx = chimneyPos.x - cardCenterX;
    const startDy = chimneyPos.y - cardCenterY;

    const activeSt = stations[currentIndex];
    const themeCol = activeSt?.smokeColor || activeSt?.accent;
    burstGoldSparkles(chimneyPos.x, chimneyPos.y, 20, themeCol);
    magicParticles?.forgeCardOutline(cardRect, {
      originPos: chimneyPos,
      colorHex: themeCol,
    });

    gsap.fromTo(
      cardEl,
      {
        x: startDx,
        y: startDy,
        scale: 0.16,
        rotation: -5,
        opacity: 0,
      },
      {
        x: 0,
        y: 0,
        scale: 1,
        rotation: 0,
        opacity: 1,
        duration: 0.84,
        ease: "power3.out",
      }
    );

    if (mistVeilEl) {
      gsap.killTweensOf(mistVeilEl);
      gsap.fromTo(
        mistVeilEl,
        { opacity: 0.92 },
        { opacity: 0, duration: 0.78, delay: 0.14, ease: "power2.out" }
      );
    }
  }

  function launchFirstStationFromHero() {
    if (!isActive || isTransitioning || !isHeroMode) return;
    isTransitioning = true;
    isHeroMode = false;

    // Keep card hidden at opacity 0 BEFORE stationStage ever unhides (eliminates double-pop flash!)
    gsap.set(cardEl, { opacity: 0 });
    hydrateStation(currentIndex);

    if (prefersReducedMotion) {
      if (heroOverlay) heroOverlay.hidden = true;
      if (routeBar) {
        routeBar.hidden = false;
        updateRouteUI(currentIndex, { immediate: true });
      }
      if (stationStage) stationStage.hidden = false;
      gsap.set(cardEl, { opacity: 1, x: 0, y: 0, scale: 1, rotation: 0 });
      if (controlsBar) controlsBar.hidden = false;
      train3D?.setCameraMode("stage", { duration: 0 });
      isTransitioning = false;
      return;
    }

    activeTimeline?.kill();
    const tl = gsap.timeline({
      onComplete: () => {
        isTransitioning = false;
      },
    });
    activeTimeline = tl;

    // 1. Hero prompt lifts softly while 3D camera glides & locomotive billows themed smoke
    if (heroOverlay) {
      tl.to(heroOverlay, {
        opacity: 0,
        y: -18,
        duration: 0.36,
        ease: "power2.in",
        onComplete: () => {
          heroOverlay.hidden = true;
        },
      });
    }

    tl.add(() => {
      train3D?.pulseTravel(1);
      train3D?.setCameraMode("stage", { duration: 0.96 });
    }, "<+0.06");

    // 2. Reveal chrome & synchronously birth Station 01 from the rising steam cloud (0ms gap!)
    tl.add(() => {
      if (routeBar) {
        routeBar.hidden = false;
        updateRouteUI(currentIndex, { immediate: true });
        gsap.fromTo(
          routeBar,
          { opacity: 0, y: -14 },
          { opacity: 1, y: 0, duration: 0.65, ease: "power3.out" }
        );
      }
      if (stationStage) {
        gsap.set(cardEl, { opacity: 0 });
        stationStage.hidden = false;
      }
      if (controlsBar) {
        controlsBar.hidden = false;
        gsap.fromTo(
          controlsBar,
          { opacity: 0, y: 14 },
          { opacity: 1, y: 0, duration: 0.65, ease: "power3.out", delay: 0.14 }
        );
      }
      runCardSteamBirth();
    }, "+=0.26");

    tl.to({}, { duration: 0.88 });
  }

  function goToStation(targetIndex) {
    if (isTransitioning || targetIndex < 0 || targetIndex >= stations.length) return;
    isTransitioning = true;
    const direction = targetIndex > currentIndex ? 1 : -1;

    if (prefersReducedMotion) {
      currentIndex = targetIndex;
      hydrateStation(currentIndex);
      isTransitioning = false;
      return;
    }

    activeTimeline?.kill();
    const tl = gsap.timeline({
      onComplete: () => {
        isTransitioning = false;
        if (turningLeafEl) gsap.set(turningLeafEl, { opacity: 0, rotateY: 0 });
      },
    });
    activeTimeline = tl;

    // Silky 3D Page-Turn across the central spine of the open Memory Book!
    const rect = cardEl.getBoundingClientRect();
    const accent = stations[targetIndex]?.accent || "#f6d884";
    burstGoldSparkles(rect.left + rect.width * 0.5, rect.top + rect.height * 0.5, 16, accent);

    if (turningLeafEl) {
      const startRot = direction > 0 ? 0 : -180;
      const endRot = direction > 0 ? -180 : 0;
      tl.set(turningLeafEl, { opacity: 0.96, rotateY: startRot, z: 3 }, 0)
        .to(turningLeafEl, { rotateY: endRot, duration: 0.64, ease: "power2.inOut" }, 0)
        .to(turningLeafEl, { opacity: 0, duration: 0.14, ease: "power1.out" }, 0.56);
    }

    tl.to(
      cardEl.querySelectorAll(".book-page"),
      { opacity: 0.42, duration: 0.24, ease: "power1.in" },
      0.04
    )
      .add(() => {
        currentIndex = targetIndex;
        hydrateStation(currentIndex);
      }, 0.31)
      .to(
        cardEl.querySelectorAll(".book-page"),
        { opacity: 1, duration: 0.34, ease: "power2.out" },
        0.34
      );
  }

  function togglePeekTrain() {
    if (!isActive || isTransitioning) return;
    isTransitioning = true;

    if (!isHeroMode) {
      isHeroMode = true;
      activeTimeline?.kill();
      const tl = gsap.timeline({
        onComplete: () => {
          isTransitioning = false;
        },
      });
      activeTimeline = tl;

      tl.to([cardEl, routeBar, controlsBar].filter(Boolean), {
        opacity: 0,
        y: -14,
        duration: 0.34,
        ease: "power2.in",
        onComplete: () => {
          if (stationStage) stationStage.hidden = true;
          if (routeBar) routeBar.hidden = true;
          if (controlsBar) controlsBar.hidden = true;
        },
      })
        .add(() => {
          train3D?.setCameraMode("hero", { duration: 0.88 });
          magicParticles?.setAmbientFocus(null);
          if (heroOverlay) {
            const heroBtnText = heroOverlay.querySelector(".train-hero-cta-text");
            if (heroBtnText) {
              const st = stations[currentIndex];
              heroBtnText.textContent = `Volver a ${st?.monthName || "la estación"}`;
            }
            heroOverlay.hidden = false;
          }
        }, ">")
        .fromTo(
          heroOverlay,
          { opacity: 0, y: 14 },
          { opacity: 1, y: 0, duration: 0.68, ease: "power3.out" },
          ">+0.22"
        );
    }
  }

  function handleNext() {
    if (!isActive || isTransitioning) return;
    if (isHeroMode) {
      openClosedAlbum();
      return;
    }
    if (currentIndex < stations.length - 1) {
      goToStation(currentIndex + 1);
    } else {
      exitToNextStep();
    }
  }

  function handlePrev() {
    if (!isActive || isTransitioning || isHeroMode) return;
    if (currentIndex > 0) {
      goToStation(currentIndex - 1);
    }
  }

  function exitToNextStep() {
    if (onReturnToHub) {
      exitToHub({ markVisited: true });
      return;
    }
    isTransitioning = true;
    activeTimeline?.kill();

    if (prefersReducedMotion) {
      hide();
      onComplete?.();
      isTransitioning = false;
      return;
    }

    gsap.to([cardEl, routeBar, controlsBar].filter(Boolean), {
      opacity: 0,
      y: -16,
      duration: 0.42,
      ease: "power2.in",
    });

    // Smoothly fade the 3D snow & horizon out as the train speeds into the night
    if (expressStage) {
      gsap.to(expressStage, {
        opacity: 0,
        duration: 0.72,
        delay: 0.48,
        ease: "power2.inOut",
      });
    }

    if (train3D) {
      train3D.depart(() => {
        hide();
        isTransitioning = false;
        onComplete?.();
      });
    } else {
      setTimeout(() => {
        hide();
        isTransitioning = false;
        onComplete?.();
      }, 500);
    }
  }

  function measureAndSyncBookRect() {
    if (!albumBook || !library3D?.setTargetBookRect) return;
    const wasHidden = albumBook.hidden;
    if (wasHidden) {
      albumBook.style.visibility = "hidden";
      albumBook.hidden = false;
    }
    const rect = albumBook.getBoundingClientRect();
    if (wasHidden) {
      albumBook.hidden = true;
      albumBook.style.visibility = "";
    }
    if (rect.width > 80 && rect.height > 80) {
      library3D.setTargetBookRect(rect);
    }
  }

  function syncClosedHotspot() {
    if (!albumHotspot || !library3D?.getClosedBookScreenRect) return;
    const stageRect = stationStage?.getBoundingClientRect();
    const bookRect = library3D.getClosedBookScreenRect();
    if (!stageRect || !bookRect) return;
    albumHotspot.style.left = `${(bookRect.left - stageRect.left + bookRect.width * 0.5).toFixed(1)}px`;
    albumHotspot.style.top = `${(bookRect.top - stageRect.top + bookRect.height * 0.5).toFixed(1)}px`;
    albumHotspot.style.width = `${(bookRect.width + 24).toFixed(1)}px`;
    albumHotspot.style.height = `${(bookRect.height + 24).toFixed(1)}px`;
  }

  function openClosedAlbum() {
    if (!isActive || isTransitioning || !isHeroMode || isCoachGuideOpen()) return;
    isTransitioning = true;
    isHeroMode = false;
    hasOpenedAlbum = true;

    measureAndSyncBookRect();
    if (albumHotspot) albumHotspot.hidden = true;
    library3D?.setBookHovered?.(false);

    const center = library3D?.getBookScreenCenter?.() || {
      x: window.innerWidth * 0.5,
      y: window.innerHeight * 0.48,
    };
    burstGoldSparkles(center.x + 28, center.y, 34, "#ffe49e");

    hydrateStation(currentIndex);

    if (prefersReducedMotion) {
      library3D?.hideBook3D?.();
      if (albumClosedHud) albumClosedHud.hidden = true;
      if (albumBook) {
        albumBook.hidden = false;
        gsap.set(albumBook, { opacity: 1, xPercent: 0, y: 0, scale: 1, rotateY: 0, rotateX: 0 });
      }
      routeBar?.classList.remove("is-concealed");
      controlsBar?.classList.remove("is-concealed");
      updateRouteUI(currentIndex, { immediate: true });
      gsap.set([cardEl, routeBar, controlsBar].filter(Boolean), { opacity: 1, x: 0, y: 0, scale: 1 });
      isTransitioning = false;
      return;
    }

    activeTimeline?.kill();

    // 1. Fade out the closed prompt immediately as the real 3D WebGL book unlatches & swings open
    if (albumClosedHud) {
      gsap.to(albumClosedHud, {
        opacity: 0,
        y: 10,
        duration: 0.24,
        ease: "power2.in",
        onComplete: () => {
          albumClosedHud.hidden = true;
        },
      });
    }

    // 2. Real 3D WebGL Book Opening Sequence (PIXEL-LOCKED handoff straight into `#album-3d-book`!)
    library3D?.openBook3D?.({
      onRevealPages: () => {
        if (!isActive) return;
        const burstPt = library3D?.getBookScreenCenter?.() || center;
        burstGoldSparkles(burstPt.x, burstPt.y, 24, stations[currentIndex]?.accent || "#f6d884");

        if (albumBook) {
          albumBook.hidden = false;
          // Zero scale/y jump because the 3D opened book already occupies this EXACT pixel rectangle!
          gsap.fromTo(
            albumBook,
            { opacity: 0, scale: 1, y: 0, xPercent: 0, rotateY: 0, rotateX: 0 },
            { opacity: 1, duration: 0.38, ease: "power2.out" }
          );
        }

        routeBar?.classList.remove("is-concealed");
        controlsBar?.classList.remove("is-concealed");
        updateRouteUI(currentIndex, { immediate: true });

        if (routeBar) {
          gsap.fromTo(routeBar, { opacity: 0, y: -10 }, { opacity: 1, y: 0, duration: 0.46, ease: "power3.out" });
        }
        if (controlsBar) {
          gsap.fromTo(controlsBar, { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.46, ease: "power3.out" });
        }
      },
      onComplete: () => {
        isTransitioning = false;
        if (cardEl && isActive) {
          magicParticles?.setAmbientFocus(cardEl.getBoundingClientRect(), stations[currentIndex]?.accent || "#ecc875");
        }
      },
    });
  }

  function enter({ startIndex = 0 } = {}) {
    if (isActive) return;
    isActive = true;
    isTransitioning = false;
    // Show the real 3D Express Album cover ONLY ONCE; subsequent visits open straight to the pages!
    isHeroMode = !hasOpenedAlbum;
    currentIndex = hasOpenedAlbum ? currentIndex : startIndex;
    sceneEl.hidden = false;

    if (heroOverlay) heroOverlay.hidden = true;
    if (seasonTintEl) seasonTintEl.classList.remove("is-visible");
    if (stationStage) stationStage.hidden = false;

    hydrateStation(currentIndex);
    if (turningLeafEl) gsap.set(turningLeafEl, { rotateY: 0, z: 3, opacity: 0 });
    if (cardEl) gsap.set(cardEl, { opacity: 1, scale: 1, x: 0, y: 0, rotateX: 0 });

    library3D?.enter?.({ showBook: !hasOpenedAlbum });
    measureAndSyncBookRect();

    if (hasOpenedAlbum) {
      if (albumHotspot) albumHotspot.hidden = true;
      if (albumClosedHud) albumClosedHud.hidden = true;
      if (albumBook) {
        albumBook.hidden = false;
        gsap.set(albumBook, { opacity: 1, y: 0, scale: 1, xPercent: 0, rotateY: 0, rotateX: 0 });
      }
      routeBar?.classList.remove("is-concealed");
      controlsBar?.classList.remove("is-concealed");
      updateRouteUI(currentIndex, { immediate: true });
      gsap.set([routeBar, controlsBar].filter(Boolean), { opacity: 1, y: 0 });
      if (!prefersReducedMotion && albumBook) {
        gsap.fromTo(
          albumBook,
          { opacity: 0, y: 12, scale: 0.97 },
          { opacity: 1, y: 0, scale: 1, duration: 0.56, ease: "power3.out" }
        );
      }
      if (cardEl) {
        magicParticles?.setAmbientFocus(cardEl.getBoundingClientRect(), stations[currentIndex]?.accent || "#ecc875");
      }
      return;
    }

    // First visit: Real 3D WebGL Express Book sits closed on the Pullman Library desk — HTML spread stays hidden!
    if (albumBook) albumBook.hidden = true;
    if (albumHotspot) albumHotspot.hidden = true;
    routeBar?.classList.add("is-concealed");
    controlsBar?.classList.add("is-concealed");
    if (albumClosedHud) {
      albumClosedHud.hidden = true;
      gsap.set(albumClosedHud, { opacity: 0, y: 10 });
    }
    magicParticles?.setAmbientFocus(null, "#f6d884");

    const revealClosedControls = () => {
      if (!isActive || !isHeroMode) return;
      measureAndSyncBookRect();
      if (albumHotspot) {
        albumHotspot.hidden = false;
        requestAnimationFrame(() => syncClosedHotspot());
      }
      if (albumClosedHud) {
        albumClosedHud.hidden = false;
        if (prefersReducedMotion) {
          gsap.set(albumClosedHud, { opacity: 1, y: 0 });
        } else {
          gsap.fromTo(
            albumClosedHud,
            { opacity: 0, y: 10 },
            { opacity: 1, y: 0, duration: 0.54, ease: "power3.out" }
          );
        }
      }
    };

    // Show the elegant Midnight Express Welcome Mini-Card first; reveal interactive 3D book controls right after!
    const showedGuide = showCoachGuide("memories", {
      delay: 0.42,
      onClose: revealClosedControls,
    });
    if (!showedGuide) {
      revealClosedControls();
    }
  }

  function hydrateMemoryReader(index) {
    const st = stations[index];
    if (!st || !mrCard) return;

    const accent = st.accent || "#ecc875";
    mrCard.style.setProperty("--station-accent", accent);
    if (st.cardBg) mrCard.style.setProperty("--card-bg", st.cardBg);
    if (st.cardBorder) mrCard.style.setProperty("--card-border", st.cardBorder);
    if (st.cardGlow) mrCard.style.setProperty("--card-glow", st.cardGlow);
    if (st.frameBg) mrCard.style.setProperty("--frame-bg", st.frameBg);
    if (st.inkAccent) mrCard.style.setProperty("--ink-accent", st.inkAccent);
    if (st.pillBg) mrCard.style.setProperty("--pill-bg", st.pillBg);

    if (mrMotifIcon) mrMotifIcon.innerHTML = MOTIF_ICONS[st.motifKey] || MOTIF_ICONS.couple;
    if (mrPillText) {
      mrPillText.innerHTML = `<span class="sp-cap">Cap. ${st.number}</span><span class="sp-sep" aria-hidden="true"></span><span class="sp-month">${st.monthName} 2026</span>`;
    }
    if (mrTag) mrTag.textContent = st.tag || st.motifLabel || "";
    if (mrFolio) mrFolio.textContent = `Pág. ${st.number} · 2026`;
    if (mrTitle) mrTitle.textContent = st.title?.trim() || st.motifLabel || st.monthName;
    if (mrDate) mrDate.textContent = st.datePlace?.trim() || `${st.monthName} 2026`;
    if (mrNote) {
      mrNote.innerHTML = "";
      const rawNote = st.personalNote?.trim() || "Espacio para tu recuerdo o mensaje único de este mes…";
      const paragraphs = rawNote
        .split(/\n{2,}/)
        .map((s) => s.trim())
        .filter(Boolean);
      paragraphs.forEach((txt) => {
        const isOrnamentOnly = /^[\s✦✧◆♡♥❤️]+$/.test(txt);
        if (isOrnamentOnly) {
          const divider = document.createElement("div");
          divider.className = "mr-note-ornament";
          divider.setAttribute("aria-hidden", "true");
          divider.innerHTML = `<span></span><i>✦</i><span></span>`;
          mrNote.appendChild(divider);
          return;
        }
        const p = document.createElement("p");
        p.className = "mr-note-p";
        p.textContent = txt;
        mrNote.appendChild(p);
      });
    }
    if (mrScrollArea) mrScrollArea.scrollTop = 0;

    if (st.photo) {
      if (mrPhotoImg) {
        mrPhotoImg.src = st.photo;
        mrPhotoImg.alt = st.title || `Recuerdo de ${st.monthName}`;
        mrPhotoImg.hidden = false;
      }
      if (mrPhotoFallback) mrPhotoFallback.hidden = true;
    } else {
      if (mrPhotoImg) {
        mrPhotoImg.hidden = true;
        mrPhotoImg.removeAttribute("src");
      }
      if (mrPhotoFallback) mrPhotoFallback.hidden = false;
      if (mrFallbackArt) mrFallbackArt.innerHTML = MOTIF_WATERMARKS[st.motifKey] || MOTIF_WATERMARKS.couple;
      if (mrFallbackNum) mrFallbackNum.textContent = st.number;
      if (mrFallbackMonth) mrFallbackMonth.textContent = st.monthName.toUpperCase();
    }

    if (mrLinksRow) {
      mrLinksRow.innerHTML = "";
      const links = Array.isArray(st.links) ? st.links.filter((l) => l && l.url) : [];
      links.forEach((item) => {
        const a = document.createElement("a");
        a.className = "station-memory-link";
        a.href = item.url;
        a.target = "_blank";
        a.rel = "noopener noreferrer";
        a.innerHTML = `
          <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <path d="M2.2 4.2h11.6v7.6H2.2z" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/>
            <path d="M2.4 4.5L8 8.8l5.6-4.3" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
          <span>${item.label}</span>
          <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <path d="M5 11L11 5M11 5H6.4M11 5V9.6" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
        `;
        mrLinksRow.appendChild(a);
      });
    }

    if (mrPrevBtn) mrPrevBtn.disabled = index <= 0;
    if (mrNextBtn) mrNextBtn.disabled = index >= stations.length - 1;
  }

  function openMemoryReader(index = currentIndex) {
    if (!mrBackdrop || !mrCard) return;
    hydrateMemoryReader(index);
    const wasOpen = !mrBackdrop.hidden;
    mrBackdrop.hidden = false;

    const accent = stations[index]?.accent || "#ecc875";
    burstGoldSparkles(window.innerWidth * 0.5, window.innerHeight * 0.5, 18, accent);

    if (prefersReducedMotion) {
      gsap.set([mrBackdrop, mrCard], { opacity: 1, scale: 1, y: 0 });
      return;
    }

    gsap.killTweensOf([mrBackdrop, mrCard]);
    if (!wasOpen) {
      gsap.fromTo(mrBackdrop, { opacity: 0 }, { opacity: 1, duration: 0.28, ease: "power2.out" });
      gsap.fromTo(
        mrCard,
        { opacity: 0, y: 28, scale: 0.92 },
        { opacity: 1, y: 0, scale: 1, duration: 0.44, ease: "power3.out" }
      );
    } else {
      gsap.fromTo(
        mrCard,
        { opacity: 0.45, scale: 0.97, y: 8 },
        { opacity: 1, scale: 1, y: 0, duration: 0.3, ease: "power2.out" }
      );
    }
  }

  function closeMemoryReader() {
    if (!mrBackdrop || mrBackdrop.hidden) return;
    if (prefersReducedMotion) {
      mrBackdrop.hidden = true;
      return;
    }
    gsap.killTweensOf([mrBackdrop, mrCard]);
    gsap.to(mrCard, { opacity: 0, y: 20, scale: 0.94, duration: 0.24, ease: "power2.in" });
    gsap.to(mrBackdrop, {
      opacity: 0,
      duration: 0.26,
      ease: "power2.in",
      onComplete: () => {
        mrBackdrop.hidden = true;
      },
    });
  }

  function hide() {
    isActive = false;
    activeTimeline?.kill();
    hideCoachGuide();
    if (mrBackdrop) mrBackdrop.hidden = true;
    library3D?.hide?.();
    sceneEl.hidden = true;
    if (stationStage) stationStage.hidden = true;
    if (seasonTintEl) seasonTintEl.classList.remove("is-visible");
  }

  function exitToHub({ markVisited = false } = {}) {
    if (isTransitioning) return;
    isTransitioning = true;
    activeTimeline?.kill();
    const finish = () => {
      isActive = false;
      isTransitioning = false;
      library3D?.hide?.();
      sceneEl.hidden = true;
      if (stationStage) stationStage.hidden = true;
      if (seasonTintEl) seasonTintEl.classList.remove("is-visible");
      if (albumBook) gsap.set(albumBook, { opacity: 1, y: 0, scale: 1 });
      if (onReturnToHub) onReturnToHub({ markVisited });
      else onComplete?.();
    };
    if (prefersReducedMotion) {
      finish();
      return;
    }
    const portalVeil = document.getElementById("portal-transition-veil");
    if (portalVeil) {
      portalVeil.classList.remove("is-fire");
      portalVeil.classList.add("is-gold-mist");
      portalVeil.hidden = false;
      gsap.killTweensOf(portalVeil);
      gsap.fromTo(portalVeil, { opacity: 0 }, { opacity: 1, duration: 0.42, ease: "power2.in" });
    }
    gsap.to([albumBook, albumClosedHud, routeBar, controlsBar].filter(Boolean), {
      opacity: 0,
      y: -10,
      scale: 0.97,
      duration: 0.4,
      ease: "power2.in",
      onComplete: finish,
    });
  }

  readMoreBtn?.addEventListener("click", () => openMemoryReader(currentIndex));
  mrCloseBtn?.addEventListener("click", closeMemoryReader);
  mrBackBtn?.addEventListener("click", closeMemoryReader);
  mrBackdrop?.addEventListener("click", (e) => {
    if (e.target === mrBackdrop) closeMemoryReader();
  });
  mrPrevBtn?.addEventListener("click", () => {
    if (currentIndex <= 0) return;
    currentIndex -= 1;
    hydrateStation(currentIndex);
    openMemoryReader(currentIndex);
  });
  mrNextBtn?.addEventListener("click", () => {
    if (currentIndex >= stations.length - 1) return;
    currentIndex += 1;
    hydrateStation(currentIndex);
    openMemoryReader(currentIndex);
  });

  function reset() {
    hasOpenedAlbum = false;
    currentIndex = 0;
  }

  albumHotspot?.addEventListener("mouseenter", () => {
    if (isActive && isHeroMode && !isTransitioning) library3D?.setBookHovered?.(true);
  });
  albumHotspot?.addEventListener("mouseleave", () => {
    library3D?.setBookHovered?.(false);
  });
  albumHotspot?.addEventListener("click", openClosedAlbum);
  albumCoverHubBtn?.addEventListener("click", () => exitToHub({ markVisited: false }));
  heroStartBtn?.addEventListener("click", openClosedAlbum);
  prevBtn.addEventListener("click", handlePrev);
  nextBtn.addEventListener("click", handleNext);
  hubBackBtn?.addEventListener("click", () => exitToHub({ markVisited: false }));
  document.getElementById("journey-fx-btn")?.addEventListener("click", () => {
    magicParticles?.celebrate?.("petals");
  });

  window.addEventListener("resize", () => {
    if (!isActive) return;
    measureAndSyncBookRect();
    if (isHeroMode) {
      requestAnimationFrame(() => syncClosedHotspot());
    } else if (routeBar && !routeBar.classList.contains("is-concealed")) {
      updateRouteUI(currentIndex, { immediate: true });
    }
  });

  window.addEventListener("keydown", (e) => {
    if (!isActive || isTransitioning || isCoachGuideOpen()) return;
    if (mrBackdrop && !mrBackdrop.hidden) {
      if (e.key === "Escape") closeMemoryReader();
      if (e.key === "ArrowRight") mrNextBtn?.click();
      if (e.key === "ArrowLeft") mrPrevBtn?.click();
      return;
    }
    if (e.key === "ArrowRight" || (e.key === "Enter" && isHeroMode)) handleNext();
    if (e.key === "ArrowLeft") handlePrev();
  });

  // Mobile horizontal touch swipe
  let touchStartX = 0;
  let touchStartY = 0;
  cardEl.addEventListener(
    "touchstart",
    (e) => {
      touchStartX = e.changedTouches[0].clientX;
      touchStartY = e.changedTouches[0].clientY;
    },
    { passive: true }
  );
  cardEl.addEventListener(
    "touchend",
    (e) => {
      if (!isActive || isTransitioning || isHeroMode) return;
      const dx = e.changedTouches[0].clientX - touchStartX;
      const dy = e.changedTouches[0].clientY - touchStartY;
      if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.4) {
        if (dx < 0) handleNext();
        else handlePrev();
      }
    },
    { passive: true }
  );

  buildRouteBar();

  return {
    prepare: library3D?.prepare,
    enter,
    hide,
    reset,
    goToStation,
  };
}
