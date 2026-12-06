// ============================================================
// PLATFORMS 1 and 2 — canopy, tactile paving, furniture, signs
// ============================================================
import * as THREE from 'three';
import * as P from './props.js';

export function buildPlatforms(L) {
  buildPlatform1(L);
  buildPlatform2(L);
}

function edgeStrips(L, zEdge, dir) {
  // dir: edge direction toward the platform interior
  // (+1 => plataforma 1, borda z=-4, interior ao norte; -1 => plataforma 2, borda z=-9.5)
  const tactile = new THREE.Mesh(new THREE.PlaneGeometry(67, 0.5), L.M.tactile);
  tactile.rotation.x = -Math.PI / 2;
  tactile.position.set(0, 0.012, zEdge + dir * 0.27);
  L.group.add(tactile);
  const yellow = new THREE.Mesh(new THREE.PlaneGeometry(67, 0.22), L.M.yellowLine);
  yellow.rotation.x = -Math.PI / 2;
  yellow.position.set(0, 0.012, zEdge + dir * 0.78);
  L.group.add(yellow);
  // faixa de perigo na face da plataforma (borda)
  const fascia = new THREE.Mesh(new THREE.PlaneGeometry(67, 0.18), L.M.hazard);
  fascia.position.set(0, -0.09, zEdge - dir * 0.006);
  if (dir > 0) fascia.rotation.y = Math.PI;
  L.group.add(fascia);
}

function bigNumber(L, n, x, z) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d');
  ctx.font = '900 100px "Segoe UI", Arial';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(230,226,214,0.75)';
  ctx.fillText(n, 64, 70);
  const t = new THREE.CanvasTexture(c);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.8),
    new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.8 }));
  m.rotation.x = -Math.PI / 2;
  m.position.set(x, 0.014, z);
  L.group.add(m);
}

// ============================================================
function buildPlatform1(L) {
  const { M } = L;

  edgeStrips(L, -4, 1);
  bigNumber(L, '1', -20, -1.8);

  // ---------- cobertura (canopy) ----------
  const roof = L.box(67, 0.22, 13.4, M.metalDark, 0, 6.14, 2.9, { collide: false, cast: true });
  // vigas transversais
  for (let x = -32; x <= 32; x += 8) {
    L.box(0.22, 0.45, 13.4, M.metalMid, x, 5.78, 2.9, { collide: false, cast: false });
  }
  // vigas longitudinais
  for (const z of [-2.6, 2.9, 7.5]) {
    L.box(67, 0.28, 0.18, M.metalMid, 0, 5.85, z, { collide: false });
  }
  // fachada sul da cobertura
  L.box(67, 0.8, 0.14, M.metalMid, 0, 6.35, -3.82, { collide: false, cast: true });
  P.wallSign(L, L.signTex('PLATFORM 1', '#ffffff', '#123055'), 3.4, 0.62, -8, 6.35, -3.92, Math.PI);
  P.wallSign(L, L.signTex('LAST TRAIN · 23:40', '#ffb03a', '#123055'), 3.4, 0.62, 12, 6.35, -3.92, Math.PI);

  // ---------- pilares ----------
  for (let x = -28; x <= 28; x += 8) {
    L.box(0.45, 6.0, 0.45, M.metalMid, x, 3.0, 7.5, { los: true, cast: true });
    L.box(0.7, 0.25, 0.7, M.concSide, x, 0.12, 7.5, { collide: false });
    L.colBox(x, 3.0, 7.5, 0.5, 6.0, 0.5);
    // support arms
    L.box(0.18, 0.18, 2.6, M.metalMid, x, 5.35, 6.2, { collide: false });
  }

  // ---------- canopy lighting ----------
  P.tubeLight(L, -22, 5.45, 2.5, 1.8, 0, true, 0xffd9b0);
  P.tubeLight(L, -8, 5.45, 2.5, 1.8, 0, true, 0xffd9b0);
  P.tubeLight(L, 6, 5.45, 2.5, 1.8, 0, true, 0xffd9b0);
  P.tubeLight(L, 20, 5.45, 2.5, 1.8, 0, true, 0xffd9b0);
  for (const x of [-30, -15, 0, 13, 27]) {
    P.tubeLight(L, x, 5.45, 2.5, 1.8, 0, false);
  }
  // emergency light on the columns
  P.emergencyLight(L, -20, 3.2, 7.22, Math.PI);
  P.emergencyLight(L, 12, 3.2, 7.22, Math.PI);

  // ---------- furniture ----------
  P.bench(L, -24, 3.6, false);
  P.bench(L, -12, 3.6, false);
  P.bench(L, 10, 3.6, false);
  P.bench(L, 22, 3.6, false);
  P.bin(L, -26.5, 3.6);
  P.bin(L, 12.5, 3.6);
  P.bin(L, -16.5, 8.6);
  P.bin(L, 16.5, 8.6);
  P.kiosk(L, 20.5, 8.5);
  P.cratePile(L, 30.5, 5.2, '21');
  P.barrel(L, 32.5, 7.6);

  // ---------- clock and signs ----------
  P.platformClock(L, 0, 4.55, 2);
  P.hangingSign(L, L.signTex('PLATFORM 1', '#ffffff', '#123055'), 2.4, 0.6, -20, 4.5, 2.5, 5.7);
  P.hangingSign(L, L.signTex('PLATFORM 1', '#ffffff', '#123055'), 2.4, 0.6, 16, 4.5, 2.5, 5.7);

  // ---------- forgotten luggage near the wagons ----------
  L.box(0.55, 0.34, 0.24, M.crateDark, -15.8, 0.17, -4.6, { ry: 0.35 });
  L.box(0.5, 0.3, 0.22, M.plasticBlue, 13.6, 0.15, -4.7, { ry: -0.5 });

  // escada de acesso à via: desce da borda sul da plataforma 1
  // (strips: tactile glued to the edge, yellow line ahead)
}

// ============================================================
function buildPlatform2(L) {
  const { M } = L;

  edgeStrips(L, -9.5, -1);
  bigNumber(L, '2', -20, -12);

  // ---------- postes de luz ----------
  P.lampPost(L, -16, -12.5);
  P.lampPost(L, 14, -12.5);

  // ---------- furniture ----------
  P.bench(L, -6, -14.8, true);
  P.bench(L, 6, -14.8, true);
  P.bin(L, -3.5, -14.8);
  P.cratePile(L, 24, -14.2, '321');
  P.cratePile(L, -26, -14.5, '2');
  P.cratePile(L, 31, -15.5, '11');
  P.barrel(L, 26.5, -11.5);
  P.barrel(L, 27.7, -11.5);

  // ---------- signage ----------
  P.wallSign(L, L.signTex('PLATFORM 2', '#ffffff', '#123055'), 3.2, 0.6, -8, 2.9, -17.28, 0);
  P.wallSign(L, L.signTex('RESTRICTED ZONE', '#ff5f52', '#1a0a08'), 2.2, 0.5, -8, 3.75, -17.28, 0);
  P.wallSign(L, L.signTex('EXIT →', '#ffffff', '#1d4a2c'), 1.4, 0.42, 18, 2.9, -17.28, 0);
  P.emergencyLight(L, -30, 3.0, -17.25, 0);

  // detritos leves
  for (let i = 0; i < 5; i++) {
    L.box(0.3 + Math.random() * 0.3, 0.06, 0.25, M.crateDark,
      -30 + Math.random() * 60, 0.03, -11 - Math.random() * 5,
      { ry: Math.random() * 3, collide: false });
  }
}
