# LAST TRAIN — Train Station Survival FPS

Complete FPS game running 100% in the browser (Three.js), with no external assets:
every model, texture, animation and sound is generated procedurally.

**Play online:** https://ercelcan.github.io/last-train-fps/

## How to play

1. Double-click **`run-server.bat`** (uses the installed Python), or run:
   ```
   python -m http.server 8321
   ```
2. Open **http://localhost:8321** in a modern browser (Chrome/Edge/Firefox).
3. Click **START SHIFT**. The mouse will be captured (Pointer Lock).

> Do not open `index.html` directly from disk (double click) — browsers
> block ES modules over `file://`. Always use the local server.

## Controls

| Key | Action |
|---|---|
| `W A S D` | Move |
| `Mouse` | Aim |
| `Shift` | Sprint |
| `Space` | Jump |
| `Ctrl` / `C` | Crouch |
| `F` | Flashlight |
| `Left Click` | Fire |
| `Right Click` | Aim (ADS) |
| `R` | Reload |
| `1 2 3` / `Scroll` | Switch weapon |
| `I` | Inspect weapon |
| `Esc` / `P` | Pause |

## The game

- **Setting:** Central Station at night — waiting hall with ticket counters,
  waiting room, restrooms, maintenance corridor, two platforms with metal
  canopies, track bed with catenary and two explorable carriages.
- **Weapons:** PX-9 (pistol, infinite reserve ammo), VK-47 (automatic rifle)
  and TG-12 (pump shotgun), each with its own 3D model, draw/reload/inspect/ADS
  animations, recoil, spread, muzzle flash, ejected shells and synthesized sounds.
- **Enemies:** 3 types (Infantry, melee Rusher, Heavy) with patrol, vision/hearing,
  chase, cover usage, laser-sight telegraphs, hit reactions and animated deaths.
- **Objective:** survive 6 waves. Points per kill (headshot bonus),
  health/ammo pickups, explosive barrels with chain damage.

## Structure

```
index.html          UI (HUD + menus)
ui/style.css        HUD/menu visuals
src/main.js         boot
src/core/           engine, input, procedural audio, effects, collision, textures
src/world/          station (structure, hall, platforms, trains, props)
src/player/         controller + weapons (procedural viewmodels)
src/enemies/        humanoid model/rig + AI
src/game/           game loop, waves, HUD, screens
libs/               Three.js r170 local (offline)
```

## Settings

Sensitivity, volume, graphics quality (low/medium/high), Y-axis inversion
and screen shake — all in SETTINGS on the main menu, persisted locally.
The best score is also saved in the browser.
