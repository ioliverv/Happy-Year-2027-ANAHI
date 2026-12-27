import { CONTENT } from "./content.js";

/**
 * Background Music Controller
 * Supports:
 * - Official YouTube IFrame Player API ("youtube") for instant playback from a videoId
 * - Local HTML5 <audio> MP3 ("local") when you place your file at assets/audio/bg-music.mp3
 *
 * Configure `CONTENT.audio.source` in js/content.js ("youtube" | "local").
 */

let ytPlayer = null;
let ytReady = false;
let localAudio = null;
let isStarted = false;
let isMuted = false;
let pendingPlay = false;
let fadeTimer = null;
let toggleBtn = null;
let currentVolume = CONTENT.audio?.targetVolume ?? 0.55;

export function initAudio() {
  toggleBtn = document.getElementById("music-toggle");
  if (toggleBtn) {
    toggleBtn.addEventListener("click", () => {
      if (!isStarted) {
        startMusic();
      } else {
        toggleMute();
      }
    });
  }

  const cfg = CONTENT.audio;
  if (!cfg) return;

  if (cfg.source === "local" && cfg.localSrc) {
    initLocalAudio(cfg.localSrc);
  } else if (cfg.youtubeVideoId) {
    initYouTubePlayer(cfg.youtubeVideoId);
  }
}

function initLocalAudio(src) {
  localAudio = new Audio(src);
  localAudio.loop = true;
  localAudio.preload = "auto";
  localAudio.volume = 0;
}

function initYouTubePlayer(videoId) {
  // Hidden off-screen host container required by YouTube IFrame API
  let host = document.getElementById("yt-music-host");
  if (!host) {
    host = document.createElement("div");
    host.id = "yt-music-host";
    host.setAttribute("aria-hidden", "true");
    host.style.cssText =
      "position:fixed;width:1px;height:1px;left:-9999px;top:-9999px;opacity:0;pointer-events:none;overflow:hidden;";
    document.body.appendChild(host);
  }

  const create = () => {
    if (!window.YT || !window.YT.Player || ytPlayer) return;
    ytPlayer = new window.YT.Player("yt-music-host", {
      height: "1",
      width: "1",
      videoId,
      playerVars: {
        autoplay: 0,
        controls: 0,
        disablekb: 1,
        fs: 0,
        iv_load_policy: 3,
        loop: 1,
        modestbranding: 1,
        playsinline: 1,
        rel: 0,
        playlist: videoId,
      },
      events: {
        onReady: () => {
          ytReady = true;
          try {
            ytPlayer.setVolume(0);
          } catch (_) {
            // noop
          }
          if (pendingPlay) {
            pendingPlay = false;
            playYouTubeWithFade();
          }
        },
        onStateChange: (e) => {
          // Ensure seamless repeat even if browser ignores playlist loop
          if (e.data === window.YT.PlayerState.ENDED && isStarted) {
            ytPlayer.seekTo(0);
            ytPlayer.playVideo();
          }
        },
        onError: (e) => {
          console.warn(
            "[audio] YouTube playback error:",
            e.data,
            "— si el video bloquea inserción, coloca el MP3 en assets/audio/bg-music.mp3 y cambia CONTENT.audio.source a 'local'."
          );
          if (toggleBtn) toggleBtn.hidden = true;
        },
      },
    });
  };

  if (window.YT && window.YT.Player) {
    create();
    return;
  }

  const prevReady = window.onYouTubeIframeAPIReady;
  window.onYouTubeIframeAPIReady = () => {
    if (typeof prevReady === "function") prevReady();
    create();
  };

  if (!document.querySelector('script[src*="youtube.com/iframe_api"]')) {
    const tag = document.createElement("script");
    tag.src = "https://www.youtube.com/iframe_api";
    tag.async = true;
    document.head.appendChild(tag);
  }
}

export function startMusic() {
  if (isStarted) return;
  isStarted = true;
  isMuted = false;

  const cfg = CONTENT.audio;
  if (!cfg) return;

  if (toggleBtn) {
    toggleBtn.hidden = false;
    toggleBtn.classList.add("is-playing");
    toggleBtn.setAttribute("aria-pressed", "true");
    toggleBtn.setAttribute("aria-label", "Silenciar música");
  }

  if (cfg.source === "local" && localAudio) {
    localAudio.volume = 0;
    localAudio
      .play()
      .then(() => fadeLocalVolume(currentVolume, 2200))
      .catch((err) => console.warn("[audio] No se pudo reproducir audio local:", err));
    return;
  }

  if (ytReady && ytPlayer) {
    playYouTubeWithFade();
  } else {
    pendingPlay = true;
  }
}

function playYouTubeWithFade() {
  try {
    ytPlayer.unMute();
    ytPlayer.setVolume(0);
    ytPlayer.playVideo();
    fadeYouTubeVolume(Math.round(currentVolume * 100), 2200);
  } catch (err) {
    console.warn("[audio] Error al iniciar YouTube:", err);
  }
}

function fadeYouTubeVolume(target, durationMs) {
  if (fadeTimer) clearInterval(fadeTimer);
  const steps = 24;
  const stepTime = durationMs / steps;
  let step = 0;
  fadeTimer = setInterval(() => {
    if (!ytPlayer || isMuted) {
      clearInterval(fadeTimer);
      fadeTimer = null;
      return;
    }
    step++;
    const vol = Math.round((target * step) / steps);
    try {
      ytPlayer.setVolume(Math.min(target, vol));
    } catch (_) {
      clearInterval(fadeTimer);
    }
    if (step >= steps) {
      clearInterval(fadeTimer);
      fadeTimer = null;
    }
  }, stepTime);
}

function fadeLocalVolume(target, durationMs) {
  if (fadeTimer) clearInterval(fadeTimer);
  const steps = 24;
  const stepTime = durationMs / steps;
  let step = 0;
  fadeTimer = setInterval(() => {
    if (!localAudio || isMuted) {
      clearInterval(fadeTimer);
      fadeTimer = null;
      return;
    }
    step++;
    localAudio.volume = Math.min(target, (target * step) / steps);
    if (step >= steps) {
      clearInterval(fadeTimer);
      fadeTimer = null;
    }
  }, stepTime);
}

export function toggleMute() {
  isMuted = !isMuted;

  if (CONTENT.audio?.source === "local" && localAudio) {
    localAudio.muted = isMuted;
  } else if (ytPlayer && ytReady) {
    try {
      if (isMuted) {
        ytPlayer.mute();
      } else {
        ytPlayer.unMute();
        ytPlayer.setVolume(Math.round(currentVolume * 100));
      }
    } catch (_) {
      // noop
    }
  }

  if (toggleBtn) {
    toggleBtn.classList.toggle("is-playing", !isMuted);
    toggleBtn.classList.toggle("is-muted", isMuted);
    toggleBtn.setAttribute("aria-pressed", String(!isMuted));
    toggleBtn.setAttribute("aria-label", isMuted ? "Activar música" : "Silenciar música");
  }
}

let pausedForFeature = false;

export function pauseBackgroundForFeature() {
  if (!isStarted || isMuted || pausedForFeature) return;
  pausedForFeature = true;
  if (fadeTimer) {
    clearInterval(fadeTimer);
    fadeTimer = null;
  }
  if (CONTENT.audio?.source === "local" && localAudio) {
    localAudio.pause();
  } else if (ytPlayer && ytReady) {
    try {
      ytPlayer.pauseVideo();
    } catch (_) {
      // noop
    }
  }
}

export function resumeBackgroundFromFeature() {
  if (!pausedForFeature) return;
  pausedForFeature = false;
  if (!isStarted || isMuted) return;
  if (CONTENT.audio?.source === "local" && localAudio) {
    localAudio.volume = 0;
    localAudio.play().then(() => fadeLocalVolume(currentVolume, 1200)).catch(() => {});
  } else if (ytPlayer && ytReady) {
    try {
      ytPlayer.setVolume(0);
      ytPlayer.playVideo();
      fadeYouTubeVolume(Math.round(currentVolume * 100), 1200);
    } catch (_) {
      // noop
    }
  }
}
