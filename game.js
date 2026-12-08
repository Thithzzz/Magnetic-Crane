(() => {
  "use strict";

  // ==================== CONSTANTS ====================
  const LOGICAL_WIDTH = 960;
  const LOGICAL_HEIGHT = 540;
  const WALL_THICKNESS = 20;

  const MAGNET_MODES = {
    ATTRACT: "ATTRACT",
    REPEL: "REPEL",
  };

  const GAME_STATES = {
    TITLE: "TITLE",
    OBJECTIVE: "OBJECTIVE",
    PLAYING: "PLAYING",
    PAUSED: "PAUSED",
    LEVEL_COMPLETE: "LEVEL_COMPLETE",
    WIN: "WIN",
    FAILED: "FAILED",
  };

  const PHYSICS = {
    SUBSTEPS: 4,
    MAX_DT: 0.05,
    CRANE_ACCEL: 1550,
    CRANE_DAMPING: 5.6,
    CRANE_MAX_SPEED: 300,
    CRANE_RADIUS: 25,
    MAGNET_RADIUS: 230,
    MAGNET_FORCE: 1150,
    MAGNET_DEADZONE: 18,
    CARGO_RADIUS: 22,
    CARGO_DAMPING: 1.8,
    CARGO_MAX_SPEED: 480,
    WALL_RESTITUTION: 0.45,
    CARGO_RESTITUTION: 0.65,
  };

  // ==================== LEVEL DEFINITIONS ====================
  const LEVELS = [
    {
      id: 1,
      sector: "SECTOR 01",
      name: "LOADING BAY",
      objective: "Deliver Cargo A to Bay A around barriers.",
      briefing:
        "Use WASD or Arrow keys to steer the overhead gantry crane. Pull Cargo A with ATTRACT, or press Space to switch to REPEL and push it into Target Bay A.",
      timeLimit: 65,
      craneStart: { x: 170, y: 270 },
      cargos: [
        {
          id: "A",
          label: "A",
          color: "#f59e0b",
          glow: "rgba(245, 158, 11, 0.45)",
          x: 150,
          y: 410,
        },
      ],
      targets: [
        {
          id: "A",
          label: "BAY A",
          color: "#f59e0b",
          x: 810,
          y: 135,
          radius: 42,
        },
      ],
      obstacles: [
        // Left-center barrier leaving a generous 140px passage at the top
        { x: 340, y: 160, w: 36, h: 360 },
        // Right-center barrier leaving a generous 160px passage at the bottom
        { x: 600, y: 20, w: 36, h: 340 },
      ],
      hazards: [],
    },
    {
      id: 2,
      sector: "SECTOR 02",
      name: "FOUNDRY CORE",
      objective: "Deliver A & B to matching bays. Avoid cutters!",
      briefing:
        "Two cargo pods must cross paths through the foundry core. Match Cargo A (Amber) to Bay A and Cargo B (Cyan) to Bay B while avoiding the patrolling plasma cutters.",
      timeLimit: 85,
      craneStart: { x: 480, y: 270 },
      cargos: [
        {
          id: "A",
          label: "A",
          color: "#f59e0b",
          glow: "rgba(245, 158, 11, 0.45)",
          x: 115,
          y: 420,
        },
        {
          id: "B",
          label: "B",
          color: "#22d3ee",
          glow: "rgba(34, 211, 238, 0.45)",
          x: 115,
          y: 120,
        },
      ],
      targets: [
        {
          id: "A",
          label: "BAY A",
          color: "#f59e0b",
          x: 840,
          y: 120,
          radius: 42,
        },
        {
          id: "B",
          label: "BAY B",
          color: "#22d3ee",
          x: 840,
          y: 420,
          radius: 42,
        },
      ],
      obstacles: [
        // Left divider between start pockets
        { x: 220, y: 215, w: 36, h: 110 },
        // Central foundry gate (200px wide central corridor)
        { x: 462, y: 20, w: 36, h: 150 },
        { x: 462, y: 370, w: 36, h: 150 },
        // Right divider between target bays
        { x: 704, y: 215, w: 36, h: 110 },
      ],
      hazards: [
        {
          x1: 355,
          y1: 75,
          x2: 355,
          y2: 465,
          speed: 130,
          initialT: 0.12,
          initialDir: 1,
          radius: 18,
        },
        {
          x1: 605,
          y1: 75,
          x2: 605,
          y2: 465,
          speed: 145,
          initialT: 0.88,
          initialDir: -1,
          radius: 18,
        },
      ],
    },
  ];

  // ==================== DOM REFERENCES ====================
  const canvas = document.getElementById("game-canvas");
  const ctx = canvas.getContext("2d");

  const dom = {
    hudLevel: document.getElementById("hud-level"),
    hudObjective: document.getElementById("hud-objective"),
    hudProgress: document.getElementById("hud-progress"),
    hudPips: document.getElementById("hud-pips"),
    hudTimer: document.getElementById("hud-timer"),
    hudModeBtn: document.getElementById("hud-mode-btn"),
    hudModeText: document.getElementById("hud-mode-text"),

    btnSound: document.getElementById("btn-sound"),
    btnTouchToggle: document.getElementById("btn-touch-toggle"),
    btnPause: document.getElementById("btn-pause"),
    btnRestart: document.getElementById("btn-restart"),

    overlayTitle: document.getElementById("overlay-title"),
    overlayObjective: document.getElementById("overlay-objective"),
    overlayPause: document.getElementById("overlay-pause"),
    overlayLevelComplete: document.getElementById("overlay-level-complete"),
    overlayWin: document.getElementById("overlay-win"),
    overlayFail: document.getElementById("overlay-fail"),

    objSector: document.getElementById("obj-sector"),
    objHeading: document.getElementById("obj-heading"),
    objDescription: document.getElementById("obj-description"),
    objMeta: document.getElementById("obj-meta"),

    lvlCompleteStats: document.getElementById("lvl-complete-stats"),
    winStats: document.getElementById("win-stats"),
    failReasonTag: document.getElementById("fail-reason-tag"),
    failReason: document.getElementById("fail-reason"),

    btnStartGame: document.getElementById("btn-start-game"),
    btnBeginLevel: document.getElementById("btn-begin-level"),
    btnResume: document.getElementById("btn-resume"),
    btnPauseRestart: document.getElementById("btn-pause-restart"),
    btnPauseTitle: document.getElementById("btn-pause-title"),
    btnNextLevel: document.getElementById("btn-next-level"),
    btnPlayAgain: document.getElementById("btn-play-again"),
    btnWinTitle: document.getElementById("btn-win-title"),
    btnFailRestart: document.getElementById("btn-fail-restart"),
    btnFailTitle: document.getElementById("btn-fail-title"),

    touchControls: document.getElementById("touch-controls"),
    touchMagnetBtn: document.getElementById("touch-magnet-btn"),
    touchMagnetLabel: document.getElementById("touch-magnet-label"),
    dpadButtons: Array.from(document.querySelectorAll(".dpad-btn")),
  };

  // ==================== AUDIO SYNTHESIZER ====================
  const sound = {
    enabled: true,
    ctx: null,
    lastClankAt: 0,
  };

  function ensureAudioContext() {
    if (!sound.enabled) return null;
    if (!sound.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        sound.ctx = new AudioCtx();
      }
    }
    if (sound.ctx && sound.ctx.state === "suspended") {
      sound.ctx.resume().catch(() => {});
    }
    return sound.ctx;
  }

  function playTone(freqStart, freqEnd, duration, type = "sine", gainVal = 0.08) {
    const audio = ensureAudioContext();
    if (!audio) return;

    const now = audio.currentTime;
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);

    gain.gain.setValueAtTime(gainVal, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(audio.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  function playModeSound(mode) {
    if (mode === MAGNET_MODES.ATTRACT) {
      playTone(320, 560, 0.11, "triangle", 0.07);
    } else {
      playTone(540, 260, 0.11, "sawtooth", 0.06);
    }
  }

  function playClankSound(impactSpeed) {
    const nowMs = performance.now();
    if (nowMs - sound.lastClankAt < 90) return;
    sound.lastClankAt = nowMs;
    const vol = Math.min(0.09, Math.max(0.02, impactSpeed / 3200));
    playTone(150, 68, 0.07, "square", vol);
  }

  function playDeliverSound() {
    playTone(523.25, 659.25, 0.12, "triangle", 0.09);
    setTimeout(() => playTone(659.25, 783.99, 0.16, "triangle", 0.09), 90);
  }

  function playLevelCompleteSound() {
    playTone(523.25, 523.25, 0.1, "triangle", 0.09);
    setTimeout(() => playTone(659.25, 659.25, 0.1, "triangle", 0.09), 100);
    setTimeout(() => playTone(783.99, 1046.5, 0.25, "triangle", 0.1), 200);
  }

  function playFailSound() {
    playTone(220, 55, 0.35, "sawtooth", 0.12);
  }

  // ==================== GAME STATE ====================
  const state = {
    mode: GAME_STATES.TITLE,
    levelIndex: 0,
    timeLeft: 65,
    totalElapsed: 0,
    animTime: 0,
    shakeTime: 0,
    shakeIntensity: 0,
    crane: {
      x: 170,
      y: 270,
      vx: 0,
      vy: 0,
      magnetMode: MAGNET_MODES.ATTRACT,
      activePullCount: 0,
    },
    cargos: [],
    targets: [],
    obstacles: [],
    hazards: [],
    particles: [],
    floatingTexts: [],
    wrongBayCooldown: 0,
    touchForceVisible: false,
  };

  // ==================== INPUT STATE ====================
  const input = {
    keys: new Set(),
    touchDirs: {
      up: false,
      down: false,
      left: false,
      right: false,
    },
  };

  function getMovementVector() {
    let dx = 0;
    let dy = 0;

    if (input.keys.has("ArrowLeft") || input.keys.has("KeyA") || input.touchDirs.left) {
      dx -= 1;
    }
    if (input.keys.has("ArrowRight") || input.keys.has("KeyD") || input.touchDirs.right) {
      dx += 1;
    }
    if (input.keys.has("ArrowUp") || input.keys.has("KeyW") || input.touchDirs.up) {
      dy -= 1;
    }
    if (input.keys.has("ArrowDown") || input.keys.has("KeyS") || input.touchDirs.down) {
      dy += 1;
    }

    if (dx !== 0 && dy !== 0) {
      const inv = 1 / Math.SQRT2;
      dx *= inv;
      dy *= inv;
    }
    return { dx, dy };
  }

  function toggleMagnetMode() {
    if (state.mode !== GAME_STATES.PLAYING) return;
    state.crane.magnetMode =
      state.crane.magnetMode === MAGNET_MODES.ATTRACT
        ? MAGNET_MODES.REPEL
        : MAGNET_MODES.ATTRACT;

    playModeSound(state.crane.magnetMode);
    spawnRingParticles(
      state.crane.x,
      state.crane.y,
      state.crane.magnetMode === MAGNET_MODES.ATTRACT ? "#22d3ee" : "#f59e0b",
      10
    );
    updateModeHUD();
  }

  function initInput() {
    window.addEventListener("keydown", (e) => {
      const movementCodes = [
        "ArrowUp",
        "ArrowDown",
        "ArrowLeft",
        "ArrowRight",
        "KeyW",
        "KeyA",
        "KeyS",
        "KeyD",
      ];

      if (movementCodes.includes(e.code)) {
        if (state.mode === GAME_STATES.PLAYING) {
          e.preventDefault();
        }
        input.keys.add(e.code);
        return;
      }

      if (e.code === "Space") {
        e.preventDefault();
        if (e.repeat) return;

        if (state.mode === GAME_STATES.PLAYING) {
          toggleMagnetMode();
        } else if (state.mode === GAME_STATES.TITLE) {
          startNewCampaign();
        } else if (state.mode === GAME_STATES.OBJECTIVE) {
          beginCurrentLevel();
        } else if (state.mode === GAME_STATES.LEVEL_COMPLETE) {
          advanceToNextLevel();
        } else if (state.mode === GAME_STATES.FAILED) {
          restartCurrentLevel(true);
        }
        return;
      }

      if (e.code === "Enter" && !e.repeat) {
        if (state.mode === GAME_STATES.TITLE) {
          startNewCampaign();
        } else if (state.mode === GAME_STATES.OBJECTIVE) {
          beginCurrentLevel();
        } else if (state.mode === GAME_STATES.LEVEL_COMPLETE) {
          advanceToNextLevel();
        }
        return;
      }

      if ((e.code === "KeyP" || e.code === "Escape") && !e.repeat) {
        if (state.mode === GAME_STATES.PLAYING) {
          setGameState(GAME_STATES.PAUSED);
        } else if (state.mode === GAME_STATES.PAUSED) {
          setGameState(GAME_STATES.PLAYING);
        }
        return;
      }

      if (e.code === "KeyR" && !e.repeat) {
        if (
          state.mode === GAME_STATES.PLAYING ||
          state.mode === GAME_STATES.PAUSED ||
          state.mode === GAME_STATES.FAILED
        ) {
          restartCurrentLevel(true);
        }
      }
    });

    window.addEventListener("keyup", (e) => {
      input.keys.delete(e.code);
    });

    window.addEventListener("blur", () => {
      input.keys.clear();
      clearTouchDirs();
    });

    // Touch D-Pad listeners (pointer events support both touch and mouse testing)
    dom.dpadButtons.forEach((btn) => {
      const dir = btn.dataset.dir;
      const press = (ev) => {
        ev.preventDefault();
        ensureAudioContext();
        input.touchDirs[dir] = true;
        btn.classList.add("pressed");
      };
      const release = (ev) => {
        ev.preventDefault();
        input.touchDirs[dir] = false;
        btn.classList.remove("pressed");
      };

      btn.addEventListener("pointerdown", press);
      btn.addEventListener("pointerup", release);
      btn.addEventListener("pointercancel", release);
      btn.addEventListener("pointerleave", release);
    });

    dom.touchMagnetBtn.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      ensureAudioContext();
      toggleMagnetMode();
    });

    dom.hudModeBtn.addEventListener("click", () => {
      ensureAudioContext();
      toggleMagnetMode();
    });

    // HUD Action buttons
    dom.btnSound.addEventListener("click", () => {
      sound.enabled = !sound.enabled;
      dom.btnSound.textContent = sound.enabled ? "SFX: ON" : "SFX: OFF";
      dom.btnSound.classList.toggle("active", !sound.enabled);
      if (sound.enabled) {
        ensureAudioContext();
        playTone(440, 620, 0.08, "triangle", 0.06);
      }
    });

    dom.btnTouchToggle.addEventListener("click", () => {
      state.touchForceVisible = !state.touchForceVisible;
      dom.touchControls.classList.toggle("touch-visible", state.touchForceVisible);
      dom.btnTouchToggle.classList.toggle("active", state.touchForceVisible);
    });

    dom.btnPause.addEventListener("click", () => {
      if (state.mode === GAME_STATES.PLAYING) {
        setGameState(GAME_STATES.PAUSED);
      } else if (state.mode === GAME_STATES.PAUSED) {
        setGameState(GAME_STATES.PLAYING);
      }
    });

    dom.btnRestart.addEventListener("click", () => {
      if (state.mode !== GAME_STATES.TITLE) {
        restartCurrentLevel(true);
      }
    });

    // Overlay Buttons
    dom.btnStartGame.addEventListener("click", startNewCampaign);
    dom.btnBeginLevel.addEventListener("click", beginCurrentLevel);
    dom.btnResume.addEventListener("click", () => setGameState(GAME_STATES.PLAYING));
    dom.btnPauseRestart.addEventListener("click", () => restartCurrentLevel(true));
    dom.btnPauseTitle.addEventListener("click", returnToTitle);
    dom.btnNextLevel.addEventListener("click", advanceToNextLevel);
    dom.btnPlayAgain.addEventListener("click", startNewCampaign);
    dom.btnWinTitle.addEventListener("click", returnToTitle);
    dom.btnFailRestart.addEventListener("click", () => restartCurrentLevel(true));
    dom.btnFailTitle.addEventListener("click", returnToTitle);
  }

  function clearTouchDirs() {
    input.touchDirs.up = false;
    input.touchDirs.down = false;
    input.touchDirs.left = false;
    input.touchDirs.right = false;
    dom.dpadButtons.forEach((b) => b.classList.remove("pressed"));
  }

  // ==================== LEVEL LOADING & GAME FLOW ====================
  function loadLevel(index) {
    const template = LEVELS[index];
    state.levelIndex = index;
    state.timeLeft = template.timeLimit;
    state.wrongBayCooldown = 0;
    state.shakeTime = 0;
    state.shakeIntensity = 0;

    state.crane = {
      x: template.craneStart.x,
      y: template.craneStart.y,
      vx: 0,
      vy: 0,
      magnetMode: MAGNET_MODES.ATTRACT,
      activePullCount: 0,
    };

    state.cargos = template.cargos.map((c) => ({
      id: c.id,
      label: c.label,
      color: c.color,
      glow: c.glow,
      x: c.x,
      y: c.y,
      vx: 0,
      vy: 0,
      radius: PHYSICS.CARGO_RADIUS,
      delivered: false,
      destroyed: false,
      deliverAnim: 0,
      inRange: false,
    }));

    state.targets = template.targets.map((t) => ({
      ...t,
      pulse: 0,
    }));

    state.obstacles = template.obstacles.map((o) => ({ ...o }));

    state.hazards = template.hazards.map((h) => {
      const x = h.x1 + (h.x2 - h.x1) * h.initialT;
      const y = h.y1 + (h.y2 - h.y1) * h.initialT;
      return {
        ...h,
        t: h.initialT,
        dir: h.initialDir,
        x,
        y,
        angle: 0,
      };
    });

    state.particles = [];
    state.floatingTexts = [];
    clearTouchDirs();
    updateAllHUD();
  }

  function startNewCampaign() {
    ensureAudioContext();
    state.totalElapsed = 0;
    loadLevel(0);
    showObjectiveOverlay();
  }

  function showObjectiveOverlay() {
    const level = LEVELS[state.levelIndex];
    dom.objSector.textContent = `${level.sector} // LEVEL ${level.id} OF ${LEVELS.length}`;
    dom.objHeading.textContent = level.name;
    dom.objDescription.textContent = level.briefing;

    const chips = [
      `CARGO: ${level.cargos.length}`,
      `TIME LIMIT: ${level.timeLimit}s`,
      level.hazards.length > 0 ? `HAZARDS: ${level.hazards.length} MOVING` : "HAZARDS: NONE (TUTORIAL)",
    ];
    dom.objMeta.innerHTML = chips.map((c) => `<span class="meta-chip">${c}</span>`).join("");
    setGameState(GAME_STATES.OBJECTIVE);
  }

  function beginCurrentLevel() {
    ensureAudioContext();
    setGameState(GAME_STATES.PLAYING);
  }

  function restartCurrentLevel(startImmediately) {
    ensureAudioContext();
    loadLevel(state.levelIndex);
    if (startImmediately) {
      setGameState(GAME_STATES.PLAYING);
    } else {
      showObjectiveOverlay();
    }
  }

  function advanceToNextLevel() {
    ensureAudioContext();
    if (state.levelIndex + 1 < LEVELS.length) {
      loadLevel(state.levelIndex + 1);
      showObjectiveOverlay();
    } else {
      setGameState(GAME_STATES.WIN);
    }
  }

  function returnToTitle() {
    loadLevel(0);
    setGameState(GAME_STATES.TITLE);
  }

  function triggerLevelFail(reasonTag, reasonText) {
    if (state.mode !== GAME_STATES.PLAYING) return;
    playFailSound();
    dom.failReasonTag.textContent = reasonTag;
    dom.failReason.textContent = reasonText;
    setGameState(GAME_STATES.FAILED);
  }

  function triggerLevelComplete() {
    playLevelCompleteSound();
    const level = LEVELS[state.levelIndex];
    const used = Math.max(0, level.timeLimit - state.timeLeft);
    state.totalElapsed += used;

    if (state.levelIndex + 1 < LEVELS.length) {
      dom.lvlCompleteStats.textContent = `${level.sector} cleared in ${used.toFixed(1)}s (${Math.ceil(state.timeLeft)}s remaining). Prepare for Sector 02.`;
      setGameState(GAME_STATES.LEVEL_COMPLETE);
    } else {
      dom.winStats.textContent = `All ${LEVELS.length} sectors cleared in ${state.totalElapsed.toFixed(1)}s total. Precision crane mastery!`;
      setGameState(GAME_STATES.WIN);
    }
  }

  function setGameState(nextState) {
    state.mode = nextState;

    dom.overlayTitle.classList.toggle("overlay-visible", nextState === GAME_STATES.TITLE);
    dom.overlayObjective.classList.toggle("overlay-visible", nextState === GAME_STATES.OBJECTIVE);
    dom.overlayPause.classList.toggle("overlay-visible", nextState === GAME_STATES.PAUSED);
    dom.overlayLevelComplete.classList.toggle("overlay-visible", nextState === GAME_STATES.LEVEL_COMPLETE);
    dom.overlayWin.classList.toggle("overlay-visible", nextState === GAME_STATES.WIN);
    dom.overlayFail.classList.toggle("overlay-visible", nextState === GAME_STATES.FAILED);

    dom.btnPause.textContent = nextState === GAME_STATES.PAUSED ? "RESUME" : "PAUSE";
    updateAllHUD();
  }

  // ==================== HUD UPDATES ====================
  function formatTime(seconds) {
    const clamped = Math.max(0, Math.ceil(seconds));
    const mins = Math.floor(clamped / 60);
    const secs = clamped % 60;
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }

  function updateModeHUD() {
    const isAttract = state.crane.magnetMode === MAGNET_MODES.ATTRACT;
    dom.hudModeText.textContent = isAttract ? "ATTRACT" : "REPEL";
    dom.hudModeBtn.classList.toggle("mode-attract", isAttract);
    dom.hudModeBtn.classList.toggle("mode-repel", !isAttract);

    dom.touchMagnetLabel.textContent = isAttract ? "ATTRACT" : "REPEL";
    dom.touchMagnetBtn.classList.toggle("mode-attract", isAttract);
    dom.touchMagnetBtn.classList.toggle("mode-repel", !isAttract);
  }

  function updateProgressHUD() {
    const total = state.cargos.length;
    const delivered = state.cargos.filter((c) => c.delivered).length;
    dom.hudProgress.textContent = `${delivered} / ${total}`;

    dom.hudPips.innerHTML = "";
    state.cargos.forEach((c) => {
      const pip = document.createElement("span");
      pip.className = `cargo-pip${c.delivered ? " delivered" : ""}`;
      if (!c.delivered) {
        pip.style.borderColor = c.color;
      }
      dom.hudPips.appendChild(pip);
    });
  }

  function updateTimerHUD() {
    dom.hudTimer.textContent = formatTime(state.timeLeft);
    dom.hudTimer.classList.toggle("timer-low", state.timeLeft <= 10 && state.mode === GAME_STATES.PLAYING);
  }

  function updateAllHUD() {
    const level = LEVELS[state.levelIndex];
    dom.hudLevel.textContent = `${level.id} / ${LEVELS.length}`;
    dom.hudObjective.textContent = level.objective;
    updateProgressHUD();
    updateTimerHUD();
    updateModeHUD();
  }

  // ==================== PARTICLES & FEEDBACK ====================
  function spawnParticles(x, y, color, count, speedMin = 40, speedMax = 180, life = 0.45) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = speedMin + Math.random() * (speedMax - speedMin);
      state.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: 2 + Math.random() * 3,
        color,
        life,
        maxLife: life,
      });
    }
  }

  function spawnRingParticles(x, y, color, count) {
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2;
      const speed = 90;
      state.particles.push({
        x: x + Math.cos(angle) * 16,
        y: y + Math.sin(angle) * 16,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: 2.5,
        color,
        life: 0.28,
        maxLife: 0.28,
      });
    }
  }

  function addFloatingText(x, y, text, color) {
    state.floatingTexts.push({
      x,
      y,
      text,
      color,
      life: 1.1,
      maxLife: 1.1,
    });
  }

  function addScreenShake(intensity, duration) {
    state.shakeIntensity = Math.max(state.shakeIntensity, intensity);
    state.shakeTime = Math.max(state.shakeTime, duration);
  }

  function updateVisualEffects(dt) {
    if (state.shakeTime > 0) {
      state.shakeTime = Math.max(0, state.shakeTime - dt);
      if (state.shakeTime === 0) state.shakeIntensity = 0;
    }

    if (state.wrongBayCooldown > 0) {
      state.wrongBayCooldown = Math.max(0, state.wrongBayCooldown - dt);
    }

    for (let i = state.particles.length - 1; i >= 0; i--) {
      const p = state.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= Math.exp(-3.5 * dt);
      p.vy *= Math.exp(-3.5 * dt);
      p.life -= dt;
      if (p.life <= 0) {
        state.particles.splice(i, 1);
      }
    }

    for (let i = state.floatingTexts.length - 1; i >= 0; i--) {
      const ft = state.floatingTexts[i];
      ft.y -= 28 * dt;
      ft.life -= dt;
      if (ft.life <= 0) {
        state.floatingTexts.splice(i, 1);
      }
    }
  }

  // ==================== PHYSICS & COLLISION ====================
  function updateCrane(dt) {
    const move = getMovementVector();
    const crane = state.crane;

    crane.vx += move.dx * PHYSICS.CRANE_ACCEL * dt;
    crane.vy += move.dy * PHYSICS.CRANE_ACCEL * dt;

    const damp = Math.exp(-PHYSICS.CRANE_DAMPING * dt);
    crane.vx *= damp;
    crane.vy *= damp;

    const speed = Math.hypot(crane.vx, crane.vy);
    if (speed > PHYSICS.CRANE_MAX_SPEED) {
      const scale = PHYSICS.CRANE_MAX_SPEED / speed;
      crane.vx *= scale;
      crane.vy *= scale;
    }

    crane.x += crane.vx * dt;
    crane.y += crane.vy * dt;

    const minX = WALL_THICKNESS + PHYSICS.CRANE_RADIUS;
    const maxX = LOGICAL_WIDTH - WALL_THICKNESS - PHYSICS.CRANE_RADIUS;
    const minY = WALL_THICKNESS + PHYSICS.CRANE_RADIUS;
    const maxY = LOGICAL_HEIGHT - WALL_THICKNESS - PHYSICS.CRANE_RADIUS;

    if (crane.x < minX) {
      crane.x = minX;
      crane.vx = 0;
    } else if (crane.x > maxX) {
      crane.x = maxX;
      crane.vx = 0;
    }

    if (crane.y < minY) {
      crane.y = minY;
      crane.vy = 0;
    } else if (crane.y > maxY) {
      crane.y = maxY;
      crane.vy = 0;
    }
  }

  function applyMagneticForces(dt) {
    const crane = state.crane;
    const isAttract = crane.magnetMode === MAGNET_MODES.ATTRACT;
    let activeCount = 0;

    for (const cargo of state.cargos) {
      if (cargo.delivered || cargo.destroyed) {
        cargo.inRange = false;
        continue;
      }

      const dx = crane.x - cargo.x;
      const dy = crane.y - cargo.y;
      const dist = Math.hypot(dx, dy);

      if (dist >= PHYSICS.MAGNET_RADIUS) {
        cargo.inRange = false;
        continue;
      }

      cargo.inRange = true;
      activeCount++;

      // Direction from cargo to crane
      let nx = 1;
      let ny = 0;
      if (dist > 0.001) {
        nx = dx / dist;
        ny = dy / dist;
      } else if (Math.hypot(crane.vx, crane.vy) > 1) {
        const cSpeed = Math.hypot(crane.vx, crane.vy);
        nx = crane.vx / cSpeed;
        ny = crane.vy / cSpeed;
      }

      const falloff = 1 - dist / PHYSICS.MAGNET_RADIUS;
      let forceMag = PHYSICS.MAGNET_FORCE * (0.35 + 0.65 * falloff);

      if (isAttract) {
        // Taper pull inside deadzone and gently match crane velocity so carried cargo feels responsive
        if (dist < PHYSICS.MAGNET_DEADZONE) {
          forceMag *= dist / PHYSICS.MAGNET_DEADZONE;
        }
        if (dist < 95) {
          const trackBlend = (1 - dist / 95) * 4.2 * dt;
          cargo.vx += (crane.vx - cargo.vx) * Math.min(1, trackBlend);
          cargo.vy += (crane.vy - cargo.vy) * Math.min(1, trackBlend);
        }
        cargo.vx += nx * forceMag * dt;
        cargo.vy += ny * forceMag * dt;
      } else {
        // Repulsion pushes outward strongly when close
        const repelBoost = 1 + 0.45 * falloff;
        cargo.vx -= nx * forceMag * repelBoost * dt;
        cargo.vy -= ny * forceMag * repelBoost * dt;
      }
    }

    crane.activePullCount = activeCount;
  }

  function resolveCircleRect(circle, rect, restitution) {
    // Closest point on AABB to circle center
    const closestX = Math.max(rect.x, Math.min(circle.x, rect.x + rect.w));
    const closestY = Math.max(rect.y, Math.min(circle.y, rect.y + rect.h));

    const dx = circle.x - closestX;
    const dy = circle.y - closestY;
    const distSq = dx * dx + dy * dy;
    const r = circle.radius;

    if (distSq >= r * r) return;

    let nx = 0;
    let ny = 0;
    let overlap = 0;

    if (distSq > 1e-6) {
      const dist = Math.sqrt(distSq);
      nx = dx / dist;
      ny = dy / dist;
      overlap = r - dist;
    } else {
      // Fallback when center is inside rect: push out through nearest edge so cargo can never get stuck
      const distLeft = circle.x - rect.x;
      const distRight = rect.x + rect.w - circle.x;
      const distTop = circle.y - rect.y;
      const distBottom = rect.y + rect.h - circle.y;
      const minEdge = Math.min(distLeft, distRight, distTop, distBottom);

      if (minEdge === distLeft) {
        nx = -1;
        ny = 0;
        overlap = r + distLeft;
      } else if (minEdge === distRight) {
        nx = 1;
        ny = 0;
        overlap = r + distRight;
      } else if (minEdge === distTop) {
        nx = 0;
        ny = -1;
        overlap = r + distTop;
      } else {
        nx = 0;
        ny = 1;
        overlap = r + distBottom;
      }
    }

    circle.x += nx * overlap;
    circle.y += ny * overlap;

    const vn = circle.vx * nx + circle.vy * ny;
    if (vn < 0) {
      const impact = -vn;
      circle.vx -= (1 + restitution) * vn * nx;
      circle.vy -= (1 + restitution) * vn * ny;

      if (impact > 65) {
        spawnParticles(
          circle.x - nx * r,
          circle.y - ny * r,
          "#fde68a",
          Math.min(8, Math.floor(impact / 40)),
          35,
          140,
          0.26
        );
        playClankSound(impact);
        if (impact > 180) {
          addScreenShake(2.5, 0.1);
        }
      }
    }
  }

  function resolveCircleBounds(circle) {
    const minX = WALL_THICKNESS + circle.radius;
    const maxX = LOGICAL_WIDTH - WALL_THICKNESS - circle.radius;
    const minY = WALL_THICKNESS + circle.radius;
    const maxY = LOGICAL_HEIGHT - WALL_THICKNESS - circle.radius;

    let hitSpeed = 0;
    let hitX = circle.x;
    let hitY = circle.y;

    if (circle.x < minX) {
      circle.x = minX;
      if (circle.vx < 0) {
        hitSpeed = Math.max(hitSpeed, -circle.vx);
        hitX = WALL_THICKNESS;
        circle.vx = -circle.vx * PHYSICS.WALL_RESTITUTION;
      }
    } else if (circle.x > maxX) {
      circle.x = maxX;
      if (circle.vx > 0) {
        hitSpeed = Math.max(hitSpeed, circle.vx);
        hitX = LOGICAL_WIDTH - WALL_THICKNESS;
        circle.vx = -circle.vx * PHYSICS.WALL_RESTITUTION;
      }
    }

    if (circle.y < minY) {
      circle.y = minY;
      if (circle.vy < 0) {
        hitSpeed = Math.max(hitSpeed, -circle.vy);
        hitY = WALL_THICKNESS;
        circle.vy = -circle.vy * PHYSICS.WALL_RESTITUTION;
      }
    } else if (circle.y > maxY) {
      circle.y = maxY;
      if (circle.vy > 0) {
        hitSpeed = Math.max(hitSpeed, circle.vy);
        hitY = LOGICAL_HEIGHT - WALL_THICKNESS;
        circle.vy = -circle.vy * PHYSICS.WALL_RESTITUTION;
      }
    }

    if (hitSpeed > 65) {
      spawnParticles(hitX, hitY, "#fde68a", 5, 30, 120, 0.24);
      playClankSound(hitSpeed);
    }
  }

  function resolveCargoPair(a, b) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const minDist = a.radius + b.radius;
    const distSq = dx * dx + dy * dy;

    if (distSq >= minDist * minDist) return;

    let nx = 1;
    let ny = 0;
    let dist = 0;

    if (distSq > 1e-6) {
      dist = Math.sqrt(distSq);
      nx = dx / dist;
      ny = dy / dist;
    }

    const overlap = minDist - dist;
    a.x -= nx * overlap * 0.5;
    a.y -= ny * overlap * 0.5;
    b.x += nx * overlap * 0.5;
    b.y += ny * overlap * 0.5;

    const rvx = b.vx - a.vx;
    const rvy = b.vy - a.vy;
    const velAlongNormal = rvx * nx + rvy * ny;

    if (velAlongNormal < 0) {
      const j = (-(1 + PHYSICS.CARGO_RESTITUTION) * velAlongNormal) / 2;
      a.vx -= j * nx;
      a.vy -= j * ny;
      b.vx += j * nx;
      b.vy += j * ny;

      if (-velAlongNormal > 65) {
        spawnParticles((a.x + b.x) * 0.5, (a.y + b.y) * 0.5, "#ffffff", 5, 40, 120, 0.22);
        playClankSound(-velAlongNormal);
      }
    }
  }

  function updateHazards(dt) {
    for (const h of state.hazards) {
      const length = Math.hypot(h.x2 - h.x1, h.y2 - h.y1);
      if (length > 0) {
        const dtParam = (h.speed / length) * dt;
        h.t += h.dir * dtParam;
        if (h.t >= 1) {
          h.t = 1;
          h.dir = -1;
        } else if (h.t <= 0) {
          h.t = 0;
          h.dir = 1;
        }
        h.x = h.x1 + (h.x2 - h.x1) * h.t;
        h.y = h.y1 + (h.y2 - h.y1) * h.t;
      }
      h.angle += 6.5 * dt;
    }
  }

  function checkHazards() {
    for (const cargo of state.cargos) {
      if (cargo.delivered || cargo.destroyed) continue;

      for (const h of state.hazards) {
        const dist = Math.hypot(cargo.x - h.x, cargo.y - h.y);
        // 3px forgiveness margin makes grazing edges feel fair
        if (dist < cargo.radius + h.radius - 3) {
          cargo.destroyed = true;
          spawnParticles(cargo.x, cargo.y, "#ef4444", 26, 70, 290, 0.7);
          spawnParticles(cargo.x, cargo.y, cargo.color, 18, 50, 220, 0.6);
          addScreenShake(9, 0.35);
          triggerLevelFail(
            "CARGO DESTROYED",
            `Cargo ${cargo.label} struck a moving plasma cutter in ${LEVELS[state.levelIndex].sector}!`
          );
          return;
        }
      }
    }
  }

  function checkDeliveries(dt) {
    for (const target of state.targets) {
      if (target.pulse > 0) {
        target.pulse = Math.max(0, target.pulse - dt * 1.8);
      }
    }

    for (const cargo of state.cargos) {
      if (cargo.destroyed) continue;

      if (cargo.delivered) {
        const matchTarget = state.targets.find((t) => t.id === cargo.id);
        if (matchTarget) {
          cargo.x += (matchTarget.x - cargo.x) * Math.min(1, 10 * dt);
          cargo.y += (matchTarget.y - cargo.y) * Math.min(1, 10 * dt);
        }
        cargo.deliverAnim = Math.min(1, cargo.deliverAnim + dt * 3);
        continue;
      }

      for (const target of state.targets) {
        const dist = Math.hypot(cargo.x - target.x, cargo.y - target.y);
        if (dist < target.radius - cargo.radius * 0.35) {
          if (target.id === cargo.id) {
            cargo.delivered = true;
            cargo.vx = 0;
            cargo.vy = 0;
            cargo.inRange = false;
            target.pulse = 1;

            playDeliverSound();
            spawnParticles(target.x, target.y, target.color, 22, 60, 220, 0.55);
            spawnRingParticles(target.x, target.y, "#22c55e", 14);
            addFloatingText(target.x, target.y - 24, `CARGO ${cargo.label} LOCKED!`, "#4ade80");
            updateProgressHUD();

            if (state.cargos.every((c) => c.delivered)) {
              triggerLevelComplete();
              return;
            }
          } else if (state.wrongBayCooldown <= 0) {
            state.wrongBayCooldown = 1.1;
            addFloatingText(target.x, target.y - 26, `WRONG BAY (NEED ${target.id})`, "#f87171");
          }
        }
      }
    }
  }

  function stepPhysics(dt) {
    const subDt = dt / PHYSICS.SUBSTEPS;

    for (let step = 0; step < PHYSICS.SUBSTEPS; step++) {
      updateCrane(subDt);
      applyMagneticForces(subDt);
      updateHazards(subDt);

      const damp = Math.exp(-PHYSICS.CARGO_DAMPING * subDt);
      for (const cargo of state.cargos) {
        if (cargo.delivered || cargo.destroyed) continue;

        cargo.vx *= damp;
        cargo.vy *= damp;

        const speed = Math.hypot(cargo.vx, cargo.vy);
        if (speed > PHYSICS.CARGO_MAX_SPEED) {
          const s = PHYSICS.CARGO_MAX_SPEED / speed;
          cargo.vx *= s;
          cargo.vy *= s;
        }

        cargo.x += cargo.vx * subDt;
        cargo.y += cargo.vy * subDt;

        resolveCircleBounds(cargo);
        for (const obs of state.obstacles) {
          resolveCircleRect(cargo, obs, PHYSICS.WALL_RESTITUTION);
        }
      }

      // Cargo-vs-cargo collisions
      for (let i = 0; i < state.cargos.length; i++) {
        const a = state.cargos[i];
        if (a.delivered || a.destroyed) continue;
        for (let j = i + 1; j < state.cargos.length; j++) {
          const b = state.cargos[j];
          if (b.delivered || b.destroyed) continue;
          resolveCargoPair(a, b);
        }
      }

      checkHazards();
      if (state.mode !== GAME_STATES.PLAYING) return;
    }

    checkDeliveries(dt);
  }

  // ==================== RENDERING ====================
  function resizeCanvasForHiDPI() {
    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const targetW = Math.round(LOGICAL_WIDTH * dpr);
    const targetH = Math.round(LOGICAL_HEIGHT * dpr);

    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function renderArena() {
    // Warehouse steel floor
    ctx.fillStyle = "#0e141c";
    ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

    // Subtle floor grid
    ctx.strokeStyle = "rgba(148, 163, 184, 0.06)";
    ctx.lineWidth = 1;
    const gridSize = 40;
    ctx.beginPath();
    for (let x = WALL_THICKNESS; x <= LOGICAL_WIDTH - WALL_THICKNESS; x += gridSize) {
      ctx.moveTo(x, WALL_THICKNESS);
      ctx.lineTo(x, LOGICAL_HEIGHT - WALL_THICKNESS);
    }
    for (let y = WALL_THICKNESS; y <= LOGICAL_HEIGHT - WALL_THICKNESS; y += gridSize) {
      ctx.moveTo(WALL_THICKNESS, y);
      ctx.lineTo(LOGICAL_WIDTH - WALL_THICKNESS, y);
    }
    ctx.stroke();

    // Outer perimeter steel walls
    ctx.fillStyle = "#1f2a38";
    ctx.fillRect(0, 0, LOGICAL_WIDTH, WALL_THICKNESS);
    ctx.fillRect(0, LOGICAL_HEIGHT - WALL_THICKNESS, LOGICAL_WIDTH, WALL_THICKNESS);
    ctx.fillRect(0, 0, WALL_THICKNESS, LOGICAL_HEIGHT);
    ctx.fillRect(LOGICAL_WIDTH - WALL_THICKNESS, 0, WALL_THICKNESS, LOGICAL_HEIGHT);

    ctx.strokeStyle = "#394a60";
    ctx.lineWidth = 2;
    ctx.strokeRect(
      WALL_THICKNESS,
      WALL_THICKNESS,
      LOGICAL_WIDTH - WALL_THICKNESS * 2,
      LOGICAL_HEIGHT - WALL_THICKNESS * 2
    );
  }

  function renderTargets() {
    for (const target of state.targets) {
      const matched = state.cargos.some((c) => c.id === target.id && c.delivered);

      ctx.save();
      ctx.translate(target.x, target.y);

      // Outer pulsing ring
      const pulseR = target.radius + Math.sin(state.animTime * 3.5) * 2.5 + target.pulse * 14;
      ctx.beginPath();
      ctx.arc(0, 0, pulseR, 0, Math.PI * 2);
      ctx.strokeStyle = matched ? "#22c55e" : target.color;
      ctx.globalAlpha = matched ? 0.85 : 0.45;
      ctx.lineWidth = 2.5;
      ctx.setLineDash([8, 6]);
      ctx.stroke();
      ctx.setLineDash([]);

      // Bay floor plate
      ctx.globalAlpha = 1;
      ctx.beginPath();
      ctx.arc(0, 0, target.radius - 4, 0, Math.PI * 2);
      ctx.fillStyle = matched ? "rgba(34, 197, 94, 0.22)" : "rgba(15, 23, 34, 0.88)";
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = matched ? "#4ade80" : target.color;
      ctx.stroke();

      // Label
      ctx.fillStyle = matched ? "#86efac" : target.color;
      ctx.font = '700 13px "Consolas", monospace';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(matched ? "LOCKED" : target.label, 0, matched ? -target.radius - 13 : 0);

      ctx.restore();
    }
  }

  function renderObstacles() {
    for (const obs of state.obstacles) {
      // Base steel block
      ctx.fillStyle = "#243040";
      ctx.fillRect(obs.x, obs.y, obs.w, obs.h);

      // Inner recessed plate
      ctx.fillStyle = "#19222e";
      ctx.fillRect(obs.x + 4, obs.y + 4, Math.max(0, obs.w - 8), Math.max(0, obs.h - 8));

      // Caution stripe trim on top & bottom caps
      ctx.fillStyle = "rgba(245, 158, 11, 0.72)";
      ctx.fillRect(obs.x, obs.y, obs.w, 4);
      ctx.fillRect(obs.x, obs.y + obs.h - 4, obs.w, 4);

      // Steel border
      ctx.strokeStyle = "#485c75";
      ctx.lineWidth = 2;
      ctx.strokeRect(obs.x, obs.y, obs.w, obs.h);
    }
  }

  function renderHazards() {
    for (const h of state.hazards) {
      // Rail track
      ctx.save();
      ctx.strokeStyle = "#312329";
      ctx.lineWidth = 8;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(h.x1, h.y1);
      ctx.lineTo(h.x2, h.y2);
      ctx.stroke();

      ctx.strokeStyle = "rgba(239, 68, 68, 0.35)";
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.moveTo(h.x1, h.y1);
      ctx.lineTo(h.x2, h.y2);
      ctx.stroke();
      ctx.setLineDash([]);

      // End anchors
      ctx.fillStyle = "#475569";
      for (const [ax, ay] of [
        [h.x1, h.y1],
        [h.x2, h.y2],
      ]) {
        ctx.beginPath();
        ctx.arc(ax, ay, 5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Spinning plasma cutter head
      ctx.save();
      ctx.translate(h.x, h.y);

      const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, h.radius + 14);
      glow.addColorStop(0, "rgba(239, 68, 68, 0.55)");
      glow.addColorStop(1, "rgba(239, 68, 68, 0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, h.radius + 14, 0, Math.PI * 2);
      ctx.fill();

      ctx.rotate(h.angle);
      ctx.fillStyle = "#ef4444";
      ctx.strokeStyle = "#fecaca";
      ctx.lineWidth = 1.5;

      const teeth = 8;
      ctx.beginPath();
      for (let i = 0; i < teeth * 2; i++) {
        const angle = (i / (teeth * 2)) * Math.PI * 2;
        const rad = i % 2 === 0 ? h.radius : h.radius * 0.68;
        const px = Math.cos(angle) * rad;
        const py = Math.sin(angle) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Core
      ctx.beginPath();
      ctx.arc(0, 0, 6, 0, Math.PI * 2);
      ctx.fillStyle = "#fee2e2";
      ctx.fill();
      ctx.restore();
    }
  }

  function renderMagneticField() {
    const crane = state.crane;
    const isAttract = crane.magnetMode === MAGNET_MODES.ATTRACT;
    const primary = isAttract ? "34, 211, 238" : "245, 158, 11";
    const hexColor = isAttract ? "#22d3ee" : "#f59e0b";

    ctx.save();

    // Subtle range boundary circle
    ctx.beginPath();
    ctx.arc(crane.x, crane.y, PHYSICS.MAGNET_RADIUS, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(${primary}, 0.18)`;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([8, 8]);
    ctx.stroke();
    ctx.setLineDash([]);

    // Animated concentric flux waves (inward for attract, outward for repel)
    const ringCount = 3;
    for (let i = 0; i < ringCount; i++) {
      const phase = (state.animTime * 0.85 + i / ringCount) % 1;
      const progress = isAttract ? 1 - phase : phase;
      const radius = 28 + progress * (PHYSICS.MAGNET_RADIUS - 32);
      const alpha = Math.sin(phase * Math.PI) * 0.24;

      ctx.beginPath();
      ctx.arc(crane.x, crane.y, radius, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(${primary}, ${alpha.toFixed(3)})`;
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // Active flux beams connecting crane to nearby cargo
    for (const cargo of state.cargos) {
      if (cargo.delivered || cargo.destroyed || !cargo.inRange) continue;

      const dx = cargo.x - crane.x;
      const dy = cargo.y - crane.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 1) continue;

      const nx = dx / dist;
      const ny = dy / dist;
      const px = -ny;
      const py = nx;

      // Animated energy ribbon
      ctx.beginPath();
      const segments = 14;
      for (let s = 0; s <= segments; s++) {
        const t = s / segments;
        const bx = crane.x + dx * t;
        const by = crane.y + dy * t;
        const waveDir = isAttract ? -1 : 1;
        const wave =
          Math.sin(t * 10 - waveDir * state.animTime * 14) *
          6 *
          Math.sin(t * Math.PI);
        const wx = bx + px * wave;
        const wy = by + py * wave;
        if (s === 0) ctx.moveTo(wx, wy);
        else ctx.lineTo(wx, wy);
      }
      ctx.strokeStyle = `rgba(${primary}, 0.72)`;
      ctx.lineWidth = 3;
      ctx.stroke();

      // Flowing directional chevrons/dots along the beam
      for (let d = 0; d < 3; d++) {
        const rawT = (state.animTime * 1.4 + d / 3) % 1;
        const t = isAttract ? 1 - rawT : rawT;
        const dotX = crane.x + dx * t;
        const dotY = crane.y + dy * t;
        ctx.beginPath();
        ctx.arc(dotX, dotY, 3.2, 0, Math.PI * 2);
        ctx.fillStyle = hexColor;
        ctx.fill();
      }
    }

    ctx.restore();
  }

  function renderCargo() {
    for (const cargo of state.cargos) {
      if (cargo.destroyed) continue;

      ctx.save();
      ctx.translate(cargo.x, cargo.y);

      // Soft drop shadow
      ctx.beginPath();
      ctx.arc(2, 4, cargo.radius, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(0, 0, 0, 0.42)";
      ctx.fill();

      // Active magnet highlight halo
      if (cargo.inRange && !cargo.delivered) {
        ctx.beginPath();
        ctx.arc(0, 0, cargo.radius + 5, 0, Math.PI * 2);
        ctx.strokeStyle =
          state.crane.magnetMode === MAGNET_MODES.ATTRACT ? "#22d3ee" : "#f59e0b";
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      // Octagonal reinforced cargo pod body
      const sides = 8;
      ctx.beginPath();
      for (let i = 0; i < sides; i++) {
        const a = (i / sides) * Math.PI * 2 + Math.PI / 8;
        const vx = Math.cos(a) * cargo.radius;
        const vy = Math.sin(a) * cargo.radius;
        if (i === 0) ctx.moveTo(vx, vy);
        else ctx.lineTo(vx, vy);
      }
      ctx.closePath();
      ctx.fillStyle = "#1f2a37";
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = cargo.delivered ? "#22c55e" : cargo.color;
      ctx.stroke();

      // Inner core badge
      ctx.beginPath();
      ctx.arc(0, 0, cargo.radius * 0.56, 0, Math.PI * 2);
      ctx.fillStyle = cargo.delivered ? "rgba(34, 197, 94, 0.25)" : cargo.glow;
      ctx.fill();

      // Cargo identifier
      ctx.fillStyle = "#f8fafc";
      ctx.font = '800 15px "Consolas", monospace';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(cargo.label, 0, 1);

      ctx.restore();
    }
  }

  function renderCrane() {
    const crane = state.crane;
    const isAttract = crane.magnetMode === MAGNET_MODES.ATTRACT;
    const accent = isAttract ? "#22d3ee" : "#f59e0b";

    // Overhead gantry bridge rails (renders above floor items to convey crane height)
    ctx.save();
    ctx.strokeStyle = "rgba(100, 116, 139, 0.28)";
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(WALL_THICKNESS, crane.y);
    ctx.lineTo(LOGICAL_WIDTH - WALL_THICKNESS, crane.y);
    ctx.stroke();

    ctx.strokeStyle = "rgba(148, 163, 184, 0.22)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(crane.x, WALL_THICKNESS);
    ctx.lineTo(crane.x, LOGICAL_HEIGHT - WALL_THICKNESS);
    ctx.stroke();

    // Trolley carriage & electromagnet head
    ctx.translate(crane.x, crane.y);

    // Shadow offset
    ctx.beginPath();
    ctx.arc(5, 8, PHYSICS.CRANE_RADIUS, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(0, 0, 0, 0.28)";
    ctx.fill();

    // Translucent magnetic core lens so cargo directly underneath remains clearly visible
    ctx.beginPath();
    ctx.arc(0, 0, PHYSICS.CRANE_RADIUS, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(38, 51, 68, 0.38)";
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = accent;
    ctx.stroke();

    // Outer steel ring & 4 gantry clamp brackets
    ctx.save();
    ctx.rotate(state.animTime * (isAttract ? 2.2 : -2.6));
    ctx.strokeStyle = "#cbd5e1";
    ctx.lineWidth = 3;
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 16, Math.sin(a) * 16);
      ctx.lineTo(Math.cos(a) * 26, Math.sin(a) * 26);
      ctx.stroke();
    }
    ctx.restore();

    // Compact center polarity badge
    ctx.beginPath();
    ctx.arc(0, 0, 7, 0, Math.PI * 2);
    ctx.fillStyle = accent;
    ctx.globalAlpha = 0.85;
    ctx.fill();
    ctx.globalAlpha = 1;

    ctx.fillStyle = "#0b0f14";
    ctx.font = '800 11px "Consolas", monospace';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(isAttract ? "+" : "-", 0, 0.5);

    ctx.restore();
  }

  function renderParticlesAndText() {
    for (const p of state.particles) {
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    for (const ft of state.floatingTexts) {
      const alpha = Math.min(1, (ft.life / ft.maxLife) * 1.4);
      ctx.globalAlpha = alpha;
      ctx.font = '700 13px "Consolas", monospace';
      ctx.textAlign = "center";
      ctx.fillStyle = "#0b0f14";
      ctx.fillText(ft.text, ft.x + 1, ft.y + 1);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
    }
    ctx.globalAlpha = 1;
  }

  function render() {
    resizeCanvasForHiDPI();
    ctx.save();

    if (state.shakeTime > 0 && state.shakeIntensity > 0) {
      const sx = (Math.random() * 2 - 1) * state.shakeIntensity;
      const sy = (Math.random() * 2 - 1) * state.shakeIntensity;
      ctx.translate(sx, sy);
    }

    renderArena();
    renderTargets();
    renderObstacles();
    renderHazards();
    renderMagneticField();
    renderCargo();
    renderCrane();
    renderParticlesAndText();

    ctx.restore();
  }

  // ==================== MAIN GAME LOOP ====================
  let lastTimestamp = 0;

  function gameLoop(timestamp) {
    if (!lastTimestamp) lastTimestamp = timestamp;
    const rawDt = (timestamp - lastTimestamp) / 1000;
    lastTimestamp = timestamp;
    const dt = Math.min(Math.max(rawDt, 0), PHYSICS.MAX_DT);

    state.animTime += dt;

    if (state.mode === GAME_STATES.PLAYING) {
      state.timeLeft -= dt;
      if (state.timeLeft <= 0) {
        state.timeLeft = 0;
        updateTimerHUD();
        triggerLevelFail("TIME EXPIRED", "Shift clock ran out before all cargo was delivered.");
      } else {
        updateTimerHUD();
        stepPhysics(dt);
      }
    }

    updateVisualEffects(dt);
    render();
    requestAnimationFrame(gameLoop);
  }

  // ==================== BOOTSTRAP ====================
  function init() {
    initInput();
    loadLevel(0);
    setGameState(GAME_STATES.TITLE);
    requestAnimationFrame(gameLoop);
  }

  init();
})();
