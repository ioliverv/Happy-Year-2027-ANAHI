import { gsap } from "gsap";
import { CONTENT } from "./content.js";
import { burstGoldSparkles } from "./sky.js";

/**
 * Reusable Midnight Express Train-Style Welcome Mini-Card
 * Appears gracefully once before entering each coach so Anahí receives a warm,
 * personal introduction from Oliver explaining what awaits inside.
 */

const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const HINT_ICONS = {
  photo: `<svg viewBox="0 0 24 24" fill="none"><rect x="3.5" y="5" width="17" height="14" rx="2.2" stroke="currentColor" stroke-width="1.6"/><circle cx="9" cy="10" r="1.6" fill="currentColor"/><path d="M5.5 16.5l4.2-4.2 3 3 2.4-2.4 3.4 3.6" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  book: `<svg viewBox="0 0 24 24" fill="none"><path d="M4.5 6.2A2.5 2.5 0 0 1 7 4h4.5v15.5H7a2.5 2.5 0 0 0-2.5 2V6.2zm15 0A2.5 2.5 0 0 0 17 4h-4.5v15.5H17a2.5 2.5 0 0 1 2.5 2V6.2z" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>`,
  cards: `<svg viewBox="0 0 24 24" fill="none"><rect x="6.5" y="4" width="11" height="15.5" rx="2" stroke="currentColor" stroke-width="1.6"/><path d="M12 9.5l1.2 2.4 2.4 1.1-2.4 1.1L12 16.5l-1.2-2.4-2.4-1.1 2.4-1.1z" fill="currentColor"/></svg>`,
  spark: `<svg viewBox="0 0 24 24" fill="none"><path d="M12 3l2.2 6.8L21 12l-6.8 2.2L12 21l-2.2-6.8L3 12l6.8-2.2z" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>`,
  music: `<svg viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="8.2" stroke="currentColor" stroke-width="1.6"/><circle cx="12" cy="12" r="2.4" fill="currentColor"/></svg>`,
  letter: `<svg viewBox="0 0 24 24" fill="none"><rect x="3.5" y="5.5" width="17" height="13" rx="2" stroke="currentColor" stroke-width="1.6"/><path d="M4.5 7l7.5 6 7.5-6" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
};

const seenGuides = new Set();
let activeResolve = null;
let isOpen = false;
let bound = false;

function getEls() {
  return {
    backdrop: document.getElementById("coach-guide-backdrop"),
    card: document.getElementById("coach-guide-card"),
    badge: document.getElementById("cg-badge"),
    greeting: document.getElementById("cg-greeting"),
    body: document.getElementById("cg-body"),
    hintsWrap: document.getElementById("cg-hints-wrap"),
    hintsLabel: document.getElementById("cg-hints-label"),
    hintsGrid: document.getElementById("cg-hints-grid"),
    bulletsList: document.getElementById("cg-bullets-list"),
    highlightNote: document.getElementById("cg-highlight-note"),
    highlightText: document.getElementById("cg-hl-text"),
    extLink: document.getElementById("cg-ext-link"),
    extLinkLabel: document.getElementById("cg-ext-link-label"),
    ctaBtn: document.getElementById("cg-cta-btn"),
    ctaLabel: document.getElementById("cg-cta-label"),
  };
}

function dismissCoachGuide() {
  if (!isOpen) return;
  const { backdrop, card, ctaBtn } = getEls();
  isOpen = false;

  const btnRect = ctaBtn?.getBoundingClientRect();
  if (btnRect) {
    burstGoldSparkles(btnRect.left + btnRect.width * 0.5, btnRect.top + btnRect.height * 0.5, 22, "#ffe49e");
  }

  const finish = () => {
    if (backdrop) backdrop.hidden = true;
    const cb = activeResolve;
    activeResolve = null;
    cb?.();
  };

  if (prefersReducedMotion || !backdrop || !card) {
    finish();
    return;
  }

  gsap.killTweensOf([backdrop, card]);
  gsap.to(card, { opacity: 0, y: -14, scale: 0.95, duration: 0.3, ease: "power2.in" });
  gsap.to(backdrop, {
    opacity: 0,
    duration: 0.34,
    ease: "power2.in",
    onComplete: finish,
  });
}

function ensureBound() {
  if (bound) return;
  bound = true;
  const { backdrop, ctaBtn } = getEls();
  ctaBtn?.addEventListener("click", dismissCoachGuide);
  backdrop?.addEventListener("click", (e) => {
    if (e.target === backdrop) dismissCoachGuide();
  });
  window.addEventListener("keydown", (e) => {
    if (!isOpen) return;
    if (e.key === "Escape" || e.key === "Enter") {
      e.preventDefault();
      e.stopPropagation();
      dismissCoachGuide();
    }
  });
}

export function isCoachGuideOpen() {
  return isOpen;
}

export function showCoachGuide(coachId, { force = false, delay = 0.24, onClose } = {}) {
  const cfg = CONTENT.coachGuides?.[coachId];
  const {
    backdrop,
    card,
    badge,
    greeting,
    body,
    hintsWrap,
    hintsLabel,
    hintsGrid,
    bulletsList,
    highlightNote,
    highlightText,
    extLink,
    extLinkLabel,
    ctaLabel,
  } = getEls();
  if (!cfg || !backdrop || !card) {
    onClose?.();
    return false;
  }
  if (!force && seenGuides.has(coachId)) {
    onClose?.();
    return false;
  }

  ensureBound();
  seenGuides.add(coachId);
  isOpen = true;
  activeResolve = onClose || null;

  if (badge) badge.textContent = cfg.badge || "Expreso Nocturno · 2027";
  if (greeting) {
    const rawGreeting = cfg.greeting || "Hola, bonita";
    if (rawGreeting.includes("❤️")) {
      const parts = rawGreeting.split("❤️");
      greeting.innerHTML = `${parts[0]}<span class="cg-greeting-heart" aria-hidden="true">❤️</span>${parts.slice(1).join("❤️")}`;
    } else {
      greeting.textContent = rawGreeting;
    }
  }
  if (body) {
    body.innerHTML = "";
    const formatInlineBold = (str) =>
      str
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/\*\*([^*]+)\*\*/g, '<strong class="cg-inline-em">$1</strong>');
    const paragraphs = String(cfg.body || "")
      .split(/\n{2,}/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (paragraphs.length <= 1) {
      body.innerHTML = formatInlineBold(paragraphs[0] || "");
    } else {
      paragraphs.forEach((txt) => {
        const p = document.createElement("p");
        const isBoldLine = txt.startsWith("**") && txt.endsWith("**") && txt.length > 4 && !txt.slice(2, -2).includes("**");
        p.className = isBoldLine ? "cg-body-p cg-body-em" : "cg-body-p";
        p.innerHTML = isBoldLine ? formatInlineBold(txt.slice(2, -2)) : formatInlineBold(txt);
        body.appendChild(p);
      });
    }
  }
  if (hintsLabel) hintsLabel.textContent = `✦  ${cfg.hintsTitle || "Guía del vagón"}  ✦`;
  if (ctaLabel) ctaLabel.textContent = cfg.cta || "Continuar";

  const hints = Array.isArray(cfg.hints) ? cfg.hints : [];
  const bullets = Array.isArray(cfg.bullets) ? cfg.bullets : [];

  if (hintsWrap) hintsWrap.hidden = hints.length === 0 && bullets.length === 0;

  if (hintsGrid) {
    hintsGrid.innerHTML = "";
    hintsGrid.hidden = hints.length === 0;
    hints.forEach((h) => {
      const item = document.createElement("div");
      item.className = "cg-hint-item";
      item.innerHTML = `
        <div class="cg-hint-head">
          <span class="cg-hint-icon" aria-hidden="true">${HINT_ICONS[h.icon] || HINT_ICONS.spark}</span>
          <strong class="cg-hint-title">${h.title}</strong>
        </div>
        <p class="cg-hint-text">${h.text}</p>
      `;
      hintsGrid.appendChild(item);
    });
  }

  if (bulletsList) {
    bulletsList.innerHTML = "";
    bulletsList.hidden = bullets.length === 0;
    bullets.forEach((b) => {
      const li = document.createElement("li");
      li.className = "cg-bullet-item";
      li.innerHTML = `
        <span class="cg-bullet-mark" aria-hidden="true">✦</span>
        <span class="cg-bullet-copy"><strong>${b.title}:</strong> ${b.text}</span>
      `;
      bulletsList.appendChild(li);
    });
  }

  if (highlightNote && highlightText) {
    const hasHighlight = Boolean(cfg.highlightNote && cfg.highlightNote.trim());
    highlightNote.hidden = !hasHighlight;
    highlightText.textContent = hasHighlight ? cfg.highlightNote : "";
  }

  if (extLink && extLinkLabel) {
    const hasExt = Boolean(cfg.externalLink && cfg.externalLink.url);
    extLink.hidden = !hasExt;
    if (hasExt) {
      extLink.href = cfg.externalLink.url;
      extLinkLabel.textContent = cfg.externalLink.label || "Ver recuerdo";
    }
  }

  backdrop.hidden = false;
  const contentScrollEl = card.querySelector(".cg-content");
  if (contentScrollEl) contentScrollEl.scrollTop = 0;

  if (prefersReducedMotion) {
    gsap.set([backdrop, card], { opacity: 1, y: 0, scale: 1 });
    return true;
  }

  gsap.killTweensOf([backdrop, card]);
  gsap.fromTo(
    backdrop,
    { opacity: 0 },
    { opacity: 1, duration: 0.42, delay, ease: "power2.out" }
  );
  gsap.fromTo(
    card,
    { opacity: 0, y: 24, scale: 0.94 },
    { opacity: 1, y: 0, scale: 1, duration: 0.56, delay: delay + 0.04, ease: "power3.out" }
  );
  return true;
}

export function hideCoachGuide() {
  const { backdrop, card } = getEls();
  isOpen = false;
  activeResolve = null;
  if (backdrop) {
    gsap.killTweensOf([backdrop, card].filter(Boolean));
    backdrop.hidden = true;
  }
}

export function resetCoachGuides() {
  seenGuides.clear();
  hideCoachGuide();
}
