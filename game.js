"use strict";

/**
 * G1096 Marimba Theodolite
 * HTML5 Canvas & JavaScript Game Entry Point
 */

const canvas = document.getElementById("game-canvas");
const ctx = canvas.getContext("2d");

const GAME_CONFIG = {
  width: 1280,
  height: 720,
  backgroundColor: "#121926",
  assetPaths: {
    images: "assets/images/",
    sounds: "assets/sounds/",
    sprites: "assets/sprites/",
  },
};

const gameState = {
  screen: "MENU", // "MENU" | "LEVEL_SELECT" | "PLAYING"
  running: false,
  paused: false,
  gameOver: false,
  score: 0,
  elapsedTime: 0,
  fps: 0,
};

const uiButtons = [];

const fxSystem = {
  sparks: [],
  waves: [],
  screenFade: 0,
};

function spawnSparks(x, y, color, count = 6) {
  for (let i = 0; i < count; i++) {
    if (fxSystem.sparks.length >= 40) fxSystem.sparks.shift();
    const angle = Math.random() * Math.PI * 2;
    const speed = 50 + Math.random() * 110;
    fxSystem.sparks.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 0.35 + Math.random() * 0.25,
      maxLife: 0.6,
      color,
    });
  }
}

function spawnAcousticWave(x, y, maxRadius, color) {
  if (fxSystem.waves.length >= 12) fxSystem.waves.shift();
  fxSystem.waves.push({ x, y, radius: 10, maxRadius, color, alpha: 0.7 });
}

const levelState = {
  currentLevel: 1,
  stage: 1,
  levelComplete: false,
};

const STORAGE_KEY = "g1096_marimba_theodolite_progress";

const progressSystem = {
  unlockedLevel: 1,
  completedLevels: [],
};

function loadProgress() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const data = JSON.parse(raw);
      if (typeof data.unlockedLevel === "number") {
        progressSystem.unlockedLevel = Math.max(1, Math.min(4, data.unlockedLevel));
      }
      if (Array.isArray(data.completedLevels)) {
        progressSystem.completedLevels = data.completedLevels;
      }
    }
  } catch {
    // Ignore storage errors in restricted environments
  }
}

function saveProgress() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(progressSystem));
  } catch {
    // Ignore storage errors
  }
}

function markLevelCompleted(levelNum) {
  if (!progressSystem.completedLevels.includes(levelNum)) {
    progressSystem.completedLevels.push(levelNum);
  }
  progressSystem.unlockedLevel = Math.max(progressSystem.unlockedLevel, Math.min(4, levelNum + 1));
  saveProgress();
}

const input = {
  keys: Object.create(null),
  mouse: {
    x: 640,
    y: 405,
    isDown: false,
  },
};

const player = {
  x: 640,
  y: 415,
  vx: 0,
  vy: 0,
  radius: 14,
  speed: 260,
  facing: 1,
  walkCycle: 0,
  isMoving: false,
  energy: 100,
  maxEnergy: 100,
  mallet: {
    aimAngle: 0,
    isSwinging: false,
    swingTimer: 0,
    swingDuration: 0.22,
    cooldown: 0,
  },
  strikeEffect: {
    active: false,
    x: 0,
    y: 0,
    timer: 0,
    duration: 0.3,
  },
};

const theodoliteSystem = {
  selectedIndex: 0,
  tolerance: 0.04,
  isConnected: false,
  nodes: [
    {
      id: "A",
      x: 525,
      y: 420,
      angle: -0.25,
      targetAngle: 0,
      minAngle: -Math.PI / 2,
      maxAngle: Math.PI / 2,
      pitchHz: 440,
      noteName: "A4",
      aligned: false,
    },
    {
      id: "B",
      x: 755,
      y: 420,
      angle: Math.PI + 0.25,
      targetAngle: Math.PI,
      minAngle: Math.PI / 2,
      maxAngle: (3 * Math.PI) / 2,
      pitchHz: 440,
      noteName: "A4",
      aligned: false,
    },
  ],
};

const laserViaduct = {
  bridgeActive: false,
  obstacleBlocked: false,
  interferenceActive: false,
  obstacle: {
    x: 640,
    y: 382,
    radius: 16,
    active: true,
  },
};

const dampeners = [
  {
    x: 640,
    y: 400,
    baseX: 640,
    baseY: 400,
    rangeX: 115,
    rangeY: 0,
    speed: 1.35,
    phaseOffset: 0.7,
    cyclePeriod: 4.2,
    activeStart: 2.4,
    warningLead: 0.7,
    fieldRadius: 65,
    isWarning: false,
    isActive: false,
  },
  {
    x: 640,
    y: 530,
    baseX: 640,
    baseY: 530,
    rangeX: 80,
    rangeY: 32,
    speed: 1.85,
    phaseOffset: 2.1,
    cyclePeriod: 3.6,
    activeStart: 2.0,
    warningLead: 0.65,
    fieldRadius: 60,
    isWarning: false,
    isActive: false,
  },
];

const audioSystem = {
  ctx: null,
  masterGain: null,
  muted: false,
  volume: 0.6,
  musicTimer: 0,
  musicStep: 0,
  wasBridgeActive: false,
};

function ensureAudioContext() {
  if (!audioSystem.ctx) {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    audioSystem.ctx = new AudioCtx();
    audioSystem.masterGain = audioSystem.ctx.createGain();
    audioSystem.masterGain.gain.value = audioSystem.muted ? 0 : audioSystem.volume;
    audioSystem.masterGain.connect(audioSystem.ctx.destination);
  }
  if (audioSystem.ctx.state === "suspended") {
    audioSystem.ctx.resume();
  }
}

function playTone(freq, duration, type = "sine", gainVal = 0.2, slideTo = null) {
  if (!audioSystem.ctx || !audioSystem.masterGain || audioSystem.muted) return;
  const now = audioSystem.ctx.currentTime;
  const osc = audioSystem.ctx.createOscillator();
  const gain = audioSystem.ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (slideTo) {
    osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
  }
  gain.gain.setValueAtTime(gainVal, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
  osc.connect(gain);
  gain.connect(audioSystem.masterGain);
  osc.start(now);
  osc.stop(now + duration);
}

function playMalletSound(pitchHz, interfered) {
  playTone(pitchHz, 0.28, interfered ? "sawtooth" : "triangle", interfered ? 0.14 : 0.22, pitchHz * 0.98);
}

function playLaserActivateSound() {
  playTone(440, 0.45, "sine", 0.18, 880);
  playTone(660, 0.45, "triangle", 0.12, 1320);
}

function playDampenerWarningSound() {
  playTone(150, 0.18, "sawtooth", 0.08, 110);
}

function playSentryAlertSound() {
  playTone(580, 0.14, "square", 0.12, 860);
}

function updateAudio(dt) {
  if (!audioSystem.ctx || audioSystem.muted) return;

  // Ambient percussion amphitheater marimba ostinato
  audioSystem.musicTimer += dt;
  if (audioSystem.musicTimer >= 0.45) {
    audioSystem.musicTimer = 0;
    const scale = [220, 261.63, 293.66, 329.63, 392.0, 440, 392.0, 329.63];
    const note = scale[audioSystem.musicStep % scale.length];
    playTone(note, 0.35, "sine", 0.045);
    audioSystem.musicStep += 1;
  }

  // Trigger laser activation sound on state transition
  if (laserViaduct.bridgeActive && !audioSystem.wasBridgeActive) {
    playLaserActivateSound();
  }
  audioSystem.wasBridgeActive = laserViaduct.bridgeActive;
}

const sentries = [
  {
    x: 640,
    y: 560,
    patrolPoints: [
      { x: 560, y: 560 },
      { x: 720, y: 560 },
    ],
    targetIdx: 1,
    speed: 75,
    chaseSpeed: 145,
    walkCycle: 0,
    facing: 1,
    hearingRadius: 175,
    alertLevel: 0,
    state: "PATROL",
  },
  {
    x: 520,
    y: 460,
    patrolPoints: [
      { x: 500, y: 460 },
      { x: 780, y: 460 },
    ],
    targetIdx: 1,
    speed: 85,
    chaseSpeed: 150,
    walkCycle: 0,
    facing: 1,
    hearingRadius: 165,
    alertLevel: 0,
    state: "PATROL",
  },
];

const ambientParticles = Array.from({ length: 45 }, (_, i) => ({
  x: (i * 97) % GAME_CONFIG.width,
  y: (i * 53) % GAME_CONFIG.height,
  radius: 1 + (i % 3) * 0.8,
  speedY: 10 + (i % 5) * 4,
  drift: (i % 2 === 0 ? 1 : -1) * (4 + (i % 3) * 2),
  alpha: 0.2 + (i % 4) * 0.15,
  color: i % 3 === 0 ? "#38bdf8" : "#fbbf24",
}));

const stars = Array.from({ length: 60 }, (_, i) => ({
  x: (i * 137.5) % GAME_CONFIG.width,
  y: (i * 41.3) % (GAME_CONFIG.height * 0.45),
  size: 1 + (i % 2) * 0.8,
  phase: i * 0.7,
}));

let lastTime = 0;
let animationFrameId = null;

const NOTE_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];

function getNoteName(hz) {
  const midi = Math.round(69 + 12 * Math.log2(hz / 440));
  const note = NOTE_NAMES[((midi % 12) + 12) % 12];
  const octave = Math.floor(midi / 12) - 1;
  return `${note}${octave}`;
}

function clampNodeAngle(node) {
  node.angle = Math.max(node.minAngle, Math.min(node.maxAngle, node.angle));
  // Map angle offset from targetAngle [-pi/2, pi/2] to pitch [220 Hz, 660 Hz] (440 Hz at target)
  const offset = node.angle - node.targetAngle;
  node.pitchHz = Math.round(440 + (offset / (Math.PI / 2)) * 220);
  node.noteName = getNoteName(node.pitchHz);
}

function triggerMalletSwing() {
  const energyCost = player.isInterfered ? 18 : 10;
  if (player.mallet.isSwinging || player.mallet.cooldown > 0 || player.energy < energyCost) {
    return;
  }
  player.mallet.isSwinging = true;
  player.mallet.swingTimer = 0;
  player.energy = Math.max(0, player.energy - energyCost);

  const reach = 42;
  const strikeX = player.x + Math.cos(player.mallet.aimAngle) * reach;
  const strikeY = player.y - 18 + Math.sin(player.mallet.aimAngle) * reach;

  player.strikeEffect.active = true;
  player.strikeEffect.timer = 0;
  player.strikeEffect.x = strikeX;
  player.strikeEffect.y = strikeY;

  // Mallet-based pitch & angle adjustment (dampened when interfered)
  const adjustFactor = player.isInterfered ? 0.12 : 0.35;
  theodoliteSystem.nodes.forEach((node, idx) => {
    const dist = Math.hypot(strikeX - node.x, strikeY - (node.y - 20));
    if (dist <= 85) {
      theodoliteSystem.selectedIndex = idx;
      const aimToCursor = Math.atan2(input.mouse.y - (node.y - 38), input.mouse.x - node.x);
      let diff = normalizeAngle(aimToCursor - node.angle);
      node.angle += Math.max(-0.18, Math.min(0.18, diff * adjustFactor));
      clampNodeAngle(node);
    }
  });

  // Clear chasm obstacle when struck with mallet
  if (laserViaduct.obstacle.active) {
    const obsDist = Math.hypot(strikeX - laserViaduct.obstacle.x, strikeY - laserViaduct.obstacle.y);
    if (obsDist <= 75) {
      laserViaduct.obstacle.active = false;
    }
  }

  // Emit sound wave that sentries can detect (louder if interfered)
  emitSoundWave(strikeX, strikeY, player.isInterfered ? 55 : 28);
  spawnAcousticWave(strikeX, strikeY, player.isInterfered ? 120 : 80, player.isInterfered ? "#f43f5e" : "#38bdf8");
  spawnSparks(strikeX, strikeY, "#fbbf24", 6);
  const selectedNode = theodoliteSystem.nodes[theodoliteSystem.selectedIndex];
  playMalletSound(selectedNode.pitchHz, player.isInterfered);
}

function resolveCircleCircle(entity, cx, cy, cr) {
  const dx = entity.x - cx;
  const dy = entity.y - cy;
  const dist = Math.hypot(dx, dy);
  const minDist = entity.radius + cr;

  if (dist < minDist && dist > 0.0001) {
    const overlap = minDist - dist;
    entity.x += (dx / dist) * overlap;
    entity.y += (dy / dist) * overlap;
  } else if (dist <= 0.0001) {
    entity.y += minDist;
  }
}

function resolveCircleRect(entity, rx, ry, rw, rh) {
  const closestX = Math.max(rx, Math.min(entity.x, rx + rw));
  const closestY = Math.max(ry, Math.min(entity.y, ry + rh));
  const dx = entity.x - closestX;
  const dy = entity.y - closestY;
  const distSq = dx * dx + dy * dy;

  if (distSq < entity.radius * entity.radius) {
    const dist = Math.sqrt(distSq);
    if (dist > 0.0001) {
      const overlap = entity.radius - dist;
      entity.x += (dx / dist) * overlap;
      entity.y += (dy / dist) * overlap;
    } else {
      entity.y = ry - entity.radius;
    }
  }
}

function resolveCollisions() {
  // 1. Keep player on walkable stone platforms, active viaducts, or central walkway
  player.y = Math.max(390, Math.min(675, player.y));

  if (laserViaduct.bridgeActive && player.y >= 445 && player.y <= 495) {
    // Full span across left platform, viaduct bridges, central dais, and right platform
    player.x = Math.max(70 + player.radius, Math.min(1210 - player.radius, player.x));
    // Clamp y to bridge deck if over the chasms
    if (player.x < 500 || player.x > 780) {
      player.y = Math.max(455 + player.radius * 0.5, Math.min(490, player.y));
    }
  } else {
    const t = (player.y - 390) / (720 - 390);
    const minX = 540 - t * 90 + player.radius;
    const maxX = 740 + t * 90 - player.radius;
    player.x = Math.max(minX, Math.min(maxX, player.x));
  }

  // 2. Solid Theodolite Tripod Colliders
  for (const node of theodoliteSystem.nodes) {
    resolveCircleCircle(player, node.x, node.y, 18);
  }

  // 3. Solid Crystal Obstacle Collider
  if (laserViaduct.obstacle.active) {
    resolveCircleCircle(
      player,
      laserViaduct.obstacle.x,
      laserViaduct.obstacle.y,
      laserViaduct.obstacle.radius
    );
  }

  // 4. Solid Marimba Instrument AABB Colliders on left & right platforms
  resolveCircleRect(player, 145, 395, 160, 48);
  resolveCircleRect(player, 975, 395, 160, 48);
}

function updatePlayer(dt) {
  let moveX = 0;
  let moveY = 0;

  if (input.keys["KeyW"] || input.keys["ArrowUp"]) moveY -= 1;
  if (input.keys["KeyS"] || input.keys["ArrowDown"]) moveY += 1;
  if (input.keys["KeyA"] || input.keys["ArrowLeft"]) moveX -= 1;
  if (input.keys["KeyD"] || input.keys["ArrowRight"]) moveX += 1;

  if (moveX !== 0 && moveY !== 0) {
    const inv = 1 / Math.SQRT2;
    moveX *= inv;
    moveY *= inv;
  }

  player.vx = moveX * player.speed;
  player.vy = moveY * player.speed;
  player.x += player.vx * dt;
  player.y += player.vy * dt;

  resolveCollisions();

  // Level completion: cross active laser bridge onto side platforms (or dais for Level 4 Stage 3)
  if (!levelState.levelComplete && laserViaduct.bridgeActive) {
    if (levelState.currentLevel === 4) {
      if (levelState.stage === 1 && player.x <= 360) {
        levelState.stage = 2;
        gameState.score += 750;
        laserViaduct.obstacle.active = true;
        theodoliteSystem.nodes[0].targetAngle = 0.3;
        theodoliteSystem.nodes[1].targetAngle = Math.PI - 0.3;
        playLaserActivateSound();
      } else if (levelState.stage === 2 && player.x >= 920) {
        levelState.stage = 3;
        gameState.score += 750;
        laserViaduct.obstacle.active = true;
        theodoliteSystem.nodes[0].targetAngle = 0;
        theodoliteSystem.nodes[1].targetAngle = Math.PI;
        playLaserActivateSound();
      } else if (levelState.stage === 3 && Math.hypot(player.x - 640, player.y - 415) <= 45) {
        levelState.levelComplete = true;
        gameState.score += 2500;
        markLevelCompleted(4);
        playLaserActivateSound();
      }
    } else if (levelState.currentLevel === 3) {
      if (levelState.stage === 1 && player.x <= 360) {
        levelState.stage = 2;
        gameState.score += 500;
        laserViaduct.obstacle.active = true;
        theodoliteSystem.nodes[0].targetAngle = 0.22;
        theodoliteSystem.nodes[1].targetAngle = Math.PI - 0.22;
        playLaserActivateSound();
      } else if (levelState.stage === 2 && player.x >= 920) {
        levelState.levelComplete = true;
        gameState.score += 1500;
        markLevelCompleted(3);
        playLaserActivateSound();
      }
    } else if (player.x <= 360 || player.x >= 920) {
      levelState.levelComplete = true;
      gameState.score += levelState.currentLevel === 1 ? 500 : 1000;
      markLevelCompleted(levelState.currentLevel);
      playLaserActivateSound();
    }
  }

  player.isMoving = moveX !== 0 || moveY !== 0;
  if (player.isMoving) {
    player.walkCycle += dt * 12;
  } else {
    player.walkCycle = 0;
  }

  // Aim mallet toward mouse cursor
  const dx = input.mouse.x - player.x;
  const dy = input.mouse.y - (player.y - 20);
  player.mallet.aimAngle = Math.atan2(dy, dx);
  player.facing = dx >= 0 ? 1 : -1;

  // Mallet swing & cooldown
  if (input.keys["Space"] || input.mouse.isDown) {
    triggerMalletSwing();
  }

  if (player.mallet.isSwinging) {
    player.mallet.swingTimer += dt;
    if (player.mallet.swingTimer >= player.mallet.swingDuration) {
      player.mallet.isSwinging = false;
      player.mallet.cooldown = 0.12;
    }
  } else if (player.mallet.cooldown > 0) {
    player.mallet.cooldown = Math.max(0, player.mallet.cooldown - dt);
  }

  if (player.strikeEffect.active) {
    player.strikeEffect.timer += dt;
    if (player.strikeEffect.timer >= player.strikeEffect.duration) {
      player.strikeEffect.active = false;
    }
  }

  // Regenerate resonance energy
  player.energy = Math.min(player.maxEnergy, player.energy + 18 * dt);
}

function normalizeAngle(angle) {
  let a = angle % (Math.PI * 2);
  if (a > Math.PI) a -= Math.PI * 2;
  if (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function emitSoundWave(x, y, loudness) {
  for (const s of sentries) {
    const dist = Math.hypot(s.x - x, s.y - y);
    if (dist <= s.hearingRadius) {
      const falloff = 1 - dist / s.hearingRadius;
      s.alertLevel = Math.min(100, s.alertLevel + loudness * (0.5 + 0.5 * falloff));
    }
  }
}

function updateSentries(dt) {
  for (const s of sentries) {
    // Acoustic disturbance from active dampeners nearby
    for (const d of dampeners) {
      if (d.isActive && Math.hypot(s.x - d.x, s.y - d.y) <= s.hearingRadius * 0.75) {
        s.alertLevel = Math.min(100, s.alertLevel + 18 * dt);
      }
    }

    // Decay alert level slowly when quiet
    s.alertLevel = Math.max(0, s.alertLevel - 10 * dt);

    const prevState = s.state;
    if (s.alertLevel >= 85) {
      s.state = "ALERT";
    } else if (s.alertLevel >= 40) {
      s.state = "SUSPICIOUS";
    } else {
      s.state = "PATROL";
    }
    if (s.state === "ALERT" && prevState !== "ALERT") {
      playSentryAlertSound();
    }

    // Movement: chase player if ALERT, otherwise patrol waypoints
    let targetX;
    let targetY;
    let moveSpeed;

    if (s.state === "ALERT") {
      targetX = player.x;
      targetY = player.y;
      moveSpeed = s.chaseSpeed;
    } else {
      const wp = s.patrolPoints[s.targetIdx];
      targetX = wp.x;
      targetY = wp.y;
      moveSpeed = s.speed;
      if (Math.hypot(targetX - s.x, targetY - s.y) < 8) {
        s.targetIdx = (s.targetIdx + 1) % s.patrolPoints.length;
      }
    }

    const dx = targetX - s.x;
    const dy = targetY - s.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 1) {
      s.x += (dx / dist) * moveSpeed * dt;
      s.y += (dy / dist) * moveSpeed * dt;
      s.facing = dx >= 0 ? 1 : -1;
      s.walkCycle += dt * (s.state === "ALERT" ? 14 : 8);
    }

    // Game over if alerted sentry catches player
    if (s.state === "ALERT" && Math.hypot(player.x - s.x, player.y - s.y) < player.radius + 16) {
      gameState.gameOver = true;
      gameState.running = false;
    }
  }
}

function updateDampeners() {
  let playerHit = false;
  let laserHit = false;

  for (const d of dampeners) {
    const t = gameState.elapsedTime;
    d.x = d.baseX + Math.sin(t * d.speed + d.phaseOffset) * d.rangeX;
    d.y = d.baseY + Math.cos(t * d.speed * 1.2 + d.phaseOffset) * d.rangeY;

    const cyclePos = (t + d.phaseOffset) % d.cyclePeriod;
    const prevWarning = d.isWarning;
    d.isActive = cyclePos >= d.activeStart;
    d.isWarning = !d.isActive && cyclePos >= d.activeStart - d.warningLead;
    if (d.isWarning && !prevWarning) {
      playDampenerWarningSound();
    }

    if (d.isActive) {
      if (Math.hypot(player.x - d.x, player.y - d.y) <= d.fieldRadius + player.radius) {
        playerHit = true;
      }
      if (Math.abs(d.y - 382) <= d.fieldRadius && d.x >= 525 - d.fieldRadius && d.x <= 755 + d.fieldRadius) {
        laserHit = true;
      }
    }
  }

  player.isInterfered = playerHit;
  laserViaduct.interferenceActive = laserHit;
}

function updateTheodolites(dt) {
  const node = theodoliteSystem.nodes[theodoliteSystem.selectedIndex];
  const isFine = input.keys["ShiftLeft"] || input.keys["ShiftRight"];
  const rotateSpeed = isFine ? 0.15 : 0.9;

  if (input.keys["KeyQ"]) {
    node.angle -= rotateSpeed * dt;
  }
  if (input.keys["KeyE"]) {
    node.angle += rotateSpeed * dt;
  }

  for (const n of theodoliteSystem.nodes) {
    clampNodeAngle(n);
    const diff = Math.abs(normalizeAngle(n.angle - n.targetAngle));
    n.aligned = diff <= theodoliteSystem.tolerance;
  }

  theodoliteSystem.isConnected = theodoliteSystem.nodes.every((n) => n.aligned);
  laserViaduct.obstacleBlocked = theodoliteSystem.isConnected && laserViaduct.obstacle.active;
  laserViaduct.bridgeActive =
    theodoliteSystem.isConnected && !laserViaduct.obstacle.active && !laserViaduct.interferenceActive;
}

function updateFX(dt) {
  if (fxSystem.screenFade > 0) {
    fxSystem.screenFade = Math.max(0, fxSystem.screenFade - dt * 2.5);
  }

  for (let i = fxSystem.sparks.length - 1; i >= 0; i--) {
    const s = fxSystem.sparks[i];
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.life -= dt;
    if (s.life <= 0) {
      fxSystem.sparks.splice(i, 1);
    }
  }

  for (let i = fxSystem.waves.length - 1; i >= 0; i--) {
    const w = fxSystem.waves[i];
    w.radius += 160 * dt;
    w.alpha = Math.max(0, 0.7 * (1 - w.radius / w.maxRadius));
    if (w.radius >= w.maxRadius) {
      fxSystem.waves.splice(i, 1);
    }
  }

  if (laserViaduct.obstacleBlocked && Math.random() < 0.25) {
    spawnSparks(laserViaduct.obstacle.x, laserViaduct.obstacle.y, "#f59e0b", 1);
  }
}

function drawFX() {
  for (const w of fxSystem.waves) {
    ctx.save();
    ctx.globalAlpha = w.alpha;
    ctx.strokeStyle = w.color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(w.x, w.y, w.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  for (const s of fxSystem.sparks) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, s.life / s.maxLife);
    ctx.fillStyle = s.color;
    ctx.fillRect(s.x - 1.5, s.y - 1.5, 3, 3);
    ctx.restore();
  }
}

function update(dt) {
  if (gameState.screen !== "PLAYING" || !gameState.running || gameState.paused || levelState.levelComplete) {
    gameState.elapsedTime += dt;
    return;
  }

  gameState.elapsedTime += dt;
  if (dt > 0) {
    gameState.fps = Math.round(1 / dt);
  }

  updateDampeners();
  updateSentries(dt);
  updatePlayer(dt);
  updateTheodolites(dt);
  updateAudio(dt);
  updateFX(dt);

  for (const p of ambientParticles) {
    p.y -= p.speedY * dt;
    p.x += Math.sin(gameState.elapsedTime + p.y * 0.02) * p.drift * dt;
    if (p.y < -10) {
      p.y = GAME_CONFIG.height + 10;
    }
    if (p.x < 0) p.x = GAME_CONFIG.width;
    if (p.x > GAME_CONFIG.width) p.x = 0;
  }
}

function drawSkyAndLighting() {
  const skyGrad = ctx.createLinearGradient(0, 0, 0, GAME_CONFIG.height);
  skyGrad.addColorStop(0, "#070b14");
  skyGrad.addColorStop(0.55, "#111c33");
  skyGrad.addColorStop(1, "#090d16");
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, GAME_CONFIG.width, GAME_CONFIG.height);

  // Twinkling stars
  for (const s of stars) {
    const twinkle = 0.35 + 0.55 * Math.sin(gameState.elapsedTime * 1.5 + s.phase);
    ctx.fillStyle = `rgba(226, 232, 240, ${twinkle.toFixed(2)})`;
    ctx.fillRect(s.x, s.y, s.size, s.size);
  }

  // Distant amphitheater tiers / cliffs
  ctx.fillStyle = "#0e1729";
  ctx.beginPath();
  ctx.moveTo(0, 360);
  ctx.quadraticCurveTo(320, 270, 640, 290);
  ctx.quadraticCurveTo(960, 270, 1280, 360);
  ctx.lineTo(1280, 720);
  ctx.lineTo(0, 720);
  ctx.closePath();
  ctx.fill();

  // Curved stone amphitheater seating tiers
  for (let i = 0; i < 4; i++) {
    const yOffset = 315 + i * 26;
    ctx.strokeStyle = `rgba(56, 189, 248, ${0.08 + i * 0.03})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(640, yOffset + 90, 520 - i * 45, 95 - i * 10, 0, Math.PI, 0);
    ctx.stroke();
  }

  // Volumetric atmospheric spotlights
  const beams = [
    { x: 260, targetX: 340, color: "rgba(56, 189, 248, 0.07)" },
    { x: 640, targetX: 640, color: "rgba(251, 191, 36, 0.08)" },
    { x: 1020, targetX: 940, color: "rgba(56, 189, 248, 0.07)" },
  ];
  for (const b of beams) {
    const beamGrad = ctx.createLinearGradient(b.x, 0, b.targetX, 560);
    beamGrad.addColorStop(0, b.color);
    beamGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = beamGrad;
    ctx.beginPath();
    ctx.moveTo(b.x - 30, 0);
    ctx.lineTo(b.x + 30, 0);
    ctx.lineTo(b.targetX + 150, 560);
    ctx.lineTo(b.targetX - 150, 560);
    ctx.closePath();
    ctx.fill();
  }
}

function drawChasmsAndPlatforms() {
  // Deep chasms on left and right
  const chasmGrad = ctx.createLinearGradient(0, 420, 0, GAME_CONFIG.height);
  chasmGrad.addColorStop(0, "#05070d");
  chasmGrad.addColorStop(1, "#020307");
  ctx.fillStyle = chasmGrad;
  ctx.fillRect(0, 420, GAME_CONFIG.width, 300);

  // Subtle chasm mist glow
  const mistGrad = ctx.createRadialGradient(640, 680, 60, 640, 680, 560);
  mistGrad.addColorStop(0, "rgba(56, 189, 248, 0.12)");
  mistGrad.addColorStop(1, "rgba(5, 7, 13, 0)");
  ctx.fillStyle = mistGrad;
  ctx.fillRect(0, 480, GAME_CONFIG.width, 240);

  // Left & Right Stone Platforms
  const platforms = [
    { x: 70, y: 455, w: 310, h: 42 },
    { x: 900, y: 455, w: 310, h: 42 },
  ];
  for (const p of platforms) {
    // Platform shadow/cliff base
    ctx.fillStyle = "#161e2e";
    ctx.fillRect(p.x + 18, p.y + p.h, p.w - 36, 220);

    // Stone top slab
    ctx.fillStyle = "#2b3648";
    ctx.fillRect(p.x, p.y, p.w, p.h);

    // Top highlight & brass trim
    ctx.fillStyle = "#475569";
    ctx.fillRect(p.x, p.y, p.w, 6);
    ctx.fillStyle = "#d97706";
    ctx.fillRect(p.x, p.y + 6, p.w, 3);
  }

  // Central Walkway
  ctx.fillStyle = "#1e293b";
  ctx.beginPath();
  ctx.moveTo(540, 390);
  ctx.lineTo(740, 390);
  ctx.lineTo(830, 720);
  ctx.lineTo(450, 720);
  ctx.closePath();
  ctx.fill();

  // Walkway stone tile lines & brass border
  ctx.strokeStyle = "rgba(148, 163, 184, 0.2)";
  ctx.lineWidth = 2;
  for (let y = 430; y < 720; y += 45) {
    const t = (y - 390) / (720 - 390);
    const leftX = 540 - t * 90;
    const rightX = 740 + t * 90;
    ctx.beginPath();
    ctx.moveTo(leftX, y);
    ctx.lineTo(rightX, y);
    ctx.stroke();
  }

  ctx.strokeStyle = "#d97706";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(540, 390);
  ctx.lineTo(450, 720);
  ctx.moveTo(740, 390);
  ctx.lineTo(830, 720);
  ctx.stroke();

  // Central Dais
  ctx.fillStyle = "#334155";
  ctx.beginPath();
  ctx.ellipse(640, 415, 130, 34, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#fbbf24";
  ctx.lineWidth = 2;
  ctx.stroke();
}

function drawMarimba(x, y, flip = false) {
  ctx.save();
  ctx.translate(x, y);
  if (flip) ctx.scale(-1, 1);

  // Frame legs
  ctx.strokeStyle = "#78350f";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-75, 0);
  ctx.lineTo(-85, 55);
  ctx.moveTo(75, 0);
  ctx.lineTo(85, 55);
  ctx.moveTo(-78, 30);
  ctx.lineTo(78, 30);
  ctx.stroke();

  // Resonator tubes
  for (let i = 0; i < 10; i++) {
    const bx = -68 + i * 15;
    const tubeH = 34 - i * 2.2;
    ctx.fillStyle = "#b45309";
    ctx.fillRect(bx, 6, 8, tubeH);
  }

  // Rosewood marimba bars
  for (let i = 0; i < 10; i++) {
    const bx = -70 + i * 15;
    ctx.fillStyle = i % 2 === 0 ? "#92400e" : "#b45309";
    ctx.fillRect(bx, -6, 12, 12);
    ctx.fillStyle = "#fbbf24";
    ctx.fillRect(bx + 2, -4, 8, 2);
  }

  ctx.restore();
}

function drawTheodoliteNode(node, isSelected) {
  const { x, y, angle, aligned, id } = node;
  ctx.save();
  ctx.translate(x, y);

  // Selection ring on ground
  if (isSelected) {
    ctx.strokeStyle = "#38bdf8";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 12, 24, 9, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Tripod legs
  ctx.strokeStyle = "#94a3b8";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, -28);
  ctx.lineTo(-18, 12);
  ctx.moveTo(0, -28);
  ctx.lineTo(18, 12);
  ctx.moveTo(0, -28);
  ctx.lineTo(0, 14);
  ctx.stroke();

  // Brass base & degree ring
  ctx.fillStyle = aligned ? "#10b981" : "#d97706";
  ctx.fillRect(-10, -32, 20, 6);

  // Node label & pitch feedback
  ctx.fillStyle = isSelected ? "#38bdf8" : "#cbd5e1";
  ctx.font = "bold 11px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(`NODE ${id}`, 0, 28);

  ctx.fillStyle = aligned ? "#10b981" : "#fbbf24";
  ctx.font = "bold 11px system-ui, sans-serif";
  ctx.fillText(`${node.pitchHz} Hz (${node.noteName})`, 0, -62);

  // Transit optical scope
  ctx.save();
  ctx.translate(0, -38);
  ctx.rotate(angle);
  ctx.fillStyle = "#f59e0b";
  ctx.fillRect(-14, -5, 28, 10);
  ctx.fillStyle = aligned ? "#10b981" : "#38bdf8";
  ctx.fillRect(12, -4, 4, 8);

  // Visual sightline & sight marker reticle
  ctx.strokeStyle = aligned ? "rgba(16, 185, 129, 0.55)" : "rgba(56, 189, 248, 0.35)";
  ctx.lineWidth = 1.5;
  ctx.setLineDash([6, 6]);
  ctx.beginPath();
  ctx.moveTo(16, 0);
  ctx.lineTo(200, 0);
  ctx.stroke();
  ctx.setLineDash([]);

  // Sight marker reticle at end of sightline
  ctx.strokeStyle = aligned ? "#10b981" : "#fbbf24";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(200, 0, 6, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  ctx.restore();
}

function drawLaserBeam(x1, y1, x2, y2, color) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 6;
  ctx.shadowColor = color;
  ctx.shadowBlur = 18;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();

  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 2;
  ctx.shadowBlur = 0;
  ctx.setLineDash([14, 10]);
  ctx.lineDashOffset = -gameState.elapsedTime * 90;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
}

function drawViaductBridge(x1, x2, y) {
  const pulse = 0.25 + 0.1 * Math.sin(gameState.elapsedTime * 4);
  ctx.save();
  ctx.fillStyle = `rgba(16, 185, 129, ${pulse.toFixed(2)})`;
  ctx.fillRect(x1, y, x2 - x1, 34);

  ctx.strokeStyle = "#10b981";
  ctx.lineWidth = 2.5;
  ctx.shadowColor = "#10b981";
  ctx.shadowBlur = 10;
  ctx.beginPath();
  ctx.moveTo(x1, y);
  ctx.lineTo(x2, y);
  ctx.moveTo(x1, y + 34);
  ctx.lineTo(x2, y + 34);
  ctx.stroke();
  ctx.restore();
}

function drawTheodoliteSystem() {
  const [nodeA, nodeB] = theodoliteSystem.nodes;
  const obs = laserViaduct.obstacle;

  // Draw active hard-light chasm bridges first (underneath player & nodes)
  if (laserViaduct.bridgeActive) {
    drawViaductBridge(380, 520, 455);
    drawViaductBridge(760, 900, 455);
  }

  // Draw laser beams when nodes are aligned
  if (theodoliteSystem.isConnected) {
    const beamY = nodeA.y - 38;
    if (laserViaduct.obstacleBlocked) {
      drawLaserBeam(nodeA.x, beamY, obs.x - obs.radius, beamY, "#f59e0b");
      drawLaserBeam(nodeB.x, beamY, obs.x + obs.radius, beamY, "#f59e0b");
    } else {
      drawLaserBeam(nodeA.x, beamY, nodeB.x, beamY, "#10b981");
      drawLaserBeam(nodeA.x, beamY, 380, 455, "#38bdf8");
      drawLaserBeam(nodeB.x, beamY, 900, 455, "#38bdf8");
    }
  }

  // Draw obstacle crystal if active
  if (obs.active) {
    ctx.save();
    ctx.translate(obs.x, obs.y);
    ctx.fillStyle = laserViaduct.obstacleBlocked ? "#f59e0b" : "#64748b";
    ctx.strokeStyle = "#e2e8f0";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -obs.radius);
    ctx.lineTo(obs.radius, 0);
    ctx.lineTo(0, obs.radius);
    ctx.lineTo(-obs.radius, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    if (laserViaduct.obstacleBlocked) {
      ctx.fillStyle = "#fbbf24";
      ctx.font = "bold 10px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("STRIKE TO CLEAR", 0, -obs.radius - 8);
    }
    ctx.restore();
  }

  theodoliteSystem.nodes.forEach((node, idx) => {
    drawTheodoliteNode(node, idx === theodoliteSystem.selectedIndex);
  });
}

function drawParticles() {
  for (const p of ambientParticles) {
    ctx.globalAlpha = p.alpha;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawPlayer() {
  const bob = player.isMoving ? Math.abs(Math.sin(player.walkCycle)) * 4 : 0;
  const stride = player.isMoving ? Math.sin(player.walkCycle) * 7 : 0;

  ctx.save();
  ctx.translate(player.x, player.y);

  // Ground shadow
  ctx.fillStyle = "rgba(0, 0, 0, 0.45)";
  ctx.beginPath();
  ctx.ellipse(0, 4, 18, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  // Legs
  ctx.strokeStyle = "#94a3b8";
  ctx.lineWidth = 5;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-6, -12 - bob * 0.3);
  ctx.lineTo(-6 + stride, 2);
  ctx.moveTo(6, -12 - bob * 0.3);
  ctx.lineTo(6 - stride, 2);
  ctx.stroke();

  // Tunic / Body
  ctx.fillStyle = "#1e3a8a";
  ctx.beginPath();
  ctx.roundRect(-12, -34 - bob, 24, 24, 6);
  ctx.fill();
  ctx.strokeStyle = "#fbbf24";
  ctx.lineWidth = 2;
  ctx.stroke();

  // Head
  ctx.fillStyle = "#f1f5f9";
  ctx.beginPath();
  ctx.arc(0, -44 - bob, 10, 0, Math.PI * 2);
  ctx.fill();

  // Theodolite Visor / Goggles
  ctx.fillStyle = "#38bdf8";
  ctx.fillRect(player.facing === 1 ? 1 : -9, -47 - bob, 8, 5);

  // Mallet Arm & Marimba Mallet
  let swingOffset = 0;
  if (player.mallet.isSwinging) {
    const progress = player.mallet.swingTimer / player.mallet.swingDuration;
    swingOffset = Math.sin(progress * Math.PI) * 1.15;
  }

  ctx.save();
  ctx.translate(0, -24 - bob);
  ctx.rotate(player.mallet.aimAngle + swingOffset * player.facing);

  // Wooden shaft
  ctx.strokeStyle = "#b45309";
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(4, 0);
  ctx.lineTo(36, 0);
  ctx.stroke();

  // Mallet head (wrapped yarn + brass core)
  ctx.fillStyle = "#fbbf24";
  ctx.beginPath();
  ctx.arc(38, 0, 6.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#38bdf8";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.restore();
  ctx.restore();

  // Mallet strike resonance ring
  if (player.strikeEffect.active) {
    const p = player.strikeEffect.timer / player.strikeEffect.duration;
    const radius = 8 + p * 26;
    ctx.save();
    ctx.globalAlpha = 1 - p;
    ctx.strokeStyle = "#38bdf8";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(player.strikeEffect.x, player.strikeEffect.y, radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

function drawPlayerStatus() {
  const panelX = 20;
  const panelY = GAME_CONFIG.height - 96;
  const panelW = 290;
  const panelH = 76;

  ctx.fillStyle = "rgba(15, 23, 42, 0.78)";
  ctx.beginPath();
  ctx.roundRect(panelX, panelY, panelW, panelH, 8);
  ctx.fill();
  ctx.strokeStyle = "rgba(56, 189, 248, 0.35)";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Position & Mallet State
  ctx.fillStyle = "#e2e8f0";
  ctx.font = "bold 13px system-ui, sans-serif";
  ctx.textAlign = "left";
  const malletStatus = player.mallet.isSwinging ? "SWINGING" : "READY";
  ctx.fillText(
    `Pos: (${Math.round(player.x)}, ${Math.round(player.y)})  |  Mallet: ${malletStatus}`,
    panelX + 12,
    panelY + 22
  );

  // Resonance Energy Bar
  const barX = panelX + 12;
  const barY = panelY + 34;
  const barW = panelW - 24;
  const barH = 10;
  ctx.fillStyle = "#1e293b";
  ctx.fillRect(barX, barY, barW, barH);
  ctx.fillStyle = player.energy > 25 ? "#38bdf8" : "#f59e0b";
  ctx.fillRect(barX, barY, barW * (player.energy / player.maxEnergy), barH);

  // Controls hint
  ctx.fillStyle = "#94a3b8";
  ctx.font = "11px system-ui, sans-serif";
  ctx.fillText("WASD/Arrows: Move  |  Mouse/Space: Mallet", panelX + 12, panelY + 62);
}

function drawAlignmentHUD() {
  const panelW = 310;
  const panelH = 88;
  const panelX = GAME_CONFIG.width - panelW - 20;
  const panelY = GAME_CONFIG.height - panelH - 20;

  ctx.fillStyle = "rgba(15, 23, 42, 0.78)";
  ctx.beginPath();
  ctx.roundRect(panelX, panelY, panelW, panelH, 8);
  ctx.fill();
  ctx.strokeStyle = theodoliteSystem.isConnected
    ? "rgba(16, 185, 129, 0.65)"
    : "rgba(245, 158, 11, 0.45)";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.textAlign = "left";
  ctx.font = "bold 13px system-ui, sans-serif";
  ctx.fillStyle = laserViaduct.bridgeActive
    ? "#10b981"
    : laserViaduct.obstacleBlocked
      ? "#f59e0b"
      : "#94a3b8";
  const bridgeText = laserViaduct.interferenceActive
    ? "BRIDGE: INTERFERENCE"
    : laserViaduct.bridgeActive
      ? "BRIDGE: ACTIVE"
      : laserViaduct.obstacleBlocked
        ? "BRIDGE: BLOCKED"
        : "BRIDGE: INACTIVE";
  ctx.fillText(`Theodolite  |  ${bridgeText}`, panelX + 12, panelY + 22);

  ctx.font = "12px system-ui, sans-serif";
  theodoliteSystem.nodes.forEach((n, idx) => {
    const deg = Math.round((normalizeAngle(n.angle) * 180) / Math.PI);
    const marker = idx === theodoliteSystem.selectedIndex ? "▸" : " ";
    ctx.fillStyle = n.aligned ? "#10b981" : "#e2e8f0";
    ctx.fillText(
      `${marker} Node ${n.id}: ${deg}°  [${n.aligned ? "ALIGNED" : "OFFSET"}]`,
      panelX + 12 + idx * 148,
      panelY + 46
    );
  });

  ctx.fillStyle = "#94a3b8";
  ctx.font = "11px system-ui, sans-serif";
  ctx.fillText("1/2/Tab: Node | Q/E/Wheel: Pitch | Mallet: Strike", panelX + 12, panelY + 72);
}

function drawDampeners() {
  for (const d of dampeners) {
    ctx.save();
    ctx.translate(d.x, d.y);

    // Interference field
    if (d.isActive) {
      const pulse = 0.25 + 0.12 * Math.sin(gameState.elapsedTime * 10);
      ctx.fillStyle = `rgba(244, 63, 94, ${pulse.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(0, 0, d.fieldRadius, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = "#f43f5e";
      ctx.lineWidth = 2;
      ctx.stroke();
    } else if (d.isWarning) {
      const flash = Math.sin(gameState.elapsedTime * 18) > 0;
      ctx.strokeStyle = flash ? "#f59e0b" : "#f43f5e";
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.arc(0, 0, d.fieldRadius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = "#fbbf24";
      ctx.font = "bold 10px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("! DAMPENING !", 0, -20);
    } else {
      ctx.strokeStyle = "rgba(148, 163, 184, 0.25)";
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 6]);
      ctx.beginPath();
      ctx.arc(0, 0, d.fieldRadius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Dampener core orb
    ctx.fillStyle = d.isActive ? "#f43f5e" : d.isWarning ? "#f59e0b" : "#475569";
    ctx.beginPath();
    ctx.arc(0, 0, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#f8fafc";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.restore();
  }
}

function drawSentries() {
  for (const s of sentries) {
    const bob = Math.abs(Math.sin(s.walkCycle)) * 3;
    const stride = Math.sin(s.walkCycle) * 6;

    ctx.save();
    ctx.translate(s.x, s.y);

    // Hearing radius ring
    ctx.strokeStyle =
      s.state === "ALERT"
        ? "rgba(244, 63, 94, 0.35)"
        : s.state === "SUSPICIOUS"
          ? "rgba(245, 158, 11, 0.25)"
          : "rgba(148, 163, 184, 0.12)";
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 6]);
    ctx.beginPath();
    ctx.arc(0, 0, s.hearingRadius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Ground shadow
    ctx.fillStyle = "rgba(0, 0, 0, 0.45)";
    ctx.beginPath();
    ctx.ellipse(0, 4, 15, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    // Walking legs
    ctx.strokeStyle = "#64748b";
    ctx.lineWidth = 4.5;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-5, -10 - bob * 0.3);
    ctx.lineTo(-5 + stride, 2);
    ctx.moveTo(5, -10 - bob * 0.3);
    ctx.lineTo(5 - stride, 2);
    ctx.stroke();

    // Sentry armor body
    ctx.fillStyle = s.state === "ALERT" ? "#9f1239" : s.state === "SUSPICIOUS" ? "#92400e" : "#334155";
    ctx.beginPath();
    ctx.roundRect(-11, -32 - bob, 22, 22, 5);
    ctx.fill();
    ctx.strokeStyle = s.state === "ALERT" ? "#f43f5e" : "#94a3b8";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Head & acoustic sensor visor
    ctx.fillStyle = "#cbd5e1";
    ctx.beginPath();
    ctx.arc(0, -40 - bob, 8.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = s.state === "ALERT" ? "#f43f5e" : s.state === "SUSPICIOUS" ? "#fbbf24" : "#38bdf8";
    ctx.fillRect(s.facing === 1 ? 1 : -8, -43 - bob, 7, 4);

    // Alert / Warning indicator above head
    if (s.state !== "PATROL") {
      ctx.fillStyle = s.state === "ALERT" ? "#f43f5e" : "#fbbf24";
      ctx.font = "bold 16px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(s.state === "ALERT" ? "!" : "?", 0, -56 - bob);
    }

    ctx.restore();
  }
}

function drawLevelInstructions() {
  ctx.fillStyle = "rgba(15, 23, 42, 0.72)";
  ctx.fillRect(0, 54, GAME_CONFIG.width, 30);
  ctx.fillStyle = "#cbd5e1";
  ctx.font = "12px system-ui, sans-serif";
  ctx.textAlign = "center";
  const text =
    levelState.currentLevel === 1
      ? "LEVEL 1: 1) Strike crystal to clear  |  2) Align Node A & B (1/2/Tab, Q/E/Wheel, or Mallet)  |  3) Cross the laser bridge"
      : levelState.currentLevel === 2
        ? "LEVEL 2 (HARD): Tight ±1.4° pitch alignment  |  Time swings around dampeners & sentries  |  Clear crystal & cross bridge"
        : levelState.currentLevel === 3
          ? levelState.stage === 1
            ? "LEVEL 3 (STAGE 1/2): Align ±1.1° & clear crystal  |  Cross to LEFT Marimba platform to unlock Stage 2"
            : "LEVEL 3 (STAGE 2/2): Crystal respawned & targets shifted!  |  Re-align, clear crystal & cross to RIGHT platform"
          : levelState.stage === 1
            ? "LEVEL 4 FINALE (STAGE 1/3): Align ±0.9° & clear crystal  |  Cross to LEFT platform"
            : levelState.stage === 2
              ? "LEVEL 4 FINALE (STAGE 2/3): Re-align & clear crystal  |  Cross to RIGHT platform"
              : "LEVEL 4 FINALE (STAGE 3/3): Final horizontal lock (0° / 180°)  |  Return to CENTRAL DAIS to win!";
  ctx.fillText(text, GAME_CONFIG.width / 2, 73);
}

function drawLevelComplete() {
  if (!levelState.levelComplete) return;

  ctx.fillStyle = "rgba(7, 11, 20, 0.85)";
  ctx.fillRect(0, 0, GAME_CONFIG.width, GAME_CONFIG.height);

  // Animated harmonic victory rings (extra dramatic for Level 4)
  const t = performance.now() * 0.002;
  const ringCount = levelState.currentLevel === 4 ? 4 : 2;
  for (let i = 0; i < ringCount; i++) {
    const r = ((t * 140 + i * 90) % 360) + 20;
    const alpha = Math.max(0, 1 - r / 380);
    ctx.strokeStyle =
      i % 2 === 0
        ? `rgba(56, 189, 248, ${alpha.toFixed(2)})`
        : `rgba(251, 191, 36, ${alpha.toFixed(2)})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(GAME_CONFIG.width / 2, GAME_CONFIG.height / 2 - 20, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.textAlign = "center";
  ctx.fillStyle = levelState.currentLevel === 4 ? "#fbbf24" : "#10b981";
  ctx.font = "bold 44px system-ui, sans-serif";
  const title =
    levelState.currentLevel === 4 ? "GRAND FINALE VICTORY!" : `LEVEL ${levelState.currentLevel} COMPLETE!`;
  ctx.fillText(title, GAME_CONFIG.width / 2, GAME_CONFIG.height / 2 - 60);

  ctx.fillStyle = "#38bdf8";
  ctx.font = "bold 20px system-ui, sans-serif";
  ctx.fillText(
    `Laser Viaduct Stabilized  |  Score: ${gameState.score}`,
    GAME_CONFIG.width / 2,
    GAME_CONFIG.height / 2 - 18
  );

  if (levelState.currentLevel < 4) {
    drawButton("BTN_NEXT_LEVEL", GAME_CONFIG.width / 2 - 210, GAME_CONFIG.height / 2 + 25, 195, 46, `NEXT: LEVEL ${levelState.currentLevel + 1} (N)`, "#10b981");
    drawButton("BTN_RESTART", GAME_CONFIG.width / 2 + 15, GAME_CONFIG.height / 2 + 25, 195, 46, "REPLAY (R)", "#38bdf8");
  } else {
    drawButton("BTN_RESTART", GAME_CONFIG.width / 2 - 100, GAME_CONFIG.height / 2 + 25, 200, 46, "REPLAY LEVEL 4 (R)", "#fbbf24");
  }
  drawButton("BTN_MENU", GAME_CONFIG.width / 2 - 90, GAME_CONFIG.height / 2 + 86, 180, 40, "MAIN MENU", "#94a3b8");
}

function drawGameOver() {
  if (!gameState.gameOver) return;

  const pulse = 0.78 + 0.08 * Math.sin(performance.now() * 0.008);
  ctx.fillStyle = `rgba(15, 5, 10, ${pulse.toFixed(2)})`;
  ctx.fillRect(0, 0, GAME_CONFIG.width, GAME_CONFIG.height);

  ctx.textAlign = "center";
  ctx.fillStyle = "#f43f5e";
  ctx.font = "bold 44px system-ui, sans-serif";
  ctx.fillText("DETECTED BY ACOUSTIC SENTRY", GAME_CONFIG.width / 2, GAME_CONFIG.height / 2 - 50);

  ctx.fillStyle = "#cbd5e1";
  ctx.font = "18px system-ui, sans-serif";
  ctx.fillText(`Level ${levelState.currentLevel} Failed — Watch your acoustic noise!`, GAME_CONFIG.width / 2, GAME_CONFIG.height / 2 - 10);

  drawButton("BTN_RESTART", GAME_CONFIG.width / 2 - 200, GAME_CONFIG.height / 2 + 28, 185, 46, "INSTANT RESTART (R)", "#f43f5e");
  drawButton("BTN_MENU", GAME_CONFIG.width / 2 + 15, GAME_CONFIG.height / 2 + 28, 185, 46, "MAIN MENU", "#94a3b8");
}

function drawLevelProgressionBar() {
  const startX = 460;
  const y = 12;
  const pillW = 76;
  const pillH = 28;
  const gap = 10;

  for (let lvl = 1; lvl <= 4; lvl++) {
    const x = startX + (lvl - 1) * (pillW + gap);
    const isUnlocked = lvl <= progressSystem.unlockedLevel;
    const isCompleted = progressSystem.completedLevels.includes(lvl);
    const isCurrent = lvl === levelState.currentLevel;

    ctx.fillStyle = isCurrent
      ? "rgba(56, 189, 248, 0.25)"
      : isUnlocked
        ? "rgba(30, 41, 59, 0.85)"
        : "rgba(15, 23, 42, 0.65)";
    ctx.beginPath();
    ctx.roundRect(x, y, pillW, pillH, 6);
    ctx.fill();

    ctx.strokeStyle = isCurrent
      ? "#38bdf8"
      : isCompleted
        ? "#10b981"
        : isUnlocked
          ? "#64748b"
          : "#334155";
    ctx.lineWidth = isCurrent ? 2 : 1;
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.font = "bold 12px system-ui, sans-serif";
    ctx.fillStyle = isUnlocked ? "#e2e8f0" : "#64748b";
    const icon = isCompleted ? "✓" : isUnlocked ? "●" : "🔒";
    ctx.fillText(`L${lvl} ${icon}`, x + pillW / 2, y + 18);
  }
}

function drawButton(id, x, y, w, h, label, accent = "#38bdf8", disabled = false) {
  uiButtons.push({ id, x, y, w, h, disabled });
  const hovered =
    !disabled &&
    input.mouse.x >= x &&
    input.mouse.x <= x + w &&
    input.mouse.y >= y &&
    input.mouse.y <= y + h;

  ctx.fillStyle = disabled
    ? "rgba(15, 23, 42, 0.6)"
    : hovered
      ? "rgba(56, 189, 248, 0.25)"
      : "rgba(30, 41, 59, 0.88)";
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();

  ctx.strokeStyle = disabled ? "#334155" : hovered ? "#fbbf24" : accent;
  ctx.lineWidth = hovered ? 2 : 1.5;
  ctx.stroke();

  ctx.fillStyle = disabled ? "#64748b" : "#f8fafc";
  ctx.font = "bold 15px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(label, x + w / 2, y + h / 2 + 5);
}

function drawMainMenu() {
  ctx.fillStyle = "rgba(7, 11, 20, 0.72)";
  ctx.fillRect(0, 0, GAME_CONFIG.width, GAME_CONFIG.height);

  ctx.textAlign = "center";
  ctx.fillStyle = "#fbbf24";
  ctx.font = "bold 52px system-ui, sans-serif";
  ctx.fillText("G1096: MARIMBA THEODOLITE", GAME_CONFIG.width / 2, 230);

  ctx.fillStyle = "#38bdf8";
  ctx.font = "20px system-ui, sans-serif";
  ctx.fillText("Acoustic Laser Viaduct Puzzle", GAME_CONFIG.width / 2, 272);

  drawButton("MENU_PLAY", GAME_CONFIG.width / 2 - 120, 310, 240, 48, `PLAY (LEVEL ${progressSystem.unlockedLevel})`, "#10b981");
  drawButton("MENU_LEVELS", GAME_CONFIG.width / 2 - 120, 372, 240, 48, "LEVEL SELECT", "#38bdf8");

  // Controls & How to Play panel
  const boxW = 620;
  const boxH = 175;
  const boxX = GAME_CONFIG.width / 2 - boxW / 2;
  const boxY = 445;
  ctx.fillStyle = "rgba(15, 23, 42, 0.82)";
  ctx.beginPath();
  ctx.roundRect(boxX, boxY, boxW, boxH, 10);
  ctx.fill();
  ctx.strokeStyle = "rgba(56, 189, 248, 0.35)";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.textAlign = "center";
  ctx.fillStyle = "#fbbf24";
  ctx.font = "bold 14px system-ui, sans-serif";
  ctx.fillText("HOW TO PLAY & CONTROLS", GAME_CONFIG.width / 2, boxY + 26);

  ctx.fillStyle = "#cbd5e1";
  ctx.font = "13px system-ui, sans-serif";
  ctx.fillText("1) Strike the crystal obstacle with your mallet (Space / Left Click) to clear the beam.", GAME_CONFIG.width / 2, boxY + 52);
  ctx.fillText("2) Select Node A/B (1, 2, Tab) and align pitch/angle (Q / E / Wheel, +Shift for fine).", GAME_CONFIG.width / 2, boxY + 76);
  ctx.fillText("3) Avoid active dampeners & quiet sentries, then cross the laser bridge to win!", GAME_CONFIG.width / 2, boxY + 100);

  ctx.fillStyle = "#38bdf8";
  ctx.font = "bold 12px system-ui, sans-serif";
  ctx.fillText("Move: WASD / Arrows  |  Pause: P  |  Restart: R  |  Audio: M / - / =  |  Levels: F1-F4", GAME_CONFIG.width / 2, boxY + 138);
}

function drawLevelSelect() {
  ctx.fillStyle = "rgba(7, 11, 20, 0.82)";
  ctx.fillRect(0, 0, GAME_CONFIG.width, GAME_CONFIG.height);

  ctx.textAlign = "center";
  ctx.fillStyle = "#e2e8f0";
  ctx.font = "bold 36px system-ui, sans-serif";
  ctx.fillText("SELECT LEVEL", GAME_CONFIG.width / 2, 150);

  const titles = ["The Chasm Viaduct", "Precision & Sentries", "Multi-Stage Shift", "Grand Finale"];
  const cardW = 230;
  const cardH = 140;
  const gap = 24;
  const startX = (GAME_CONFIG.width - (cardW * 4 + gap * 3)) / 2;

  for (let lvl = 1; lvl <= 4; lvl++) {
    const x = startX + (lvl - 1) * (cardW + gap);
    const y = 230;
    const isUnlocked = lvl <= progressSystem.unlockedLevel;
    const isCompleted = progressSystem.completedLevels.includes(lvl);
    const status = isCompleted ? "COMPLETED ✓" : isUnlocked ? "UNLOCKED ●" : "LOCKED 🔒";
    drawButton(`SELECT_L${lvl}`, x, y, cardW, cardH, `LEVEL ${lvl}: ${titles[lvl - 1]}`, isCompleted ? "#10b981" : "#38bdf8", !isUnlocked);

    ctx.fillStyle = isCompleted ? "#10b981" : isUnlocked ? "#fbbf24" : "#64748b";
    ctx.font = "bold 12px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(status, x + cardW / 2, y + cardH - 18);
  }

  drawButton("LEVELS_BACK", GAME_CONFIG.width / 2 - 90, 440, 180, 44, "BACK TO MENU", "#94a3b8");
}

function drawPauseOverlay() {
  if (!gameState.paused) return;
  ctx.fillStyle = "rgba(7, 11, 20, 0.75)";
  ctx.fillRect(0, 0, GAME_CONFIG.width, GAME_CONFIG.height);
  ctx.textAlign = "center";
  ctx.fillStyle = "#fbbf24";
  ctx.font = "bold 42px system-ui, sans-serif";
  ctx.fillText("PAUSED", GAME_CONFIG.width / 2, GAME_CONFIG.height / 2 - 40);
  drawButton("BTN_RESUME", GAME_CONFIG.width / 2 - 100, GAME_CONFIG.height / 2, 200, 44, "RESUME (P)", "#10b981");
  drawButton("BTN_MENU", GAME_CONFIG.width / 2 - 100, GAME_CONFIG.height / 2 + 58, 200, 44, "MAIN MENU", "#94a3b8");
}

function render() {
  uiButtons.length = 0;

  drawSkyAndLighting();
  drawChasmsAndPlatforms();

  // Decorative Marimba Instruments on platforms
  drawMarimba(225, 400, false);
  drawMarimba(1055, 400, true);

  // Two-Node Theodolite System
  drawTheodoliteSystem();

  drawDampeners();
  drawSentries();
  drawPlayer();
  drawParticles();
  drawFX();

  if (gameState.screen === "MENU") {
    drawMainMenu();
    return;
  }
  if (gameState.screen === "LEVEL_SELECT") {
    drawLevelSelect();
    return;
  }

  // Header overlay
  ctx.fillStyle = "rgba(15, 23, 42, 0.72)";
  ctx.fillRect(0, 0, GAME_CONFIG.width, 54);
  ctx.fillStyle = "#e2e8f0";
  ctx.font = "bold 20px system-ui, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText("G1096: Marimba Theodolite", 20, 34);

  // Interactive HUD buttons (Pause, Restart, Mute)
  drawButton("BTN_PAUSE", 820, 12, 82, 28, gameState.paused ? "RESUME" : "PAUSE", "#fbbf24");
  drawButton("BTN_RESTART", 910, 12, 88, 28, "RESTART", "#38bdf8");
  drawButton("BTN_MUTE", 1006, 12, 82, 28, audioSystem.muted ? "UNMUTE" : "MUTE", audioSystem.muted ? "#f43f5e" : "#10b981");

  // Dampener status indicator in header
  const anyWarning = dampeners.some((d) => d.isWarning);
  const anyActive = dampeners.some((d) => d.isActive);
  ctx.fillStyle = anyActive ? "#f43f5e" : anyWarning ? "#fbbf24" : "#10b981";
  ctx.font = "bold 12px system-ui, sans-serif";
  ctx.textAlign = "right";
  const dampText = anyActive ? "DAMPENERS: ACTIVE" : anyWarning ? "DAMPENERS: WARNING" : "DAMPENERS: CLEAR";
  ctx.fillText(`${dampText}  |  ${gameState.fps} FPS`, GAME_CONFIG.width - 20, 31);

  drawPlayerStatus();
  drawAlignmentHUD();
  drawLevelInstructions();
  drawLevelProgressionBar();
  drawLevelComplete();
  drawGameOver();
  drawPauseOverlay();

  if (fxSystem.screenFade > 0) {
    ctx.fillStyle = `rgba(7, 11, 20, ${fxSystem.screenFade.toFixed(2)})`;
    ctx.fillRect(0, 0, GAME_CONFIG.width, GAME_CONFIG.height);
  }
}

function gameLoop(timestamp) {
  const dt = Math.min((timestamp - lastTime) / 1000, 0.1);
  lastTime = timestamp;

  update(dt);
  render();

  animationFrameId = requestAnimationFrame(gameLoop);
}

function setupInput() {
  window.addEventListener("keydown", (e) => {
    ensureAudioContext();
    input.keys[e.code] = true;

    if (e.code === "Tab") {
      e.preventDefault();
      theodoliteSystem.selectedIndex = (theodoliteSystem.selectedIndex + 1) % 2;
    } else if (e.code === "Digit1") {
      theodoliteSystem.selectedIndex = 0;
    } else if (e.code === "Digit2") {
      theodoliteSystem.selectedIndex = 1;
    } else if (e.code === "KeyP" && gameState.screen === "PLAYING") {
      gameState.paused = !gameState.paused;
    } else if (e.code === "KeyR" && (gameState.gameOver || levelState.levelComplete)) {
      loadLevel(levelState.currentLevel);
    } else if (e.code === "KeyN" && levelState.levelComplete && levelState.currentLevel < 4) {
      loadLevel(levelState.currentLevel + 1);
    } else if (e.code === "F1" || e.code === "F2" || e.code === "F3" || e.code === "F4") {
      e.preventDefault();
      const targetLvl = Number(e.code.slice(1));
      if (targetLvl <= progressSystem.unlockedLevel) {
        loadLevel(targetLvl);
      }
    } else if (e.code === "KeyM") {
      audioSystem.muted = !audioSystem.muted;
      if (audioSystem.masterGain) {
        audioSystem.masterGain.gain.value = audioSystem.muted ? 0 : audioSystem.volume;
      }
    } else if (e.code === "Minus") {
      audioSystem.volume = Math.max(0, +(audioSystem.volume - 0.1).toFixed(2));
      if (audioSystem.masterGain && !audioSystem.muted) {
        audioSystem.masterGain.gain.value = audioSystem.volume;
      }
    } else if (e.code === "Equal") {
      audioSystem.volume = Math.min(1, +(audioSystem.volume + 0.1).toFixed(2));
      if (audioSystem.masterGain && !audioSystem.muted) {
        audioSystem.masterGain.gain.value = audioSystem.volume;
      }
    }
  });

  window.addEventListener("keyup", (e) => {
    input.keys[e.code] = false;
  });

  canvas.addEventListener("mousemove", (e) => {
    const rect = canvas.getBoundingClientRect();
    const scaleX = GAME_CONFIG.width / rect.width;
    const scaleY = GAME_CONFIG.height / rect.height;
    input.mouse.x = (e.clientX - rect.left) * scaleX;
    input.mouse.y = (e.clientY - rect.top) * scaleY;
  });

  canvas.addEventListener("mousedown", () => {
    ensureAudioContext();
    for (const btn of uiButtons) {
      if (
        !btn.disabled &&
        input.mouse.x >= btn.x &&
        input.mouse.x <= btn.x + btn.w &&
        input.mouse.y >= btn.y &&
        input.mouse.y <= btn.y + btn.h
      ) {
        if (btn.id === "MENU_PLAY") {
          gameState.screen = "PLAYING";
          loadLevel(progressSystem.unlockedLevel);
        } else if (btn.id === "MENU_LEVELS") {
          gameState.screen = "LEVEL_SELECT";
        } else if (btn.id === "LEVELS_BACK" || btn.id === "BTN_MENU") {
          gameState.paused = false;
          gameState.screen = "MENU";
        } else if (btn.id.startsWith("SELECT_L")) {
          const lvl = Number(btn.id.replace("SELECT_L", ""));
          gameState.screen = "PLAYING";
          loadLevel(lvl);
        } else if (btn.id === "BTN_PAUSE" || btn.id === "BTN_RESUME") {
          gameState.paused = !gameState.paused;
        } else if (btn.id === "BTN_RESTART") {
          gameState.paused = false;
          loadLevel(levelState.currentLevel);
        } else if (btn.id === "BTN_NEXT_LEVEL" && levelState.currentLevel < 4) {
          loadLevel(levelState.currentLevel + 1);
        } else if (btn.id === "BTN_MUTE") {
          audioSystem.muted = !audioSystem.muted;
          if (audioSystem.masterGain) {
            audioSystem.masterGain.gain.value = audioSystem.muted ? 0 : audioSystem.volume;
          }
        }
        return;
      }
    }
    if (gameState.screen === "PLAYING" && !gameState.paused) {
      input.mouse.isDown = true;
    }
  });

  window.addEventListener("mouseup", () => {
    input.mouse.isDown = false;
  });

  canvas.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      const node = theodoliteSystem.nodes[theodoliteSystem.selectedIndex];
      const isFine = e.shiftKey;
      const step = isFine ? 0.015 : 0.06;
      node.angle += Math.sign(e.deltaY) * step;
      clampNodeAngle(node);
    },
    { passive: false }
  );
}

function loadLevel(levelNum) {
  fxSystem.screenFade = 0.85;
  fxSystem.sparks.length = 0;
  fxSystem.waves.length = 0;
  levelState.currentLevel = levelNum;
  levelState.stage = 1;
  levelState.levelComplete = false;
  gameState.gameOver = false;
  gameState.paused = false;
  gameState.running = true;
  player.x = 640;
  player.y = 415;
  player.energy = player.maxEnergy;
  player.mallet.isSwinging = false;
  player.mallet.cooldown = 0;
  player.strikeEffect.active = false;
  laserViaduct.obstacle.active = true;
  laserViaduct.interferenceActive = false;
  laserViaduct.obstacleBlocked = false;
  laserViaduct.bridgeActive = false;

  if (levelNum === 1) {
    theodoliteSystem.tolerance = 0.04;
    theodoliteSystem.nodes[0].angle = -0.25;
    theodoliteSystem.nodes[0].targetAngle = 0;
    theodoliteSystem.nodes[1].angle = Math.PI + 0.25;
    theodoliteSystem.nodes[1].targetAngle = Math.PI;
    dampeners[0].speed = 1.35;
    dampeners[1].speed = 1.85;
    sentries[0].speed = 75;
    sentries[0].hearingRadius = 175;
    sentries[1].speed = 85;
    sentries[1].hearingRadius = 165;
  } else if (levelNum === 2) {
    theodoliteSystem.tolerance = 0.025;
    theodoliteSystem.nodes[0].angle = 0.35;
    theodoliteSystem.nodes[0].targetAngle = -0.18;
    theodoliteSystem.nodes[1].angle = Math.PI - 0.35;
    theodoliteSystem.nodes[1].targetAngle = Math.PI + 0.18;
    dampeners[0].speed = 2.1;
    dampeners[1].speed = 2.5;
    sentries[0].speed = 105;
    sentries[0].hearingRadius = 205;
    sentries[1].speed = 110;
    sentries[1].hearingRadius = 195;
  } else if (levelNum === 3) {
    theodoliteSystem.tolerance = 0.02;
    theodoliteSystem.nodes[0].angle = 0.45;
    theodoliteSystem.nodes[0].targetAngle = -0.28;
    theodoliteSystem.nodes[1].angle = Math.PI - 0.45;
    theodoliteSystem.nodes[1].targetAngle = Math.PI + 0.28;
    dampeners[0].speed = 2.8;
    dampeners[1].speed = 3.3;
    sentries[0].patrolPoints = [
      { x: 540, y: 520 },
      { x: 740, y: 520 },
      { x: 760, y: 630 },
      { x: 520, y: 630 },
    ];
    sentries[0].speed = 125;
    sentries[0].hearingRadius = 220;
    sentries[1].patrolPoints = [
      { x: 495, y: 455 },
      { x: 785, y: 455 },
      { x: 740, y: 500 },
      { x: 540, y: 500 },
    ];
    sentries[1].speed = 130;
    sentries[1].hearingRadius = 215;
  } else {
    theodoliteSystem.tolerance = 0.016;
    theodoliteSystem.nodes[0].angle = 0.55;
    theodoliteSystem.nodes[0].targetAngle = -0.32;
    theodoliteSystem.nodes[1].angle = Math.PI - 0.55;
    theodoliteSystem.nodes[1].targetAngle = Math.PI + 0.32;
    dampeners[0].speed = 3.4;
    dampeners[1].speed = 4.0;
    sentries[0].patrolPoints = [
      { x: 530, y: 510 },
      { x: 750, y: 510 },
      { x: 770, y: 640 },
      { x: 510, y: 640 },
    ];
    sentries[0].speed = 140;
    sentries[0].hearingRadius = 235;
    sentries[1].patrolPoints = [
      { x: 490, y: 450 },
      { x: 790, y: 450 },
      { x: 745, y: 505 },
      { x: 535, y: 505 },
    ];
    sentries[1].speed = 145;
    sentries[1].hearingRadius = 230;
  }

  clampNodeAngle(theodoliteSystem.nodes[0]);
  clampNodeAngle(theodoliteSystem.nodes[1]);

  sentries[0].x = 640;
  sentries[0].y = 560;
  sentries[0].alertLevel = 0;
  sentries[0].state = "PATROL";
  sentries[1].x = 520;
  sentries[1].y = 460;
  sentries[1].alertLevel = 0;
  sentries[1].state = "PATROL";
}

function resetGame() {
  loadLevel(levelState.currentLevel);
}

function init() {
  if (!canvas || !ctx) {
    console.error("Failed to initialize 2D canvas context.");
    return;
  }

  canvas.width = GAME_CONFIG.width;
  canvas.height = GAME_CONFIG.height;

  loadProgress();
  loadLevel(1);
  setupInput();
  gameState.running = true;
  lastTime = performance.now();
  animationFrameId = requestAnimationFrame(gameLoop);
}

window.addEventListener("DOMContentLoaded", init);
