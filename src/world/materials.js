// ============================================================
// SHARED STATION MATERIALS
// ============================================================
import * as THREE from 'three';
import * as TX from '../core/textures.js';

function std(o) { return new THREE.MeshStandardMaterial(o); }

export function makeMaterials() {
  const M = {};

  // ---- pisos ----
  M.hallFloor = std({ map: TX.floorTiles(16, 8), roughness: 0.45, metalness: 0.06, envMapIntensity: 0.7 });
  M.platFloor = std({ map: TX.floorTiles(20, 5), roughness: 0.8, metalness: 0.02, envMapIntensity: 0.25 });
  M.plat2Floor = std({ map: TX.floorTiles(18, 3), roughness: 0.85, metalness: 0.02, envMapIntensity: 0.2 });
  M.conc = std({ map: TX.concrete(6, 2), roughness: 0.95 });
  M.concSide = std({ map: TX.concrete(6, 0.5), roughness: 0.95 });
  M.asphalt = std({ map: TX.asphalt(24, 24), roughness: 0.95 });
  M.ballast = std({ map: TX.gravel(30, 4), roughness: 1 });
  M.wcFloor = std({ map: TX.floorTiles(5, 3), roughness: 0.35, metalness: 0.05, envMapIntensity: 0.8 });
  M.maintFloor = std({ map: TX.concrete(5, 3), roughness: 0.9 });

  // ---- paredes ----
  M.wall = std({ map: TX.wallPaint(3, 1), roughness: 0.88 });
  M.wallTile = std({ map: TX.wallTile(4, 1), roughness: 0.35, metalness: 0.04, envMapIntensity: 0.7 });
  M.ceiling = std({ map: TX.ceilingPanels(10, 6), roughness: 0.9 });
  M.ceilingDark = std({ color: 0x23262c, roughness: 0.95 });

  // ---- metais ----
  M.metalDark = std({ map: TX.paintedMetal(1, 1, '#31363d'), roughness: 0.55, metalness: 0.6, envMapIntensity: 0.6 });
  M.metalMid = std({ map: TX.paintedMetal(1, 1, '#4a5158'), roughness: 0.5, metalness: 0.65, envMapIntensity: 0.7 });
  M.plate = std({ map: TX.metalPlate(2, 1), roughness: 0.45, metalness: 0.7, envMapIntensity: 0.8 });
  M.rusted = std({ map: TX.rustedMetal(2, 1), roughness: 0.85, metalness: 0.35 });
  M.rail = std({ color: 0x9aa0a8, roughness: 0.28, metalness: 0.95, envMapIntensity: 1.2 });
  M.railTop = std({ color: 0xc8ccd2, roughness: 0.12, metalness: 1.0 });
  M.sleeper = std({ map: TX.wood(1, 1, '#3d3227'), roughness: 0.95 });
  M.wire = std({ color: 0x14161a, roughness: 0.6, metalness: 0.4 });

  // ---- wood / organic ----
  M.wood = std({ map: TX.wood(1, 1), roughness: 0.8 });
  M.woodLight = std({ map: TX.wood(1, 1, '#9a7043'), roughness: 0.85 });
  M.foliage = std({ color: 0x2e4d2c, roughness: 1 });
  M.pot = std({ color: 0x6e4a30, roughness: 0.9 });
  M.fabric = std({ color: 0x39434f, roughness: 0.95 });
  M.fabricSeat = std({ color: 0x46536b, roughness: 0.92 });

  // ---- vidro ----
  M.glass = std({
    color: 0x18222e, roughness: 0.06, metalness: 0.5,
    transparent: true, opacity: 0.42, envMapIntensity: 1.6, side: THREE.DoubleSide,
  });
  M.glass.glass = true;
  M.glassCounter = std({
    color: 0x22303a, roughness: 0.1, metalness: 0.3,
    transparent: true, opacity: 0.3, envMapIntensity: 1.2, side: THREE.DoubleSide,
  });
  M.glassCounter.glass = true;

  // ---- emissives (luminaires) ----
  M.tubeWhite = std({ color: 0x111111, emissive: 0xfff2dc, emissiveIntensity: 2.6 });
  M.tubeWarm = std({ color: 0x111111, emissive: 0xffb46e, emissiveIntensity: 2.4 });
  M.tubeGreen = std({ color: 0x111111, emissive: 0x9dffc4, emissiveIntensity: 1.6 });
  M.redLamp = std({ color: 0x1a0505, emissive: 0xff2a1a, emissiveIntensity: 2.2 });
  M.signGlow = std({ color: 0x111111, emissive: 0x59d7ff, emissiveIntensity: 1.1 });

  // ---- wagon ----
  M.carSkin = std({ map: TX.carriageSkin(3, 1), roughness: 0.5, metalness: 0.45, envMapIntensity: 0.8 });
  M.carFloor = std({ map: TX.trainInterior(3, 3), roughness: 0.9 });
  M.carRoof = std({ map: TX.rustedMetal(4, 1), roughness: 0.8, metalness: 0.4, color: 0x8a8f96 });
  M.carUnder = std({ color: 0x191b1f, roughness: 0.9 });

  // ---- signage / details ----
  M.hazard = std({ map: TX.hazardStripes(2, 1), roughness: 0.7 });
  M.tactile = std({ map: TX.tactileStrip(10), roughness: 0.75 });
  M.yellowLine = std({ color: 0xd9a520, roughness: 0.7 });
  M.whiteLine = std({ color: 0xc9c5b8, roughness: 0.7 });
  M.barrel = std({ map: TX.paintedMetal(1, 1, '#8e2a1e'), roughness: 0.55, metalness: 0.5, envMapIntensity: 0.7 });
  M.crate = std({ map: TX.wood(1, 1, '#8a6a40'), roughness: 0.9 });
  M.crateDark = std({ map: TX.wood(1, 1, '#5d4527'), roughness: 0.95 });
  M.rubber = std({ color: 0x101216, roughness: 1 });
  M.plasticBlue = std({ color: 0x27435e, roughness: 0.4, metalness: 0.1, envMapIntensity: 0.8 });
  M.screenOn = std({ color: 0x0a0f14, emissive: 0x2f6f8f, emissiveIntensity: 1.3 });
  M.chrome = std({ color: 0xb9bec6, roughness: 0.2, metalness: 0.95, envMapIntensity: 1.1 });

  return M;
}

// material de placa com textura gerada (brilho leve para bloom)
export function signMaterial(texture, glow = 0.5) {
  return new THREE.MeshStandardMaterial({
    map: texture,
    emissiveMap: texture,
    emissive: 0xffffff,
    emissiveIntensity: glow,
    roughness: 0.6,
  });
}

// painted wall with repetition adjusted to size
export function wallMaterial(w, h) {
  const t = TX.wallPaint(Math.max(1, Math.round(w / 3.2)), Math.max(1, Math.round(h / 3.2)));
  return new THREE.MeshStandardMaterial({ map: t, roughness: 0.88 });
}

export function tileWallMaterial(w, h) {
  const t = TX.wallTile(Math.max(1, Math.round(w / 2.4)), Math.max(1, Math.round(h / 1.6)));
  return new THREE.MeshStandardMaterial({ map: t, roughness: 0.35, metalness: 0.04, envMapIntensity: 0.7 });
}
