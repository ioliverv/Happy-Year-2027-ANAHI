import { gsap } from "gsap";
import { CONTENT } from "./content.js";
import { burstGoldSparkles, burstSeamSparkles } from "./sky.js";

const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const isFinePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

export function initTicketScene({ onDeparting, onBoarded, autoPlay = true } = {}) {
  const sceneEl = document.getElementById("scene-ticket");
  const headerEl = sceneEl?.querySelector(".ticket-header");
  const stageEl = document.getElementById("ticket-stage");
  const assemblyEl = document.getElementById("ticket-assembly");
  const mainEl = document.getElementById("ticket-main");
  const stubEl = document.getElementById("ticket-stub");
  const seamEl = document.getElementById("perforation-seam");
  const tearFxEl = document.getElementById("seam-tear-fx");
  const tearBeamEl = document.getElementById("seam-tear-beam");
  const tearSparkEl = document.getElementById("seam-tear-spark");
  const punchSlotEl = document.getElementById("stub-punch-slot");
  const punchRingEl = punchSlotEl?.querySelector(".punch-ring");
  const stampEl = document.getElementById("stub-stamp");
  const boardBtn = document.getElementById("board-btn");
  const hintEl = document.getElementById("ticket-hint");

  if (!sceneEl || !assemblyEl || !mainEl || !stubEl || !boardBtn) return null;

  hydrateContent(sceneEl);

  let hasBoarded = false;
  let tiltActive = false;

  // GSAP quickTo setters for buttery 3D foil tilt on desktop
  const setRotateX = gsap.quickTo(assemblyEl, "rotationX", { duration: 0.55, ease: "power3.out" });
  const setRotateY = gsap.quickTo(assemblyEl, "rotationY", { duration: 0.55, ease: "power3.out" });

  function handlePointerMove(e) {
    if (!tiltActive || hasBoarded || prefersReducedMotion) return;
    const rect = assemblyEl.getBoundingClientRect();
    const relX = (e.clientX - rect.left) / rect.width;
    const relY = (e.clientY - rect.top) / rect.height;
    const clampedX = Math.max(0, Math.min(1, relX));
    const clampedY = Math.max(0, Math.min(1, relY));

    setRotateY((clampedX - 0.5) * 9);
    setRotateX((0.5 - clampedY) * 7);
    assemblyEl.style.setProperty("--sheen-x", `${(clampedX * 100).toFixed(1)}%`);
    assemblyEl.style.setProperty("--sheen-y", `${(clampedY * 100).toFixed(1)}%`);
  }

  function handlePointerLeave() {
    if (!tiltActive || hasBoarded) return;
    setRotateX(0);
    setRotateY(0);
    assemblyEl.style.setProperty("--sheen-x", "24%");
    assemblyEl.style.setProperty("--sheen-y", "20%");
  }

  if (isFinePointer && !prefersReducedMotion) {
    stageEl?.addEventListener("pointermove", handlePointerMove);
    stageEl?.addEventListener("pointerleave", handlePointerLeave);
  }

  // Keep synchronized foil-sweep dimensions exact across main ticket & stub
  function syncFoilDimensions() {
    const aRect = assemblyEl.getBoundingClientRect();
    const mRect = mainEl.getBoundingClientRect();
    if (aRect.width > 0) {
      assemblyEl.style.setProperty("--ticket-w", `${aRect.width.toFixed(1)}px`);
      assemblyEl.style.setProperty("--ticket-h", `${aRect.height.toFixed(1)}px`);
      assemblyEl.style.setProperty("--main-w", `${mRect.width.toFixed(1)}px`);
      assemblyEl.style.setProperty("--main-h", `${mRect.height.toFixed(1)}px`);
    }
  }

  window.addEventListener("resize", syncFoilDimensions);

  // Measure real screen coordinates of the ticket even before it becomes visible
  function getBounds() {
    const wasHidden = sceneEl.hidden;
    const prevVisibility = sceneEl.style.visibility;
    if (wasHidden) {
      sceneEl.style.visibility = "hidden";
      sceneEl.hidden = false;
      sceneEl.classList.add("is-active");
    }

    sceneEl.scrollTop = 0;
    gsap.set(assemblyEl, { clearProps: "transform" });
    const aRect = assemblyEl.getBoundingClientRect();
    const mRect = mainEl.getBoundingClientRect();
    syncFoilDimensions();

    const isVertical = window.innerWidth <= 680;
    const seamOffset = isVertical ? mRect.height : mRect.width;

    if (wasHidden) {
      sceneEl.hidden = true;
      sceneEl.classList.remove("is-active");
      sceneEl.style.visibility = prevVisibility;
    }

    return {
      left: aRect.left,
      top: aRect.top,
      width: aRect.width,
      height: aRect.height,
      seamOffset,
      isVertical,
    };
  }

  // Seamless reveal right underneath the converged golden particle silhouette
  function revealFromParticles() {
    hasBoarded = false;
    boardBtn.disabled = false;
    sceneEl.style.visibility = "visible";
    sceneEl.hidden = false;
    sceneEl.classList.add("is-active");
    sceneEl.scrollTop = 0;
    punchSlotEl?.classList.remove("is-punched");

    gsap.killTweensOf([headerEl, assemblyEl, mainEl, stubEl, hintEl, stampEl, punchRingEl, seamEl, tearFxEl, tearBeamEl, tearSparkEl]);
    gsap.set([mainEl, stubEl], { clearProps: "transform,opacity,transformOrigin,clipPath" });
    gsap.set(seamEl, { opacity: 1, clipPath: "inset(0px 0px 0px 0px)" });
    if (tearFxEl) gsap.set(tearFxEl, { clearProps: "transform", opacity: 0 });
    if (tearBeamEl) gsap.set(tearBeamEl, { clearProps: "transform" });
    if (tearSparkEl) gsap.set(tearSparkEl, { clearProps: "top,left,transform" });
    gsap.set(stampEl, { xPercent: -50, yPercent: -50, opacity: 0, scale: 1.5, rotation: -12 });
    gsap.set(punchRingEl, { opacity: 0, scale: 0.7 });
    syncFoilDimensions();

    const tl = gsap.timeline({
      onComplete: () => {
        tiltActive = true;
      },
    });

    tl.fromTo(
      assemblyEl,
      { opacity: 0, scale: 0.992, rotationX: 0, rotationY: 0 },
      { opacity: 1, scale: 1, duration: 0.78, ease: "power2.out" }
    )
      .fromTo(
        headerEl,
        { opacity: 0, y: 14 },
        { opacity: 1, y: 0, duration: 0.75, ease: "power3.out" },
        "-=0.45"
      )
      .fromTo(
        hintEl,
        { opacity: 0, y: 10 },
        { opacity: 1, y: 0, duration: 0.65, ease: "power2.out" },
        "-=0.45"
      );
  }

  // Entrance Choreography
  function playEntrance() {
    hasBoarded = false;
    boardBtn.disabled = false;
    sceneEl.style.visibility = "visible";
    sceneEl.hidden = false;
    sceneEl.classList.add("is-active");
    sceneEl.scrollTop = 0;
    punchSlotEl?.classList.remove("is-punched");

    gsap.killTweensOf([headerEl, assemblyEl, mainEl, stubEl, hintEl, stampEl, punchRingEl, seamEl, tearFxEl, tearBeamEl, tearSparkEl]);

    gsap.set([mainEl, stubEl], { clearProps: "transform,opacity,transformOrigin,clipPath" });
    gsap.set(seamEl, { opacity: 1, clipPath: "inset(0px 0px 0px 0px)" });
    if (tearFxEl) gsap.set(tearFxEl, { clearProps: "transform", opacity: 0 });
    if (tearBeamEl) gsap.set(tearBeamEl, { clearProps: "transform" });
    if (tearSparkEl) gsap.set(tearSparkEl, { clearProps: "top,left,transform" });
    gsap.set(stampEl, { xPercent: -50, yPercent: -50, opacity: 0, scale: 1.5, rotation: -12 });
    gsap.set(punchRingEl, { opacity: 0, scale: 0.7 });
    syncFoilDimensions();

    if (prefersReducedMotion) {
      gsap.set([headerEl, assemblyEl, hintEl], { opacity: 1, y: 0, scale: 1 });
      tiltActive = false;
      return;
    }

    const tl = gsap.timeline({
      onComplete: () => {
        tiltActive = true;
      },
    });

    tl.fromTo(
      headerEl,
      { opacity: 0, y: 18 },
      { opacity: 1, y: 0, duration: 0.9, ease: "power3.out" }
    )
      .fromTo(
        assemblyEl,
        { opacity: 0, y: 34, scale: 0.96, rotationX: 10, rotationY: -3 },
        { opacity: 1, y: 0, scale: 1, rotationX: 0, rotationY: 0, duration: 1.15, ease: "power3.out" },
        "-=0.55"
      )
      .fromTo(
        hintEl,
        { opacity: 0, y: 10 },
        { opacity: 1, y: 0, duration: 0.7, ease: "power2.out" },
        "-=0.45"
      );
  }

  // Boarding Sequence: Punch -> Stamp -> Perforation Tear -> Departure
  function triggerBoarding() {
    if (hasBoarded) return;
    hasBoarded = true;
    tiltActive = false;
    boardBtn.disabled = true;

    const isVertical = window.innerWidth <= 680;

    if (prefersReducedMotion) {
      punchSlotEl?.classList.add("is-punched");
      sceneEl.hidden = true;
      sceneEl.classList.remove("is-active");
      onBoarded?.();
      return;
    }

    const tl = gsap.timeline({
      onComplete: () => {
        sceneEl.hidden = true;
        sceneEl.classList.remove("is-active");
        onBoarded?.();
      },
    });

    // 1. Settle ticket flat & tactile press
    tl.to(assemblyEl, {
      rotationX: 0,
      rotationY: 0,
      scale: 0.985,
      duration: 0.22,
      ease: "power2.out",
    })
      // 2. Ticket Punch & Stamp Impact
      .add(() => {
        punchSlotEl?.classList.add("is-punched");
        if (punchSlotEl) {
          const r = punchSlotEl.getBoundingClientRect();
          burstGoldSparkles(r.left + r.width / 2, r.top + r.height / 2, 34);
        }
      })
      .to(
        assemblyEl,
        {
          scale: 1,
          duration: 0.28,
          ease: "back.out(2.2)",
        },
        "<"
      )
      .fromTo(
        punchRingEl,
        { opacity: 0.95, scale: 0.7 },
        { opacity: 0, scale: 1.75, duration: 0.55, ease: "power2.out" },
        "<"
      )
      .to(
        stampEl,
        {
          xPercent: -50,
          yPercent: -50,
          opacity: 1,
          scale: 1,
          rotation: -9,
          duration: 0.34,
          ease: "back.out(2.4)",
        },
        "<+0.06"
      )
      // 3. Real-Time Physical V-Slit Cut: the gold ticket literally splits open right at the moving particle!
      .add(() => {
        syncFoilDimensions();
        gsap.set(stubEl, {
          transformOrigin: isVertical ? "center top" : "left bottom",
          willChange: "transform, opacity, clip-path",
        });
        gsap.set(mainEl, {
          transformOrigin: isVertical ? "center bottom" : "right center",
          willChange: "transform, opacity, clip-path",
        });
        if (tearFxEl) {
          gsap.fromTo(tearFxEl, { opacity: 0 }, { opacity: 1, duration: 0.18, ease: "power2.out" });
        }
      }, "+=0.34")
      .to(
        { p: 0, mW: 0, mH: 0, sW: 0, sH: 0, seamLeft: 0, seamTop: 0, lastSpark: 0 },
        {
          p: 1,
          duration: 1.55,
          // Smooth, deliberate progressive slice accelerating gently into clean final release
          ease: "power1.inOut",
          onStart() {
            const st = this.targets()[0];
            const mRect = mainEl.getBoundingClientRect();
            const sRect = stubEl.getBoundingClientRect();
            st.mW = mainEl.offsetWidth;
            st.mH = mainEl.offsetHeight;
            st.sW = stubEl.offsetWidth;
            st.sH = stubEl.offsetHeight;
            st.seamLeft = isVertical ? mRect.left : sRect.left;
            st.seamTop = isVertical ? sRect.top : mRect.top;
          },
          onUpdate() {
            const st = this.targets()[0];
            const p = st.p;

            if (isVertical) {
              const notch = 12;
              const cutX = notch + p * (st.mW - notch * 2);
              const halfGap = Math.pow(p, 1.05) * 7.5;

              // Physical V-slit opens from left notch -> exact moving particle X; right side stays 100% sealed!
              mainEl.style.clipPath = `polygon(0px 0px, ${st.mW}px 0px, ${st.mW}px ${st.mH}px, ${cutX.toFixed(2)}px ${st.mH}px, 0px ${(st.mH - halfGap).toFixed(2)}px)`;
              stubEl.style.clipPath = `polygon(0px ${halfGap.toFixed(2)}px, ${cutX.toFixed(2)}px 0px, ${st.sW}px 0px, ${st.sW}px ${st.sH}px, 0px ${st.sH}px)`;

              // Erase each perforation dash at the EXACT pixel the cutting particle reaches it!
              if (seamEl) {
                const insetLeft = Math.max(0, cutX - 16);
                seamEl.style.clipPath = `inset(0px 0px 0px ${insetLeft.toFixed(2)}px)`;
              }

              // Pixel-locked star cutter + short trailing golden glow right behind the cut tip
              if (tearBeamEl) {
                tearBeamEl.style.transform = `translate3d(${(cutX - 52).toFixed(2)}px, -50%, 0)`;
              }
              if (tearSparkEl) {
                const sc = 0.9 + Math.sin(p * Math.PI) * 0.35;
                tearSparkEl.style.transform = `translate3d(calc(-50% + ${cutX.toFixed(2)}px), -50%, 0) rotate(${(p * 320).toFixed(1)}deg) scale(${sc.toFixed(3)})`;
              }

              const now = performance.now();
              if (now - st.lastSpark > 38) {
                st.lastSpark = now;
                burstGoldSparkles(st.seamLeft + cutX, st.seamTop, 3);
              }
            } else {
              const notch = 13;
              const cutY = notch + p * (st.mH - notch * 2);
              const halfGap = Math.pow(p, 1.05) * 8.5;

              // Physical V-slit opens from top notch -> exact moving particle Y; below spark stays 100% sealed!
              mainEl.style.clipPath = `polygon(0px 0px, ${(st.mW - halfGap).toFixed(2)}px 0px, ${st.mW}px ${cutY.toFixed(2)}px, ${st.mW}px ${st.mH}px, 0px ${st.mH}px)`;
              stubEl.style.clipPath = `polygon(${halfGap.toFixed(2)}px 0px, ${st.sW}px 0px, ${st.sW}px ${st.sH}px, 0px ${st.sH}px, 0px ${cutY.toFixed(2)}px)`;

              // Erase each perforation dash at the EXACT pixel the cutting particle reaches it!
              if (seamEl) {
                const insetTop = Math.max(0, cutY - 18);
                seamEl.style.clipPath = `inset(${insetTop.toFixed(2)}px 0px 0px 0px)`;
              }

              // Pixel-locked star cutter + short trailing golden glow right behind the cut tip
              if (tearBeamEl) {
                tearBeamEl.style.transform = `translate3d(-50%, ${(cutY - 52).toFixed(2)}px, 0)`;
              }
              if (tearSparkEl) {
                const sc = 0.9 + Math.sin(p * Math.PI) * 0.35;
                tearSparkEl.style.transform = `translate3d(-50%, calc(-50% + ${cutY.toFixed(2)}px), 0) rotate(${(p * 320).toFixed(1)}deg) scale(${sc.toFixed(3)})`;
              }

              const now = performance.now();
              if (now - st.lastSpark > 38) {
                st.lastSpark = now;
                burstGoldSparkles(st.seamLeft, st.seamTop + cutY, 3);
              }
            }
          },
          onComplete() {
            const st = this.targets()[0];
            const endX = isVertical ? st.seamLeft + st.mW - 12 : st.seamLeft;
            const endY = isVertical ? st.seamTop : st.seamTop + st.mH - 13;
            burstGoldSparkles(endX, endY, 22);
            if (seamEl) gsap.set(seamEl, { opacity: 0 });
            if (tearFxEl) {
              gsap.to(tearFxEl, { opacity: 0, duration: 0.28, ease: "power2.out" });
            }
          },
        }
      )
      // 4. Cut complete -> detached stub swings cleanly off and floats away!
      .to(
        stubEl,
        isVertical
          ? {
              y: 126,
              x: 24,
              rotation: 11,
              opacity: 0,
              duration: 1.15,
              ease: "power2.out",
            }
          : {
              x: 118,
              y: 86,
              rotation: 15,
              opacity: 0,
              duration: 1.15,
              ease: "power2.out",
            }
      )
      // 5. Seamless Cinematic Ticket -> 3D Midnight Express Handoff (single unbroken tween on mainEl!)
      .add(() => {
        const mRect = mainEl.getBoundingClientRect();
        onDeparting?.({ ticketRect: mRect });
        burstGoldSparkles(mRect.left + mRect.width * 0.5, mRect.top + mRect.height * 0.5, 22);
      }, "<+0.14")
      .to(
        [headerEl, hintEl],
        {
          opacity: 0,
          y: -18,
          duration: 0.68,
          ease: "power2.inOut",
        },
        "<"
      )
      .to(
        mainEl,
        isVertical
          ? {
              y: -74,
              scale: 0.9,
              rotationX: 7,
              opacity: 0,
              duration: 1.18,
              ease: "power2.inOut",
            }
          : {
              x: -14,
              y: -68,
              scale: 0.9,
              rotationX: 7,
              opacity: 0,
              duration: 1.18,
              ease: "power2.inOut",
            },
        "<+0.04"
      );
  }

  // Click either the CTA button or anywhere on the detachable stub
  boardBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    triggerBoarding();
  });

  stubEl.addEventListener("click", () => {
    triggerBoarding();
  });

  if (autoPlay) playEntrance();

  return {
    play: playEntrance,
    replay: playEntrance,
    getBounds,
    revealFromParticles,
  };
}

function hydrateContent(root) {
  const nodes = root.querySelectorAll("[data-bind]");
  nodes.forEach((node) => {
    const path = node.getAttribute("data-bind")?.split(".");
    if (!path) return;
    let value = CONTENT;
    for (const key of path) {
      value = value?.[key];
    }
    if (typeof value === "string") {
      node.textContent = value;
    }
  });
}
