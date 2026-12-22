# G1096: Marimba Theodolite

An HTML5 Canvas 2D acoustic-laser puzzle game set in a percussion amphitheater. Align two-node theodolite transit scopes using mallet-pitch controls, clear crystal obstacles, avoid off-beat acoustic dampeners and sound-sensitive sentries, and activate glowing laser viaducts across deep chasms.

## Features
- **4 Playable Levels** with `localStorage` progression, automatic unlocking, and replay support (`F1`–`F4` or Level Select).
- **Two-Node Theodolite System** with visual sight markers, pitch feedback (`Hz` & musical note), and invalid-angle clamping.
- **Laser Viaducts & Physics** with crystal obstacle clearing, hard-light chasm bridges, and 2D circle/AABB collision resolution.
- **Off-Beat Acoustic Dampeners & Sound-Sensitive Sentries** with pre-activation warnings, interference fields, patrol routes, and alert/game-over states.
- **Web Audio API** ambient marimba ostinato, mallet/laser/dampener/sentry sound effects, and mute/volume controls.
- **Interactive UI** with Main Menu, Level Select, Pause/Restart/Mute HUD buttons, and animated win/lose screens.

## Controls
- **Move**: `WASD` or `Arrow` keys
- **Aim & Swing Mallet**: `Mouse` + `Left Click` or `Space`
- **Select Theodolite Node**: `1`, `2`, or `Tab`
- **Adjust Theodolite Pitch / Angle**: `Q` / `E` or `Mouse Wheel` (hold `Shift` for fine precision)
- **Pause / Restart / Next Level**: `P` / `R` / `N`
- **Audio**: `M` (Mute), `-` / `=` (Volume)

## Deployment
This is a static HTML5/CSS/JS project (`index.html`, `style.css`, `game.js`) ready for **GitHub** and **Vercel** (zero build step required; set output directory to `.`).
