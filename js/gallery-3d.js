import * as THREE from "three";

/**
 * Vagón 2 — REAL 3D WebGL Midnight Gallery Coach Interior (Three.js)
 * Private midnight-navy & gold-leaf railway art gallery carriage for "Lo cumplido (2026)":
 *  - Deep lacquered midnight-sapphire walls with gold crown molding & brass wainscotting
 *  - 8 gilded gallery frames (4 per side) with dedicated overhead brass picture lamps
 *    illuminating abstract jewel-toned canvases (gold, ruby, sapphire)
 *  - Vaulted sapphire & gold-ribbed Pullman ceiling with soft gallery downlights
 *  - Twin arched rear brass windows overlooking a live scrolling 3D snowy forest & lanterns
 *  - Foreground marble-and-brass gallery console plinth right beneath the 3D Golden Card Fan
 *  - Floating champagne-gold dust motes + gentle train sway & pointer parallax
 */

const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function initGallery3D(canvasId = "gallery-3d-canvas") {
  const canvas = document.getElementById(canvasId);
  const stageEl = document.getElementById("gallery-stage");
  if (!canvas) return null;

  let renderer = null;
  let scene = null;
  let camera = null;
  let rafId = null;
  let isActive = false;
  let lastTime = 0;

  let coachRig = null;
  let dustPoints = null;
  const exteriorProps = [];
  const pointer = { x: 0, y: 0 };
  const smoothPointer = { x: 0, y: 0 };

  const EXTERIOR_SPAN = 42;

  function createSoftDotTexture() {
    const c = document.createElement("canvas");
    c.width = 64;
    c.height = 64;
    const g = c.getContext("2d");
    const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, "rgba(255, 246, 212, 1)");
    grad.addColorStop(0.42, "rgba(246, 208, 122, 0.55)");
    grad.addColorStop(1, "rgba(236, 190, 96, 0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 64);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  // Painted poetic miniature artworks inside each gilded gallery frame
  function createGalleryArtTexture(variant) {
    const c = document.createElement("canvas");
    c.width = 192;
    c.height = 256;
    const g = c.getContext("2d");

    const palettes = [
      ["#16264a", "#3a5a94", "#f6d88c"], // starry sapphire & gold
      ["#4a0f22", "#9e2440", "#ffd2dc"], // ruby velvet & rose-gold
      ["#2d1e0a", "#8a601b", "#fff0bc"], // brushed champagne gold
      ["#14283c", "#2d5d82", "#d8ecff"], // moonlit winter sea
    ];
    const [c0, c1, c2] = palettes[variant % palettes.length];

    const bg = g.createLinearGradient(0, 0, 192, 256);
    bg.addColorStop(0, c0);
    bg.addColorStop(0.65, c1);
    bg.addColorStop(1, c0);
    g.fillStyle = bg;
    g.fillRect(0, 0, 192, 256);

    // Subtle luminous celestial arc / star centerpiece
    const halo = g.createRadialGradient(96, 108, 8, 96, 108, 76);
    halo.addColorStop(0, c2);
    halo.addColorStop(0.45, "rgba(255, 240, 196, 0.25)");
    halo.addColorStop(1, "rgba(255, 240, 196, 0)");
    g.fillStyle = halo;
    g.fillRect(0, 0, 192, 256);

    // Fine gold inner hairline & 4-point star emblem
    g.strokeStyle = "rgba(248, 224, 156, 0.55)";
    g.lineWidth = 2;
    g.strokeRect(14, 14, 164, 228);

    g.fillStyle = c2;
    g.beginPath();
    g.moveTo(96, 84);
    g.lineTo(103, 101);
    g.lineTo(120, 108);
    g.lineTo(103, 115);
    g.lineTo(96, 132);
    g.lineTo(89, 115);
    g.lineTo(72, 108);
    g.lineTo(89, 101);
    g.closePath();
    g.fill();

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function initThree() {
    if (renderer) return true;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        alpha: true,
        antialias: true,
        powerPreference: "high-performance",
      });
    } catch (err) {
      console.warn("[gallery-3d] WebGL no disponible:", err);
      return false;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.14;
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x0d1528, 0.034);

    camera = new THREE.PerspectiveCamera(46, window.innerWidth / Math.max(window.innerHeight, 1), 0.1, 80);
    camera.position.set(0, 1.94, 4.15);
    camera.lookAt(0, 1.78, -5.6);

    // =========================================================
    // LIGHTING — Museum Warm Gold Spotlights + Moonlit Rear Glow
    // =========================================================
    const hemi = new THREE.HemisphereLight(0x98b8f0, 0x161d34, 0.92);
    scene.add(hemi);

    const galleryWarmTop = new THREE.PointLight(0xffd788, 9.2, 13, 1.45);
    galleryWarmTop.position.set(0, 3.2, 0.2);
    scene.add(galleryWarmTop);

    const galleryWarmRear = new THREE.PointLight(0xffcb72, 6.0, 10, 1.55);
    galleryWarmRear.position.set(0, 2.95, -3.4);
    scene.add(galleryWarmRear);

    const moonFill = new THREE.DirectionalLight(0xaed0ff, 1.15);
    moonFill.position.set(0, 4.5, -14);
    scene.add(moonFill);

    // =========================================================
    // PBR MATERIALS — Lacquered Midnight Sapphire, Brass & Dark Marble
    // =========================================================
    const matWallNavy = new THREE.MeshStandardMaterial({ color: 0x0f1b34, roughness: 0.42, metalness: 0.22 });
    const matWallDeep = new THREE.MeshStandardMaterial({ color: 0x0a1326, roughness: 0.48, metalness: 0.24 });
    const matMarble = new THREE.MeshStandardMaterial({ color: 0x182238, roughness: 0.22, metalness: 0.36 });
    const matFloorWood = new THREE.MeshStandardMaterial({ color: 0x12192b, roughness: 0.36, metalness: 0.24 });
    const matBrass = new THREE.MeshStandardMaterial({
      color: 0xf2d380,
      metalness: 0.9,
      roughness: 0.18,
      emissive: 0x422e0a,
      emissiveIntensity: 0.26,
    });
    const matLampGlow = new THREE.MeshStandardMaterial({
      color: 0xfff4d0,
      emissive: 0xffc862,
      emissiveIntensity: 1.75,
      roughness: 0.2,
    });
    const matPineDark = new THREE.MeshStandardMaterial({ color: 0x0e2038, roughness: 0.88 });
    const matPineSnow = new THREE.MeshStandardMaterial({ color: 0xd8e8fa, roughness: 0.8 });

    coachRig = new THREE.Group();
    scene.add(coachRig);

    // =========================================================
    // 1. GALLERY CARRIAGE SHELL — POLISHED FLOOR, VAULTED NAVY CEILING & ARCHED REAR WINDOWS
    // =========================================================
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 12.2), matFloorWood);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, 0, -0.5);
    coachRig.add(floor);

    // Gold runner trim down the gallery floor
    [-1.15, 1.15].forEach((rx) => {
      const strip = new THREE.Mesh(new THREE.PlaneGeometry(0.05, 11.4), matBrass);
      strip.rotation.x = -Math.PI / 2;
      strip.position.set(rx, 0.008, -0.5);
      coachRig.add(strip);
    });

    const ceiling = new THREE.Mesh(
      new THREE.CylinderGeometry(3.55, 3.55, 11.8, 28, 1, true, 0, Math.PI),
      matWallDeep
    );
    ceiling.rotation.z = Math.PI / 2;
    ceiling.rotation.y = Math.PI / 2;
    ceiling.scale.set(1, 0.36, 1);
    ceiling.position.set(0, 3.05, -0.5);
    ceiling.material.side = THREE.BackSide;
    coachRig.add(ceiling);

    // Sculpted Gold Ceiling Arches + Recessed Warm Gallery Lanterns
    [-4.1, -1.9, 0.3, 2.5].forEach((rz) => {
      const arch = new THREE.Mesh(new THREE.TorusGeometry(3.46, 0.042, 10, 32, Math.PI), matBrass);
      arch.scale.set(1, 0.35, 1);
      arch.position.set(0, 3.05, rz);
      coachRig.add(arch);

      const sconce = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.12, 0.08, 16), matLampGlow);
      sconce.position.set(0, 4.18, rz);
      coachRig.add(sconce);
    });

    // Rear Panoramic Window Wall (z = -5.5) with Twin Tall Gold-Framed Windows!
    const wallZ = -5.5;
    const lowerWall = new THREE.Mesh(new THREE.BoxGeometry(7.2, 1.32, 0.35), matWallNavy);
    lowerWall.position.set(0, 0.66, wallZ);
    coachRig.add(lowerWall);

    const upperWall = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.9, 0.35), matWallNavy);
    upperWall.position.set(0, 3.58, wallZ);
    coachRig.add(upperWall);

    [-2.95, 0, 2.95].forEach((px, idx) => {
      const w = idx === 1 ? 0.54 : 1.32;
      const pier = new THREE.Mesh(new THREE.BoxGeometry(w, 2.15, 0.36), matWallNavy);
      pier.position.set(px, 2.2, wallZ);
      coachRig.add(pier);
    });

    [-1.28, 1.28].forEach((wx) => {
      const topBar = new THREE.Mesh(new THREE.BoxGeometry(2.08, 0.08, 0.42), matBrass);
      topBar.position.set(wx, 3.14, wallZ);
      coachRig.add(topBar);
      const sill = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.09, 0.44), matBrass);
      sill.position.set(wx, 1.34, wallZ);
      coachRig.add(sill);
    });

    // =========================================================
    // 2. SIDE GALLERY WALLS WITH 8 GILDED FRAMES & PICTURE SPOTLIGHTS!
    // =========================================================
    const dotTex = createSoftDotTexture();

    function buildGalleryWall(sideSign) {
      const wallX = sideSign * 3.18;
      const group = new THREE.Group();
      coachRig.add(group);

      const wall = new THREE.Mesh(new THREE.BoxGeometry(0.24, 3.4, 10.2), matWallNavy);
      wall.position.set(wallX + sideSign * 0.16, 1.7, -0.5);
      group.add(wall);

      // Gold Crown Molding & Dado Rail
      [0.98, 3.12].forEach((my) => {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 10.0), matBrass);
        rail.position.set(wallX, my, -0.5);
        group.add(rail);
      });

      // 4 Gilded Gallery Frames per wall with mounted brass picture lights!
      const frameZs = [-3.9, -1.65, 0.6, 2.7];
      frameZs.forEach((fz, idx) => {
        const frameGroup = new THREE.Group();
        frameGroup.position.set(wallX - sideSign * 0.02, 2.02, fz);
        frameGroup.rotation.y = sideSign > 0 ? -Math.PI / 2 : Math.PI / 2;
        group.add(frameGroup);

        // Outer ornate gold frame
        const outer = new THREE.Mesh(new THREE.BoxGeometry(1.18, 1.48, 0.08), matBrass);
        frameGroup.add(outer);

        // Inner dark mat recessed border
        const matBoard = new THREE.Mesh(new THREE.BoxGeometry(1.04, 1.34, 0.09), matWallDeep);
        frameGroup.add(matBoard);

        // Luminous jewel-toned artwork canvas
        const artMat = new THREE.MeshStandardMaterial({
          map: createGalleryArtTexture(idx + (sideSign > 0 ? 1 : 0)),
          emissive: 0xffe4a8,
          emissiveIntensity: 0.16,
          roughness: 0.42,
        });
        const art = new THREE.Mesh(new THREE.PlaneGeometry(0.88, 1.18), artMat);
        art.position.z = 0.052;
        frameGroup.add(art);

        // Mounted Brass Museum Picture Lamp directly above the frame!
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.24), matBrass);
        arm.position.set(0, 0.88, 0.12);
        frameGroup.add(arm);

        const hood = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.065, 0.46, 12), matBrass);
        hood.rotation.z = Math.PI / 2;
        hood.position.set(0, 0.88, 0.24);
        frameGroup.add(hood);

        const bulbStrip = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.025, 0.04), matLampGlow);
        bulbStrip.position.set(0, 0.85, 0.24);
        frameGroup.add(bulbStrip);

        // Soft warm museum light halo washing downward onto the painting
        const halo = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: dotTex,
            color: 0xffe096,
            transparent: true,
            opacity: 0.34,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          })
        );
        halo.scale.set(1.5, 1.6, 1);
        halo.position.set(0, 0.42, 0.16);
        frameGroup.add(halo);
      });
    }

    buildGalleryWall(-1);
    buildGalleryWall(1);

    // =========================================================
    // 3. FOREGROUND DARK MARBLE & BRASS GALLERY CONSOLE PLINTH
    // =========================================================
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.14, 1.55), matMarble);
    plinth.position.set(0, 0.72, 2.2);
    coachRig.add(plinth);

    const plinthBrass = new THREE.Mesh(new THREE.BoxGeometry(4.46, 0.045, 1.6), matBrass);
    plinthBrass.position.set(0, 0.77, 2.2);
    coachRig.add(plinthBrass);

    // Twin sleek brass gallery table lanterns flanking the console corners
    [-1.78, 1.78].forEach((lx) => {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.05, 16), matBrass);
      base.position.set(lx, 0.82, 2.08);
      coachRig.add(base);

      const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.26, 16), matLampGlow);
      glass.position.set(lx, 0.98, 2.08);
      coachRig.add(glass);

      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.08, 16), matBrass);
      cap.position.set(lx, 1.14, 2.08);
      coachRig.add(cap);
    });

    // =========================================================
    // 4. SCROLLING 3D SNOWY FOREST & LANTERNS OUTSIDE THE REAR WINDOWS
    // =========================================================
    function buildWindowPine(scale = 1) {
      const g = new THREE.Group();
      [
        [1.1, 1.8, 1.2],
        [0.82, 1.45, 2.25],
        [0.54, 1.2, 3.1],
      ].forEach(([r, h, y]) => {
        const c = new THREE.Mesh(new THREE.ConeGeometry(r, h, 7), matPineDark);
        c.position.y = y;
        g.add(c);
        const cap = new THREE.Mesh(new THREE.ConeGeometry(r * 0.78, h * 0.48, 7), matPineSnow);
        cap.position.y = y + h * 0.28;
        g.add(cap);
      });
      g.scale.setScalar(scale);
      return g;
    }

    for (let i = 0; i < 18; i++) {
      const pine = buildWindowPine(0.95 + Math.random() * 0.75);
      pine.position.set(-EXTERIOR_SPAN / 2 + (i / 18) * EXTERIOR_SPAN, 0.35, -8.8 - Math.random() * 5.2);
      scene.add(pine);
      exteriorProps.push({ obj: pine, speed: 3.5 + (pine.position.z < -11 ? -1.0 : 0.7) });
    }

    for (let i = 0; i < 4; i++) {
      const glow = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: dotTex,
          color: 0xffd982,
          transparent: true,
          opacity: 0.82,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      glow.scale.set(1.05, 1.05, 1);
      glow.position.set(-EXTERIOR_SPAN / 2 + i * (EXTERIOR_SPAN / 4), 2.1, -8.4);
      scene.add(glow);
      exteriorProps.push({ obj: glow, speed: 4.4 });
    }

    // =========================================================
    // 5. FLOATING CHAMPAGNE-GOLD GALLERY DUST MOTES
    // =========================================================
    const dustCount = 86;
    const dustPos = new Float32Array(dustCount * 3);
    for (let i = 0; i < dustCount; i++) {
      dustPos[i * 3] = (Math.random() - 0.5) * 5.4;
      dustPos[i * 3 + 1] = 0.8 + Math.random() * 2.7;
      dustPos[i * 3 + 2] = -4.2 + Math.random() * 7.2;
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute("position", new THREE.BufferAttribute(dustPos, 3));
    const dustMat = new THREE.PointsMaterial({
      map: dotTex,
      color: 0xffe8a8,
      size: 0.085,
      transparent: true,
      opacity: 0.68,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    dustPoints = new THREE.Points(dustGeo, dustMat);
    scene.add(dustPoints);

    resize();
    return true;
  }

  function resize() {
    if (!renderer || !camera) return;
    const w = window.innerWidth;
    const h = window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / Math.max(h, 1);
    camera.fov = w < 680 ? 58 : 46;
    camera.updateProjectionMatrix();
  }

  function animate(now) {
    if (!isActive || !renderer) return;
    rafId = requestAnimationFrame(animate);
    if (document.hidden) {
      lastTime = now;
      return;
    }

    const dt = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;
    const t = now * 0.001;

    smoothPointer.x += (pointer.x - smoothPointer.x) * 0.05;
    smoothPointer.y += (pointer.y - smoothPointer.y) * 0.05;

    const bob = prefersReducedMotion ? 0 : Math.sin(t * 5.0) * 0.007;
    const sway = prefersReducedMotion ? 0 : Math.sin(t * 1.7) * 0.0028;

    if (coachRig) {
      coachRig.position.y = bob;
      coachRig.rotation.z = sway;
    }

    camera.position.set(smoothPointer.x * 0.34, 1.94 + smoothPointer.y * 0.14 + bob * 0.5, 4.15);
    camera.lookAt(smoothPointer.x * 0.9, 1.78 + smoothPointer.y * 0.45, -5.6);

    if (!prefersReducedMotion) {
      for (let i = 0; i < exteriorProps.length; i++) {
        const ep = exteriorProps[i];
        ep.obj.position.x -= ep.speed * dt;
        if (ep.obj.position.x < -EXTERIOR_SPAN / 2) {
          ep.obj.position.x += EXTERIOR_SPAN;
        }
      }

      if (dustPoints) {
        const arr = dustPoints.geometry.attributes.position.array;
        for (let i = 0; i < arr.length; i += 3) {
          arr[i + 1] += 0.055 * dt;
          arr[i] += Math.sin(t * 0.85 + i) * 0.0012;
          if (arr[i + 1] > 3.55) arr[i + 1] = 0.85;
        }
        dustPoints.geometry.attributes.position.needsUpdate = true;
      }
    }

    renderer.render(scene, camera);
  }

  window.addEventListener("resize", () => {
    if (isActive) resize();
  });

  window.addEventListener(
    "pointermove",
    (e) => {
      if (!isActive) return;
      pointer.x = (e.clientX / window.innerWidth - 0.5) * 2;
      pointer.y = (0.5 - e.clientY / window.innerHeight) * 2;
    },
    { passive: true }
  );

  function enter() {
    isActive = true;
    if (stageEl) stageEl.hidden = false;
    if (initThree()) {
      resize();
      lastTime = performance.now();
      if (!rafId) rafId = requestAnimationFrame(animate);
    }
  }

  function hide() {
    isActive = false;
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    renderer?.clear();
    if (stageEl) stageEl.hidden = true;
  }

  return { enter, hide, prepare: () => !isActive && initThree() && renderer.compileAsync(scene, camera) };
}
