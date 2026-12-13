// Shared state, audio, and confetti helpers for Tia's site

const STATE_KEY = 'tia_apology_state_v5';

// Audio files in this same folder (next to index.html):
// 1. bg-music.mp3       -> Soft background song across all pages (10% volume, loops)
// 2. song.m4a           -> Song on the final page (Page 5)
// 3. no-sound.mp3       -> Sound when she hovers over "No" (Page 1)
// 4. yes-seal-sound.m4a -> Sound when she clicks "Yes" (Page 1) AND "Seal the peace deal" (Page 5)
const BG_MUSIC_FILE = 'bg-music.mp3';
const BG_MUSIC_FALLBACK = 'bg-music.m4a';
const BG_MUSIC_VOLUME = 0.10;
const DEFAULT_SONG_FILE = 'song.m4a';
const NO_HOVER_SOUND_FILE = 'no-sound.mp3';
const CELEBRATION_SOUND_FILE = 'yes-seal-sound.m4a';

const defaultState = {
  noDodges: 0,
  forgaveOnPage1: false,
  oreosOffered: 3,
  punishments: [],
  angerLevel: 50,
  roastNote: '',
  claimedCoupons: [],
  treatySigned: false
};

function loadState() {
  try {
    const raw = localStorage.getItem(STATE_KEY);
    if (!raw) return { ...defaultState };
    return { ...defaultState, ...JSON.parse(raw) };
  } catch (e) {
    return { ...defaultState };
  }
}

function saveState(partial) {
  const next = { ...loadState(), ...partial };
  try {
    localStorage.setItem(STATE_KEY, JSON.stringify(next));
  } catch (e) {
    // Ignore storage errors if blocked
  }
  return next;
}

function resetState() {
  try {
    localStorage.removeItem(STATE_KEY);
  } catch (e) {
    // Ignore storage errors if blocked
  }
  return { ...defaultState };
}

let cachedNoAudio = null;
function playNoHoverSound() {
  if (typeof NO_HOVER_SOUND_FILE !== 'string' || !NO_HOVER_SOUND_FILE.trim()) return;
  try {
    if (!cachedNoAudio) {
      cachedNoAudio = new Audio(NO_HOVER_SOUND_FILE.trim());
    }
    cachedNoAudio.currentTime = 0;
    cachedNoAudio.play().catch(() => {});
  } catch (e) {
    // Ignore playback errors before user gesture or missing file
  }
}

let cachedCelebrationAudio = null;
if (typeof CELEBRATION_SOUND_FILE === 'string' && CELEBRATION_SOUND_FILE.trim()) {
  try {
    cachedCelebrationAudio = new Audio(CELEBRATION_SOUND_FILE.trim());
    cachedCelebrationAudio.preload = 'auto';
  } catch (e) {
    cachedCelebrationAudio = null;
  }
}

// Plays custom yes-seal-sound.m4a (falls back to built-in chime if file isn't present yet)
function playCelebrationSound(onDone) {
  let finished = false;
  const finishOnce = () => {
    if (finished) return;
    finished = true;
    if (typeof onDone === 'function') onDone();
  };

  if (typeof CELEBRATION_SOUND_FILE === 'string' && CELEBRATION_SOUND_FILE.trim()) {
    try {
      const audio = cachedCelebrationAudio || new Audio(CELEBRATION_SOUND_FILE.trim());
      audio.currentTime = 0;
      let fallbackTimer = null;

      const onEnded = () => {
        clearTimeout(fallbackTimer);
        audio.removeEventListener('ended', onEnded);
        audio.removeEventListener('error', onError);
        finishOnce();
      };

      const onError = () => {
        clearTimeout(fallbackTimer);
        audio.removeEventListener('ended', onEnded);
        audio.removeEventListener('error', onError);
        playFallbackChime();
        setTimeout(finishOnce, 600);
      };

      audio.addEventListener('ended', onEnded);
      audio.addEventListener('error', onError);

      const playPromise = audio.play();
      fallbackTimer = setTimeout(onEnded, 3600);

      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {
          clearTimeout(fallbackTimer);
          audio.removeEventListener('ended', onEnded);
          audio.removeEventListener('error', onError);
          playFallbackChime();
          setTimeout(finishOnce, 600);
        });
      }
      return;
    } catch (e) {
      // Fallback below
    }
  }

  playFallbackChime();
  setTimeout(finishOnce, 600);
}

function playFallbackChime() {
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return;

  try {
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const thudOsc = ctx.createOscillator();
    const thudGain = ctx.createGain();
    thudOsc.type = 'sine';
    thudOsc.frequency.setValueAtTime(140, now);
    thudOsc.frequency.exponentialRampToValueAtTime(52, now + 0.14);
    thudGain.gain.setValueAtTime(0.24, now);
    thudGain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    thudOsc.connect(thudGain);
    thudGain.connect(ctx.destination);
    thudOsc.start(now);
    thudOsc.stop(now + 0.17);

    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const start = now + 0.08 + i * 0.09;
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(0.14, start + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.65);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.7);
    });
  } catch (e) {
    // Ignore audio context restrictions
  }
}

function launchConfetti(durationMs = 2600) {
  let canvas = document.getElementById('confetti-canvas');
  if (!canvas) {
    canvas = document.createElement('canvas');
    canvas.id = 'confetti-canvas';
    document.body.appendChild(canvas);
  }
  const ctx = canvas.getContext('2d');
  const dpr = window.devicePixelRatio || 1;
  canvas.width = window.innerWidth * dpr;
  canvas.height = window.innerHeight * dpr;
  ctx.scale(dpr, dpr);

  const colors = ['#6e0d25', '#4e0718', '#e59a0c', '#f5b82e', '#faf5f0'];
  const pieces = Array.from({ length: 95 }, () => ({
    x: Math.random() * window.innerWidth,
    y: -20 - Math.random() * window.innerHeight * 0.35,
    w: 7 + Math.random() * 5,
    h: 5 + Math.random() * 7,
    vx: (Math.random() - 0.5) * 4.5,
    vy: 2.5 + Math.random() * 4,
    rot: Math.random() * Math.PI * 2,
    vRot: (Math.random() - 0.5) * 0.18,
    color: colors[Math.floor(Math.random() * colors.length)]
  }));

  const start = performance.now();
  function frame(now) {
    const elapsed = now - start;
    ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

    pieces.forEach((p) => {
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.05;
      p.rot += p.vRot;

      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      ctx.restore();
    });

    if (elapsed < durationMs) {
      requestAnimationFrame(frame);
    } else {
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
    }
  }
  requestAnimationFrame(frame);
}

// Persistent low-volume (35%) looping background music across pages
(function initBgMusic() {
  const TIME_KEY = 'tia_bg_music_time';
  const MUTED_KEY = 'tia_bg_music_muted';

  const bgAudio = new Audio(BG_MUSIC_FILE);
  bgAudio.loop = true;
  bgAudio.volume = BG_MUSIC_VOLUME;
  bgAudio.preload = 'auto';

  let triedFallback = false;
  let unavailable = false;
  let suppressedByMainSong = false;
  let isMuted = false;

  try {
    isMuted = sessionStorage.getItem(MUTED_KEY) === '1';
  } catch (e) {
    isMuted = false;
  }

  const pill = document.createElement('button');
  pill.type = 'button';
  pill.className = 'bg-music-pill';
  pill.setAttribute('aria-label', 'Toggle background music');

  function updatePill() {
    if (unavailable) {
      pill.style.display = 'none';
      return;
    }
    if (suppressedByMainSong) {
      pill.textContent = '♪ bg: paused for your song';
      return;
    }
    pill.textContent = !bgAudio.paused && !isMuted ? '♪ bg music: on' : '♪ bg music: tap to play';
    if (isMuted) {
      pill.textContent = '♪ bg music: off';
    }
  }

  function saveBgTime() {
    try {
      if (!Number.isNaN(bgAudio.currentTime) && bgAudio.currentTime > 0) {
        sessionStorage.setItem(TIME_KEY, String(bgAudio.currentTime));
      }
    } catch (e) {
      // Ignore storage errors
    }
  }

  function tryPlayBg() {
    if (unavailable || isMuted || suppressedByMainSong) {
      updatePill();
      return;
    }
    const p = bgAudio.play();
    if (p && typeof p.then === 'function') {
      p.then(updatePill).catch(updatePill);
    } else {
      updatePill();
    }
  }

  bgAudio.addEventListener('loadedmetadata', () => {
    try {
      const saved = parseFloat(sessionStorage.getItem(TIME_KEY) || '0');
      if (!Number.isNaN(saved) && saved > 0 && bgAudio.duration && saved < bgAudio.duration) {
        bgAudio.currentTime = saved;
      }
    } catch (e) {
      // Ignore
    }
  });

  bgAudio.addEventListener('timeupdate', saveBgTime);
  bgAudio.addEventListener('play', updatePill);
  bgAudio.addEventListener('pause', updatePill);

  bgAudio.addEventListener('error', () => {
    if (!triedFallback && BG_MUSIC_FALLBACK) {
      triedFallback = true;
      bgAudio.src = BG_MUSIC_FALLBACK;
      bgAudio.load();
      tryPlayBg();
    } else {
      unavailable = true;
      updatePill();
    }
  });

  pill.addEventListener('click', (e) => {
    e.stopPropagation();
    if (unavailable) return;
    if (isMuted || bgAudio.paused) {
      isMuted = false;
      suppressedByMainSong = false;
      try {
        sessionStorage.setItem(MUTED_KEY, '0');
      } catch (err) {}
      tryPlayBg();
    } else {
      isMuted = true;
      try {
        sessionStorage.setItem(MUTED_KEY, '1');
      } catch (err) {}
      bgAudio.pause();
    }
    updatePill();
  });

  function startOnFirstGesture() {
    if (!isMuted && !suppressedByMainSong && bgAudio.paused && !unavailable) {
      tryPlayBg();
    }
  }

  document.addEventListener('pointerdown', startOnFirstGesture, { once: true });
  document.addEventListener('keydown', startOnFirstGesture, { once: true });
  window.addEventListener('pagehide', saveBgTime);
  window.addEventListener('beforeunload', saveBgTime);

  window.bgMusic = {
    pauseForMainSong() {
      suppressedByMainSong = true;
      saveBgTime();
      bgAudio.pause();
      updatePill();
    },
    resumeAfterMainSong() {
      suppressedByMainSong = false;
      if (!isMuted) {
        tryPlayBg();
      } else {
        updatePill();
      }
    }
  };

  const attachPill = () => {
    if (!document.body.contains(pill)) {
      document.body.appendChild(pill);
    }
    updatePill();
    tryPlayBg();
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', attachPill);
  } else {
    attachPill();
  }
})();
