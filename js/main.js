import { gsap } from "gsap";
import { initSky, burstGoldSparkles, launchCelebrationFirework } from "./sky.js";
import { CONTENT } from "./content.js";
import { initAudio, startMusic } from "./audio.js";
import { initParticleCountdown } from "./particle-countdown.js";
import { initTicketScene } from "./ticket-scene.js";
import { initHubScene } from "./hub-scene.js";
import { initJourneyScene } from "./journey-scene.js";
import { initWishesScene } from "./wishes-scene.js";
import { initSongScene } from "./song-scene.js";
import { initLetterScene } from "./letter-scene.js";
import { initFinaleScene } from "./finale-scene.js";
import { initMagicParticles } from "./magic-particles.js";
import { initTrain3D } from "./train-3d.js";
import { resetCoachGuides } from "./coach-guide.js";
import { initReadingHints } from "./reading-hints.js";

document.addEventListener("DOMContentLoaded", () => {
  initReadingHints();
  initSky();
  initAudio();

  const magicParticles = initMagicParticles("magic-particles-canvas");
  const train3D = initTrain3D("express-3d-canvas");
  // Prepare the next scene during idle time, without gating any transition.
  const scheduled = new Set();
  function prepare(controller) {
    if (!controller?.prepare || scheduled.has(controller) || !window.requestIdleCallback) return;
    scheduled.add(controller);
    window.requestIdleCallback(async () => {
      if (document.hidden) return;
      try {
        await controller.prepare();
      } catch (error) {
        console.warn("Preparación 3D:", error);
      }
    });
  }
  prepare(train3D);
  const expressStage = document.getElementById("express-stage");

  let hubController = null;
  let journeyController = null;
  let wishesController = null;
  let songController = null;
  let letterController = null;
  let finaleController = null;
  let countdownController = null;

  function returnToHub(fromIndex, { markVisited = true } = {}) {
    hubController?.enter({ fromIndex, markVisited, arrival: false });
  }

  function replayAll() {
    hubController?.hide();
    hubController?.reset();
    journeyController?.hide();
    journeyController?.reset?.();
    resetCoachGuides();
    wishesController?.hide();
    wishesController?.reset();
    songController?.hide();
    songController?.reset();
    letterController?.hide();
    letterController?.reset();
    finaleController?.hide();
    train3D?.hide();
    if (expressStage) {
      expressStage.hidden = true;
      gsap.set(expressStage, { opacity: 1 });
    }
    magicParticles?.stop();
    countdownController?.replay();
  }

  songController = initSongScene({
    magicParticles,
    onReturnToHub: () => returnToHub(3, { markVisited: true }),
  });

  letterController = initLetterScene({
    magicParticles,
    onReturnToHub: () => returnToHub(4, { markVisited: true }),
  });

  finaleController = initFinaleScene({
    train3D,
    magicParticles,
    onReturnToHub: ({ showCoaches = true } = {}) => {
      hubController?.enter({ fromIndex: -1, markVisited: false, arrival: false, showCoaches });
    },
    onReplay: replayAll,
  });

  wishesController = initWishesScene({
    magicParticles,
    train3D,
    onReturnToHub: (fromCoachIdx, { markVisited = true } = {}) => {
      returnToHub(fromCoachIdx, { markVisited });
    },
    onComplete: () => {
      returnToHub(2, { markVisited: true });
    },
  });

  journeyController = initJourneyScene({
    magicParticles,
    train3D,
    onReturnToHub: ({ markVisited = false } = {}) => {
      returnToHub(0, { markVisited });
    },
    onComplete: () => {
      returnToHub(0, { markVisited: true });
    },
  });

  hubController = initHubScene({
    train3D,
    magicParticles,
    onLaunchFinale: () => {
      finaleController?.enter();
    },
    onSelectCoach: (coachId) => {
      if (coachId === "memories") {
        journeyController?.enter({ startIndex: 0, directToCards: true });
        prepare(wishesController);
      } else if (coachId === "fulfilled") {
        wishesController?.enter({ act: "past" });
      } else if (coachId === "promises") {
        wishesController?.enter({ act: "new" });
        prepare(letterController);
      } else if (coachId === "song") {
        songController?.enter();
      } else if (coachId === "letter") {
        letterController?.enter();
      }
    },
  });

  const ticketController = initTicketScene({
    autoPlay: false,
    onDeparting: ({ ticketRect } = {}) => {
      // Dissolve the golden ticket into stardust that sweeps down to sculpt the 3D Midnight Express Hub!
      magicParticles?.morphTicketToTrain(ticketRect);
      hubController?.enter({ arrival: true });
      prepare(journeyController);
    },
    onBoarded: () => {
      hubController?.enter({ arrival: true });
      prepare(journeyController);
    },
  });

  countdownController = initParticleCountdown({
    onStartCountdown: () => {
      startMusic();
    },
    getTicketBounds: () => ticketController?.getBounds(),
    onTicketMaterialize: () => {
      ticketController?.revealFromParticles();
    },
    onEnterTicket: ({ forged } = {}) => {
      if (!forged) {
        ticketController?.play();
      }
    },
  });

  // Hidden Easter Egg: tapping "✦ A & O · 2027" in the top-left corner reveals 6 secret notes!
  const eggBtn = document.getElementById("corner-easter-egg");
  const eggToast = document.getElementById("secret-egg-toast");
  const eggBadge = document.getElementById("secret-egg-badge");
  const eggText = document.getElementById("secret-egg-text");
  const secretNotes = CONTENT.secretNotes || [];
  let secretIdx = 0;
  let secretHideTimer = null;
  let starRot = 0;

  eggBtn?.addEventListener("click", () => {
    if (!eggToast || !eggText || secretNotes.length === 0) return;
    const note = secretNotes[secretIdx];
    const currentNum = secretIdx + 1;
    const total = secretNotes.length;
    const isFinalSecret = currentNum === total;
    secretIdx = (secretIdx + 1) % total;

    const rect = eggBtn.getBoundingClientRect();
    const sx = rect.left + rect.width * 0.35;
    const sy = rect.top + rect.height * 0.5;
    burstGoldSparkles(sx, sy, isFinalSecret ? 36 : 18, "#ffe49e");

    const starEl = eggBtn.querySelector(".corner-sig-star");
    if (starEl) {
      starRot += 360;
      starEl.style.transform = `rotate(${starRot}deg)`;
    }

    if (isFinalSecret) {
      magicParticles?.celebrate?.("stars");
      magicParticles?.celebrate?.("confetti");
      launchCelebrationFirework(window.innerWidth * 0.5, window.innerHeight * 0.24, {
        phrase: false,
        grand: true,
      });
    }

    if (eggBadge) {
      eggBadge.textContent = total === 1
        ? "✦ Secreto escondido ✦"
        : isFinalSecret
          ? `✦ Todos los secretos (${total} / ${total}) ✦`
          : `✦ Secreto ${currentNum} / ${total} ✦`;
    }
    eggText.textContent = note;

    if (secretHideTimer) clearTimeout(secretHideTimer);
    eggToast.hidden = false;
    gsap.killTweensOf(eggToast);
    gsap.fromTo(
      eggToast,
      { opacity: 0, y: -8, scale: 0.96 },
      { opacity: 1, y: 0, scale: 1, duration: 0.38, ease: "power3.out" }
    );

    secretHideTimer = setTimeout(() => {
      gsap.to(eggToast, {
        opacity: 0,
        y: -6,
        duration: 0.36,
        ease: "power2.in",
        onComplete: () => {
          eggToast.hidden = true;
        },
      });
    }, isFinalSecret ? 6500 : 4800);
  });
});
