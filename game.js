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
  assetPaths: {
    images: "assets/images/",
    sounds: "assets/sounds/",
    sprites: "assets/sprites/",
  },
};

let lastTime = 0;

function update(dt) {
  // Game state updates go here
}

function render() {
  ctx.fillStyle = "#121926";
  ctx.fillRect(0, 0, GAME_CONFIG.width, GAME_CONFIG.height);

  ctx.fillStyle = "#e2e8f0";
  ctx.font = "bold 36px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("G1096 Marimba Theodolite", GAME_CONFIG.width / 2, GAME_CONFIG.height / 2 - 12);

  ctx.fillStyle = "#38bdf8";
  ctx.font = "16px system-ui, sans-serif";
  ctx.fillText(
    "HTML5 Canvas & JavaScript Ready",
    GAME_CONFIG.width / 2,
    GAME_CONFIG.height / 2 + 24
  );
}

function gameLoop(timestamp) {
  const dt = Math.min((timestamp - lastTime) / 1000, 0.1);
  lastTime = timestamp;

  update(dt);
  render();

  requestAnimationFrame(gameLoop);
}

function init() {
  canvas.width = GAME_CONFIG.width;
  canvas.height = GAME_CONFIG.height;
  lastTime = performance.now();
  requestAnimationFrame(gameLoop);
}

window.addEventListener("DOMContentLoaded", init);
