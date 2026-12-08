# Magnetic Crane

A 2D industrial arcade physics puzzle game built with pure HTML, CSS, and vanilla JavaScript on an HTML5 Canvas—no external assets, libraries, or build steps required.

## Files

- `index.html` — Game container, industrial HUD, overlays (Title, Level Briefing, Pause, Level Complete, Win, Failure), and mobile touch controls.
- `style.css` — Responsive industrial arcade styling, animations, and mobile layout.
- `game.js` — Game loop (`requestAnimationFrame`), sub-stepped 2D physics, anti-stuck collision resolution, magnetic field forces, level definitions, Canvas rendering, and procedural Web Audio SFX.
- `README.md` — Project overview, controls, and run instructions.

## How to Run

1. Open `D:\2d game\index.html` directly in any modern web browser (Chrome, Edge, Firefox, Safari).
2. Click **START SHIFT** (or press `Space` / `Enter`) to begin.

## Controls

### Desktop Keyboard
- **`W` `A` `S` `D`** or **Arrow Keys**: Steer the overhead magnetic crane.
- **`Space`**: Toggle magnet polarity between **ATTRACT** (pull) and **REPEL** (push).
- **`P`** or **`Esc`**: Pause / Resume game.
- **`R`**: Restart the current level.

### Mobile / Touch (or On-Screen Pad)
- **Directional Pad**: Steer the crane.
- **Magnet Mode Button** (or HUD **MAGNET** pill): Switch between **ATTRACT** and **REPEL**.
- Use the **`PAD`** button in the top HUD to toggle on-screen touch controls on desktop if desired.

## Gameplay & Levels

- **Level 1 — Sector 01: Loading Bay (Tutorial)**  
  Steer around static steel barriers to deliver Cargo **A** into **BAY A** before the timer expires.
- **Level 2 — Sector 02: Foundry Core**  
  Deliver both Cargo **A** and Cargo **B** into their matching target bays while avoiding patrolling plasma cutter hazards.
