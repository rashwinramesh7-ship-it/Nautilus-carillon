(() => {
  const canvas = document.getElementById("abyssCanvas");
  const ctx = canvas.getContext("2d");

  const audioToggle = document.getElementById("audioToggle");
  const audioLabel = document.getElementById("audioLabel");
  const chimeAllBtn = document.getElementById("chimeAllBtn");
  const step0El = document.getElementById("step0");
  const step1El = document.getElementById("step1");
  const gateBadgeEl = document.getElementById("gateBadge");
  const gateStatusEl = document.getElementById("gateStatus");
  const chamberSubtitleEl = document.getElementById("chamberSubtitle");
  const tempBarFillEl = document.getElementById("tempBarFill");
  const tempValueEl = document.getElementById("tempValue");
  const tempPhaseEl = document.getElementById("tempPhase");
  const pressureBadgeEl = document.getElementById("pressureBadge");
  const levelCompleteEl = document.getElementById("levelComplete");
  const completeTitleEl = document.getElementById("completeTitle");
  const completeTextEl = document.getElementById("completeText");
  const nextLevelBtn = document.getElementById("nextLevelBtn");
  const replayBtn = document.getElementById("replayBtn");
  const pressureDownBtn = document.getElementById("pressureDownBtn");
  const stabilizeBtn = document.getElementById("stabilizeBtn");
  const pressureUpBtn = document.getElementById("pressureUpBtn");

  let width = 0;
  let height = 0;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);

  const pointer = {
    x: 0.5,
    y: 0.45,
    active: false,
  };

  // --- Web Audio API (optional underwater bell synthesis) ---
  let audioCtx = null;
  let audioEnabled = false;

  function ensureAudio() {
    if (!audioCtx) {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      audioCtx = new AudioContext();
    }
    if (audioCtx.state === "suspended") {
      audioCtx.resume();
    }
  }

  function playBellSound(freq) {
    if (!audioEnabled || !audioCtx) return;
    const now = audioCtx.currentTime;

    // Low-pass filter for muffled underwater resonance
    const filter = audioCtx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(1400, now);
    filter.Q.value = 1.8;
    filter.connect(audioCtx.destination);

    const partials = [
      { ratio: 1, gain: 0.22, decay: 3.4 },
      { ratio: 2.01, gain: 0.11, decay: 2.4 },
      { ratio: 2.76, gain: 0.06, decay: 1.8 },
      { ratio: 0.5, gain: 0.09, decay: 3.8 },
    ];

    partials.forEach((p) => {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq * p.ratio, now);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(p.gain, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + p.decay);

      osc.connect(gain);
      gain.connect(filter);
      osc.start(now);
      osc.stop(now + p.decay + 0.05);
    });
  }

  audioToggle.addEventListener("click", () => {
    audioEnabled = !audioEnabled;
    if (audioEnabled) {
      ensureAudio();
      audioToggle.classList.add("active");
      audioLabel.textContent = "Audio: On";
    } else {
      audioToggle.classList.remove("active");
      audioLabel.textContent = "Audio: Off";
    }
  });

  // --- Scene Data ---
  const lightShafts = [
    { x: 0.18, width: 0.13, angle: 0.12, speed: 0.25, alpha: 0.11 },
    { x: 0.42, width: 0.18, angle: 0.08, speed: 0.18, alpha: 0.14 },
    { x: 0.68, width: 0.14, angle: -0.06, speed: 0.22, alpha: 0.1 },
    { x: 0.86, width: 0.11, angle: -0.1, speed: 0.3, alpha: 0.08 },
  ];

  const marineSnow = Array.from({ length: 130 }, () => ({
    x: Math.random(),
    y: Math.random(),
    r: 0.7 + Math.random() * 2.1,
    vy: 0.008 + Math.random() * 0.022,
    vx: (Math.random() - 0.5) * 0.008,
    phase: Math.random() * Math.PI * 2,
    glow: Math.random() > 0.62,
  }));

  const bubbles = Array.from({ length: 34 }, () => ({
    x: Math.random(),
    y: 0.3 + Math.random() * 0.75,
    r: 1.5 + Math.random() * 3.8,
    vy: 0.03 + Math.random() * 0.05,
    wobble: Math.random() * Math.PI * 2,
  }));

  // Chamber configurations (Level 1: 2 bells, 1 gate; Level 2: 3 bells, 2 gates)
  let currentLevel = 1;
  let structures = [];
  let bells = [];
  let gates = [];
  let baseTemp = 2.4;
  let thermalWave = 0; // -1 (contraction) to +1 (expansion)
  let isExpanding = true;
  let ballastOffset = 0; // -0.8 to +0.8 player pressure adjustment
  let netPressure = 0; // Combined thermal + ballast pressure
  let bellStabilized = false;

  function loadLevel(level) {
    currentLevel = level;
    selectedBellIndex = 0;
    levelCompleted = false;
    levelCompleteEl.hidden = true;
    player.x = 0.5;
    player.y = 0.68;
    player.vx = 0;
    player.vy = 0;

    if (level <= 3) {
      crushingZones = [{ x: 0.2, width: 0.13, speed: 0.045 + (level - 1) * 0.015, dir: 1 }];
    } else if (level === 4) {
      crushingZones = [{ x: 0.18, width: 0.14, speed: 0.095, dir: 1 }];
    } else {
      crushingZones = [
        { x: 0.18, width: 0.13, speed: 0.115, dir: 1 },
        { x: 0.82, width: 0.13, speed: 0.14, dir: -1 },
      ];
    }

    if (level === 1) {
      baseTemp = 2.4;
      chamberSubtitleEl.textContent = "Chamber 1 • Two Tuned Bells";
      structures = [
        { x: 0.31, y: 0.79, w: 0.22, h: 0.42, archCount: 1, tint: "#112844" },
        { x: 0.69, y: 0.79, w: 0.22, h: 0.42, archCount: 1, tint: "#143052" },
      ];
      bells = [
        { label: "C4", freqLabel: "262 Hz", x: 0.31, y: 0.49, size: 28, freq: 261.63, hue: 190, swing: 0, swingVel: 0, ringGlow: 0, phase: 0.4 },
        { label: "G4", freqLabel: "392 Hz", x: 0.69, y: 0.49, size: 28, freq: 392.0, hue: 258, swing: 0, swingVel: 0, ringGlow: 0, phase: 1.9 },
      ];
      gates = [
        {
          x: 0.5,
          y: 0.76,
          sequence: [0, 1],
          phases: ["expansion", "contraction"],
          progress: 0,
          activated: false,
          anim: 0,
          label: "Exit Gate",
        },
      ];
    } else {
      baseTemp = 1.1;
      chamberSubtitleEl.textContent = "Chamber 2 • Three Tuned Bells";
      structures = [
        { x: 0.22, y: 0.79, w: 0.18, h: 0.4, archCount: 1, tint: "#112844" },
        { x: 0.5, y: 0.76, w: 0.2, h: 0.44, archCount: 1, tint: "#143052" },
        { x: 0.78, y: 0.79, w: 0.18, h: 0.4, archCount: 1, tint: "#0f243d" },
      ];
      bells = [
        { label: "C4", freqLabel: "262 Hz", x: 0.22, y: 0.49, size: 26, freq: 261.63, hue: 190, swing: 0, swingVel: 0, ringGlow: 0, phase: 0.3 },
        { label: "E4", freqLabel: "330 Hz", x: 0.5, y: 0.44, size: 27, freq: 329.63, hue: 155, swing: 0, swingVel: 0, ringGlow: 0, phase: 1.4 },
        { label: "G4", freqLabel: "392 Hz", x: 0.78, y: 0.49, size: 26, freq: 392.0, hue: 258, swing: 0, swingVel: 0, ringGlow: 0, phase: 2.5 },
      ];
      gates = [
        {
          x: 0.36,
          y: 0.78,
          sequence: [0, 1],
          phases: ["expansion", "expansion"],
          progress: 0,
          activated: false,
          anim: 0,
          label: "Gate A (C4→E4)",
        },
        {
          x: 0.64,
          y: 0.78,
          sequence: [1, 2],
          phases: ["contraction", "contraction"],
          progress: 0,
          activated: false,
          anim: 0,
          label: "Gate B (E4→G4)",
        },
        {
          x: 0.5,
          y: 0.76,
          isMainGate: true,
          sequence: [],
          phases: [],
          progress: 0,
          activated: false,
          anim: 0,
          label: "Main Acoustic Gate",
        },
      ];
    } else {
      baseTemp = 1.8;
      chamberSubtitleEl.textContent = "Chamber 3 • Harmonic Chord Puzzle";
      structures = [
        { x: 0.22, y: 0.79, w: 0.18, h: 0.4, archCount: 1, tint: "#112844" },
        { x: 0.5, y: 0.76, w: 0.2, h: 0.44, archCount: 1, tint: "#143052" },
        { x: 0.78, y: 0.79, w: 0.18, h: 0.4, archCount: 1, tint: "#0f243d" },
      ];
      bells = [
        { label: "C4", freqLabel: "262 Hz", x: 0.22, y: 0.49, size: 26, freq: 261.63, hue: 190, swing: 0, swingVel: 0, ringGlow: 0, phase: 0.3 },
        { label: "E4", freqLabel: "330 Hz", x: 0.5, y: 0.44, size: 27, freq: 329.63, hue: 155, swing: 0, swingVel: 0, ringGlow: 0, phase: 1.4 },
        { label: "G4", freqLabel: "392 Hz", x: 0.78, y: 0.49, size: 26, freq: 392.0, hue: 258, swing: 0, swingVel: 0, ringGlow: 0, phase: 2.5 },
      ];
      gates = [
        {
          x: 0.5,
          y: 0.78,
          isChord: true,
          requiredPhase: "expansion",
          chordLit: [false, false, false],
          sequence: [0, 1, 2],
          phases: ["expansion", "expansion", "expansion"],
          progress: 0,
          activated: false,
          anim: 0,
          label: "Harmonic Gate",
        },
      ];
    } else if (currentLevel === 3) {
      baseTemp = 1.8;
      chamberSubtitleEl.textContent = "Chamber 3 • Harmonic Chord Puzzle";
      structures = [
        { x: 0.22, y: 0.79, w: 0.18, h: 0.4, archCount: 1, tint: "#112844" },
        { x: 0.5, y: 0.76, w: 0.2, h: 0.44, archCount: 1, tint: "#143052" },
        { x: 0.78, y: 0.79, w: 0.18, h: 0.4, archCount: 1, tint: "#0f243d" },
      ];
      bells = [
        { label: "C4", freqLabel: "262 Hz", x: 0.22, y: 0.49, size: 26, freq: 261.63, hue: 190, swing: 0, swingVel: 0, ringGlow: 0, phase: 0.3 },
        { label: "E4", freqLabel: "330 Hz", x: 0.5, y: 0.44, size: 27, freq: 329.63, hue: 155, swing: 0, swingVel: 0, ringGlow: 0, phase: 1.4 },
        { label: "G4", freqLabel: "392 Hz", x: 0.78, y: 0.49, size: 26, freq: 392.0, hue: 258, swing: 0, swingVel: 0, ringGlow: 0, phase: 2.5 },
      ];
      gates = [
        {
          x: 0.5,
          y: 0.78,
          isChord: true,
          requiredPhase: "expansion",
          chordLit: [false, false, false],
          sequence: [0, 1, 2],
          phases: ["expansion", "expansion", "expansion"],
          progress: 0,
          activated: false,
          anim: 0,
          label: "Harmonic Gate",
        },
      ];
    } else if (currentLevel === 4) {
      baseTemp = 0.8;
      chamberSubtitleEl.textContent = "Chamber 4 • Four Tuned Bells";
      structures = [
        { x: 0.16, y: 0.79, w: 0.15, h: 0.38, archCount: 1, tint: "#112844" },
        { x: 0.38, y: 0.77, w: 0.16, h: 0.43, archCount: 1, tint: "#143052" },
        { x: 0.62, y: 0.77, w: 0.16, h: 0.43, archCount: 1, tint: "#143052" },
        { x: 0.84, y: 0.79, w: 0.15, h: 0.38, archCount: 1, tint: "#0f243d" },
      ];
      bells = [
        { label: "C4", freqLabel: "262 Hz", x: 0.16, y: 0.49, size: 24, freq: 261.63, hue: 190, swing: 0, swingVel: 0, ringGlow: 0, phase: 0.2 },
        { label: "E4", freqLabel: "330 Hz", x: 0.38, y: 0.44, size: 25, freq: 329.63, hue: 155, swing: 0, swingVel: 0, ringGlow: 0, phase: 1.1 },
        { label: "G4", freqLabel: "392 Hz", x: 0.62, y: 0.44, size: 25, freq: 392.0, hue: 258, swing: 0, swingVel: 0, ringGlow: 0, phase: 2.0 },
        { label: "B4", freqLabel: "494 Hz", x: 0.84, y: 0.49, size: 24, freq: 493.88, hue: 295, swing: 0, swingVel: 0, ringGlow: 0, phase: 2.9 },
      ];
      gates = [
        {
          x: 0.27,
          y: 0.78,
          sequence: [0, 1],
          phases: ["expansion", "expansion"],
          progress: 0,
          activated: false,
          anim: 0,
          label: "Gate A (1→2)",
        },
        {
          x: 0.73,
          y: 0.78,
          sequence: [2, 3],
          phases: ["contraction", "contraction"],
          progress: 0,
          activated: false,
          anim: 0,
          label: "Gate B (3→4)",
        },
        {
          x: 0.5,
          y: 0.76,
          isMainGate: true,
          sequence: [],
          phases: [],
          progress: 0,
          activated: false,
          anim: 0,
          label: "Main Abyssal Gate",
        },
      ];
    } else {
      baseTemp = 0.4;
      chamberSubtitleEl.textContent = "Final Trench • Five Tuned Bells";
      structures = [
        { x: 0.14, y: 0.79, w: 0.13, h: 0.36, archCount: 1, tint: "#112844" },
        { x: 0.32, y: 0.77, w: 0.13, h: 0.41, archCount: 1, tint: "#143052" },
        { x: 0.5, y: 0.75, w: 0.15, h: 0.45, archCount: 1, tint: "#16355c" },
        { x: 0.68, y: 0.77, w: 0.13, h: 0.41, archCount: 1, tint: "#143052" },
        { x: 0.86, y: 0.79, w: 0.13, h: 0.36, archCount: 1, tint: "#0f243d" },
      ];
      bells = [
        { label: "C4", freqLabel: "262 Hz", x: 0.14, y: 0.49, size: 22, freq: 261.63, hue: 190, swing: 0, swingVel: 0, ringGlow: 0, phase: 0.2 },
        { label: "D4", freqLabel: "294 Hz", x: 0.32, y: 0.45, size: 23, freq: 293.66, hue: 205, swing: 0, swingVel: 0, ringGlow: 0, phase: 0.9 },
        { label: "E4", freqLabel: "330 Hz", x: 0.5, y: 0.41, size: 24, freq: 329.63, hue: 155, swing: 0, swingVel: 0, ringGlow: 0, phase: 1.6 },
        { label: "G4", freqLabel: "392 Hz", x: 0.68, y: 0.45, size: 23, freq: 392.0, hue: 258, swing: 0, swingVel: 0, ringGlow: 0, phase: 2.3 },
        { label: "B4", freqLabel: "494 Hz", x: 0.86, y: 0.49, size: 22, freq: 493.88, hue: 295, swing: 0, swingVel: 0, ringGlow: 0, phase: 3.0 },
      ];
      gates = [
        {
          x: 0.5,
          y: 0.78,
          isMassive: true,
          sequence: [0, 1, 2, 3, 4],
          phases: ["expansion", "expansion", "expansion", "contraction", "contraction"],
          progress: 0,
          activated: false,
          anim: 0,
          label: "Massive Ancient Gate",
        },
      ];
    }
    updateGateUI();
  }

  const soundIndicators = [];

  // Player state inside the underwater chamber
  const player = {
    x: 0.5,
    y: 0.66,
    vx: 0,
    vy: 0,
    r: 14,
    facing: 1,
  };

  const keys = new Set();
  let selectedBellIndex = 0;

  let levelCompleted = false;

  function updateGateUI() {
    const activeCount = gates.filter((g) => g.activated).length;
    if (currentLevel === 1) {
      const g = gates[0];
      step0El.textContent = "1 · C4 (Exp)";
      step1El.textContent = "2 · G4 (Con)";
      step0El.classList.toggle("matched", g.progress >= 1 || g.activated);
      step1El.classList.toggle("matched", g.progress >= 2 || g.activated);
      gateBadgeEl.textContent = g.activated ? "Activated" : "Sealed";
      gateBadgeEl.classList.toggle("active", g.activated);
    } else if (currentLevel === 2) {
      const subGates = gates.filter((g) => !g.isMainGate);
      const subOpen = subGates.filter((g) => g.activated).length;
      const mainGate = gates.find((g) => g.isMainGate);
      if (mainGate && subOpen === subGates.length) {
        mainGate.activated = true;
      }
      step0El.textContent = "Gate A: 1→2 (Exp)";
      step1El.textContent = "Gate B: 2→3 (Con)";
      step0El.classList.toggle("matched", gates[0].activated);
      step1El.classList.toggle("matched", gates[1].activated);
      gateBadgeEl.textContent = mainGate && mainGate.activated ? "Main Gate Open" : `${subOpen}/2 Sub-Gates`;
      gateBadgeEl.classList.toggle("active", Boolean(mainGate && mainGate.activated));
    } else if (currentLevel === 3) {
      const g = gates[0];
      const litCount = g.chordLit.filter(Boolean).length;
      step0El.textContent = "Chord: C4+E4+G4";
      step1El.textContent = "Phase: Expansion";
      step0El.classList.toggle("matched", g.activated);
      step1El.classList.toggle("matched", isExpanding || g.activated);
      gateBadgeEl.textContent = g.activated ? "Harmonized" : `${litCount}/3 Resonating`;
      gateBadgeEl.classList.toggle("active", g.activated);
    } else if (currentLevel === 4) {
      const subGates = gates.filter((g) => !g.isMainGate);
      const subOpen = subGates.filter((g) => g.activated).length;
      const mainGate = gates.find((g) => g.isMainGate);
      if (mainGate && subOpen === subGates.length) {
        mainGate.activated = true;
      }
      step0El.textContent = "Gate A: 1→2 (Exp)";
      step1El.textContent = "Gate B: 3→4 (Con)";
      step0El.classList.toggle("matched", gates[0].activated);
      step1El.classList.toggle("matched", gates[1].activated);
      gateBadgeEl.textContent = mainGate && mainGate.activated ? "Main Gate Open" : `${subOpen}/2 Sub-Gates`;
      gateBadgeEl.classList.toggle("active", Boolean(mainGate && mainGate.activated));
    } else {
      const g = gates[0];
      step0El.textContent = "1→2→3 (Exp)";
      step1El.textContent = "4→5 (Con)";
      step0El.classList.toggle("matched", g.progress >= 3 || g.activated);
      step1El.classList.toggle("matched", g.activated);
      gateBadgeEl.textContent = g.activated ? "Ancient Gate Open" : `${g.progress}/5`;
      gateBadgeEl.classList.toggle("active", g.activated);
    }
  }

  replayBtn.addEventListener("click", () => {
    celebrationParticles.length = 0;
    loadLevel(currentLevel === 5 && levelCompleted ? 1 : currentLevel);
  });
  nextLevelBtn.addEventListener("click", () => loadLevel(currentLevel + 1));

  pressureDownBtn.addEventListener("click", () => {
    ballastOffset = Math.max(-0.8, ballastOffset - 0.2);
  });
  pressureUpBtn.addEventListener("click", () => {
    ballastOffset = Math.min(0.8, ballastOffset + 0.2);
  });
  stabilizeBtn.addEventListener("click", () => {
    bellStabilized = !bellStabilized;
    stabilizeBtn.classList.toggle("active", bellStabilized);
    if (bellStabilized) {
      ballastOffset = 0;
      bells.forEach((b) => {
        b.swing *= 0.2;
        b.swingVel = 0;
      });
      for (const g of gates) {
        if (g.isChord && g.chordLit.every(Boolean)) {
          g.activated = true;
        }
      }
      updateGateUI();
    }
  });

  const ripples = [];
  const acousticPulses = [];
  const celebrationParticles = [];
  let crushingZones = [
    { x: 0.2, width: 0.14, speed: 0.045, dir: 1 },
  ];

  // Ocean plants (kelp, glowing anemones, coral fans)
  const kelpClusters = [
    { x: 0.06, base: 0.9, count: 4, h: 0.28, glow: "#38d6ff" },
    { x: 0.14, base: 0.88, count: 3, h: 0.2, glow: "#4be8d8" },
    { x: 0.34, base: 0.87, count: 3, h: 0.22, glow: "#5cc8ff" },
    { x: 0.67, base: 0.89, count: 4, h: 0.26, glow: "#44e0ff" },
    { x: 0.91, base: 0.9, count: 5, h: 0.3, glow: "#52c4ff" },
  ];

  const anemones = [
    { x: 0.11, y: 0.87, r: 16, hue: 188 },
    { x: 0.29, y: 0.84, r: 13, hue: 198 },
    { x: 0.41, y: 0.88, r: 15, hue: 176 },
    { x: 0.62, y: 0.86, r: 14, hue: 194 },
    { x: 0.85, y: 0.88, r: 17, hue: 184 },
  ];

  // Rocks (layered abyssal boulders)
  const rocks = [
    { x: 0.05, y: 0.92, rx: 0.11, ry: 0.08, color: "#09182b" },
    { x: 0.19, y: 0.89, rx: 0.09, ry: 0.06, color: "#0c2038" },
    { x: 0.37, y: 0.91, rx: 0.12, ry: 0.07, color: "#081728" },
    { x: 0.56, y: 0.92, rx: 0.14, ry: 0.075, color: "#0a1c31" },
    { x: 0.74, y: 0.9, rx: 0.1, ry: 0.065, color: "#0c2139" },
    { x: 0.93, y: 0.93, rx: 0.12, ry: 0.085, color: "#071424" },
  ];

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  window.addEventListener("resize", resize);
  resize();

  function triggerBell(bell, isDemo = false) {
    bell.swingVel += (Math.random() > 0.5 ? 1 : -1) * 0.14;
    bell.ringGlow = 1;
    ripples.push({
      x: bell.x * width,
      y: bell.y * height,
      r: bell.size * 0.8,
      maxR: bell.size * 6.5,
      alpha: 0.75,
      hue: bell.hue,
    });
    soundIndicators.push({
      x: bell.x * width,
      y: bell.y * height - bell.size * 2.2,
      text: `♪ ${bell.label} · ${bell.freqLabel}`,
      hue: bell.hue,
      life: 1,
    });
    playBellSound(bell.freq);

    // Send sympathetic acoustic pulse to linked bells
    for (let i = 0; i < bells.length - 1; i++) {
      const a = bells[i];
      const b = bells[i + 1];
      if (a === bell || b === bell) {
        const target = a === bell ? b : a;
        acousticPulses.push({
          fromX: bell.x,
          fromY: bell.y,
          toX: target.x,
          toY: target.y,
          target,
          progress: 0,
          hue: bell.hue,
        });
      }
    }

    if (!isDemo) {
      if (Math.abs(netPressure) > 0.35) {
        soundIndicators.push({
          x: bell.x * width,
          y: bell.y * height - bell.size * 3.1,
          text: "Balance Pressure First",
          hue: 15,
          life: 1.1,
        });
        return;
      }
      const bellIdx = bells.indexOf(bell);
      const currentPhase = isExpanding ? "expansion" : "contraction";
      for (const g of gates) {
        if (g.activated) continue;
        if (g.isChord) {
          if (currentPhase === g.requiredPhase) {
            g.chordLit[bellIdx] = true;
            if (g.chordLit.every(Boolean)) {
              if (bellStabilized) {
                g.activated = true;
              } else {
                soundIndicators.push({
                  x: width * g.x,
                  y: height * g.y - 110,
                  text: "Stabilize Ballast to Open Gate",
                  hue: 195,
                  life: 1.4,
                });
              }
            }
          } else {
            g.chordLit = [false, false, false];
            soundIndicators.push({
              x: bell.x * width,
              y: bell.y * height - bell.size * 3.1,
              text: "Chord requires Expansion",
              hue: 38,
              life: 1.1,
            });
          }
          continue;
        }
        const expectedBell = g.sequence[g.progress];
        const expectedPhase = g.phases[g.progress];
        if (bellIdx === expectedBell) {
          if (currentPhase === expectedPhase) {
            g.progress += 1;
            g.timer = 8.0; // 8-second timing window for next step
            if (g.progress >= g.sequence.length) {
              g.activated = true;
            }
          } else {
            soundIndicators.push({
              x: bell.x * width,
              y: bell.y * height - bell.size * 3.1,
              text: `Wait for ${expectedPhase === "expansion" ? "Expansion" : "Contraction"}`,
              hue: 38,
              life: 1.1,
            });
          }
        } else {
          const firstPhase = g.phases[0];
          g.progress = bellIdx === g.sequence[0] && currentPhase === firstPhase ? 1 : 0;
        }
      }
      updateGateUI();
    }
  }

  chimeAllBtn.addEventListener("click", () => {
    if (audioEnabled) ensureAudio();
    bells.forEach((b, step) => {
      setTimeout(() => triggerBell(b, true), step * 480);
    });
  });

  canvas.addEventListener("pointermove", (e) => {
    pointer.x = e.clientX / width;
    pointer.y = e.clientY / height;
    pointer.active = true;

    const px = e.clientX;
    const py = e.clientY;
    bells.forEach((bell, idx) => {
      const dist = Math.hypot(px - bell.x * width, py - bell.y * height);
      if (dist <= bell.size * 1.9) {
        selectedBellIndex = idx;
      }
    });
  });

  canvas.addEventListener("pointerdown", (e) => {
    const px = e.clientX;
    const py = e.clientY;
    for (let i = 0; i < bells.length; i++) {
      const bell = bells[i];
      const bx = bell.x * width;
      const by = bell.y * height;
      const dist = Math.hypot(px - bx, py - by);
      if (dist <= bell.size * 1.9) {
        selectedBellIndex = i;
        triggerBell(bell);
        break;
      }
    }
  });

  window.addEventListener("keydown", (e) => {
    const k = e.key.toLowerCase();
    if (["arrowup", "arrowdown", "arrowleft", "arrowright", " ", "tab"].includes(k)) {
      e.preventDefault();
    }
    keys.add(k);
    if (k === "1") {
      selectedBellIndex = 0;
    } else if (k === "2" && bells.length >= 2) {
      selectedBellIndex = 1;
    } else if (k === "3" && bells.length >= 3) {
      selectedBellIndex = 2;
    } else if (k === "4" && bells.length >= 4) {
      selectedBellIndex = 3;
    } else if (k === "5" && bells.length >= 5) {
      selectedBellIndex = 4;
    } else if (k === "tab") {
      selectedBellIndex = (selectedBellIndex + 1) % bells.length;
    } else if (k === " " || k === "enter" || k === "e") {
      triggerBell(bells[selectedBellIndex]);
    }
  });

  window.addEventListener("keyup", (e) => {
    keys.delete(e.key.toLowerCase());
  });

  // --- Drawing Helpers ---
  function drawBackground(t) {
    const grad = ctx.createLinearGradient(0, 0, 0, height);
    grad.addColorStop(0, "#061b36");
    grad.addColorStop(0.38, "#041226");
    grad.addColorStop(0.75, "#020a18");
    grad.addColorStop(1, "#01050d");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    // Distant trench canyon walls (parallax)
    const px = (pointer.x - 0.5) * 18;
    ctx.fillStyle = "#030e1e";
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(width * 0.22 + px * 0.4, 0);
    ctx.lineTo(width * 0.14 + px * 0.4, height * 0.45);
    ctx.lineTo(width * 0.08 + px * 0.4, height);
    ctx.lineTo(0, height);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(width, 0);
    ctx.lineTo(width * 0.78 + px * 0.4, 0);
    ctx.lineTo(width * 0.87 + px * 0.4, height * 0.5);
    ctx.lineTo(width * 0.92 + px * 0.4, height);
    ctx.lineTo(width, height);
    ctx.closePath();
    ctx.fill();

    // Soft blue volumetric light shafts
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    for (const s of lightShafts) {
      const sway = Math.sin(t * s.speed + s.x * 10) * 0.025;
      const topX = (s.x + sway) * width;
      const topW = s.width * width;
      const botX = topX + Math.sin(s.angle) * height * 0.45;
      const botW = topW * 1.9;

      const sGrad = ctx.createLinearGradient(topX, 0, botX, height * 0.88);
      sGrad.addColorStop(0, `rgba(95, 195, 255, ${s.alpha})`);
      sGrad.addColorStop(0.55, `rgba(55, 150, 235, ${s.alpha * 0.45})`);
      sGrad.addColorStop(1, "rgba(20, 80, 160, 0)");

      ctx.fillStyle = sGrad;
      ctx.beginPath();
      ctx.moveTo(topX - topW * 0.5, 0);
      ctx.lineTo(topX + topW * 0.5, 0);
      ctx.lineTo(botX + botW * 0.5, height * 0.9);
      ctx.lineTo(botX - botW * 0.5, height * 0.9);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  function drawPointerLight() {
    const lx = pointer.x * width;
    const ly = pointer.y * height;
    const radius = Math.min(width, height) * 0.28;
    const glow = ctx.createRadialGradient(lx, ly, 0, lx, ly, radius);
    glow.addColorStop(0, "rgba(110, 215, 255, 0.14)");
    glow.addColorStop(0.5, "rgba(55, 155, 235, 0.05)");
    glow.addColorStop(1, "rgba(10, 40, 90, 0)");

    ctx.save();
    ctx.globalCompositeOperation = "screen";
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(lx, ly, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawCarillonStructures() {
    for (const st of structures) {
      const cx = st.x * width;
      const baseY = st.y * height;
      const w = st.w * width;
      const h = st.h * height;
      const left = cx - w * 0.5;
      const top = baseY - h;

      ctx.save();
      ctx.fillStyle = st.tint;
      ctx.strokeStyle = "rgba(110, 195, 255, 0.18)";
      ctx.lineWidth = 1.5;

      // Pedestal
      ctx.fillRect(left - 12, baseY - 16, w + 24, 24);
      ctx.strokeRect(left - 12, baseY - 16, w + 24, 24);

      // Pillars & Arches
      const colW = Math.max(14, w * 0.11);
      const archSpan = (w - colW * (st.archCount + 1)) / st.archCount;

      for (let i = 0; i <= st.archCount; i++) {
        const px = left + i * (archSpan + colW);
        ctx.fillRect(px, top + 24, colW, h - 40);
        ctx.strokeRect(px, top + 24, colW, h - 40);
      }

      // Upper lintel / gothic-nautilus crown
      ctx.beginPath();
      ctx.moveTo(left - 10, top + 26);
      ctx.lineTo(cx, top - 16);
      ctx.lineTo(left + w + 10, top + 26);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Archway curves
      for (let i = 0; i < st.archCount; i++) {
        const ax = left + colW + i * (archSpan + colW) + archSpan * 0.5;
        const ay = top + 46;
        ctx.beginPath();
        ctx.arc(ax, ay, archSpan * 0.48, Math.PI, 0, false);
        ctx.lineWidth = 4;
        ctx.strokeStyle = "rgba(80, 170, 235, 0.22)";
        ctx.stroke();
      }

      ctx.restore();

      // Bell number & note label
      ctx.save();
      ctx.font = "600 12px Segoe UI, system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = isSelected ? `hsla(${bell.hue}, 100%, 86%, 0.95)` : `hsla(${bell.hue}, 80%, 76%, 0.72)`;
      ctx.fillText(`${idx + 1} · ${bell.label} (${bell.freqLabel})`, bx, by + s * 1.9);

      // Animated sound-level bars when bell is resonating
      if (bell.ringGlow > 0.02) {
        const barCount = 5;
        const barW = 3;
        const gap = 3;
        const totalW = barCount * barW + (barCount - 1) * gap;
        const startX = bx - totalW * 0.5;
        const baseY = by + s * 2.35;
        for (let b = 0; b < barCount; b++) {
          const speed = isExpanding ? 12 : 8;
          const wave = 0.4 + 0.6 * Math.abs(Math.sin(t * speed + b * 0.9 + idx));
          const barH = (14 + thermalWave * 3) * bell.ringGlow * wave;
          ctx.fillStyle = `hsla(${bell.hue + (isExpanding ? -8 : 12)}, 95%, 74%, ${bell.ringGlow * 0.9})`;
          ctx.fillRect(startX + b * (barW + gap), baseY - barH, barW, barH);
        }
      }
      ctx.restore();
    }
  }

  function drawSoundIndicators(dt) {
    for (let i = soundIndicators.length - 1; i >= 0; i--) {
      const si = soundIndicators[i];
      si.y -= dt * 26;
      si.life -= dt * 0.55;
      if (si.life <= 0) {
        soundIndicators.splice(i, 1);
        continue;
      }
      ctx.save();
      ctx.font = "600 13px Segoe UI, system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = `hsla(${si.hue}, 100%, 82%, ${si.life})`;
      ctx.shadowColor = `hsla(${si.hue}, 100%, 65%, ${si.life * 0.8})`;
      ctx.shadowBlur = 10;
      ctx.fillText(si.text, si.x, si.y);
      ctx.restore();
    }
  }

  function drawBellLinks(t, dt) {
    // Draw glowing acoustic conduits between adjacent bells
    for (let i = 0; i < bells.length - 1; i++) {
      const a = bells[i];
      const b = bells[i + 1];
      const ax = a.x * width;
      const ay = a.y * height;
      const bx = b.x * width;
      const by = b.y * height;

      ctx.save();
      ctx.strokeStyle = `rgba(105, 210, 255, ${0.22 + Math.sin(t * 2 + i) * 0.08})`;
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.quadraticCurveTo((ax + bx) * 0.5, Math.min(ay, by) - 28, bx, by);
      ctx.stroke();
      ctx.restore();
    }

    // Update & draw traveling acoustic pulses
    for (let i = acousticPulses.length - 1; i >= 0; i--) {
      const p = acousticPulses[i];
      p.progress += dt * 1.8;
      if (p.progress >= 1) {
        p.target.swingVel += 0.06;
        p.target.ringGlow = Math.max(p.target.ringGlow, 0.55);
        acousticPulses.splice(i, 1);
        continue;
      }
      const u = p.progress;
      const inv = 1 - u;
      const fx = p.fromX * width;
      const fy = p.fromY * height;
      const tx = p.toX * width;
      const ty = p.toY * height;
      const cx = (fx + tx) * 0.5;
      const cy = Math.min(fy, ty) - 28;

      const px = inv * inv * fx + 2 * inv * u * cx + u * u * tx;
      const py = inv * inv * fy + 2 * inv * u * cy + u * u * ty;

      ctx.save();
      ctx.fillStyle = `hsla(${p.hue}, 100%, 80%, 0.95)`;
      ctx.shadowColor = `hsla(${p.hue}, 100%, 70%, 0.9)`;
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(px, py, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function drawBells(t, dt) {
    for (let idx = 0; idx < bells.length; idx++) {
      const bell = bells[idx];
      const isSelected = idx === selectedBellIndex;
      // Gentle underwater current + spring physics (dampened when stabilized)
      const swayAmp = bellStabilized ? 0.006 : 0.035;
      const ambient = Math.sin(t * 1.1 + bell.phase) * swayAmp;
      const damping = bellStabilized ? 5.5 : 2.2;
      bell.swingVel += (-bell.swing * 8.5 - bell.swingVel * damping) * dt;
      bell.swing += bell.swingVel * dt * 60;
      bell.ringGlow = Math.max(0, bell.ringGlow - dt * 0.55);

      const bx = bell.x * width;
      const by = bell.y * height;
      const s = bell.size;
      const angle = bell.swing + ambient;

      // Selection ring for the active bell
      if (isSelected) {
        const pulse = 1 + Math.sin(t * 4) * 0.05;
        ctx.save();
        ctx.strokeStyle = `hsla(${bell.hue}, 100%, 78%, 0.72)`;
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 5]);
        ctx.beginPath();
        ctx.arc(bx, by, s * 1.85 * pulse, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Soft bioluminescent halo responding to ambient temperature
      const thermalScale = 1 + thermalWave * 0.22;
      const haloR = s * (2.6 + bell.ringGlow * 1.8) * thermalScale;
      const halo = ctx.createRadialGradient(bx, by, s * 0.2, bx, by, haloR);
      const intensity = (0.28 + bell.ringGlow * 0.42) * (1 + thermalWave * 0.18);
      const shiftedHue = bell.hue + (isExpanding ? -8 : 12);
      halo.addColorStop(0, `hsla(${shiftedHue}, 95%, 72%, ${intensity})`);
      halo.addColorStop(0.55, `hsla(${shiftedHue}, 90%, 55%, ${intensity * 0.35})`);
      halo.addColorStop(1, `hsla(${shiftedHue}, 90%, 40%, 0)`);

      ctx.save();
      ctx.globalCompositeOperation = "screen";
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(bx, by, haloR, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Suspension chain
      ctx.strokeStyle = "rgba(130, 200, 245, 0.45)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(bx, by - s * 2.2);
      ctx.lineTo(bx + Math.sin(angle) * s * 0.4, by - s * 0.7);
      ctx.stroke();

      // Bell body
      ctx.save();
      ctx.translate(bx, by - s * 0.7);
      ctx.rotate(angle);

      const bellGrad = ctx.createLinearGradient(-s, 0, s, s * 1.4);
      bellGrad.addColorStop(0, `hsla(${bell.hue}, 75%, 78%, 0.95)`);
      bellGrad.addColorStop(0.5, `hsla(${bell.hue}, 70%, 52%, 0.9)`);
      bellGrad.addColorStop(1, `hsla(${bell.hue}, 65%, 28%, 0.95)`);

      ctx.fillStyle = bellGrad;
      ctx.beginPath();
      ctx.moveTo(-s * 0.35, 0);
      ctx.quadraticCurveTo(-s * 0.55, s * 0.75, -s * 0.85, s * 1.15);
      ctx.lineTo(s * 0.85, s * 1.15);
      ctx.quadraticCurveTo(s * 0.55, s * 0.75, s * 0.35, 0);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = `hsla(${bell.hue}, 100%, 82%, 0.75)`;
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Glowing clapper
      ctx.fillStyle = `hsla(${bell.hue}, 100%, 85%, ${0.7 + bell.ringGlow * 0.3})`;
      ctx.beginPath();
      ctx.arc(0, s * 1.2, s * 0.18, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();

      // Bell number & note label
      ctx.save();
      ctx.font = "600 12px Segoe UI, system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = isSelected ? `hsla(${bell.hue}, 100%, 86%, 0.95)` : `hsla(${bell.hue}, 80%, 76%, 0.72)`;
      ctx.fillText(`${idx + 1} · ${bell.label} (${bell.freqLabel})`, bx, by + s * 1.9);

      // Animated sound-level bars when bell is resonating
      if (bell.ringGlow > 0.02) {
        const barCount = 5;
        const barW = 3;
        const gap = 3;
        const totalW = barCount * barW + (barCount - 1) * gap;
        const startX = bx - totalW * 0.5;
        const baseY = by + s * 2.35;
        for (let b = 0; b < barCount; b++) {
          const speed = isExpanding ? 12 : 8;
          const wave = 0.4 + 0.6 * Math.abs(Math.sin(t * speed + b * 0.9 + idx));
          const barH = (14 + thermalWave * 3) * bell.ringGlow * wave;
          ctx.fillStyle = `hsla(${bell.hue + (isExpanding ? -8 : 12)}, 95%, 74%, ${bell.ringGlow * 0.9})`;
          ctx.fillRect(startX + b * (barW + gap), baseY - barH, barW, barH);
        }
      }
      ctx.restore();
    }
  }

  function drawSoundIndicators(dt) {
    for (let i = soundIndicators.length - 1; i >= 0; i--) {
      const si = soundIndicators[i];
      si.y -= dt * 26;
      si.life -= dt * 0.55;
      if (si.life <= 0) {
        soundIndicators.splice(i, 1);
        continue;
      }
      ctx.save();
      ctx.font = "600 13px Segoe UI, system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = `hsla(${si.hue}, 100%, 82%, ${si.life})`;
      ctx.shadowColor = `hsla(${si.hue}, 100%, 65%, ${si.life * 0.8})`;
      ctx.shadowBlur = 10;
      ctx.fillText(si.text, si.x, si.y);
      ctx.restore();
    }
  }

  function drawRipples(dt) {
    for (let i = ripples.length - 1; i >= 0; i--) {
      const rp = ripples[i];
      rp.r += dt * 110;
      rp.alpha -= dt * 0.48;
      if (rp.alpha <= 0 || rp.r >= rp.maxR) {
        ripples.splice(i, 1);
        continue;
      }
      ctx.save();
      ctx.strokeStyle = `hsla(${rp.hue}, 95%, 74%, ${rp.alpha})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // Bell number & note label
      ctx.save();
      ctx.font = "600 12px Segoe UI, system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = isSelected ? `hsla(${bell.hue}, 100%, 86%, 0.95)` : `hsla(${bell.hue}, 80%, 76%, 0.72)`;
      ctx.fillText(`${idx + 1} · ${bell.label} (${bell.freqLabel})`, bx, by + s * 1.9);

      // Animated sound-level bars when bell is resonating
      if (bell.ringGlow > 0.02) {
        const barCount = 5;
        const barW = 3;
        const gap = 3;
        const totalW = barCount * barW + (barCount - 1) * gap;
        const startX = bx - totalW * 0.5;
        const baseY = by + s * 2.35;
        for (let b = 0; b < barCount; b++) {
          const speed = isExpanding ? 12 : 8;
          const wave = 0.4 + 0.6 * Math.abs(Math.sin(t * speed + b * 0.9 + idx));
          const barH = (14 + thermalWave * 3) * bell.ringGlow * wave;
          ctx.fillStyle = `hsla(${bell.hue + (isExpanding ? -8 : 12)}, 95%, 74%, ${bell.ringGlow * 0.9})`;
          ctx.fillRect(startX + b * (barW + gap), baseY - barH, barW, barH);
        }
      }
      ctx.restore();
    }
  }

  function drawSoundIndicators(dt) {
    for (let i = soundIndicators.length - 1; i >= 0; i--) {
      const si = soundIndicators[i];
      si.y -= dt * 26;
      si.life -= dt * 0.55;
      if (si.life <= 0) {
        soundIndicators.splice(i, 1);
        continue;
      }
      ctx.save();
      ctx.font = "600 13px Segoe UI, system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = `hsla(${si.hue}, 100%, 82%, ${si.life})`;
      ctx.shadowColor = `hsla(${si.hue}, 100%, 65%, ${si.life * 0.8})`;
      ctx.shadowBlur = 10;
      ctx.fillText(si.text, si.x, si.y);
      ctx.restore();
    }
  }

  function drawPlants(t) {
    // Kelp clusters
    for (const cluster of kelpClusters) {
      const baseX = cluster.x * width;
      const baseY = cluster.base * height;
      for (let i = 0; i < cluster.count; i++) {
        const offset = (i - (cluster.count - 1) * 0.5) * 14;
        const h = cluster.h * height * (0.75 + (i % 3) * 0.15);
        const sway = Math.sin(t * 1.2 + cluster.x * 12 + i) * 18;

        ctx.save();
        ctx.strokeStyle = "rgba(24, 98, 130, 0.75)";
        ctx.lineWidth = 4;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(baseX + offset, baseY);
        ctx.bezierCurveTo(
          baseX + offset + sway * 0.4,
          baseY - h * 0.35,
          baseX + offset - sway * 0.5,
          baseY - h * 0.7,
          baseX + offset + sway,
          baseY - h
        );
        ctx.stroke();

        // Bioluminescent tip
        ctx.fillStyle = cluster.glow;
        ctx.shadowColor = cluster.glow;
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(baseX + offset + sway, baseY - h, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    // Glowing sea anemones
    for (const an of anemones) {
      const ax = an.x * width;
      const ay = an.y * height;
      const tentacles = 9;
      ctx.save();
      for (let i = 0; i < tentacles; i++) {
        const spread = ((i / (tentacles - 1)) - 0.5) * 1.4;
        const sway = Math.sin(t * 1.8 + i + an.x * 10) * 5;
        const tx = ax + spread * an.r * 1.8 + sway;
        const ty = ay - an.r * (1.1 + Math.cos(spread) * 0.5);

        ctx.strokeStyle = `hsla(${an.hue}, 85%, 65%, 0.7)`;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.quadraticCurveTo(ax + spread * an.r, ay - an.r * 0.7, tx, ty);
        ctx.stroke();

        ctx.fillStyle = `hsla(${an.hue}, 100%, 78%, 0.9)`;
        ctx.beginPath();
        ctx.arc(tx, ty, 2.1, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Bell number & note label
      ctx.save();
      ctx.font = "600 12px Segoe UI, system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = isSelected ? `hsla(${bell.hue}, 100%, 86%, 0.95)` : `hsla(${bell.hue}, 80%, 76%, 0.72)`;
      ctx.fillText(`${idx + 1} · ${bell.label} (${bell.freqLabel})`, bx, by + s * 1.9);

      // Animated sound-level bars when bell is resonating
      if (bell.ringGlow > 0.02) {
        const barCount = 5;
        const barW = 3;
        const gap = 3;
        const totalW = barCount * barW + (barCount - 1) * gap;
        const startX = bx - totalW * 0.5;
        const baseY = by + s * 2.35;
        for (let b = 0; b < barCount; b++) {
          const speed = isExpanding ? 12 : 8;
          const wave = 0.4 + 0.6 * Math.abs(Math.sin(t * speed + b * 0.9 + idx));
          const barH = (14 + thermalWave * 3) * bell.ringGlow * wave;
          ctx.fillStyle = `hsla(${bell.hue + (isExpanding ? -8 : 12)}, 95%, 74%, ${bell.ringGlow * 0.9})`;
          ctx.fillRect(startX + b * (barW + gap), baseY - barH, barW, barH);
        }
      }
      ctx.restore();
    }
  }

  function drawSoundIndicators(dt) {
    for (let i = soundIndicators.length - 1; i >= 0; i--) {
      const si = soundIndicators[i];
      si.y -= dt * 26;
      si.life -= dt * 0.55;
      if (si.life <= 0) {
        soundIndicators.splice(i, 1);
        continue;
      }
      ctx.save();
      ctx.font = "600 13px Segoe UI, system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = `hsla(${si.hue}, 100%, 82%, ${si.life})`;
      ctx.shadowColor = `hsla(${si.hue}, 100%, 65%, ${si.life * 0.8})`;
      ctx.shadowBlur = 10;
      ctx.fillText(si.text, si.x, si.y);
      ctx.restore();
    }
  }

  function drawRocksAndFloor() {
    // Trench floor
    const floorGrad = ctx.createLinearGradient(0, height * 0.82, 0, height);
    floorGrad.addColorStop(0, "#051224");
    floorGrad.addColorStop(1, "#020710");
    ctx.fillStyle = floorGrad;
    ctx.beginPath();
    ctx.moveTo(0, height * 0.88);
    ctx.quadraticCurveTo(width * 0.25, height * 0.84, width * 0.5, height * 0.87);
    ctx.quadraticCurveTo(width * 0.75, height * 0.9, width, height * 0.86);
    ctx.lineTo(width, height);
    ctx.lineTo(0, height);
    ctx.closePath();
    ctx.fill();

    // Abyssal rocks
    for (const r of rocks) {
      const rx = r.x * width;
      const ry = r.y * height;
      const rw = r.rx * width;
      const rh = r.ry * height;

      ctx.save();
      ctx.fillStyle = r.color;
      ctx.strokeStyle = "rgba(95, 175, 235, 0.14)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(rx, ry, rw, rh, 0, Math.PI, Math.PI * 2);
      ctx.lineTo(rx + rw, ry + rh * 0.4);
      ctx.lineTo(rx - rw, ry + rh * 0.4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // Bell number & note label
      ctx.save();
      ctx.font = "600 12px Segoe UI, system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = isSelected ? `hsla(${bell.hue}, 100%, 86%, 0.95)` : `hsla(${bell.hue}, 80%, 76%, 0.72)`;
      ctx.fillText(`${idx + 1} · ${bell.label} (${bell.freqLabel})`, bx, by + s * 1.9);

      // Animated sound-level bars when bell is resonating
      if (bell.ringGlow > 0.02) {
        const barCount = 5;
        const barW = 3;
        const gap = 3;
        const totalW = barCount * barW + (barCount - 1) * gap;
        const startX = bx - totalW * 0.5;
        const baseY = by + s * 2.35;
        for (let b = 0; b < barCount; b++) {
          const speed = isExpanding ? 12 : 8;
          const wave = 0.4 + 0.6 * Math.abs(Math.sin(t * speed + b * 0.9 + idx));
          const barH = (14 + thermalWave * 3) * bell.ringGlow * wave;
          ctx.fillStyle = `hsla(${bell.hue + (isExpanding ? -8 : 12)}, 95%, 74%, ${bell.ringGlow * 0.9})`;
          ctx.fillRect(startX + b * (barW + gap), baseY - barH, barW, barH);
        }
      }
      ctx.restore();
    }
  }

  function drawSoundIndicators(dt) {
    for (let i = soundIndicators.length - 1; i >= 0; i--) {
      const si = soundIndicators[i];
      si.y -= dt * 26;
      si.life -= dt * 0.55;
      if (si.life <= 0) {
        soundIndicators.splice(i, 1);
        continue;
      }
      ctx.save();
      ctx.font = "600 13px Segoe UI, system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = `hsla(${si.hue}, 100%, 82%, ${si.life})`;
      ctx.shadowColor = `hsla(${si.hue}, 100%, 65%, ${si.life * 0.8})`;
      ctx.shadowBlur = 10;
      ctx.fillText(si.text, si.x, si.y);
      ctx.restore();
    }
  }

  function drawParticles(dt) {
    // Marine snow & bioluminescent plankton
    for (const p of marineSnow) {
      p.y += p.vy * dt;
      p.x += (p.vx + Math.sin(p.phase + p.y * 8) * 0.004) * dt;
      if (p.y > 1.02) {
        p.y = -0.02;
        p.x = Math.random();
      }
      if (p.x < 0) p.x = 1;
      if (p.x > 1) p.x = 0;

      const px = p.x * width;
      const py = p.y * height;
      ctx.fillStyle = p.glow
        ? "rgba(115, 220, 255, 0.65)"
        : "rgba(180, 220, 255, 0.25)";
      ctx.beginPath();
      ctx.arc(px, py, p.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Rising bubbles
    for (const b of bubbles) {
      b.y -= b.vy * dt;
      b.wobble += dt * 2.5;
      if (b.y < -0.05) {
        b.y = 0.96 + Math.random() * 0.08;
        b.x = Math.random();
      }
      const bx = b.x * width + Math.sin(b.wobble) * 6;
      const by = b.y * height;

      ctx.strokeStyle = "rgba(155, 225, 255, 0.42)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(bx, by, b.r, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  function updatePlayer(dt) {
    let ax = 0;
    let ay = 0;
    if (keys.has("a") || keys.has("arrowleft")) ax -= 1;
    if (keys.has("d") || keys.has("arrowright")) ax += 1;
    if (keys.has("w") || keys.has("arrowup")) ay -= 1;
    if (keys.has("s") || keys.has("arrowdown")) ay += 1;

    if (ax !== 0 && ay !== 0) {
      const inv = 1 / Math.SQRT2;
      ax *= inv;
      ay *= inv;
    }

    const accel = 0.65;
    player.vx += ax * accel * dt;
    player.vy += ay * accel * dt;

    const damping = Math.exp(-4.2 * dt);
    player.vx *= damping;
    player.vy *= damping;

    if (Math.abs(ax) > 0.01) player.facing = ax > 0 ? 1 : -1;

    player.x = Math.max(0.08, Math.min(0.92, player.x + player.vx * dt));
    player.y = Math.max(0.16, Math.min(0.84, player.y + player.vy * dt));

    // Crushing depth gradients push player out of unsafe paths
    for (const cz of crushingZones) {
      cz.x += cz.speed * cz.dir * dt;
      if (cz.x > 0.88) cz.dir = -1;
      if (cz.x < 0.12) cz.dir = 1;

      const halfW = cz.width * 0.5;
      if (Math.abs(player.x - cz.x) < halfW) {
        const pushDir = player.x < cz.x ? -1 : 1;
        player.x = cz.x + pushDir * halfW;
        player.vx = pushDir * 0.18;
      }
    }
  }

  function drawCrushingGradients(t) {
    for (const cz of crushingZones) {
      const cx = cz.x * width;
      const zw = cz.width * width;
      const grad = ctx.createLinearGradient(cx - zw * 0.5, 0, cx + zw * 0.5, 0);
      grad.addColorStop(0, "rgba(10, 14, 38, 0)");
      grad.addColorStop(0.5, "rgba(48, 18, 68, 0.55)");
      grad.addColorStop(1, "rgba(10, 14, 38, 0)");

      ctx.save();
      ctx.fillStyle = grad;
      ctx.fillRect(cx - zw * 0.5, 0, zw, height * 0.88);

      ctx.font = "600 10px Segoe UI, system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = `rgba(215, 145, 255, ${0.45 + Math.sin(t * 3) * 0.2})`;
      ctx.fillText("CRUSHING DEPTH", cx, height * 0.22);
      ctx.restore();
    }
  }

  function drawPlayer(t) {
    const px = player.x * width;
    const py = player.y * height + Math.sin(t * 2.4) * 3;

    // Soft headlamp / aura
    const aura = ctx.createRadialGradient(px, py, 2, px, py, 70);
    aura.addColorStop(0, "rgba(130, 230, 255, 0.28)");
    aura.addColorStop(1, "rgba(40, 130, 210, 0)");
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(px, py, 70, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Diver / bathysphere silhouette
    ctx.save();
    ctx.translate(px, py);
    ctx.scale(player.facing, 1);

    ctx.fillStyle = "#163b5c";
    ctx.strokeStyle = "#8ce0ff";
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(0, 0, player.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Glowing visor
    ctx.fillStyle = "#8ff0ff";
    ctx.beginPath();
    ctx.ellipse(player.r * 0.36, -1, 5, 4, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawAcousticGate(t, dt) {
    const allOpen = gates.every((g) => g.activated);

    for (const g of gates) {
      if (!g.activated && g.progress > 0 && g.timer !== undefined) {
        g.timer -= dt;
        if (g.timer <= 0) {
          g.progress = 0;
          g.timer = 0;
          updateGateUI();
        }
      }
      if (g.activated) {
        g.anim = Math.min(1, g.anim + dt * 1.4);
      }

      const gx = width * g.x;
      const gy = height * g.y;
      const gw = Math.min(96, width * 0.1);
      const gh = Math.min(135, height * 0.22);

      ctx.save();
      ctx.fillStyle = "#0e223b";
      ctx.strokeStyle = g.activated ? "rgba(120, 235, 255, 0.75)" : "rgba(95, 165, 225, 0.25)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(gx, gy - gh + gw * 0.5, gw * 0.5, Math.PI, 0, false);
      ctx.lineTo(gx + gw * 0.5, gy);
      ctx.lineTo(gx - gw * 0.5, gy);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      if (g.anim > 0) {
        const pulse = 0.85 + Math.sin(t * 3.2) * 0.15;
        const portalGrad = ctx.createRadialGradient(
          gx,
          gy - gh * 0.45,
          4,
          gx,
          gy - gh * 0.45,
          gw * 0.75
        );
        portalGrad.addColorStop(0, `rgba(155, 245, 255, ${0.75 * g.anim * pulse})`);
        portalGrad.addColorStop(0.6, `rgba(65, 185, 255, ${0.35 * g.anim})`);
        portalGrad.addColorStop(1, "rgba(20, 90, 170, 0)");

        ctx.globalCompositeOperation = "screen";
        ctx.fillStyle = portalGrad;
        ctx.beginPath();
        ctx.arc(gx, gy - gh * 0.45, gw * 0.75, 0, Math.PI * 2);
        ctx.fill();

        if (!levelCompleted && allOpen && (!gates.some((gt) => gt.isMainGate) || g.isMainGate)) {
          ctx.globalCompositeOperation = "source-over";
          ctx.font = "600 11px Segoe UI, system-ui, sans-serif";
          ctx.textAlign = "center";
          ctx.fillStyle = "rgba(195, 245, 255, 0.9)";
          ctx.fillText("Swim into exit gate", gx, gy - gh - 10);

          const distToGate = Math.hypot(
            player.x * width - gx,
            player.y * height - (gy - gh * 0.45)
          );
          if (distToGate < Math.min(46, gw * 0.55)) {
            levelCompleted = true;
            if (currentLevel === 1) {
              completeTitleEl.textContent = "Level 1 Complete";
              completeTextEl.textContent =
                "You harmonized the two tuned bells and passed through the underwater exit gate.";
              nextLevelBtn.textContent = "Enter Chamber 2";
              nextLevelBtn.hidden = false;
            } else if (currentLevel === 2) {
              completeTitleEl.textContent = "Chamber 2 Complete";
              completeTextEl.textContent =
                "You unlocked both acoustic gates with the three-bell carillon.";
              nextLevelBtn.textContent = "Enter Chamber 3";
              nextLevelBtn.hidden = false;
            } else if (currentLevel === 3) {
              completeTitleEl.textContent = "Harmonic Chord Complete";
              completeTextEl.textContent =
                "You coordinated all three bells into a C Major chord during Expansion!";
              nextLevelBtn.textContent = "Enter Chamber 4";
              nextLevelBtn.hidden = false;
            } else if (currentLevel === 4) {
              completeTitleEl.textContent = "Chamber 4 Complete";
              completeTextEl.textContent =
                "You mastered the four-bell carillon and ballast machinery.";
              nextLevelBtn.textContent = "Enter Final Trench";
              nextLevelBtn.hidden = false;
            } else {
              completeTitleEl.textContent = "Victory — Nautilus Carillon Mastered!";
              completeTextEl.textContent =
                "You rang the complete five-bell harmonic chord, unlocked the massive underwater gate, and conquered the abyssal trench!";
              replayBtn.textContent = "Play Again";
              nextLevelBtn.hidden = true;

              // Grand finale chord & celebration burst
              bells.forEach((b, idx) => {
                setTimeout(() => playBellSound(b.freq), idx * 90);
              });
              for (let i = 0; i < 90; i++) {
                celebrationParticles.push({
                  x: width * 0.5 + (Math.random() - 0.5) * 80,
                  y: height * 0.6 + (Math.random() - 0.5) * 40,
                  vx: (Math.random() - 0.5) * 260,
                  vy: -80 - Math.random() * 220,
                  r: 2.5 + Math.random() * 4,
                  hue: [190, 205, 155, 258, 295][i % 5],
                  life: 1,
                });
              }
            }
            levelCompleteEl.hidden = false;
          }
        }
      }

      // Two sequence node sockets on each gate
      for (let i = 0; i < g.sequence.length; i++) {
        const nx = gx + (i === 0 ? -16 : 16);
        const ny = gy - gh + 18;
        const lit = g.activated || g.progress > i;
        const hue = bells[g.sequence[i]].hue + (isExpanding ? -8 : 12);
        const nodeR = lit ? 4.5 + Math.sin(t * 4) * 0.8 + thermalWave * 0.6 : 4.5;
        ctx.fillStyle = lit ? `hsla(${hue}, 100%, 74%, 0.95)` : "rgba(40, 75, 110, 0.6)";
        ctx.beginPath();
        ctx.arc(nx, ny, nodeR, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  function drawCelebration(dt) {
    for (let i = celebrationParticles.length - 1; i >= 0; i--) {
      const p = celebrationParticles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 45 * dt;
      p.life -= dt * 0.35;
      if (p.life <= 0) {
        celebrationParticles.splice(i, 1);
        continue;
      }
      ctx.save();
      ctx.fillStyle = `hsla(${p.hue}, 100%, 76%, ${p.life})`;
      ctx.shadowColor = `hsla(${p.hue}, 100%, 65%, ${p.life})`;
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function updateTemperatureGauge(t) {
    // Gradual 24-second ambient cycle between Expansion (warmer) and Contraction (cooler)
    const cycleAngle = t * ((Math.PI * 2) / 24);
    thermalWave = Math.sin(cycleAngle);
    isExpanding = Math.cos(cycleAngle) >= 0;

    const temp = baseTemp + thermalWave * 0.9;
    tempValueEl.textContent = `${temp.toFixed(1)} °C`;
    const pct = Math.max(10, Math.min(95, (temp / 4.5) * 100));
    tempBarFillEl.style.width = `${pct}%`;
    tempBarFillEl.style.background = isExpanding
      ? "linear-gradient(90deg, #38b6ff, #80f0ff)"
      : "linear-gradient(90deg, #4c6fff, #7cb8ff)";
    tempBarFillEl.style.boxShadow = isExpanding
      ? "0 0 10px rgba(95, 225, 255, 0.75)"
      : "0 0 8px rgba(105, 140, 255, 0.6)";

    tempPhaseEl.textContent = isExpanding ? "Expansion" : "Contraction";
    tempPhaseEl.classList.toggle("contraction", !isExpanding);

    // Combine thermal cycle with player ballast offset for net pressure
    netPressure = thermalWave * 0.45 + ballastOffset;
    const isBalanced = Math.abs(netPressure) <= 0.35;
    pressureBadgeEl.textContent = isBalanced ? "Balanced" : "Unbalanced";
    pressureBadgeEl.classList.toggle("contraction", !isBalanced);
  }

  function drawBallastAndPlatforms(t) {
    if (currentLevel < 4) return;

    // Connected ballast tanks on left & right, driven by thermalWave
    const leftX = width * 0.07;
    const rightX = width * 0.93;
    const tankW = 28;
    const tankH = 110;
    const baseTankY = height * 0.56;

    const effectiveWave = Math.max(-1, Math.min(1, thermalWave + ballastOffset));
    const leftOffset = effectiveWave * 22;
    const rightOffset = -effectiveWave * 22;

    ctx.save();
    // Connecting pressure conduit along the floor
    ctx.strokeStyle = "rgba(85, 195, 245, 0.35)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(leftX, baseTankY + tankH * 0.5 + leftOffset);
    ctx.lineTo(leftX, height * 0.85);
    ctx.lineTo(rightX, height * 0.85);
    ctx.lineTo(rightX, baseTankY + tankH * 0.5 + rightOffset);
    ctx.stroke();

    // Draw both ballast tanks
    [
      { x: leftX, y: baseTankY + leftOffset, fill: 0.5 + thermalWave * 0.35 },
      { x: rightX, y: baseTankY + rightOffset, fill: 0.5 - thermalWave * 0.35 },
    ].forEach((tank) => {
      ctx.fillStyle = "rgba(12, 34, 62, 0.85)";
      ctx.strokeStyle = "rgba(110, 210, 255, 0.45)";
      ctx.lineWidth = 1.5;
      ctx.fillRect(tank.x - tankW * 0.5, tank.y - tankH * 0.5, tankW, tankH);
      ctx.strokeRect(tank.x - tankW * 0.5, tank.y - tankH * 0.5, tankW, tankH);

      const fillH = tankH * Math.max(0.15, Math.min(0.9, tank.fill));
      ctx.fillStyle = "rgba(65, 200, 255, 0.45)";
      ctx.fillRect(
        tank.x - tankW * 0.5 + 2,
        tank.y + tankH * 0.5 - fillH,
        tankW - 4,
        fillH - 2
      );
    });

    // Two moving platforms driven by the ballast cycle + player pressure
    const platforms = [
      { x: width * 0.3, y: height * 0.65 - effectiveWave * 36, w: 96, h: 12 },
      { x: width * 0.7, y: height * 0.65 + effectiveWave * 36, w: 96, h: 12 },
    ];

    for (const plat of platforms) {
      ctx.fillStyle = "#16385c";
      ctx.strokeStyle = "rgba(120, 225, 255, 0.65)";
      ctx.lineWidth = 1.5;
      ctx.fillRect(plat.x - plat.w * 0.5, plat.y, plat.w, plat.h);
      ctx.strokeRect(plat.x - plat.w * 0.5, plat.y, plat.w, plat.h);
    }
    ctx.restore();
  }

  // --- Main Loop ---
  loadLevel(1);
  let lastTime = performance.now();
  function frame(now) {
    const dt = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;
    const t = now / 1000;

    updatePlayer(dt);
    updateTemperatureGauge(t);

    drawBackground(t);
    drawPointerLight();
    drawCarillonStructures();
    drawBallastAndPlatforms(t);
    drawAcousticGate(t, dt);
    drawRocksAndFloor();
    drawPlants(t);
    drawBellLinks(t, dt);
    drawBells(t, dt);
    drawRipples(dt);
    drawCrushingGradients(t);
    drawSoundIndicators(dt);
    drawCelebration(dt);
    drawPlayer(t);
    drawParticles(dt);

    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
})();
