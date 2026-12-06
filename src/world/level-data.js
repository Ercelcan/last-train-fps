// ============================================================
// LEVEL PLAYABILITY DATA
// pontos de spawn da IA, cobertura, rotas de patrulha
// ============================================================

// spawns: {x, y, z, w(peso base), minWave}
export const SPAWNS = [
  { x: -8,   y: 0,     z: -22,   w: 3, minWave: 1 },  // south tunnel
  { x: -8,   y: 0,     z: -15.5, w: 2, minWave: 1 },  // tunnel mouth
  { x: -31,  y: -1.15, z: -6.6,  w: 2, minWave: 1 },  // end of rails (west, track level)
  { x: 31,   y: -1.15, z: -6.6,  w: 2, minWave: 1 },  // end of rails (east, track level)
  { x: 27.5, y: 0,     z: 8.6,   w: 2, minWave: 2 },  // maintenance south door
  { x: 19.4, y: 0,     z: 15,    w: 2, minWave: 3 },  // east door (hall→maintenance)
  { x: -28.5, y: 0,    z: 8.6,   w: 2, minWave: 4 },  // porta sul WC
  { x: -32,  y: 0,     z: 2,     w: 1, minWave: 2 },  // extremidade oeste plataforma 1
  { x: 32,   y: 0,     z: 2,     w: 1, minWave: 2 },  // extremidade leste plataforma 1
  { x: 0,    y: 0,     z: 28.5,  w: 1, minWave: 5 },  // fundo do hall (flanco)
];

// cover: {x, z, fx, fz} — position + "open" direction (where the enemy looks)
export const COVERS = [
  // pilares da cobertura (plataforma 1)
  { x: -28, z: 6.4, fx: 0, fz: -1 }, { x: -20, z: 6.4, fx: 0, fz: -1 },
  { x: -12, z: 6.4, fx: 0, fz: -1 }, { x: -4,  z: 6.4, fx: 0, fz: -1 },
  { x: 4,   z: 6.4, fx: 0, fz: -1 }, { x: 12,  z: 6.4, fx: 0, fz: -1 },
  { x: 20,  z: 6.4, fx: 0, fz: -1 }, { x: 28,  z: 6.4, fx: 0, fz: -1 },
  // bancos plataforma 1
  { x: -24, z: 3.6, fx: 0, fz: 1 }, { x: -12, z: 3.6, fx: 0, fz: 1 },
  { x: 10,  z: 3.6, fx: 0, fz: 1 }, { x: 22,  z: 3.6, fx: 0, fz: 1 },
  // quiosque / caixotes plataforma 1
  { x: 20.5, z: 8.2, fx: 0, fz: -1 },
  { x: 30.5, z: 5.2, fx: -1, fz: 0 },
  // pilares do hall
  { x: -10, z: 15.9, fx: 0, fz: 1 }, { x: 10, z: 15.9, fx: 0, fz: 1 },
  { x: -10, z: 25.9, fx: 0, fz: -1 }, { x: 10, z: 25.9, fx: 0, fz: -1 },
  // ticket counter
  { x: -9.6, z: 28.4, fx: 0, fz: -1 }, { x: 9.6, z: 28.4, fx: 0, fz: -1 },
  // vasos do hall
  { x: -16, z: 12.6, fx: 0, fz: 1 }, { x: 16, z: 12.6, fx: 0, fz: 1 },
  // plataforma 2
  { x: -16, z: -12.6, fx: 0, fz: 1 }, { x: 14, z: -12.6, fx: 0, fz: 1 },
  { x: 24,  z: -13.4, fx: 0, fz: 1 },
  { x: -26, z: -14.5, fx: 0, fz: 1 },
  // wagon ends (on platform 1)
  { x: -23.2, z: -4.9, fx: 0, fz: 1 }, { x: -6.8, z: -4.9, fx: 0, fz: 1 },
  { x: 4.8,   z: -4.9, fx: 0, fz: 1 }, { x: 21.2, z: -4.9, fx: 0, fz: 1 },
  // track (behind the wagons)
  { x: -15, z: -8.8, fx: 0, fz: 1 }, { x: 13, z: -8.8, fx: 0, fz: 1 },
  // maintenance
  { x: 24.5, z: 12.5, fx: 1, fz: 0 }, { x: 30.5, z: 16.5, fx: -1, fz: 0 },
];

// rotas de patrulha (listas de [x,z])
export const ROUTES = [
  // R0: plataforma 1 oeste
  [[-28, 3], [-16, 5], [-16, -1], [-28, -1]],
  // R1: plataforma 1 leste
  [[16, 5], [28, 3], [28, -1], [16, -1]],
  // R2: hall
  [[-12, 16], [12, 16], [12, 27], [-12, 27]],
  // R3: plataforma 2
  [[-20, -13], [20, -13], [20, -11.5], [-20, -11.5]],
  // R4: track (behind the wagons)
  [[-27, -6.6], [-9, -7.5], [9, -7.5], [27, -6.6]],
  // R5: maintenance
  [[24, 13], [30, 13], [30, 17.5], [24, 17.5]],
  // R6: eixo central (plataforma ↔ hall)
  [[0, -1], [0, 5], [0, 12], [0, 20]],
];

// preferred route per spawn point (index into SPAWNS)
export const SPAWN_ROUTE = [0, 3, 4, 4, 5, 5, 0, 0, 1, 2];

export const PLAYER_SPAWN = { x: 0, y: 0, z: 24.5, yaw: 0 };

// ondas: {tipos, total} —grunt|rusher|heavy
export const WAVES = [
  { grunt: 5,  rusher: 0, heavy: 0 },
  { grunt: 6,  rusher: 2, heavy: 0 },
  { grunt: 7,  rusher: 3, heavy: 1 },
  { grunt: 8,  rusher: 4, heavy: 2 },
  { grunt: 9,  rusher: 6, heavy: 3 },
  { grunt: 11, rusher: 8, heavy: 4 },
];

export const SCORE = { grunt: 100, rusher: 150, heavy: 300 };
