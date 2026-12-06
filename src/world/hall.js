// ============================================================
// MAIN HALL + ANNEXES (RESTROOMS and MAINTENANCE)
// ============================================================
import * as THREE from 'three';
import * as P from './props.js';

export function buildHall(L) {
  buildMainHall(L);
  buildWCRoom(L);
  buildMaintenance(L);
}

// ============================================================
function buildMainHall(L) {
  const { M } = L;

  // ---------- ticket counter (north wall) ----------
  L.box(16, 1.05, 0.7, M.wall, 0, 0.525, 29.6, {});
  L.box(16.4, 0.08, 0.95, M.plate, 0, 1.09, 29.6, { collide: false });
  L.colBox(0, 0.55, 29.6, 16.4, 1.15, 0.95);
  // windows: columns + glass + headers
  for (const gx of [-5.3, 0, 5.3]) {
    for (const s of [-1.05, 1.05]) {
      L.box(0.12, 1.55, 0.24, M.metalMid, gx + s, 1.85, 29.6, { collide: false });
    }
    L.box(2.3, 0.14, 0.24, M.metalMid, gx, 2.6, 29.6, { collide: false });
    L.box(1.98, 1.35, 0.03, M.glassCounter, gx, 1.85, 29.6, { collide: false });
    // boca de atendimento (vaixo escuro)
    L.box(1.9, 0.5, 0.05, M.carUnder, gx, 1.35, 29.55, { collide: false });
  }
  // placa BILHETES
  P.wallSign(L, L.signTex('TICKETS', '#ffffff', '#123055'), 4.2, 0.85, 0, 3.55, 30.15, Math.PI);
  // portas da staff nas extremidades
  for (const dx of [-10.5, 10.5]) {
    L.box(1.1, 2.2, 0.1, M.wood, dx, 1.1, 30.14, { collide: false });
    L.box(1.3, 2.4, 0.06, M.metalDark, dx, 1.2, 30.18, { collide: false });
  }
  // counter light
  const tl = new THREE.PointLight(0xffe2b8, 18, 11, 2);
  tl.position.set(0, 3.1, 28.6);
  L.group.add(tl);
  L.addLight(tl);

  // ---------- painel de partidas (murais) ----------
  L.plane(3.6, 1.8, L.signMat(L.departureTex, 1.15), 15.5, 3.1, 30.14, { ry: Math.PI });
  L.box(3.8, 2.0, 0.1, M.metalDark, 15.5, 3.1, 30.2, { collide: false });

  // ---------- hanging central clock ----------
  P.platformClock(L, 0, 4.35, 20);

  // ---------- pilares ----------
  for (const [px, pz] of [[-10, 15], [10, 15], [-10, 25], [10, 25]]) {
    L.box(0.55, 5.6, 0.55, M.wall, px, 2.8, pz, { los: true, cast: true });
    L.box(0.78, 0.35, 0.78, M.concSide, px, 0.17, pz, { collide: false });
    L.colBox(px, 2.8, pz, 0.6, 5.6, 0.6);
  }

  // ---------- bancos da sala de espera ----------
  for (const bx of [-12, -4, 4, 12]) {
    P.bench(L, bx, 17, true);
    if (bx !== -12 && bx !== 12) P.bench(L, bx, 21, true);
  }

  // ---------- ceiling luminaires ----------
  P.tubeLight(L, -13, 5.42, 14.5, 2.6, 0, false);
  P.tubeLight(L, 0, 5.42, 14.5, 2.6, 0, true);
  P.tubeLight(L, 13, 5.42, 14.5, 2.6, 0, true);
  P.tubeLight(L, -13, 5.42, 24.5, 2.6, 0, true);
  P.tubeLight(L, 0, 5.42, 24.5, 2.6, 0, false);
  P.tubeLight(L, 13, 5.42, 24.5, 2.6, 0, false);
  // one faulty lamp (helps the mood)
  P.tubeLight(L, -6.5, 5.42, 19.5, 2.6, 0, false);

  // ---------- vending machines (west wall) ----------
  P.vending(L, -20.5, 14.2, Math.PI / 2);
  P.vending(L, -20.5, 15.4, Math.PI / 2);

  // ---------- mapa e cartazes ----------
  P.noticeBoard(L, 20.9, 1.95, 22, -Math.PI / 2);
  P.posterPlane(L, L.posterTex(0), 0.95, 1.4, -14.5, 2.3, 30.14, Math.PI);
  P.posterPlane(L, L.posterTex(1), 0.95, 1.4, -11.8, 2.3, 30.14, Math.PI);
  P.posterPlane(L, L.posterTex(2), 0.95, 1.4, -20.94, 2.3, 24, Math.PI / 2);

  // ---------- vasos e lixeiras ----------
  P.planter(L, -16, 12.2);
  P.planter(L, 16, 12.2);
  P.bin(L, -18.6, 11.6);
  P.bin(L, 18.6, 11.6);
  P.bin(L, 1.6, 26.8);

  // ---------- security detector in the west passage ----------
  P.detectorFrame(L, -13.5, 10.2);

  // ---------- quiosque informativo ----------
  const kioskBody = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.42, 1.15, 10), M.metalMid);
  kioskBody.position.set(-17.6, 0.575, 21);
  kioskBody.castShadow = true;
  L.group.add(kioskBody);
  const kScreen = L.box(0.5, 0.36, 0.05, M.screenOn, -17.6, 1.35, 20.9, { collide: false });
  kScreen.rotation.x = -0.3;
  L.colBox(-17.6, 0.6, 21, 0.85, 1.2, 0.85);

  // ---------- placas suspensas sobre as passagens ----------
  P.hangingSign(L, L.signTex('PLATFORMS\n1 · 2  ↓', '#ffffff', '#123055'), 2.6, 0.8, -13.5, 4.25, 10.9, 5.6);
  P.hangingSign(L, L.signTex('PLATFORMS\n1 · 2  ↓', '#ffffff', '#123055'), 2.6, 0.8, 0, 4.25, 10.9, 5.6);
  P.hangingSign(L, L.signTex('PLATFORMS\n1 · 2  ↓', '#ffffff', '#123055'), 2.6, 0.8, 13.5, 4.25, 10.9, 5.6);
  P.hangingSign(L, L.signTex('EXIT  →', '#ffffff', '#1d4a2c'), 2.0, 0.6, 19, 4.25, 12.5, 5.6);

  // ---------- facade: station sign (facing the platform) ----------
  P.wallSign(L, L.signTex('CENTRAL STATION', '#ffffff', '#123055'), 11, 1.25, 0, 4.9, 9.94, Math.PI);
  L.box(11.4, 0.08, 0.1, M.tubeWarm, 0, 4.2, 9.95, { collide: false });
  // luz da fachada
  const fl = new THREE.PointLight(0xffb46e, 18, 14, 2);
  fl.position.set(0, 4.4, 8.8);
  L.group.add(fl);
  L.addLight(fl);

  // emergency light in the hall (pulses during waves)
  P.emergencyLight(L, -20.9, 3.4, 18, Math.PI / 2);
  P.emergencyLight(L, 20.9, 3.4, 26, -Math.PI / 2);
}

// ============================================================
function buildWCRoom(L) {
  const { M } = L;

  // ---------- box stalls (west side) ----------
  const fx = -30.2; // parede frontal dos boxs
  // side partitions
  for (const dz of [13.4, 16.4]) {
    L.box(2.8, 2.3, 0.08, M.wallTile, -31.6, 1.15, dz, { los: true });
  }
  // front wall with door openings (stalls at z 10.6-13.4, 13.4-16.4, 16.4-19.4)
  L.box(0.1, 2.3, 1.0, M.wallTile, fx, 1.15, 11.1, {});
  L.box(0.1, 2.3, 2.1, M.wallTile, fx, 1.15, 13.45, {});
  L.box(0.1, 2.3, 2.2, M.wallTile, fx, 1.15, 16.4, {});
  L.box(0.1, 2.3, 1.1, M.wallTile, fx, 1.15, 18.85, {});
  // vergas das portas
  for (const dz of [12, 14.9, 17.9]) {
    L.box(0.1, 0.5, 0.8, M.wallTile, fx, 2.05, dz, { collide: false });
  }
  // portas: uma entreaberta, uma aberta
  const door1 = L.box(0.06, 1.8, 0.78, M.plasticBlue, fx + 0.35, 0.9, 12.15, { ry: 0.7 });
  const door2 = L.box(0.06, 1.8, 0.78, M.plasticBlue, fx + 0.42, 0.9, 14.9, { ry: 1.35 });
  // toilet (visible through the open stall)
  L.box(0.42, 0.42, 0.6, new THREE.MeshStandardMaterial({ color: 0xd8dcd8, roughness: 0.25 }), -32.4, 0.21, 15.2, { collide: false });
  const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.05, 12), new THREE.MeshStandardMaterial({ color: 0xe8ece8, roughness: 0.2 }));
  seat.position.set(-32.4, 0.44, 15.25);
  L.group.add(seat);
  L.box(0.18, 0.5, 0.42, new THREE.MeshStandardMaterial({ color: 0xd8dcd8, roughness: 0.25 }), -32.75, 0.55, 15.2, { collide: false });
  // stall colliders (solid block, doors are fake)
  L.colBox(-31.7, 1.15, 15, 3.2, 2.3, 9.2);

  // ---------- pias (parede norte) ----------
  L.box(3.2, 0.14, 0.6, new THREE.MeshStandardMaterial({ color: 0xcfd4d2, roughness: 0.3 }), -24.2, 0.86, 19.55, {});
  for (const bx of [-25.1, -23.3]) {
    L.box(0.55, 0.1, 0.4, new THREE.MeshStandardMaterial({ color: 0xeef2ee, roughness: 0.15, metalness: 0.1 }), bx, 0.9, 19.5, { collide: false });
    L.box(0.04, 0.22, 0.04, M.chrome, bx, 1.05, 19.75, { collide: false });
  }
  // espelho
  L.plane(3.0, 1.1, new THREE.MeshStandardMaterial({ color: 0x8fa3b8, roughness: 0.04, metalness: 0.9, envMapIntensity: 1.6 }), -24.2, 1.85, 19.92, { ry: Math.PI });
  L.colBox(-24.2, 0.5, 19.6, 3.2, 1.0, 0.7);
  P.mopBucket(L, -21.8, 19.2);

  // ---------- faulty light + signage ----------
  P.tubeLight(L, -27, 3.42, 15, 1.6, Math.PI / 2, true, 0xdfe8ff);
  P.wallSign(L, L.signTex('WC', '#ffffff', '#123a5e'), 0.9, 0.45, -28.5, 2.95, 10.45, 0);
  P.wallSign(L, L.signTex('RESTROOMS', '#ffffff', '#123a5e'), 1.6, 0.4, -20.95, 2.9, 15, Math.PI / 2);
}

// ============================================================
function buildMaintenance(L) {
  const { M } = L;

  // ---------- prateleiras e bancada ----------
  P.shelfUnit(L, 24.2, 19.3, 0);
  P.shelfUnit(L, 27.4, 19.3, 0);
  P.workbench(L, 32.2, 14.5, Math.PI / 2);
  P.electricalPanel(L, 21.5, 1.75, 11.6, Math.PI / 2);

  // ---------- barris explosivos ----------
  P.barrel(L, 24, 12.3);
  P.barrel(L, 25.3, 12.3);
  P.barrel(L, 31.6, 18.2);

  // ---------- crates, ladder, pipes ----------
  P.cratePile(L, 29.8, 11.6, '21');
  P.ladder(L, 32.6, 17.6, Math.PI / 2);
  for (const pz of [11.2, 19.6]) {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 11.6, 6), M.rusted);
    pipe.rotation.z = Math.PI / 2;
    pipe.position.set(27.2, 3.5, pz);
    L.group.add(pipe);
  }
  // cabo pendurado
  const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 3.2, 4), M.wire);
  cable.position.set(26, 2.9, 15.5);
  cable.rotation.z = 0.25;
  L.group.add(cable);

  // ---------- luz verde defaspiscando ----------
  P.tubeLight(L, 27, 3.62, 15.5, 2.0, 0, true, 0xcfe8d8);

  // ---------- signage ----------
  P.wallSign(L, L.signTex('MAINTENANCE', '#ffd9a0', '#3a2c10'), 2.4, 0.55, 27.5, 3.05, 10.46, 0);
  P.wallSign(L, L.signTex('MAINTENANCE', '#ffd9a0', '#3a2c10'), 2.4, 0.55, 27.5, 3.05, 9.94, Math.PI);
  P.wallSign(L, L.signTex('DANGER\nHIGH VOLTAGE', '#111111', '#e8b53a'), 1.1, 0.55, 21.46, 2.2, 13.5, Math.PI / 2);

  // sliding steel door (south, open outward)
  L.box(1.7, 2.7, 0.09, M.metalMid, 30, 1.35, 9.92, {});
  L.box(1.7, 0.3, 0.02, M.hazard, 30, 2.3, 9.86, { collide: false });
  L.colBox(30, 1.35, 9.92, 1.7, 2.7, 0.12);
}
