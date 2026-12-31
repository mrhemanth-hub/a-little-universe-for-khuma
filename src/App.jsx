import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Volume2,
  VolumeX,
  Sparkles,
  RotateCcw,
  Heart,
  ChevronRight,
  Send,
  Stars,
} from 'lucide-react';

// --- Web Audio API Ambient Synthesizer ---
class AmbientSoundEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.isPlaying = false;
    this.isMuted = false;
    this.intervalId = null;
    this.droneOscs = [];
  }

  init() {
    if (this.ctx) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = 0.001;
    this.masterGain.connect(this.ctx.destination);

    // Warm midnight-purple harmonic drone (Cmaj9 / Fmaj7 feel)
    const droneFreqs = [130.81, 196.0, 246.94, 329.63]; // C3, G3, B3, E4
    droneFreqs.forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();

      osc.type = i % 2 === 0 ? 'sine' : 'triangle';
      osc.frequency.value = freq;

      filter.type = 'lowpass';
      filter.frequency.value = 520;

      gain.gain.value = 0.035 / (i * 0.4 + 1);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      osc.start();
      this.droneOscs.push(osc);
    });
  }

  start() {
    this.init();
    if (!this.ctx) return;
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
    this.isPlaying = true;
    this.isMuted = false;

    const now = this.ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setTargetAtTime(0.55, now, 1.4);

    if (!this.intervalId) {
      // Gentle celesta/bell arpeggio notes
      const notes = [523.25, 659.25, 783.99, 987.77, 1174.66, 880.0, 659.25, 587.33];
      let step = 0;

      this.intervalId = setInterval(() => {
        if (!this.ctx || this.isMuted || !this.isPlaying) return;
        const freq = notes[step % notes.length];
        step++;

        const t = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t);

        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.exponentialRampToValueAtTime(0.045, t + 0.08);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 3.2);

        osc.connect(gain);
        gain.connect(this.masterGain);

        osc.start(t);
        osc.stop(t + 3.4);
      }, 1450);
    }
  }

  toggleMute() {
    if (!this.ctx) {
      this.start();
      return false;
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
    this.isMuted = !this.isMuted;
    const now = this.ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setTargetAtTime(this.isMuted ? 0.0001 : 0.55, now, 0.35);
    return this.isMuted;
  }

  destroy() {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
    this.droneOscs.forEach((o) => {
      try { o.stop(); } catch (_) {}
    });
    this.droneOscs = [];
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}

// --- Custom Galaxy, Particles, Hearts & Fireworks Canvas ---
function UniverseCanvas({ mode = 'galaxy', burstTrigger = 0, wishTrigger = 0 }) {
  const canvasRef = useRef(null);
  const stateRef = useRef({
    stars: [],
    particles: [],
    fireworks: [],
    hearts: [],
    shootingStars: [],
    pointer: { x: 0.5, y: 0.5, active: false },
    lastBurst: 0,
    lastWish: 0,
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: true });
    let animId;
    let width = 0;
    let height = 0;

    const isMobile = window.innerWidth < 768;
    const starCount = isMobile ? 150 : 280;

    const palette = [
      'rgba(255, 255, 255, 0.95)',
      'rgba(233, 213, 255, 0.9)', // soft lavender
      'rgba(249, 168, 212, 0.88)', // blush pink
      'rgba(245, 208, 138, 0.95)', // champagne gold
      'rgba(192, 132, 252, 0.75)', // deep violet
    ];

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize);

    const s = stateRef.current;
    s.stars = Array.from({ length: starCount }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: Math.random() * 1.8 + 0.3,
      alpha: Math.random(),
      twinkleSpeed: Math.random() * 0.025 + 0.006,
      phase: Math.random() * Math.PI * 2,
      color: palette[Math.floor(Math.random() * palette.length)],
      driftX: (Math.random() - 0.5) * 0.14,
      driftY: (Math.random() - 0.5) * 0.14,
    }));

    s.hearts = Array.from({ length: isMobile ? 6 : 12 }, () => ({
      x: Math.random() * width,
      y: height + Math.random() * height,
      size: Math.random() * 10 + 7,
      speedY: Math.random() * 0.55 + 0.25,
      sway: Math.random() * 1.4 + 0.4,
      phase: Math.random() * Math.PI * 2,
      alpha: Math.random() * 0.28 + 0.08,
      color: Math.random() > 0.4 ? '#f9a8d4' : '#f5d08a',
    }));

    const spawnFirework = (x, y, count = isMobile ? 36 : 64) => {
      const colors = ['#f5d08a', '#f9a8d4', '#e9d5ff', '#ffffff', '#c084fc'];
      const baseColor = colors[Math.floor(Math.random() * colors.length)];
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.2;
        const speed = Math.random() * 4.4 + 1.2;
        s.particles.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: 1,
          decay: Math.random() * 0.016 + 0.01,
          size: Math.random() * 2.5 + 1,
          color: i % 5 === 0 ? '#ffffff' : baseColor,
          gravity: 0.055,
          drag: 0.975,
          trail: [],
        });
      }
    };

    const spawnOrbBurst = (count = isMobile ? 130 : 220) => {
      const cx = width * 0.5;
      const cy = height * 0.44;
      const colors = ['#f5d08a', '#fde68a', '#f9a8d4', '#e9d5ff', '#ffffff'];
      for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = Math.random() * 6.5 + 1.0;
        s.particles.push({
          x: cx,
          y: cy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 0.8,
          life: 1,
          decay: Math.random() * 0.012 + 0.007,
          size: Math.random() * 3.2 + 0.9,
          color: colors[Math.floor(Math.random() * colors.length)],
          gravity: 0.025,
          drag: 0.982,
          trail: [],
        });
      }
    };

    const drawHeart = (x, y, size, alpha, color) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = color;
      ctx.shadowColor = color;
      ctx.shadowBlur = 10;
      ctx.beginPath();
      const s0 = size * 0.06;
      ctx.moveTo(0, -4 * s0);
      ctx.bezierCurveTo(-12 * s0, -18 * s0, -28 * s0, -4 * s0, 0, 18 * s0);
      ctx.bezierCurveTo(28 * s0, -4 * s0, 12 * s0, -18 * s0, 0, -4 * s0);
      ctx.fill();
      ctx.restore();
    };

    let frame = 0;
    const render = () => {
      frame++;
      ctx.clearRect(0, 0, width, height);

      // Subtle nebula glow
      const neb1 = ctx.createRadialGradient(
        width * (0.28 + (s.pointer.x - 0.5) * 0.12),
        height * (0.3 + (s.pointer.y - 0.5) * 0.12),
        10,
        width * 0.3,
        height * 0.3,
        Math.max(width, height) * 0.65
      );
      if (mode === 'final') {
        neb1.addColorStop(0, 'rgba(236, 72, 153, 0.18)');
        neb1.addColorStop(0.5, 'rgba(139, 92, 246, 0.14)');
        neb1.addColorStop(1, 'rgba(9, 3, 20, 0)');
      } else {
        neb1.addColorStop(0, 'rgba(126, 34, 206, 0.18)');
        neb1.addColorStop(0.55, 'rgba(59, 7, 100, 0.11)');
        neb1.addColorStop(1, 'rgba(9, 3, 20, 0)');
      }
      ctx.fillStyle = neb1;
      ctx.fillRect(0, 0, width, height);

      // Stars
      for (const st of s.stars) {
        st.x += st.driftX + (s.pointer.x - 0.5) * 0.25;
        st.y += st.driftY + (s.pointer.y - 0.5) * 0.25;
        if (st.x < 0) st.x = width;
        if (st.x > width) st.x = 0;
        if (st.y < 0) st.y = height;
        if (st.y > height) st.y = 0;

        const twinkle = 0.35 + 0.65 * Math.abs(Math.sin(frame * st.twinkleSpeed + st.phase));
        ctx.save();
        ctx.globalAlpha = twinkle;
        ctx.fillStyle = st.color;
        if (st.r > 1.45) {
          ctx.shadowColor = st.color;
          ctx.shadowBlur = 8;
        }
        ctx.beginPath();
        ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Occasional shooting star
      if (Math.random() < (mode === 'celebration' ? 0.025 : 0.008) && s.shootingStars.length < 3) {
        s.shootingStars.push({
          x: Math.random() * width * 0.8,
          y: Math.random() * height * 0.35,
          vx: Math.random() * 6 + 5,
          vy: Math.random() * 2.6 + 1.4,
          life: 1,
        });
      }
      for (let i = s.shootingStars.length - 1; i >= 0; i--) {
        const sh = s.shootingStars[i];
        sh.x += sh.vx;
        sh.y += sh.vy;
        sh.life -= 0.022;
        if (sh.life <= 0) {
          s.shootingStars.splice(i, 1);
          continue;
        }
        const grad = ctx.createLinearGradient(sh.x, sh.y, sh.x - sh.vx * 9, sh.y - sh.vy * 9);
        grad.addColorStop(0, `rgba(245, 208, 138, ${sh.life})`);
        grad.addColorStop(1, 'rgba(245, 208, 138, 0)');
        ctx.strokeStyle = grad;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(sh.x, sh.y);
        ctx.lineTo(sh.x - sh.vx * 9, sh.y - sh.vy * 9);
        ctx.stroke();
      }

      // Sparingly used glowing hearts
      const heartCap = mode === 'final' ? s.hearts.length : Math.min(4, s.hearts.length);
      for (let i = 0; i < heartCap; i++) {
        const h = s.hearts[i];
        h.y -= h.speedY * (mode === 'final' ? 1.35 : 0.8);
        h.x += Math.sin(frame * 0.015 + h.phase) * h.sway * 0.35;
        if (h.y < -30) {
          h.y = height + 30;
          h.x = Math.random() * width;
        }
        drawHeart(h.x, h.y, h.size, h.alpha * (mode === 'final' ? 1.35 : 0.7), h.color);
      }

      // Celebration fireworks
      if (mode === 'celebration' && frame % (isMobile ? 48 : 34) === 0) {
        spawnFirework(
          width * (0.18 + Math.random() * 0.64),
          height * (0.16 + Math.random() * 0.36)
        );
      }

      // Burst & wish triggers
      if (burstTrigger !== s.lastBurst && burstTrigger > 0) {
        s.lastBurst = burstTrigger;
        spawnOrbBurst();
      }
      if (wishTrigger !== s.lastWish && wishTrigger > 0) {
        s.lastWish = wishTrigger;
        spawnFirework(width * 0.5, height * 0.38, isMobile ? 55 : 95);
      }

      // Particles & light trails
      for (let i = s.particles.length - 1; i >= 0; i--) {
        const p = s.particles[i];
        p.trail.push({ x: p.x, y: p.y });
        if (p.trail.length > 5) p.trail.shift();

        p.vx *= p.drag;
        p.vy = p.vy * p.drag + p.gravity;
        p.x += p.vx;
        p.y += p.vy;
        p.life -= p.decay;

        if (p.life <= 0) {
          s.particles.splice(i, 1);
          continue;
        }

        if (p.trail.length > 1) {
          ctx.beginPath();
          ctx.moveTo(p.trail[0].x, p.trail[0].y);
          for (let t = 1; t < p.trail.length; t++) {
            ctx.lineTo(p.trail[t].x, p.trail[t].y);
          }
          ctx.strokeStyle = p.color;
          ctx.globalAlpha = p.life * 0.35;
          ctx.lineWidth = p.size * 0.6;
          ctx.stroke();
        }

        ctx.save();
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.fillStyle = p.color;
        ctx.shadowColor = p.color;
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      animId = requestAnimationFrame(render);
    };

    const onPointerMove = (e) => {
      const clientX = e.touches ? e.touches[0]?.clientX : e.clientX;
      const clientY = e.touches ? e.touches[0]?.clientY : e.clientY;
      if (typeof clientX === 'number' && typeof clientY === 'number') {
        s.pointer.x = clientX / Math.max(1, width);
        s.pointer.y = clientY / Math.max(1, height);
      }
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('touchmove', onPointerMove, { passive: true });

    animId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('touchmove', onPointerMove);
    };
  }, [mode, burstTrigger, wishTrigger]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 w-full h-full pointer-events-none z-0"
    />
  );
}

// --- Wish Glass Card ---
function WishCard({ index, message, isRevealed, onToggle }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={isRevealed}
      className={`group relative w-full text-left rounded-2xl p-5 sm:p-6 transition-all duration-500 border backdrop-blur-xl overflow-hidden focus:outline-none focus:ring-2 focus:ring-amber-200/50 ${
        isRevealed
          ? 'bg-gradient-to-br from-purple-900/55 via-fuchsia-950/45 to-amber-950/35 border-amber-200/45 shadow-[0_0_30px_rgba(245,208,138,0.16)] -translate-y-1'
          : 'bg-white/[0.04] hover:bg-white/[0.08] border-purple-200/15 hover:border-pink-200/35 shadow-[0_8px_28px_rgba(0,0,0,0.28)]'
      }`}
      style={{
        animation: `floatCard ${5.2 + (index % 3) * 0.8}s ease-in-out ${index * 0.35}s infinite`,
      }}
    >
      <div
        className={`pointer-events-none absolute -inset-px rounded-2xl transition-opacity duration-500 ${
          isRevealed ? 'opacity-100' : 'opacity-0 group-hover:opacity-60'
        }`}
        style={{
          background:
            'radial-gradient(circle at 20% 15%, rgba(245,208,138,0.22), transparent 55%), radial-gradient(circle at 85% 85%, rgba(244,114,182,0.18), transparent 55%)',
        }}
      />

      <div className="relative z-10 flex items-start justify-between gap-3">
        <span className="inline-flex items-center gap-2 text-xs tracking-[0.22em] uppercase text-amber-200/80 font-medium">
          <Sparkles className="w-3.5 h-3.5 text-amber-300" />
          Wish 0{index + 1}
        </span>
        <span
          className={`text-[11px] tracking-wider uppercase transition-colors duration-300 ${
            isRevealed ? 'text-pink-200/90' : 'text-purple-200/55'
          }`}
        >
          {isRevealed ? 'Opened' : 'Tap to reveal'}
        </span>
      </div>

      <div className="relative z-10 mt-3.5 min-h-[68px] flex items-center">
        {isRevealed ? (
          <p className="text-base sm:text-[17px] leading-relaxed text-purple-50 font-light animate-[fadeUp_0.45s_ease-out]">
            {message}
          </p>
        ) : (
          <p className="text-sm sm:text-[15px] italic text-purple-200/50 tracking-wide">
            A quiet star is holding a wish for you...
          </p>
        )}
      </div>
    </button>
  );
}

// --- Glowing Golden Lantern / Orb ---
function GoldenOrb({ isOpen, onBurst }) {
  return (
    <div className="relative flex items-center justify-center my-6 select-none">
      {/* Outer halo */}
      <div
        className={`absolute w-52 h-52 sm:w-64 sm:h-64 rounded-full blur-3xl transition-all duration-1000 ${
          isOpen
            ? 'bg-gradient-to-tr from-amber-300/45 via-pink-400/35 to-purple-500/35 scale-125'
            : 'bg-gradient-to-tr from-amber-400/25 via-purple-500/25 to-transparent scale-100 animate-pulse'
        }`}
      />

      {/* Orbiting rings */}
      <div
        className="absolute w-40 h-40 sm:w-48 sm:h-48 rounded-full border border-amber-200/25"
        style={{ animation: 'spinSlow 18s linear infinite' }}
      />
      <div
        className="absolute w-48 h-48 sm:w-56 sm:h-56 rounded-full border border-pink-300/15 border-dashed"
        style={{ animation: 'spinSlow 28s linear reverse infinite' }}
      />

      <button
        type="button"
        onClick={onBurst}
        aria-label="Make a wish with the golden orb"
        className="relative z-10 w-32 h-32 sm:w-36 sm:h-36 rounded-full flex items-center justify-center transition-transform duration-700 hover:scale-105 active:scale-95 focus:outline-none"
      >
        {/* Lantern SVG */}
        <svg viewBox="0 0 160 160" className="w-full h-full drop-shadow-[0_0_28px_rgba(245,208,138,0.65)]">
          <defs>
            <radialGradient id="orbCore" cx="45%" cy="38%" r="60%">
              <stop offset="0%" stopColor="#fffbeb" />
              <stop offset="38%" stopColor="#f5d08a" />
              <stop offset="78%" stopColor="#c084fc" stopOpacity="0.85" />
              <stop offset="100%" stopColor="#3b0764" stopOpacity="0.95" />
            </radialGradient>
            <linearGradient id="lanternCap" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#fde68a" />
              <stop offset="100%" stopColor="#b45309" />
            </linearGradient>
          </defs>

          {/* Top crown */}
          <path
            d="M62 24 Q80 12 98 24 L104 34 L56 34 Z"
            fill="url(#lanternCap)"
            className={`transition-transform duration-700 origin-bottom ${
              isOpen ? '-translate-y-3 -rotate-6' : ''
            }`}
          />
          <circle cx="80" cy="13" r="4" fill="#fde68a" />

          {/* Orb body */}
          <circle
            cx="80"
            cy="82"
            r={isOpen ? 48 : 42}
            fill="url(#orbCore)"
            className="transition-all duration-700"
          />

          {/* Delicate filigree ribs */}
          <ellipse
            cx="80"
            cy="82"
            rx={isOpen ? 24 : 18}
            ry={isOpen ? 48 : 42}
            fill="none"
            stroke="#fef3c7"
            strokeOpacity="0.45"
            strokeWidth="1"
          />
          <ellipse
            cx="80"
            cy="82"
            rx={isOpen ? 48 : 42}
            ry="16"
            fill="none"
            stroke="#f9a8d4"
            strokeOpacity="0.35"
            strokeWidth="1"
          />

          {/* Base */}
          <path
            d="M60 126 L100 126 L92 136 L68 136 Z"
            fill="url(#lanternCap)"
            className={`transition-transform duration-700 origin-top ${
              isOpen ? 'translate-y-3 rotate-6' : ''
            }`}
          />
        </svg>
      </button>
    </div>
  );
}

const WISHES = [
  'May your smile always find a reason to shine.',
  'May your dreams become beautiful realities.',
  'May happiness find you even on ordinary days.',
  'May you meet opportunities that make you proud of yourself.',
  'May this year bring you unexpected adventures and unforgettable memories.',
  'And whenever life gets difficult, may you always remember how special you are.',
];

const OPENING_LINES = [
  'Some years are remembered because of the moments...',
  'Some moments are remembered because of the people...',
  'And some people make everything a little more beautiful.',
];

const FINAL_LINES = [
  'Another year begins...',
  'Another chapter awaits...',
  'And amongst all the beautiful things this year might bring...',
];

const LETTER_PARAGRAPHS = [
  "I don't know exactly what 2027 has planned, but I genuinely hope it brings you countless reasons to smile.",
  "I hope there are more random conversations, unexpected laughter, silly moments and memories that we'll randomly remember someday.",
  "And honestly, I'm glad our paths crossed.",
  'Some people enter our lives without making a big announcement, yet somehow make ordinary days a little more interesting.',
  "You're one of those people.",
];

// Scene order:
// 0: Opening Experience
// 1: Magical New Year Experience (Orb)
// 2: New Year Celebration (Fireworks)
// 3: Universe Full of Wishes (6 cards)
// 4: A Little Something From Me
// 5: Interactive Wish Box
// 6: A Little Promise
// 7: Final Reveal
const TOTAL_SCENES = 8;

export default function App() {
  const [scene, setScene] = useState(0);
  const [transitioning, setTransitioning] = useState(false);

  // Scene 0 state
  const [openingStep, setOpeningStep] = useState(0); // 0..3 (3 = reveal Khuma line + button)

  // Scene 1 state
  const [orbStep, setOrbStep] = useState(0); // 0: line1, 1: line2, 2: burst/welcome
  const [orbBurstCount, setOrbBurstCount] = useState(0);

  // Scene 2 state
  const [celebReveal, setCelebReveal] = useState(0); // 0: HAPPY NEW YEAR, 1: 2027, 2: subtitle

  // Scene 3 state
  const [revealedWishes, setRevealedWishes] = useState({});

  // Scene 4 state
  const [letterCount, setLetterCount] = useState(0);

  // Scene 5 state (session-local wish)
  const [wishInput, setWishInput] = useState('');
  const [savedWish, setSavedWish] = useState(() => {
    try {
      return window.sessionStorage.getItem('khuma_2027_wish') || '';
    } catch (_) {
      return '';
    }
  });
  const [wishBurstCount, setWishBurstCount] = useState(0);

  // Scene 7 state
  const [finalStep, setFinalStep] = useState(0); // 0..3, 4 = main golden reveal, 5 = subline, 6 = replay

  // Audio state
  const audioRef = useRef(null);
  const [audioStarted, setAudioStarted] = useState(false);
  const [isMuted, setIsMuted] = useState(false);

  useEffect(() => {
    audioRef.current = new AmbientSoundEngine();
    return () => {
      audioRef.current?.destroy();
    };
  }, []);

  const ensureAudioOnInteraction = useCallback(() => {
    if (!audioRef.current) return;
    if (!audioStarted) {
      audioRef.current.start();
      setAudioStarted(true);
      setIsMuted(false);
    }
  }, [audioStarted]);

  const handleToggleAudio = () => {
    if (!audioRef.current) return;
    if (!audioStarted) {
      audioRef.current.start();
      setAudioStarted(true);
      setIsMuted(false);
      return;
    }
    const mutedNow = audioRef.current.toggleMute();
    setIsMuted(mutedNow);
  };

  const goToScene = useCallback((nextScene) => {
    setTransitioning(true);
    window.setTimeout(() => {
      setScene(nextScene);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      window.setTimeout(() => setTransitioning(false), 80);
    }, 420);
  }, []);

  // Scene 0 progression
  useEffect(() => {
    if (scene !== 0) return;
    setOpeningStep(0);
    const t1 = setTimeout(() => setOpeningStep(1), 2200);
    const t2 = setTimeout(() => setOpeningStep(2), 4500);
    const t3 = setTimeout(() => setOpeningStep(3), 6900);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
    };
  }, [scene]);

  // Scene 1 progression
  useEffect(() => {
    if (scene !== 1) return;
    setOrbStep(0);
    const t1 = setTimeout(() => setOrbStep(1), 2200);
    return () => clearTimeout(t1);
  }, [scene]);

  // Scene 2 progression
  useEffect(() => {
    if (scene !== 2) return;
    setCelebReveal(0);
    const t1 = setTimeout(() => setCelebReveal(1), 1100);
    const t2 = setTimeout(() => setCelebReveal(2), 2100);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [scene]);

  // Scene 4 gradual letter reveal
  useEffect(() => {
    if (scene !== 4) return;
    setLetterCount(0);
    const timers = LETTER_PARAGRAPHS.map((_, idx) =>
      setTimeout(() => setLetterCount(idx + 1), 650 + idx * 1350)
    );
    return () => timers.forEach(clearTimeout);
  }, [scene]);

  // Scene 7 dramatic final reveal
  useEffect(() => {
    if (scene !== 7) return;
    setFinalStep(0);
    const t1 = setTimeout(() => setFinalStep(1), 1900);
    const t2 = setTimeout(() => setFinalStep(2), 3800);
    // Pause 2 seconds after third sentence before main golden reveal
    const t3 = setTimeout(() => setFinalStep(3), 7600);
    const t4 = setTimeout(() => setFinalStep(4), 9400);
    const t5 = setTimeout(() => setFinalStep(5), 11000);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
      clearTimeout(t4);
      clearTimeout(t5);
    };
  }, [scene]);

  const handleEnterUniverse = () => {
    ensureAudioOnInteraction();
    goToScene(1);
  };

  const handleOrbWish = () => {
    ensureAudioOnInteraction();
    setOrbBurstCount((c) => c + 1);
    setOrbStep(2);
  };

  const handleWishSubmit = (e) => {
    e.preventDefault();
    ensureAudioOnInteraction();
    const trimmed = wishInput.trim();
    if (!trimmed) return;
    setSavedWish(trimmed);
    setWishBurstCount((c) => c + 1);
    try {
      window.sessionStorage.setItem('khuma_2027_wish', trimmed);
    } catch (_) {}
  };

  const handleReplay = () => {
    ensureAudioOnInteraction();
    setRevealedWishes({});
    setOrbStep(0);
    goToScene(0);
  };

  const canvasMode =
    scene === 2 ? 'celebration' : scene === 7 ? 'final' : 'galaxy';

  const bgClass =
    scene === 7
      ? 'bg-[radial-gradient(ellipse_at_top,#4c1d95_0%,#831843_42%,#090314_100%)]'
      : 'bg-[radial-gradient(ellipse_at_top,#2e1065_0%,#130726_52%,#090314_100%)]';

  return (
    <div
      className={`relative min-h-screen w-full overflow-x-hidden text-purple-50 ${bgClass} transition-colors duration-[1800ms] selection:bg-pink-400/30 selection:text-white`}
      style={{ fontFamily: "'Cormorant Garamond', Georgia, serif" }}
    >
      {/* Fonts & Keyframes */}
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,300;0,400;0,600;1,300;1,400&family=Alex+Brush&family=Plus+Jakarta+Sans:wght@300;400;500&display=swap');

        .font-sans-ui {
          font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif;
        }
        .font-script {
          font-family: 'Alex Brush', cursive;
        }
        @keyframes fadeUp {
          from { opacity: 0; transform: translateY(16px); filter: blur(4px); }
          to { opacity: 1; transform: translateY(0); filter: blur(0); }
        }
        @keyframes floatCard {
          0%, 100% { transform: translateY(0px); }
          50% { transform: translateY(-7px); }
        }
        @keyframes spinSlow {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        .animate-fade-up {
          animation: fadeUp 1.05s cubic-bezier(0.22, 1, 0.36, 1) forwards;
        }
      `}</style>

      <UniverseCanvas
        mode={canvasMode}
        burstTrigger={orbBurstCount}
        wishTrigger={wishBurstCount}
      />

      {/* Scene cross-fade veil */}
      <div
        className={`fixed inset-0 z-40 pointer-events-none bg-[#090314] transition-opacity duration-500 ${
          transitioning ? 'opacity-100' : 'opacity-0'
        }`}
      />

      {/* Top bar: subtle progress + music toggle */}
      <header className="fixed top-0 inset-x-0 z-30 flex items-center justify-between px-4 sm:px-7 py-4 pointer-events-none">
        <div className="pointer-events-auto flex items-center gap-1.5 bg-white/[0.05] backdrop-blur-md border border-purple-200/15 rounded-full px-3 py-1.5">
          {Array.from({ length: TOTAL_SCENES }).map((_, i) => (
            <button
              key={i}
              type="button"
              onClick={() => {
                ensureAudioOnInteraction();
                goToScene(i);
              }}
              aria-label={`Go to scene ${i + 1}`}
              className={`h-1.5 rounded-full transition-all duration-500 ${
                scene === i
                  ? 'w-5 bg-gradient-to-r from-amber-200 to-pink-300'
                  : 'w-1.5 bg-purple-200/25 hover:bg-purple-200/50'
              }`}
            />
          ))}
        </div>

        <button
          type="button"
          onClick={handleToggleAudio}
          aria-label={audioStarted && !isMuted ? 'Mute ambient music' : 'Play ambient music'}
          className="pointer-events-auto inline-flex items-center gap-2 rounded-full px-3.5 py-2 text-xs font-sans-ui tracking-wider uppercase bg-white/[0.06] hover:bg-white/[0.12] backdrop-blur-md border border-amber-200/25 text-amber-100 transition-all shadow-[0_0_20px_rgba(245,208,138,0.12)]"
        >
          {audioStarted && !isMuted ? (
            <>
              <Volume2 className="w-4 h-4 text-amber-300" />
              <span className="hidden sm:inline">Ambient On</span>
            </>
          ) : (
            <>
              <VolumeX className="w-4 h-4 text-purple-200/75" />
              <span className="hidden sm:inline">
                {audioStarted ? 'Muted' : 'Music'}
              </span>
            </>
          )}
        </button>
      </header>

      {/* Main Stage */}
      <main className="relative z-10 min-h-screen w-full flex flex-col items-center justify-center px-5 sm:px-8 pt-20 pb-24">
        {/* SCENE 0: OPENING EXPERIENCE */}
        {scene === 0 && (
          <section className="max-w-xl w-full text-center space-y-7">
            <div className="space-y-5 min-h-[210px] flex flex-col justify-center">
              {openingStep >= 0 && (
                <p className="text-xl sm:text-3xl font-light tracking-wide text-purple-100/95 animate-fade-up">
                  {OPENING_LINES[0]}
                </p>
              )}
              {openingStep >= 1 && (
                <p className="text-xl sm:text-3xl font-light tracking-wide text-lavender-100 text-purple-200 animate-fade-up">
                  {OPENING_LINES[1]}
                </p>
              )}
              {openingStep >= 2 && (
                <p className="text-xl sm:text-3xl font-light tracking-wide text-pink-200 animate-fade-up">
                  {OPENING_LINES[2]}
                </p>
              )}
            </div>

            {openingStep >= 3 && (
              <div className="space-y-8 pt-2 animate-fade-up">
                <h1 className="text-2xl sm:text-4xl font-normal italic bg-gradient-to-r from-amber-100 via-amber-300 to-pink-200 bg-clip-text text-transparent drop-shadow-[0_0_24px_rgba(245,208,138,0.3)]">
                  Khuma, this little universe is for you.
                </h1>

                <button
                  type="button"
                  onClick={handleEnterUniverse}
                  className="font-sans-ui inline-flex items-center justify-center gap-2.5 px-8 py-4 rounded-full text-sm sm:text-base font-medium tracking-wider text-[#160726] bg-gradient-to-r from-amber-200 via-amber-300 to-pink-200 shadow-[0_0_35px_rgba(245,208,138,0.45)] hover:shadow-[0_0_50px_rgba(249,168,212,0.6)] hover:scale-[1.03] active:scale-[0.98] transition-all duration-300"
                >
                  <span>Enter your universe ✨</span>
                </button>
              </div>
            )}
          </section>
        )}

        {/* SCENE 1: THE MAGICAL NEW YEAR EXPERIENCE */}
        {scene === 1 && (
          <section className="max-w-xl w-full text-center space-y-5 animate-fade-up">
            <p className="text-xs font-sans-ui uppercase tracking-[0.28em] text-amber-200/75">
              A Quiet Galaxy
            </p>

            <div className="space-y-2 min-h-[84px] flex flex-col justify-center">
              <p className="text-xl sm:text-3xl font-light text-purple-100 animate-fade-up">
                Every new year brings a thousand possibilities...
              </p>
              {orbStep >= 1 && (
                <p className="text-lg sm:text-2xl italic text-pink-200/95 animate-fade-up">
                  And perhaps, a thousand beautiful little surprises.
                </p>
              )}
            </div>

            <GoldenOrb isOpen={orbStep >= 2} onBurst={handleOrbWish} />

            {orbStep >= 2 ? (
              <div className="space-y-6 animate-fade-up">
                <h2 className="text-3xl sm:text-5xl font-normal bg-gradient-to-r from-amber-100 via-amber-300 to-pink-200 bg-clip-text text-transparent drop-shadow-[0_0_26px_rgba(245,208,138,0.4)]">
                  Welcome to 2027, Khuma.
                </h2>
                <button
                  type="button"
                  onClick={() => goToScene(2)}
                  className="font-sans-ui inline-flex items-center gap-2 px-7 py-3.5 rounded-full text-sm tracking-wider uppercase border border-amber-200/40 bg-white/[0.07] hover:bg-white/[0.14] text-amber-100 backdrop-blur-md transition-all"
                >
                  <span>Celebrate 2027</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <div className="pt-2">
                <button
                  type="button"
                  onClick={handleOrbWish}
                  className="font-sans-ui inline-flex items-center gap-2 px-8 py-4 rounded-full text-sm sm:text-base font-medium tracking-wider text-[#160726] bg-gradient-to-r from-amber-200 via-amber-300 to-pink-200 shadow-[0_0_35px_rgba(245,208,138,0.4)] hover:scale-[1.03] active:scale-[0.98] transition-all"
                >
                  <span>Make a wish ✨</span>
                </button>
              </div>
            )}
          </section>
        )}

        {/* SCENE 2: NEW YEAR CELEBRATION */}
        {scene === 2 && (
          <section className="max-w-2xl w-full text-center space-y-6 animate-fade-up">
            <p className="text-xs sm:text-sm font-sans-ui tracking-[0.42em] uppercase text-amber-200/90">
              HAPPY NEW YEAR
            </p>

            {celebReveal >= 1 && (
              <div className="relative inline-block animate-fade-up">
                <div className="absolute -inset-6 rounded-full bg-amber-300/20 blur-3xl pointer-events-none" />
                <h1 className="relative text-7xl sm:text-9xl font-light tracking-[0.14em] bg-gradient-to-b from-amber-100 via-amber-300 to-amber-500 bg-clip-text text-transparent drop-shadow-[0_0_35px_rgba(245,208,138,0.5)]">
                  2027
                </h1>
              </div>
            )}

            {celebReveal >= 2 && (
              <div className="space-y-8 pt-2 animate-fade-up">
                <p className="text-lg sm:text-2xl italic font-light text-purple-100/95 max-w-lg mx-auto leading-relaxed">
                  May this year be as beautiful as the moments that make it special.
                </p>

                <button
                  type="button"
                  onClick={() => goToScene(3)}
                  className="font-sans-ui inline-flex items-center gap-2 px-7 py-3.5 rounded-full text-sm tracking-wider uppercase border border-pink-200/35 bg-purple-950/50 hover:bg-purple-900/60 text-pink-100 backdrop-blur-md transition-all"
                >
                  <Stars className="w-4 h-4 text-amber-300" />
                  <span>Open Your Wishes</span>
                </button>
              </div>
            )}
          </section>
        )}

        {/* SCENE 3: A UNIVERSE FULL OF WISHES */}
        {scene === 3 && (
          <section className="max-w-4xl w-full space-y-8 animate-fade-up">
            <div className="text-center space-y-2">
              <p className="text-xs font-sans-ui uppercase tracking-[0.3em] text-pink-200/75">
                Floating Constellation
              </p>
              <h2 className="text-3xl sm:text-5xl font-light bg-gradient-to-r from-amber-100 via-purple-100 to-pink-200 bg-clip-text text-transparent">
                A few little wishes for you...
              </h2>
              <p className="text-sm font-sans-ui text-purple-200/65">
                Tap each card to uncover what&apos;s inside.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
              {WISHES.map((msg, idx) => (
                <WishCard
                  key={idx}
                  index={idx}
                  message={msg}
                  isRevealed={!!revealedWishes[idx]}
                  onToggle={() => {
                    ensureAudioOnInteraction();
                    setRevealedWishes((prev) => ({ ...prev, [idx]: !prev[idx] }));
                  }}
                />
              ))}
            </div>

            <div className="flex justify-center pt-2">
              <button
                type="button"
                onClick={() => goToScene(4)}
                className="font-sans-ui inline-flex items-center gap-2 px-7 py-3.5 rounded-full text-sm tracking-wider uppercase border border-amber-200/35 bg-white/[0.07] hover:bg-white/[0.14] text-amber-100 backdrop-blur-md transition-all"
              >
                <span>Continue</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </section>
        )}

        {/* SCENE 4: A LITTLE SOMETHING FROM ME */}
        {scene === 4 && (
          <section className="max-w-2xl w-full animate-fade-up">
            <div className="rounded-3xl p-7 sm:p-11 bg-white/[0.045] backdrop-blur-xl border border-purple-200/15 shadow-[0_20px_70px_rgba(0,0,0,0.45)] space-y-6">
              <h2 className="font-script text-4xl sm:text-6xl text-amber-200 drop-shadow-[0_0_18px_rgba(245,208,138,0.35)]">
                Something I wanted you to know...
              </h2>

              <div className="space-y-5 text-lg sm:text-2xl font-light leading-relaxed text-purple-50/95">
                {LETTER_PARAGRAPHS.slice(0, letterCount).map((para, i) => (
                  <p key={i} className="animate-fade-up">
                    {para}
                  </p>
                ))}
              </div>

              <div className="pt-4 flex flex-wrap items-center justify-between gap-4">
                {letterCount < LETTER_PARAGRAPHS.length ? (
                  <button
                    type="button"
                    onClick={() => setLetterCount(LETTER_PARAGRAPHS.length)}
                    className="text-xs font-sans-ui uppercase tracking-widest text-purple-200/60 hover:text-amber-200 transition-colors"
                  >
                    Reveal all lines
                  </button>
                ) : (
                  <span className="inline-flex items-center gap-1.5 text-xs font-sans-ui uppercase tracking-widest text-pink-200/75">
                    <Heart className="w-3.5 h-3.5 fill-pink-300/70 text-pink-300" />
                    2027
                  </span>
                )}

                <button
                  type="button"
                  onClick={() => goToScene(5)}
                  className="font-sans-ui inline-flex items-center gap-2 px-6 py-3 rounded-full text-sm tracking-wider uppercase bg-gradient-to-r from-amber-200/90 to-pink-200/90 text-[#160726] font-medium hover:scale-[1.02] transition-all"
                >
                  <span>Next</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </section>
        )}

        {/* SCENE 5: A LITTLE INTERACTIVE MAGIC */}
        {scene === 5 && (
          <section className="max-w-xl w-full text-center space-y-6 animate-fade-up">
            <div className="space-y-2">
              <p className="text-xs font-sans-ui uppercase tracking-[0.3em] text-amber-200/75">
                One little question...
              </p>
              <h2 className="text-2xl sm:text-4xl font-light text-purple-50 leading-snug">
                If 2027 could grant you one wish right now, what would it be?
              </h2>
            </div>

            <form
              onSubmit={handleWishSubmit}
              className="rounded-3xl p-6 sm:p-8 bg-white/[0.05] backdrop-blur-xl border border-purple-200/20 shadow-[0_16px_50px_rgba(0,0,0,0.4)] space-y-5"
            >
              <textarea
                rows={4}
                value={wishInput}
                onChange={(e) => setWishInput(e.target.value)}
                placeholder="Write your wish for 2027..."
                className="w-full resize-none rounded-2xl bg-[#0d051c]/75 border border-purple-200/20 focus:border-amber-300/60 focus:outline-none px-4 py-3.5 text-base sm:text-lg text-purple-50 placeholder:text-purple-300/40 font-sans-ui"
              />

              <button
                type="submit"
                className="font-sans-ui w-full sm:w-auto inline-flex items-center justify-center gap-2 px-8 py-3.5 rounded-full text-sm sm:text-base font-medium tracking-wider text-[#160726] bg-gradient-to-r from-amber-200 via-amber-300 to-pink-200 shadow-[0_0_30px_rgba(245,208,138,0.35)] hover:scale-[1.02] active:scale-[0.98] transition-all"
              >
                <Send className="w-4 h-4" />
                <span>Send my wish ✨</span>
              </button>
            </form>

            {savedWish && (
              <div className="rounded-2xl p-6 bg-gradient-to-br from-purple-900/50 to-pink-950/40 border border-amber-200/35 backdrop-blur-xl space-y-2 animate-fade-up">
                <p className="text-xs font-sans-ui uppercase tracking-[0.24em] text-amber-200/85">
                  Your 2027 Wish
                </p>
                <p className="text-xl sm:text-2xl italic text-purple-50">
                  &ldquo;{savedWish}&rdquo;
                </p>
                <p className="text-[11px] font-sans-ui text-purple-200/55 pt-1">
                  Kept privately in this browser session.
                </p>
              </div>
            )}

            <div className="pt-2">
              <button
                type="button"
                onClick={() => goToScene(6)}
                className="font-sans-ui inline-flex items-center gap-2 px-7 py-3 rounded-full text-sm tracking-wider uppercase border border-purple-200/25 bg-white/[0.05] hover:bg-white/[0.12] text-purple-100 transition-all"
              >
                <span>A Little Promise</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </section>
        )}

        {/* SCENE 6: A LITTLE PROMISE FOR THE NEW YEAR */}
        {scene === 6 && (
          <section className="max-w-2xl w-full text-center space-y-7 animate-fade-up">
            <h2 className="text-4xl sm:text-6xl font-light bg-gradient-to-r from-amber-100 via-amber-300 to-amber-100 bg-clip-text text-transparent drop-shadow-[0_0_26px_rgba(245,208,138,0.45)]">
              One little promise...
            </h2>

            <div className="rounded-3xl p-7 sm:p-10 bg-white/[0.04] backdrop-blur-lg border border-amber-200/20 space-y-5">
              <p className="text-xl sm:text-3xl font-light leading-relaxed text-purple-50">
                No matter how busy life gets, I hope we never run out of things to talk about, reasons to laugh or little moments to remember.
              </p>
              <p className="text-lg sm:text-2xl italic text-amber-200/95">
                Here&apos;s to making 2027 a year worth remembering.
              </p>
            </div>

            <button
              type="button"
              onClick={() => goToScene(7)}
              className="font-sans-ui inline-flex items-center gap-2.5 px-8 py-4 rounded-full text-sm sm:text-base font-medium tracking-wider text-[#160726] bg-gradient-to-r from-amber-200 via-pink-200 to-amber-200 shadow-[0_0_36px_rgba(249,168,212,0.4)] hover:scale-[1.03] transition-all"
            >
              <span>Final Reveal ✨</span>
            </button>
          </section>
        )}

        {/* SCENE 7: THE FINAL REVEAL */}
        {scene === 7 && (
          <section className="max-w-2xl w-full text-center space-y-7">
            <div className="space-y-4 min-h-[150px] flex flex-col justify-center">
              {finalStep >= 0 && (
                <p className="text-xl sm:text-3xl font-light text-purple-100 animate-fade-up">
                  {FINAL_LINES[0]}
                </p>
              )}
              {finalStep >= 1 && (
                <p className="text-xl sm:text-3xl font-light text-pink-100 animate-fade-up">
                  {FINAL_LINES[1]}
                </p>
              )}
              {finalStep >= 2 && (
                <p className="text-xl sm:text-3xl italic text-amber-100/95 animate-fade-up">
                  {FINAL_LINES[2]}
                </p>
              )}
            </div>

            {finalStep >= 4 && (
              <div className="space-y-5 pt-2 animate-fade-up">
                <h1 className="text-3xl sm:text-6xl font-normal leading-tight bg-gradient-to-r from-amber-100 via-amber-300 to-pink-200 bg-clip-text text-transparent drop-shadow-[0_0_32px_rgba(245,208,138,0.5)]">
                  I&apos;m genuinely glad to have you in my little universe.
                </h1>

                <p className="text-2xl sm:text-4xl font-light text-pink-100 tracking-wide">
                  Happy New Year, Khuma. ❤️
                </p>
              </div>
            )}

            {finalStep >= 5 && (
              <div className="space-y-8 pt-2 animate-fade-up">
                <p className="text-base sm:text-xl font-light text-purple-100/90 max-w-lg mx-auto">
                  Here&apos;s to more conversations, more laughter and beautiful memories in 2027.
                </p>

                <button
                  type="button"
                  onClick={handleReplay}
                  className="font-sans-ui inline-flex items-center gap-2.5 px-8 py-4 rounded-full text-sm sm:text-base font-medium tracking-wider text-[#160726] bg-gradient-to-r from-amber-200 via-amber-300 to-pink-200 shadow-[0_0_40px_rgba(245,208,138,0.5)] hover:scale-[1.04] active:scale-[0.98] transition-all"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Replay our little universe ✨</span>
                </button>
              </div>
            )}
          </section>
        )}
      </main>

      {/* Bottom subtle scene navigation */}
      {scene > 0 && (
        <footer className="fixed bottom-4 inset-x-0 z-30 flex justify-center pointer-events-none">
          <div className="pointer-events-auto inline-flex items-center gap-4 px-4 py-1.5 rounded-full bg-[#090314]/65 backdrop-blur-md border border-purple-200/15 text-xs font-sans-ui text-purple-200/70">
            <button
              type="button"
              onClick={() => goToScene(scene - 1)}
              className="hover:text-amber-200 transition-colors"
            >
              Prev
            </button>
            <span className="text-purple-200/30">•</span>
            <span>
              {scene + 1} / {TOTAL_SCENES}
            </span>
            {scene < TOTAL_SCENES - 1 && (
              <>
                <span className="text-purple-200/30">•</span>
                <button
                  type="button"
                  onClick={() => goToScene(scene + 1)}
                  className="hover:text-amber-200 transition-colors"
                >
                  Next
                </button>
              </>
            )}
          </div>
        </footer>
      )}
    </div>
  );
}
