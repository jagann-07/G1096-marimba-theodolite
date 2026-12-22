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
  running: false,
  paused: false,
  score: 0,
  elapsedTime: 0,
  fps: 0,
};

const input = {
  keys: Object.create(null),
  mouse: {
    x: 0,
    y: 0,
    isDown: false,
  },
};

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

function update(dt) {
  if (!gameState.running || gameState.paused) {
    return;
  }

  gameState.elapsedTime += dt;
  if (dt > 0) {
    gameState.fps = Math.round(1 / dt);
  }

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

function drawTheodolite(x, y, aimAngle) {
  ctx.save();
  ctx.translate(x, y);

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
  ctx.fillStyle = "#d97706";
  ctx.fillRect(-10, -32, 20, 6);

  // Optical scope
  ctx.save();
  ctx.translate(0, -38);
  ctx.rotate(aimAngle);
  ctx.fillStyle = "#f59e0b";
  ctx.fillRect(-14, -5, 28, 10);
  ctx.fillStyle = "#38bdf8";
  ctx.fillRect(12, -4, 4, 8);

  // Subtle aiming sightline
  ctx.strokeStyle = "rgba(56, 189, 248, 0.25)";
  ctx.lineWidth = 1.5;
  ctx.setLineDash([6, 6]);
  ctx.beginPath();
  ctx.moveTo(16, 0);
  ctx.lineTo(180, 0);
  ctx.stroke();
  ctx.restore();

  ctx.restore();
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

function render() {
  drawSkyAndLighting();
  drawChasmsAndPlatforms();

  // Decorative Marimba Instruments on platforms
  drawMarimba(225, 400, false);
  drawMarimba(1055, 400, true);

  // Theodolite Surroundings near central dais
  const sway = Math.sin(gameState.elapsedTime * 0.8) * 0.08;
  drawTheodolite(525, 420, -0.25 + sway);
  drawTheodolite(755, 420, Math.PI + 0.25 - sway);

  drawParticles();

  // Header overlay
  ctx.fillStyle = "rgba(15, 23, 42, 0.65)";
  ctx.fillRect(0, 0, GAME_CONFIG.width, 54);
  ctx.fillStyle = "#e2e8f0";
  ctx.font = "bold 22px system-ui, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText("G1096: Marimba Theodolite", 24, 34);

  ctx.fillStyle = "#38bdf8";
  ctx.font = "14px system-ui, sans-serif";
  ctx.textAlign = "right";
  ctx.fillText(`Percussion Amphitheater  |  ${gameState.fps} FPS`, GAME_CONFIG.width - 24, 33);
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
    input.keys[e.code] = true;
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
    input.mouse.isDown = true;
  });

  window.addEventListener("mouseup", () => {
    input.mouse.isDown = false;
  });
}

function init() {
  if (!canvas || !ctx) {
    console.error("Failed to initialize 2D canvas context.");
    return;
  }

  canvas.width = GAME_CONFIG.width;
  canvas.height = GAME_CONFIG.height;

  setupInput();
  gameState.running = true;
  lastTime = performance.now();
  animationFrameId = requestAnimationFrame(gameLoop);
}

window.addEventListener("DOMContentLoaded", init);
