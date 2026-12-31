import { gsap } from "gsap";
import { CONTENT } from "./content.js";
import { burstGoldSparkles } from "./sky.js";
import { initGallery3D } from "./gallery-3d.js";
import { showCoachGuide, hideCoachGuide, isCoachGuideOpen } from "./coach-guide.js";

/**
 * Step 3: Wishes Station (#scene-wishes)
 * Act A — 3D Golden Card Fan (Mano de póker dorada) for the 12 wishes of 2026:
 *         Cards deal out from a stacked deck into a curved 3D hand; hovering lifts
 *         and parts neighboring cards; clicking pulls the card to center-stage and
 *         flips it in true 3D to reveal the heirloom ivory reflection card!
 * Act B — 12 Interactive Floating Golden Sky Lanterns for 2027 (design-first editable slots)
 */

const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const ROMANS = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"];

const STATUS_META = {
  done: { glyph: "✓", short: "Cumplido", heading: "Sí o sí lo cumplimos", spark: "#ffe49e" },
  evolved: { glyph: "✦", short: "Casi cumplido", heading: "Creo que se cumplió", spark: "#ff8fa3" },
  pending: { glyph: "✧", short: "Pendiente", heading: "Quedó pendiente", spark: "#b8d4ff" },
};

const WISH_ICONS = {
  // 01 Conocer museos juntos — Classical museum pediment & columns
  "01": `<svg class="wish-emblem-svg" viewBox="0 0 28 28" fill="none" aria-hidden="true"><path d="M4 11L14 5L24 11H4Z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M7 11V20M11.6 11V20M16.4 11V20M21 11V20" stroke="currentColor" stroke-width="1.45" stroke-linecap="round"/><path d="M4.5 20.5H23.5M3.5 23H24.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>`,
  // 02 Ir de vacaciones — Airplane & sky arc
  "02": `<svg class="wish-emblem-svg" viewBox="0 0 28 28" fill="none" aria-hidden="true"><path d="M22.8 6.4L15.4 11.4L7.2 9.4L5.6 11L12.1 14.5L9.4 18.6L6.4 18.2L5.2 19.4L9.2 21L10.8 25L12 23.8L11.6 20.8L15.7 18.1L19.2 24.6L20.8 23L18.8 14.8L23.8 7.4C24.3 6.7 23.5 5.9 22.8 6.4Z" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/></svg>`,
  // 03 Maratones de películas — Classic cinema clapperboard
  "03": `<svg class="wish-emblem-svg" viewBox="0 0 28 28" fill="none" aria-hidden="true"><rect x="4.5" y="10.5" width="19" height="12.5" rx="2" stroke="currentColor" stroke-width="1.5"/><path d="M4.5 10.5L22.5 6.8L21.5 10.5" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M9 9.5L11.5 13M14.5 8.4L17 12.2M4.5 14H23.5" stroke="currentColor" stroke-width="1.35" stroke-linecap="round"/><path d="M12.2 16.4L16.4 18.5L12.2 20.6V16.4Z" fill="currentColor"/></svg>`,
  // 04 Aprender cosas nuevas — Open book with rising star
  "04": `<svg class="wish-emblem-svg" viewBox="0 0 28 28" fill="none" aria-hidden="true"><path d="M4.5 12C7.8 11.4 11.2 12.2 14 14.2C16.8 12.2 20.2 11.4 23.5 12V22C20.2 21.4 16.8 22.2 14 24C11.2 22.2 7.8 21.4 4.5 22V12Z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M14 14.2V23.8" stroke="currentColor" stroke-width="1.35"/><path d="M14 3.5L15 6.7L18.2 7.7L15 8.7L14 11.9L13 8.7L9.8 7.7L13 6.7L14 3.5Z" fill="currentColor"/></svg>`,
  // 05 Ir al gym juntos — Symmetrical minimalist dumbbell
  "05": `<svg class="wish-emblem-svg" viewBox="0 0 28 28" fill="none" aria-hidden="true"><path d="M9.5 14H18.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><rect x="6.5" y="9" width="3" height="10" rx="1.2" stroke="currentColor" stroke-width="1.45"/><rect x="18.5" y="9" width="3" height="10" rx="1.2" stroke="currentColor" stroke-width="1.45"/><path d="M4 11.2V16.8M24 11.2V16.8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>`,
  // 06 Días solo tú y yo — Intertwined twin hearts
  "06": `<svg class="wish-emblem-svg" viewBox="0 0 28 28" fill="none" aria-hidden="true"><path d="M11.2 21.2C6.8 18 4.4 15.1 4.4 11.9C4.4 9.6 6.2 7.8 8.4 7.8C9.8 7.8 11 8.5 11.7 9.6C12.4 8.5 13.6 7.8 15 7.8C17.2 7.8 19 9.6 19 11.9C19 15.1 16.6 18 11.2 21.2Z" stroke="currentColor" stroke-width="1.45" stroke-linejoin="round"/><path d="M16.8 22.2C21.2 19 23.6 16.1 23.6 12.9C23.6 10.6 21.8 8.8 19.6 8.8C18.5 8.8 17.5 9.3 16.8 10.1" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" opacity="0.82"/></svg>`,
  // 07 Cocinar juntos — Chef toque hat & little heart spark
  "07": `<svg class="wish-emblem-svg" viewBox="0 0 28 28" fill="none" aria-hidden="true"><path d="M8.5 16.5H19.5V21.5C19.5 22.1 19 22.5 18.4 22.5H9.6C9 22.5 8.5 22.1 8.5 21.5V16.5Z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M8.5 16.5C6.2 16.2 4.8 14.2 5.2 11.9C5.5 10 7.1 8.6 9 8.6C9.8 6.4 11.7 5 14 5C16.3 5 18.2 6.4 19 8.6C20.9 8.6 22.5 10 22.8 11.9C23.2 14.2 21.8 16.2 19.5 16.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/><path d="M11.5 19.5H16.5" stroke="currentColor" stroke-width="1.35" stroke-linecap="round"/></svg>`,
  // 08 Pueblos mágicos — Colonial arch bell-tower & evening star
  "08": `<svg class="wish-emblem-svg" viewBox="0 0 28 28" fill="none" aria-hidden="true"><path d="M7.5 22.5V13.5C7.5 10.2 10.4 7.8 14 7.8C17.6 7.8 20.5 10.2 20.5 13.5V22.5" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M11.2 22.5V16.2C11.2 14.7 12.4 13.5 14 13.5C15.6 13.5 16.8 14.7 16.8 16.2V22.5" stroke="currentColor" stroke-width="1.4"/><path d="M5 22.5H23M14 4.2V7.8M12.4 5.6H15.6" stroke="currentColor" stroke-width="1.45" stroke-linecap="round"/><circle cx="21.5" cy="6.2" r="1.15" fill="currentColor"/></svg>`,
  // 09 Ir a Six Flags — Roller coaster loop & star
  "09": `<svg class="wish-emblem-svg" viewBox="0 0 28 28" fill="none" aria-hidden="true"><path d="M3.5 21C6.2 21 7.8 11.5 11.2 11.5C14 11.5 14.5 18.2 17.5 18.2C20.2 18.2 21.2 10.5 24.5 10.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><path d="M8.5 15V22M14 14.5V22M20.5 14V22M3.5 22.5H24.5" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" opacity="0.82"/><path d="M18.2 5.2L19 7.2L21 8L19 8.8L18.2 10.8L17.4 8.8L15.4 8L17.4 7.2L18.2 5.2Z" fill="currentColor"/></svg>`,
  // 10 Ir a los go-karts — Crossed racing flags
  "10": `<svg class="wish-emblem-svg" viewBox="0 0 28 28" fill="none" aria-hidden="true"><path d="M7.5 22.5L13.5 7.5M20.5 22.5L14.5 7.5" stroke="currentColor" stroke-width="1.55" stroke-linecap="round"/><path d="M13 8.5C15.8 7.2 18.8 9.2 22 8.2L20 14C16.8 15 13.8 13 11 14.3" stroke="currentColor" stroke-width="1.45" stroke-linejoin="round"/><path d="M15 8.5C12.2 7.2 9.2 9.2 6 8.2L8 14C11.2 15 14.2 13 17 14.3" stroke="currentColor" stroke-width="1.45" stroke-linejoin="round"/></svg>`,
  // 11 Bailar juntos — Graceful music notes & sparkle
  "11": `<svg class="wish-emblem-svg" viewBox="0 0 28 28" fill="none" aria-hidden="true"><path d="M11.5 19.5V8.8L21 6.5V17.2" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round"/><path d="M11.5 12L21 9.7" stroke="currentColor" stroke-width="1.3" opacity="0.72"/><circle cx="9.2" cy="20" r="2.5" stroke="currentColor" stroke-width="1.5"/><circle cx="18.7" cy="17.8" r="2.5" stroke="currentColor" stroke-width="1.5"/><path d="M6.5 6.8L7.1 8.4L8.7 9L7.1 9.6L6.5 11.2L5.9 9.6L4.3 9L5.9 8.4L6.5 6.8Z" fill="currentColor"/></svg>`,
  // 12 Cumplir un sueño tuyo — Shooting star constellation
  "12": `<svg class="wish-emblem-svg" viewBox="0 0 28 28" fill="none" aria-hidden="true"><path d="M18.2 5.2L19.6 9.4L23.8 10.8L19.6 12.2L18.2 16.4L16.8 12.2L12.6 10.8L16.8 9.4L18.2 5.2Z" stroke="currentColor" stroke-width="1.35" stroke-linejoin="round" fill="currentColor" fill-opacity="0.22"/><path d="M13 14.5C9.5 16.5 6.6 19.2 4.5 22.5M10.5 12.5C8 14 5.8 15.8 4.2 17.8M15.8 17.5C13.5 19.4 11.2 21.2 9.4 23" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>`,
};

function getWishIcon(w) {
  const key = String(w?.id || "").padStart(2, "0");
  return WISH_ICONS[key] || WISH_ICONS["12"];
}

const NEW_WISH_ICONS = {
  // 01 Montar a caballo — Elegant horseshoe & star
  "01": `<svg class="wish-emblem-svg" viewBox="0 0 28 28" fill="none" aria-hidden="true"><path d="M8 7.5V15C8 19.2 10.7 22.2 14 22.2C17.3 22.2 20 19.2 20 15V7.5" stroke="currentColor" stroke-width="1.65" stroke-linecap="round"/><path d="M6.2 7.5H9.8M18.2 7.5H21.8" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><path d="M14 5.2L14.9 7.8L17.5 8.7L14.9 9.6L14 12.2L13.1 9.6L10.5 8.7L13.1 7.8L14 5.2Z" fill="currentColor"/></svg>`,
  // 02 Más juguetes juntos — Minimalist LEGO brick & sparkle
  "02": `<svg class="wish-emblem-svg" viewBox="0 0 28 28" fill="none" aria-hidden="true"><rect x="4.5" y="12" width="19" height="10" rx="2" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M8 12V9.5C8 8.7 8.7 8 9.5 8H11.5C12.3 8 13 8.7 13 9.5V12M15 12V9.5C15 8.7 15.7 8 16.5 8H18.5C19.3 8 20 8.7 20 9.5V12" stroke="currentColor" stroke-width="1.45" stroke-linejoin="round"/><path d="M14 3.2L14.7 5.2L16.7 5.9L14.7 6.6L14 8.6L13.3 6.6L11.3 5.9L13.3 5.2L14 3.2Z" fill="currentColor"/></svg>`,
  // 03 Tatuarnos juntos — Fine-line ink nib & tiny heart
  "03": `<svg class="wish-emblem-svg" viewBox="0 0 28 28" fill="none" aria-hidden="true"><path d="M18.8 5.2L22.8 9.2L12.6 19.4L7 21L8.6 15.4L18.8 5.2Z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M16 8L20 12" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/><path d="M19.2 19.2C18.5 18.2 17 18.4 16.8 19.6C16.6 20.8 18.4 22.1 19.2 22.8C20 22.1 21.8 20.8 21.6 19.6C21.4 18.4 19.9 18.2 19.2 19.2Z" fill="currentColor"/></svg>`,
  // 04 Más películas — Cinema clapperboard
  "04": WISH_ICONS["03"],
  // 05 Más citas solo nosotros dos — Intertwined twin hearts
  "05": WISH_ICONS["06"],
  // 06 Conocer cafeterías — Steaming artisan coffee cup
  "06": `<svg class="wish-emblem-svg" viewBox="0 0 28 28" fill="none" aria-hidden="true"><path d="M6.5 12H18.5V17.2C18.5 20.1 16.1 22.2 12.5 22.2C8.9 22.2 6.5 20.1 6.5 17.2V12Z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M18.5 13.5H20.8C22 13.5 23 14.5 23 15.7C23 16.9 22 17.9 20.8 17.9H18.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><path d="M10 8.8C10 7.4 11.2 7 11.2 5.5M14.2 8.8C14.2 7.4 15.4 7 15.4 5.5" stroke="currentColor" stroke-width="1.35" stroke-linecap="round"/><path d="M5.5 23.5H19.5" stroke="currentColor" stroke-width="1.45" stroke-linecap="round"/></svg>`,
  // 07 Nuevos lugares juntos — Compass rose
  "07": `<svg class="wish-emblem-svg" viewBox="0 0 28 28" fill="none" aria-hidden="true"><circle cx="14" cy="14" r="9.5" stroke="currentColor" stroke-width="1.45"/><polygon points="14,7.2 16.2,14 14,20.8 11.8,14" stroke="currentColor" stroke-width="1.35" fill="currentColor" fill-opacity="0.18"/><circle cx="14" cy="14" r="1.5" fill="currentColor"/></svg>`,
  // 08 Cuatrimotos — Mountain adventure & trail
  "08": `<svg class="wish-emblem-svg" viewBox="0 0 28 28" fill="none" aria-hidden="true"><path d="M4 21L10.8 9.2L15.4 16.5L18.4 12.2L24 21H4Z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M8.5 13.2L10.8 14.5L12.8 12.8" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/><circle cx="20.5" cy="7.5" r="1.6" fill="currentColor"/></svg>`,
  // 09 Tragos y karaoke — Vintage microphone & notes
  "09": `<svg class="wish-emblem-svg" viewBox="0 0 28 28" fill="none" aria-hidden="true"><rect x="10.5" y="5" width="7" height="11" rx="3.5" stroke="currentColor" stroke-width="1.5"/><path d="M7.5 13.5C7.5 17.1 10.4 19.6 14 19.6C17.6 19.6 20.5 17.1 20.5 13.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><path d="M14 19.6V23.2M10.8 23.2H17.2" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><path d="M10.8 9.5H17.2M10.8 12H17.2" stroke="currentColor" stroke-width="1.15" opacity="0.65"/></svg>`,
  // 10 Pintar juntos — Artist palette & brush
  "10": `<svg class="wish-emblem-svg" viewBox="0 0 28 28" fill="none" aria-hidden="true"><path d="M14 5C8.8 5 4.8 8.8 4.8 13.8C4.8 18.8 8.7 22.8 13.8 22.8C15.6 22.8 16.8 21.6 16.8 20.2C16.8 19.4 16.4 18.7 16 18.2C15.6 17.7 16 17 16.7 17H19.4C21.6 17 23.2 15.3 23.2 13.2C23.2 8.6 19.1 5 14 5Z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><circle cx="9.6" cy="12" r="1.25" fill="currentColor"/><circle cx="13.2" cy="9.4" r="1.25" fill="currentColor"/><circle cx="17.6" cy="10.4" r="1.25" fill="currentColor"/><circle cx="10.4" cy="16.4" r="1.25" fill="currentColor"/></svg>`,
  // 11 Pendientes 2026 — Twin sparkling stars
  "11": `<svg class="wish-emblem-svg" viewBox="0 0 28 28" fill="none" aria-hidden="true"><path d="M12 4.8L13.8 10.6L19.6 12.4L13.8 14.2L12 20L10.2 14.2L4.4 12.4L10.2 10.6L12 4.8Z" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round" fill="currentColor" fill-opacity="0.16"/><path d="M20.2 15.8L21.1 18.4L23.7 19.3L21.1 20.2L20.2 22.8L19.3 20.2L16.7 19.3L19.3 18.4L20.2 15.8Z" fill="currentColor"/></svg>`,
  // 12 Cumplir un nuevo sueño tuyo — Shooting star
  "12": WISH_ICONS["12"],
};

export function initWishesScene({ onComplete, onReturnToHub, magicParticles, train3D } = {}) {
  const sceneEl = document.getElementById("scene-wishes");
  const actPast = document.getElementById("wishes-act-past");
  const actNew = document.getElementById("wishes-act-new");

  // Act A nodes (3D Card Fan)
  const pastBadge = document.getElementById("wishes-past-badge");
  const pastTitle = document.getElementById("wishes-past-title");
  const pastSubtitle = document.getElementById("wishes-past-subtitle");
  const fanStage = document.getElementById("card-fan-stage");
  const fanDeck = document.getElementById("card-fan-deck");
  const fanDeckPrompt = document.getElementById("fan-deck-prompt");
  const fanBackdrop = document.getElementById("fan-spotlight-backdrop");
  const fanCardModal = document.getElementById("fan-spotlight-card");
  const fsCloseBtn = document.getElementById("fs-close-btn");
  const fsBackBtn = document.getElementById("fs-back-btn");
  const fsPrevBtn = document.getElementById("fs-prev-btn");
  const fsNextBtn = document.getElementById("fs-next-btn");
  const fsStatusPill = document.getElementById("fs-status-pill");
  const fsCornerNum = document.getElementById("fs-corner-num");
  const fsCornerRoman = document.getElementById("fs-corner-roman");
  const fsSealGlyph = document.getElementById("fs-seal-glyph");
  const fsNum = document.getElementById("fs-num");
  const fsTitle = document.getElementById("fs-title");
  const fsNote = document.getElementById("fs-note");
  const pastPrevBtn = document.getElementById("past-prev-btn");
  const pastNextBtn = document.getElementById("past-next-btn");
  const toNewBtn = document.getElementById("wishes-to-new-btn");

  // Act B nodes (REAL 3D WebGL Midnight Express 2027 — 12 Projected Windows)
  const newBadge = document.getElementById("wishes-new-badge");
  const newTitle = document.getElementById("wishes-new-title");
  const newSubtitle = document.getElementById("wishes-new-subtitle");
  const expressStage = document.getElementById("express-stage");
  const pinsLayer = document.getElementById("exp3d-pins-layer");
  const mobilePanBar = document.getElementById("exp3d-mobile-pan");
  const counterPill = document.getElementById("wishes-counter-pill");
  const lightAllBtn = document.getElementById("wishes-light-all-btn");
  const backPastBtn = document.getElementById("wishes-back-past-btn");
  const continueBtn = document.getElementById("wishes-continue-btn");

  // Modal nodes (for Act B lanterns)
  const modalBackdrop = document.getElementById("wish-modal-backdrop");
  const modalCard = document.getElementById("wish-modal-card");
  const modalClose = document.getElementById("wish-modal-close");
  const modalBadge = document.getElementById("wish-modal-badge");
  const modalCrest = document.getElementById("wish-modal-crest");
  const modalTitle = document.getElementById("wish-modal-title");
  const modalSubtitle = document.getElementById("wish-modal-subtitle");
  const modalNote = document.getElementById("wish-modal-note");
  const modalPrev = document.getElementById("wish-modal-prev");
  const modalNext = document.getElementById("wish-modal-next");
  const modalSeal = document.getElementById("wish-modal-seal");

  if (!sceneEl || !actPast || !actNew || !fanDeck || !pinsLayer) return null;

  const gallery3D = initGallery3D("gallery-3d-canvas");

  const cfg = CONTENT.wishes || {};
  const pastWishes = cfg.pastWishes || [];
  const newWishes = cfg.newWishes || [];

  let isActive = false;
  let activeAct = "past"; // past | new
  let fanCards = [];
  let isDeckStacked = true;
  let hoveredIdx = -1;
  let flippedIdx = -1;
  let reachedLastCard = false;
  let starsEndTimer = null;
  let lanternsEndTimer = null;
  let litSet = new Set();
  let lanternButtons = [];
  let modalIndex = -1;
  let pinTrackRaf = null;

  function resolveStatus(w) {
    if (w.status && STATUS_META[w.status]) return w.status;
    return w.done ? "done" : "pending";
  }

  function hydrateCopy() {
    if (pastBadge) {
      const b = (cfg.pastBadge || "").trim();
      pastBadge.textContent = b ? `✦  ${b}  ✦` : "";
      pastBadge.hidden = !b;
    }
    if (pastTitle) pastTitle.textContent = cfg.pastTitle || "Los 12 deseos de hace un año";
    if (pastSubtitle) pastSubtitle.textContent = cfg.pastSubtitle || "";
    if (toNewBtn) {
      const span = toNewBtn.querySelector("span");
      if (span) span.textContent = onReturnToHub ? "Seguimos con el viaje" : (cfg.pastCta || "Encender 12 nuevos deseos 2027");
    }

    if (newBadge) {
      const nb = (cfg.newBadge || "").trim();
      newBadge.textContent = nb ? `✦  ${nb}  ✦` : "";
      newBadge.hidden = !nb;
    }
    if (newTitle) newTitle.textContent = cfg.newTitle || "Nuestros 12 deseos para el 2027";
    if (newSubtitle) newSubtitle.textContent = cfg.newSubtitle || "";
    if (lightAllBtn) lightAllBtn.textContent = cfg.lightAllLabel || "Iluminar todo el tren";
    if (continueBtn) {
      const span = continueBtn.querySelector("span");
      if (span) span.textContent = onReturnToHub ? "Seguimos con el viaje" : (cfg.continueCta || "Continuar a tu carta");
    }
  }

  // Two six-card poker hands in portrait, one wide hand in landscape.
  let fanLayout;
  function measureFanSpread() {
    const width = fanDeck.clientWidth;
    const height = fanDeck.clientHeight;
    if (!width || !height) return fanLayout;
    const rows = (width < 680 && height > 210) || height > width * 0.65 ? 2 : 1;
    const cols = fanCards.length / rows;
    const angle = rows === 2 ? 10 : 14;
    const cardWidth = Math.min(164, width / (rows === 2 ? 3.65 : 6.7), (height / rows - 12) / 1.84);
    const cardHeight = cardWidth * 1.48;
    const span = Math.min(width - cardWidth * 1.42, (cols - 1) * cardWidth * 0.72);
    const dy = Math.min(height / rows, cardHeight * 1.22 + 8);
    fanLayout = { cols, dx: span / (cols - 1), dy, rows, angle, arch: cardHeight * 0.12 };
    fanDeck.style.setProperty("--dealt-width", `${cardWidth}px`);
    fanDeck.style.setProperty("--dealt-height", `${cardHeight}px`);
    fanDeck.classList.toggle("is-double", rows === 2);
    return fanLayout;
  }

  function getFanPose(i, { cols, rows, dx, dy, angle, arch }, hoverIdx = -1) {
    const column = i % cols - (cols - 1) / 2;
    const row = Math.floor(i / cols) - (rows - 1) / 2;
    const norm = column * 2 / (cols - 1);
    const hover = i === hoverIdx;
    return {
      x: column * dx,
      y: row * dy + (norm * norm - 0.5) * arch - (hover ? 5 : 0),
      rot: norm * angle * (hover ? 0.4 : 1),
      scale: hover ? 1.04 : 1,
      z: hover ? 36 : 10 + Math.round((1 - Math.abs(norm)) * 10),
    };
  }

  function applyStackedPose({ hovered = false, duration = 0.42 } = {}) {
    const mid = (fanCards.length - 1) * 0.5;
    fanCards.forEach((card, i) => {
      const rel = i - mid;
      card.classList.remove("is-hovered");
      card.style.zIndex = String(10 + i);
      gsap.to(card, {
        x: hovered ? rel * 3.8 : rel * 0.75,
        y: hovered ? -18 - i * 1.4 : -6 - i * 1.35,
        rotation: hovered ? rel * 1.55 : rel * 0.55,
        scale: hovered ? 1.04 : 0.98,
        opacity: 1,
        duration: prefersReducedMotion ? 0 : duration,
        ease: "power2.out",
        overwrite: "auto",
      });
    });
  }

  function spreadDeck() {
    if (!isDeckStacked) return;
    isDeckStacked = false;
    fanStage?.classList.remove("is-stacked");

    const deckRect = fanDeck.getBoundingClientRect();
    const spread = measureFanSpread();
    if (!spread) return;
    const deckCx = deckRect.left + deckRect.width * 0.5;
    const deckCy = deckRect.top + deckRect.height * 0.5;
    burstGoldSparkles(deckCx, deckCy, 26, "#ffe69e");
    burstGoldSparkles(deckCx, deckCy, 16, "#ff8fa3");
    burstGoldSparkles(deckCx, deckCy, 14, "#a6ccff");

    if (prefersReducedMotion) {
      applyFanLayout({ duration: 0 });
      return;
    }

    fanCards.forEach((card, i) => {
      const pose = getFanPose(i, spread);
      card.style.zIndex = String(pose.z);
      gsap.to(card, {
        x: pose.x,
        y: pose.y,
        rotation: pose.rot,
        scale: pose.scale,
        opacity: 1,
        duration: 0.86,
        delay: i * 0.04,
        ease: "power3.out",
        overwrite: "auto",
      });
    });

    // Celebratory golden twinkle over the fulfilled gold cards once fanned out!
    setTimeout(() => {
      if (!isActive || activeAct !== "past" || isDeckStacked) return;
      fanCards.forEach((card, idx) => {
        if (resolveStatus(pastWishes[idx]) === "done") {
          const r = card.getBoundingClientRect();
          burstGoldSparkles(r.left + r.width * 0.5, r.top + r.height * 0.35, 16, "#ffe49e");
        }
      });
    }, 900);
  }

  function applyFanLayout({ duration = 0.52, stagger = 0, ease = "power3.out" } = {}) {
    if (isDeckStacked) {
      applyStackedPose({ hovered: false, duration });
      return;
    }
    const spread = fanLayout || measureFanSpread();
    if (!spread) return;
    fanCards.forEach((card, i) => {
      const isSelected = i === flippedIdx;
      card.classList.toggle("is-hovered", i === hoveredIdx && !isSelected);
      const pose = getFanPose(i, spread, flippedIdx >= 0 ? -1 : hoveredIdx);
      card.style.zIndex = String(isSelected ? 38 : pose.z);
      gsap.to(card, {
        x: pose.x,
        y: pose.y,
        rotation: isSelected ? 0 : pose.rot,
        scale: pose.scale,
        opacity: flippedIdx >= 0 ? (isSelected ? 0.25 : 0.45) : 1,
        duration: prefersReducedMotion ? 0 : duration,
        delay: prefersReducedMotion ? 0 : stagger * i,
        ease,
        overwrite: "auto",
      });
    });
  }

  function highlightNewWishesCta() {
    if (!toNewBtn) return;
    toNewBtn.classList.add("is-ready");
    const r = toNewBtn.getBoundingClientRect();
    burstGoldSparkles(r.left + r.width * 0.5, r.top + r.height * 0.5, 32, "#ffe69e");
    toNewBtn.focus({ preventScroll: true });
  }

  function triggerPaperGlint() {
    if (!fanCardModal || prefersReducedMotion) return;
    fanCardModal.classList.remove("is-glinting");
    void fanCardModal.offsetWidth;
    fanCardModal.classList.add("is-glinting");
  }

  function hydrateSpotlightCard(idx) {
    const w = pastWishes[idx];
    if (!w || !fanCardModal) return;
    const st = resolveStatus(w);
    const meta = STATUS_META[st];
    const isLast = idx >= pastWishes.length - 1;
    if (isLast) reachedLastCard = true;

    fanCardModal.classList.remove("status-done", "status-evolved", "status-pending");
    fanCardModal.classList.add(`status-${st}`);
    fanCardModal.classList.toggle("is-last-card", isLast);

    if (fsCornerNum) fsCornerNum.textContent = String(w.id).padStart(2, "0");
    if (fsCornerRoman) fsCornerRoman.textContent = ROMANS[idx] || String(w.id);
    if (fsStatusPill) fsStatusPill.textContent = meta.heading;
    if (fsSealGlyph) fsSealGlyph.innerHTML = getWishIcon(w, st);
    if (fsNum) fsNum.textContent = `Carta ${String(w.id).padStart(2, "0")} de ${pastWishes.length} · 2026`;
    if (fsTitle) fsTitle.textContent = w.label;
    if (fsNote) {
      fsNote.textContent = `“${w.note || w.subtitle || ""}”`;
      fsNote.scrollTop = 0;
    }

    if (fsPrevBtn) fsPrevBtn.disabled = idx <= 0;
    if (fsNextBtn) {
      fsNextBtn.classList.toggle("is-finish-next", isLast);
      fsNextBtn.setAttribute("aria-label", isLast ? "Cerrar y encender 2027" : "Siguiente carta");
    }
    if (fsBackBtn) {
      fsBackBtn.textContent = isLast
        ? (onReturnToHub ? "Cerrar y seguir el viaje" : "Cerrar y encender 2027")
        : "Regresar al abanico";
    }
  }

  function flipCard(idx) {
    if (idx < 0 || idx >= pastWishes.length) return;
    const wasOpen = flippedIdx >= 0 && fanBackdrop && !fanBackdrop.hidden;
    flippedIdx = idx;
    hoveredIdx = -1;

    hydrateSpotlightCard(idx);
    applyFanLayout({ duration: 0.42, ease: "power2.out" });

    const w = pastWishes[idx];
    const st = resolveStatus(w);
    const meta = STATUS_META[st];
    burstGoldSparkles(window.innerWidth * 0.5, window.innerHeight * 0.5, st === "done" ? 26 : 16, meta.spark);
    // Tint the live 3D train chimney smoke to match the opened card's jewel color!
    const smokeHex = st === "done" ? "#f6d98a" : st === "evolved" ? "#f2728b" : "#96bcf5";
    train3D?.setThemeColors?.({ smoke: smokeHex, ember: meta.spark, rim: smokeHex });
    train3D?.emitCardBirthPlume?.();

    if (!fanBackdrop || !fanCardModal) return;

    if (!wasOpen) {
      fanBackdrop.hidden = false;
      if (prefersReducedMotion) {
        gsap.set([fanBackdrop, fanCardModal], { opacity: 1, scale: 1, rotationY: 0, y: 0 });
        return;
      }
      gsap.killTweensOf([fanBackdrop, fanCardModal]);
      gsap.fromTo(fanBackdrop, { opacity: 0 }, { opacity: 1, duration: 0.28, ease: "power2.out" });
      gsap.fromTo(
        fanCardModal,
        { opacity: 0, scale: 0.72, rotationY: -95, y: 28 },
        {
          opacity: 1,
          scale: 1,
          rotationY: 0,
          y: 0,
          duration: 0.58,
          ease: "back.out(1.3)",
          onComplete: () => {
            triggerPaperGlint();
            magicParticles?.setAmbientFocus(fanCardModal.getBoundingClientRect(), meta.spark);
          },
        }
      );
    } else if (!prefersReducedMotion) {
      // Silky 3D flip swap directly at center-stage when cycling ← / →!
      gsap.killTweensOf(fanCardModal);
      gsap.fromTo(
        fanCardModal,
        { scale: 0.92, rotationY: -72, opacity: 0.48 },
        {
          scale: 1,
          rotationY: 0,
          opacity: 1,
          duration: 0.44,
          ease: "back.out(1.25)",
          onComplete: () => {
            triggerPaperGlint();
            magicParticles?.setAmbientFocus(fanCardModal.getBoundingClientRect(), meta.spark);
          },
        }
      );
    }
  }

  function closeFlippedCard({ highlightCta = false } = {}) {
    if (flippedIdx < 0 && (!fanBackdrop || fanBackdrop.hidden)) return;
    const shouldCelebrate = highlightCta || (reachedLastCard && flippedIdx === pastWishes.length - 1);
    flippedIdx = -1;
    applyFanLayout({ duration: 0.46, ease: "power3.out" });

    if (!fanBackdrop || !fanCardModal) return;
    if (prefersReducedMotion) {
      fanBackdrop.hidden = true;
      magicParticles?.setAmbientFocus(null, "#ecc875");
      if (shouldCelebrate) highlightNewWishesCta();
      return;
    }

    gsap.killTweensOf([fanBackdrop, fanCardModal]);
    gsap.to(fanCardModal, {
      opacity: 0,
      scale: 0.8,
      rotationY: 45,
      y: 22,
      duration: 0.26,
      ease: "power2.in",
    });
    gsap.to(fanBackdrop, {
      opacity: 0,
      duration: 0.28,
      ease: "power2.in",
      onComplete: () => {
        fanBackdrop.hidden = true;
        magicParticles?.setAmbientFocus(null, "#ecc875");
        if (shouldCelebrate) highlightNewWishesCta();
      },
    });
  }

  function buildCardFan() {
    fanDeck.innerHTML = "";

    fanCards = pastWishes.map((w, idx) => {
      const st = resolveStatus(w);
      const meta = STATUS_META[st];

      const card = document.createElement("button");
      card.type = "button";
      card.className = `fan-card status-${st}`;
      card.style.setProperty("--card-sweep-delay", `${(idx * 0.48).toFixed(2)}s`);
      card.setAttribute("aria-label", `Deseo ${w.id}: ${w.label}. ${meta.heading}.`);
      card.innerHTML = `
        <div class="fan-card-inner">
          <!-- Front face: Theory11-inspired Collector's Foil Poker Card -->
          <div class="fan-card-face fan-card-face-front">
            <svg class="fc-watermark" viewBox="0 0 164 242" fill="none" aria-hidden="true">
              <circle cx="82" cy="121" r="56" stroke="currentColor" stroke-width="0.65" />
              <circle cx="82" cy="121" r="44" stroke="currentColor" stroke-width="0.55" stroke-dasharray="2 4" />
              <path d="M82 44V198M22 121H142" stroke="currentColor" stroke-width="0.45" opacity="0.55" />
              <polygon points="82,56 124,121 82,186 40,121" stroke="currentColor" stroke-width="0.55" fill="none" />
            </svg>
            <div class="fan-card-frame" aria-hidden="true">
              <svg class="fc-corner fc-c-tl" viewBox="0 0 16 16" fill="none"><path d="M1 15V4.5C1 2.6 2.6 1 4.5 1H15" stroke="currentColor" stroke-width="1.25"/><circle cx="4.5" cy="4.5" r="1.2" fill="currentColor"/></svg>
              <svg class="fc-corner fc-c-tr" viewBox="0 0 16 16" fill="none"><path d="M15 15V4.5C15 2.6 13.4 1 11.5 1H1" stroke="currentColor" stroke-width="1.25"/><circle cx="11.5" cy="4.5" r="1.2" fill="currentColor"/></svg>
              <svg class="fc-corner fc-c-bl" viewBox="0 0 16 16" fill="none"><path d="M1 1V11.5C1 13.4 2.6 15 4.5 15H15" stroke="currentColor" stroke-width="1.25"/><circle cx="4.5" cy="11.5" r="1.2" fill="currentColor"/></svg>
              <svg class="fc-corner fc-c-br" viewBox="0 0 16 16" fill="none"><path d="M15 1V11.5C15 13.4 13.4 15 11.5 15H1" stroke="currentColor" stroke-width="1.25"/><circle cx="11.5" cy="11.5" r="1.2" fill="currentColor"/></svg>
            </div>
            <div class="fan-card-sheen" aria-hidden="true"></div>
            <div class="fc-corner-index fc-idx-tl" aria-hidden="true">
              <span class="fc-idx-num">${w.id}</span>
              <span class="fc-idx-suit">${st === "done" ? "✦" : st === "evolved" ? "♥" : "◆"}</span>
            </div>
            <div class="fc-corner-index fc-idx-br" aria-hidden="true">
              <span class="fc-idx-num">${w.id}</span>
              <span class="fc-idx-suit">${st === "done" ? "✦" : st === "evolved" ? "♥" : "◆"}</span>
            </div>
            <div class="fc-center">
              <span class="fc-roman">${ROMANS[idx] || w.id}</span>
              <div class="fc-medallion">
                ${getWishIcon(w, st)}
              </div>
              <h3 class="fc-title">${w.label}</h3>
              <span class="fc-center-rule" aria-hidden="true"></span>
              <span class="fc-status-label">${meta.short}</span>
            </div>
          </div>

          <!-- Back face: warm heirloom ivory parchment reflection -->
          <div class="fan-card-face fan-card-face-back">
            <div class="fan-card-frame" aria-hidden="true"></div>
            <span class="fb-badge">${meta.glyph} ${meta.heading}</span>
            <div class="fb-body">
              <span class="fb-num">DESEO ${w.id} · 2026</span>
              <h3 class="fb-title">${w.label}</h3>
              <span class="fb-divider" aria-hidden="true"></span>
              <p class="fb-note">“${w.note || w.subtitle || ""}”</p>
            </div>
            <span class="fb-close-hint">Toca para cerrar</span>
          </div>
        </div>
      `;

      card.addEventListener("mouseenter", () => {
        if (flippedIdx >= 0 || !isActive || activeAct !== "past") return;
        if (isDeckStacked) {
          applyStackedPose({ hovered: true, duration: 0.32 });
          return;
        }
        hoveredIdx = idx;
        applyFanLayout({ duration: 0.34, ease: "power2.out" });
      });

      card.addEventListener("mouseleave", () => {
        if (isDeckStacked) {
          applyStackedPose({ hovered: false, duration: 0.36 });
          return;
        }
        if (flippedIdx >= 0 || hoveredIdx !== idx) return;
        hoveredIdx = -1;
        applyFanLayout({ duration: 0.38, ease: "power2.out" });
      });

      card.addEventListener("click", (e) => {
        e.stopPropagation();
        if (isDeckStacked) {
          spreadDeck();
          return;
        }
        flipCard(idx);
      });

      fanDeck.appendChild(card);
      return card;
    });
  }

  function dealFanEntrance() {
    hoveredIdx = -1;
    flippedIdx = -1;
    isDeckStacked = true;
    fanStage?.classList.add("is-stacked");
    if (fanBackdrop) fanBackdrop.hidden = true;

    if (prefersReducedMotion) {
      applyStackedPose({ hovered: false, duration: 0 });
      return;
    }

    // Arrive cleanly as a single thick 3D collector's deck resting over the Gallery console, waiting for click!
    const mid = (fanCards.length - 1) * 0.5;
    fanCards.forEach((card, i) => {
      const inner = card.querySelector(".fan-card-inner");
      gsap.killTweensOf([card, inner]);
      gsap.set(card, {
        x: (i - mid) * 0.75,
        y: 52 - i * 1.35,
        rotation: (i - mid) * 0.55,
        scale: 0.84,
        opacity: 0,
        zIndex: 10 + i,
      });
      if (inner) gsap.set(inner, { rotationY: 0 });
    });

    fanCards.forEach((card, i) => {
      gsap.to(card, {
        y: -6 - i * 1.35,
        scale: 0.98,
        opacity: 1,
        duration: 0.56,
        delay: i * 0.028,
        ease: "power3.out",
        overwrite: "auto",
      });
    });
  }

  // =========================================================
  // ACT B — REAL 3D WEBGL MIDNIGHT EXPRESS 2027 (12 Projected Windows)
  // =========================================================

  function stopPinTracking() {
    if (pinTrackRaf) {
      cancelAnimationFrame(pinTrackRaf);
      pinTrackRaf = null;
    }
    if (pinsLayer) pinsLayer.hidden = true;
  }

  function syncWindowPins() {
    if (!isActive || activeAct !== "new") {
      stopPinTracking();
      return;
    }
    const rects = train3D?.getWishWindowScreenRects?.() || [];
    if (rects.length) {
      const vw = window.innerWidth;
      for (let i = 0; i < lanternButtons.length; i++) {
        const btn = lanternButtons[i];
        const r = rects[i];
        if (!btn || !r) continue;
        btn.style.left = `${r.x.toFixed(1)}px`;
        btn.style.top = `${r.y.toFixed(1)}px`;
        btn.style.width = `${r.width.toFixed(1)}px`;
        btn.style.height = `${r.height.toFixed(1)}px`;
        btn.style.opacity = r.x < -30 || r.x > vw + 30 ? "0" : "1";
      }
    }
    pinTrackRaf = requestAnimationFrame(syncWindowPins);
  }

  function startPinTracking() {
    stopPinTracking();
    if (pinsLayer) pinsLayer.hidden = false;
    pinTrackRaf = requestAnimationFrame(syncWindowPins);
  }

  function updateCounterUI() {
    const count = litSet.size;
    const total = newWishes.length || 12;
    if (counterPill) {
      counterPill.textContent = `${String(count).padStart(2, "0")} / ${String(total).padStart(2, "0")} iluminadas`;
    }
    if (lightAllBtn) {
      lightAllBtn.disabled = count >= total;
      lightAllBtn.style.opacity = count >= total ? "0.45" : "1";
    }
    train3D?.setWishTrainAllLit?.(count >= total);
  }

  function buildLanterns() {
    pinsLayer.innerHTML = "";
    lanternButtons = newWishes.map((w, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "exp3d-win-pin";
      btn.setAttribute("aria-label", `Ventana ${w.number}`);

      const tooltipText = w.title?.trim() ? w.title.trim() : `Deseo ${idx + 1}`;
      btn.innerHTML = `
        <span class="exp3d-pin-tooltip">${tooltipText}</span>
        <span class="exp3d-pin-num">${idx + 1}</span>
      `;

      btn.addEventListener("mouseenter", () => {
        if (isActive && activeAct === "new") train3D?.setWishWindowHover?.(idx, true);
      });
      btn.addEventListener("mouseleave", () => {
        train3D?.setWishWindowHover?.(idx, false);
      });
      btn.addEventListener("focus", () => {
        if (isActive && activeAct === "new") train3D?.setWishWindowHover?.(idx, true);
      });
      btn.addEventListener("blur", () => {
        train3D?.setWishWindowHover?.(idx, false);
      });
      btn.addEventListener("click", () => {
        igniteLantern(idx, { openModal: true });
      });

      pinsLayer.appendChild(btn);
      return btn;
    });

    updateCounterUI();
  }

  function hydrateModal(index) {
    const w = newWishes[index];
    if (!w) return;
    modalIndex = index;

    if (modalBadge) {
      modalBadge.textContent = w.tag?.trim()
        ? `Ventana ${w.number} · ${w.tag.trim()}`
        : `Ventana ${w.number} · 2027`;
    }

    if (modalCrest) {
      const key = String(w.number || "").padStart(2, "0");
      modalCrest.innerHTML = NEW_WISH_ICONS[key] || NEW_WISH_ICONS["12"];
    }

    const hasTitle = Boolean(w.title && w.title.trim());
    if (modalTitle) {
      modalTitle.textContent = hasTitle ? w.title : `Deseo ${w.number} · Para el 2027`;
      modalTitle.classList.toggle("is-placeholder", !hasTitle);
    }

    const hasSub = Boolean(w.subtitle && w.subtitle.trim());
    if (modalSubtitle) {
      modalSubtitle.textContent = hasSub ? w.subtitle : "Espacio editable para el subtítulo";
      modalSubtitle.style.opacity = hasSub ? "1" : "0.52";
    }

    const hasNote = Boolean(w.note && w.note.trim());
    if (modalNote) {
      modalNote.textContent = hasNote
        ? w.note
        : "Aquí irá tu deseo o promesa especial para vivir juntos en 2027…";
      modalNote.classList.toggle("is-placeholder", !hasNote);
      modalNote.parentElement.scrollTop = 0;
    }
  }

  function openModal(index) {
    if (!modalBackdrop || !modalCard) return;
    const modalShell = modalCard.closest(".wish-window-shell") || modalCard;
    hydrateModal(index);
    train3D?.focusWishWindow?.(index, { duration: 0.78 });
    modalBackdrop.hidden = false;

    if (prefersReducedMotion) {
      gsap.set([modalBackdrop, modalShell], { opacity: 1, scale: 1, y: 0 });
      return;
    }

    gsap.killTweensOf([modalBackdrop, modalShell]);
    gsap.fromTo(modalBackdrop, { opacity: 0 }, { opacity: 1, duration: 0.28, ease: "power2.out" });
    gsap.fromTo(
      modalShell,
      { opacity: 0, y: 24, scale: 0.92 },
      {
        opacity: 1,
        y: 0,
        scale: 1,
        duration: 0.44,
        ease: "back.out(1.4)",
        onComplete: () => {
          magicParticles?.setAmbientFocus(modalCard.getBoundingClientRect(), "#f6d47a");
        },
      }
    );
  }

  function closeModal() {
    if (!modalBackdrop || modalBackdrop.hidden) return;
    const modalShell = modalCard?.closest(".wish-window-shell") || modalCard;
    const prevIdx = modalIndex;
    modalIndex = -1;
    train3D?.focusWishWindow?.(-1, { duration: 0.72 });

    if (prefersReducedMotion) {
      modalBackdrop.hidden = true;
      magicParticles?.setAmbientFocus(null, "#ecc875");
      return;
    }

    gsap.killTweensOf([modalBackdrop, modalShell]);
    gsap.to(modalShell, { opacity: 0, y: 12, scale: 0.95, duration: 0.22, ease: "power2.in" });
    gsap.to(modalBackdrop, {
      opacity: 0,
      duration: 0.26,
      ease: "power2.in",
      onComplete: () => {
        modalBackdrop.hidden = true;
        magicParticles?.setAmbientFocus(null, "#ecc875");
        const btn = lanternButtons[prevIdx];
        if (btn) {
          const r = btn.getBoundingClientRect();
          burstGoldSparkles(r.left + r.width / 2, r.top + r.height * 0.42, 16, "#ffe49e");
        }
      },
    });
  }

  function igniteLantern(index, { openModal: shouldOpen = true } = {}) {
    const btn = lanternButtons[index];
    if (!btn) return;
    const wasLit = litSet.has(index);
    litSet.add(index);
    btn.classList.add("is-lit");
    train3D?.setWishWindowLit?.(index, true);
    updateCounterUI();

    const r = btn.getBoundingClientRect();
    burstGoldSparkles(
      r.left + r.width / 2,
      r.top + r.height * 0.5,
      wasLit ? 12 : 24,
      "#ffe49e"
    );

    if (!wasLit && litSet.size >= (newWishes.length || 12)) {
      const chim = train3D?.getChimneyScreenPos?.();
      if (chim) {
        burstGoldSparkles(chim.x, chim.y, 40, "#fff0ba");
      }
      continueBtn?.classList.add("is-ready");
    }

    if (shouldOpen) {
      openModal(index);
    }
  }

  function lightAllLanterns() {
    newWishes.forEach((_, idx) => {
      if (litSet.has(idx)) return;
      if (prefersReducedMotion) {
        igniteLantern(idx, { openModal: false });
      } else {
        setTimeout(() => {
          if (isActive && activeAct === "new") {
            igniteLantern(idx, { openModal: false });
          }
        }, idx * 75);
      }
    });
  }

  function enterReal3DTrain() {
    if (expressStage) {
      const alreadyVisible =
        !expressStage.hidden && parseFloat(getComputedStyle(expressStage).opacity || "1") > 0.85;
      expressStage.hidden = false;
      gsap.killTweensOf(expressStage);
      if (alreadyVisible || prefersReducedMotion) {
        gsap.set(expressStage, { opacity: 1 });
      } else {
        gsap.fromTo(expressStage, { opacity: 0 }, { opacity: 1, duration: 0.85, ease: "power2.out" });
      }
    }
    train3D?.setThemeColors({ smoke: "#dceafe", ember: "#ffe8a3", rim: "#ecc875" });
    train3D?.setWishesMode?.(true);
    newWishes.forEach((_, i) => train3D?.setWishWindowLit?.(i, litSet.has(i), { immediate: true }));
    train3D?.setWishCoachPan?.(window.innerWidth <= 680 ? -4.9 : 0);
    mobilePanBar?.querySelectorAll(".exp3d-pan-btn").forEach((b, i) => {
      b.classList.toggle("is-active", i === 0);
    });
    train3D?.enter?.({ initialMode: "wishes", skipRoll: true });
    train3D?.setCameraMode?.("wishes", { duration: prefersReducedMotion ? 0 : 0.95 });
    startPinTracking();
    if (pinsLayer && !prefersReducedMotion) {
      gsap.killTweensOf(pinsLayer);
      gsap.fromTo(pinsLayer, { opacity: 0 }, { opacity: 1, duration: 0.52, delay: 0.34, ease: "power2.out" });
    }
  }

  function switchToNewAct() {
    if (onReturnToHub) {
      closeFlippedCard();
      stopPinTracking();
      if (prefersReducedMotion) {
        hide();
        onReturnToHub(1);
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
        scale: 0.97,
        duration: 0.4,
        ease: "power2.in",
        onComplete: () => {
          hide();
          gsap.set(sceneEl, { opacity: 1, scale: 1 });
          onReturnToHub(1);
        },
      });
      return;
    }
    if (activeAct === "new") return;
    closeFlippedCard();
    activeAct = "new";

    if (prefersReducedMotion) {
      actPast.hidden = true;
      actNew.hidden = false;
      enterReal3DTrain();
      return;
    }

    gsap.to(actPast, {
      opacity: 0,
      y: -18,
      duration: 0.42,
      ease: "power2.in",
      onComplete: () => {
        actPast.hidden = true;
        actNew.hidden = false;
        gsap.fromTo(
          actNew,
          { opacity: 0 },
          { opacity: 1, duration: 0.55, ease: "power2.out" }
        );
        enterReal3DTrain();
      },
    });
  }

  function switchToPastAct() {
    if (onReturnToHub) {
      closeModal();
      const shouldMark = litSet.size > 0;
      if (prefersReducedMotion) {
        stopPinTracking();
        train3D?.setWishesMode?.(false);
        hide();
        onReturnToHub(2, { markVisited: shouldMark });
        return;
      }
      if (pinsLayer) {
        gsap.killTweensOf(pinsLayer);
        gsap.to(pinsLayer, { opacity: 0, duration: 0.24, ease: "power2.in" });
      }
      gsap.to(sceneEl, {
        opacity: 0,
        y: 12,
        duration: 0.36,
        ease: "power2.in",
        onComplete: () => {
          stopPinTracking();
          train3D?.setWishesMode?.(false);
          hide();
          gsap.set(sceneEl, { opacity: 1, y: 0 });
          if (pinsLayer) gsap.set(pinsLayer, { opacity: 1 });
          onReturnToHub(2, { markVisited: shouldMark });
        },
      });
      return;
    }
    if (activeAct === "past") return;
    activeAct = "past";
    closeModal();
    stopPinTracking();

    const showPast = () => {
      if (expressStage) expressStage.hidden = true;
      train3D?.setWishesMode?.(false);
      actNew.hidden = true;
      actPast.hidden = false;
      gsap.fromTo(
        actPast,
        { opacity: 0, y: -14 },
        { opacity: 1, y: 0, duration: 0.5, ease: "power3.out" }
      );
      dealFanEntrance();
    };

    if (prefersReducedMotion) {
      train3D?.hide?.();
      showPast();
      return;
    }

    gsap.to(actNew, {
      opacity: 0,
      y: 12,
      duration: 0.42,
      ease: "power2.in",
    });
    train3D?.depart?.(showPast);
  }

  function handleContinue() {
    closeModal();
    closeFlippedCard();
    if (onReturnToHub) {
      if (prefersReducedMotion) {
        stopPinTracking();
        train3D?.setWishesMode?.(false);
        hide();
        onReturnToHub(2);
        return;
      }
      if (pinsLayer) {
        gsap.killTweensOf(pinsLayer);
        gsap.to(pinsLayer, { opacity: 0, duration: 0.24, ease: "power2.in" });
      }
      gsap.to(sceneEl, {
        opacity: 0,
        y: -12,
        duration: 0.38,
        ease: "power2.in",
        onComplete: () => {
          stopPinTracking();
          train3D?.setWishesMode?.(false);
          hide();
          gsap.set(sceneEl, { opacity: 1, y: 0 });
          if (pinsLayer) gsap.set(pinsLayer, { opacity: 1 });
          onReturnToHub(2);
        },
      });
      return;
    }
    if (prefersReducedMotion) {
      train3D?.hide?.();
      if (expressStage) expressStage.hidden = true;
      hide();
      onComplete?.();
      return;
    }

    train3D?.depart?.(() => {
      if (expressStage) expressStage.hidden = true;
      train3D?.setWishesMode?.(false);
    });
    gsap.to(sceneEl, {
      opacity: 0,
      y: -16,
      duration: 0.58,
      ease: "power2.in",
      onComplete: () => {
        hide();
        gsap.set(sceneEl, { opacity: 1, y: 0 });
        onComplete?.();
      },
    });
  }

  function enter({ act = "past" } = {}) {
    isActive = true;
    activeAct = act;
    sceneEl.hidden = false;
    actPast.hidden = act !== "past";
    actNew.hidden = act !== "new";
    if (modalBackdrop) modalBackdrop.hidden = true;
    if (fanBackdrop) fanBackdrop.hidden = true;
    gsap.set([sceneEl, actPast, actNew], { opacity: 1, y: 0 });
    magicParticles?.setAmbientFocus(null, "#ecc875");

    if (act === "new") {
      enterReal3DTrain();
      if (!prefersReducedMotion) {
        gsap.fromTo(
          actNew.querySelectorAll(".wishes-header"),
          { opacity: 0, y: 14 },
          { opacity: 1, y: 0, duration: 0.6, ease: "power3.out" }
        );
      }
      showCoachGuide("promises", { delay: 0.36 });
      return;
    }

    // Act A (3D Golden Card Fan) opens inside the Midnight Gallery Coach 3D interior!
    stopPinTracking();
    gallery3D?.enter?.();

    if (!prefersReducedMotion) {
      gsap.fromTo(
        actPast.querySelectorAll(".wishes-header"),
        { opacity: 0, y: 16 },
        { opacity: 1, y: 0, duration: 0.68, ease: "power3.out" }
      );
      gsap.fromTo(
        actPast.querySelectorAll(".fan-footer"),
        { opacity: 0, y: 14 },
        { opacity: 1, y: 0, duration: 0.65, ease: "power3.out", delay: 0.45 }
      );
    }

    if (!prefersReducedMotion) gsap.set(fanCards, { opacity: 0 });

    setTimeout(() => {
      if (isActive && activeAct === "past") dealFanEntrance();
    }, prefersReducedMotion ? 0 : 120);

    showCoachGuide("fulfilled", { delay: 0.36 });
  }

  function hide() {
    isActive = false;
    if (starsEndTimer) {
      clearTimeout(starsEndTimer);
      starsEndTimer = null;
    }
    if (lanternsEndTimer) {
      clearTimeout(lanternsEndTimer);
      lanternsEndTimer = null;
    }
    hideCoachGuide();
    stopPinTracking();
    gallery3D?.hide?.();
    closeModal();
    closeFlippedCard();
    sceneEl.hidden = true;
  }

  function reset() {
    stopPinTracking();
    litSet.clear();
    lanternButtons.forEach((btn) => btn.classList.remove("is-lit"));
    train3D?.setWishesMode?.(false);
    updateCounterUI();
    flippedIdx = -1;
    hoveredIdx = -1;
    reachedLastCard = false;
    toNewBtn?.classList.remove("is-ready");
    continueBtn?.classList.remove("is-ready");
    if (fanBackdrop) fanBackdrop.hidden = true;
    activeAct = "past";
    actPast.hidden = false;
    actNew.hidden = true;
    if (modalBackdrop) modalBackdrop.hidden = true;
  }

  mobilePanBar?.querySelectorAll(".exp3d-pan-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      mobilePanBar.querySelectorAll(".exp3d-pan-btn").forEach((b) => b.classList.remove("is-active"));
      btn.classList.add("is-active");
      const panVal = parseFloat(btn.dataset.pan || "0");
      train3D?.setWishCoachPan?.(panVal);
    });
  });

  // Event bindings
  fanBackdrop?.addEventListener("click", (e) => {
    if (e.target === fanBackdrop) closeFlippedCard();
  });
  fsCloseBtn?.addEventListener("click", () => closeFlippedCard());
  fsBackBtn?.addEventListener("click", () => closeFlippedCard({ highlightCta: flippedIdx >= pastWishes.length - 1 }));
  fsPrevBtn?.addEventListener("click", () => {
    if (flippedIdx <= 0) return;
    flipCard(flippedIdx - 1);
  });
  fsNextBtn?.addEventListener("click", () => {
    if (flippedIdx >= pastWishes.length - 1) {
      closeFlippedCard({ highlightCta: true });
      return;
    }
    flipCard(flippedIdx + 1);
  });

  fanDeckPrompt?.addEventListener("click", spreadDeck);

  pastPrevBtn?.addEventListener("click", () => {
    if (isDeckStacked) {
      spreadDeck();
      return;
    }
    if (flippedIdx > 0) {
      flipCard(flippedIdx - 1);
    } else if (flippedIdx < 0) {
      flipCard(pastWishes.length - 1);
    }
  });

  pastNextBtn?.addEventListener("click", () => {
    if (isDeckStacked) {
      spreadDeck();
      return;
    }
    if (flippedIdx >= pastWishes.length - 1) {
      closeFlippedCard({ highlightCta: true });
      return;
    }
    const next = flippedIdx >= 0 ? flippedIdx + 1 : 0;
    flipCard(next);
  });

  toNewBtn?.addEventListener("click", () => {
    if (starsEndTimer) {
      clearTimeout(starsEndTimer);
      starsEndTimer = null;
    }
    showCoachGuide("fulfilledDone", { onClose: switchToNewAct });
  });
  backPastBtn?.addEventListener("click", switchToPastAct);
  lightAllBtn?.addEventListener("click", lightAllLanterns);
  continueBtn?.addEventListener("click", () => {
    if (lanternsEndTimer) {
      clearTimeout(lanternsEndTimer);
      lanternsEndTimer = null;
    }
    showCoachGuide("promisesDone", { onClose: handleContinue });
  });
  document.getElementById("past-fx-btn")?.addEventListener("click", () => {
    magicParticles?.celebrate?.("stars");
    if (starsEndTimer) clearTimeout(starsEndTimer);
    starsEndTimer = setTimeout(() => {
      starsEndTimer = null;
      if (isActive && activeAct === "past") {
        showCoachGuide("fulfilledDone", {
          force: true,
          delay: 0.08,
          onClose: () => highlightNewWishesCta(),
        });
      }
    }, prefersReducedMotion ? 120 : 2600);
  });
  document.getElementById("new-fx-btn")?.addEventListener("click", () => {
    magicParticles?.celebrate?.("lanterns");
    if (lanternsEndTimer) clearTimeout(lanternsEndTimer);
    lanternsEndTimer = setTimeout(() => {
      lanternsEndTimer = null;
      if (isActive && activeAct === "new") {
        showCoachGuide("promisesDone", { force: true, delay: 0.08 });
      }
    }, prefersReducedMotion ? 120 : 2800);
  });

  modalClose?.addEventListener("click", closeModal);
  modalSeal?.addEventListener("click", closeModal);
  modalBackdrop?.addEventListener("click", (e) => {
    if (e.target === modalBackdrop) closeModal();
  });

  modalPrev?.addEventListener("click", () => {
    if (modalIndex < 0) return;
    const prev = (modalIndex - 1 + newWishes.length) % newWishes.length;
    igniteLantern(prev, { openModal: false });
    hydrateModal(prev);
    train3D?.focusWishWindow?.(prev, { duration: 0.65 });
  });

  modalNext?.addEventListener("click", () => {
    if (modalIndex < 0) return;
    const next = (modalIndex + 1) % newWishes.length;
    igniteLantern(next, { openModal: false });
    hydrateModal(next);
    train3D?.focusWishWindow?.(next, { duration: 0.65 });
  });

  new ResizeObserver(() => {
    if (!isActive || activeAct !== "past" || isDeckStacked || !fanDeck.clientWidth) return;
    measureFanSpread();
    applyFanLayout({ duration: 0 });
  }).observe(fanDeck);

  window.addEventListener("resize", () => {
    if (!isActive) return;
    if (activeAct === "past") {
      if (isDeckStacked) applyStackedPose({ duration: 0.25 });
    } else if (activeAct === "new") {
      const active = mobilePanBar?.querySelector(".exp3d-pan-btn.is-active");
      train3D?.setWishCoachPan?.(window.innerWidth <= 680 ? Number(active?.dataset.pan ?? -4.9) : 0);
      if (modalIndex >= 0) train3D?.focusWishWindow?.(modalIndex, { duration: 0 });
    }
  });

  window.addEventListener("keydown", (e) => {
    if (!isActive || isCoachGuideOpen()) return;
    if (modalBackdrop && !modalBackdrop.hidden) {
      if (e.key === "Escape") closeModal();
      if (e.key === "ArrowLeft") modalPrev?.click();
      if (e.key === "ArrowRight") modalNext?.click();
    } else if (activeAct === "past") {
      if (isDeckStacked && (e.key === "Enter" || e.key === " ")) {
        e.preventDefault();
        spreadDeck();
        return;
      }
      if (e.key === "Escape") closeFlippedCard();
      if (e.key === "ArrowLeft") pastPrevBtn?.click();
      if (e.key === "ArrowRight") pastNextBtn?.click();
    }
  });

  hydrateCopy();
  buildCardFan();
  buildLanterns();

  return {
    prepare: gallery3D?.prepare,
    enter,
    hide,
    reset,
  };
}
