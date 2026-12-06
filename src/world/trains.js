// ============================================================
// RAILWAY — rails, sleepers, buffers, catenary, stairs
// and two explorable passenger wagons
// ============================================================
import * as THREE from 'three';

export function buildTrains(L) {
  const { M } = L;
  const RAIL_Y = -0.96;      // centro do trilho (topo -0.89)
  const RAIL_Z = [-5.8, -7.3];

  // ---------- dormentes (instanciado) ----------
  const sleeperGeo = new THREE.BoxGeometry(0.26, 0.12, 2.4);
  const xs = [];
  for (let x = -33.6; x <= -3.1; x += 0.65) xs.push(x);
  for (let x = 2.7; x <= 33.6; x += 0.65) xs.push(x);
  const inst = new THREE.InstancedMesh(sleeperGeo, M.sleeper, xs.length);
  const mtx = new THREE.Matrix4();
  xs.forEach((x, i) => {
    mtx.makeTranslation(x, -1.09, -6.55);
    inst.setMatrixAt(i, mtx);
  });
  inst.instanceMatrix.needsUpdate = true;
  inst.receiveShadow = true;
  L.group.add(inst);

  // ---------- trilhos ----------
  const railSegs = [
    { x0: -33.8, x1: -2.7 },
    { x0: 0.7, x1: 33.8 },
  ];
  for (const seg of railSegs) {
    const len = seg.x1 - seg.x0;
    const cx = (seg.x0 + seg.x1) / 2;
    for (const z of RAIL_Z) {
      L.box(len, 0.14, 0.09, M.rail, cx, RAIL_Y, z, { collide: false, cast: false });
      // brilho no topo do trilho
      L.box(len, 0.02, 0.07, M.railTop, cx, RAIL_Y + 0.075, z, { collide: false });
    }
  }

  // ---------- buffers (batentes de fim de via) ----------
  for (const bx of [-2.85, 0.85]) {
    L.box(0.16, 0.55, 0.16, M.metalDark, bx, -0.72, -6.15, {});
    L.box(0.16, 0.55, 0.16, M.metalDark, bx, -0.72, -6.95, {});
    L.box(0.14, 0.34, 1.15, M.hazard, bx, -0.5, -6.55, {});
  }

  // ---------- platform 1 → track stairs (center gap) ----------
  const stairX = -1;   // centro x[-2.5, 0.5]
  for (let i = 0; i < 8; i++) {
    const top = -0.1438 * (i + 1);
    const h = top + 1.2;
    L.box(3, h, 0.3, M.plate, stairX, top - h / 2, -4.15 - 0.3 * i, { recv: true });
  }
  // handrails
  for (const sx of [-2.55, 0.55]) {
    const railLen = Math.sqrt(2.55 * 2.55 + 1.2 * 1.2);
    const ang = Math.atan2(1.2, 2.55);
    L.box(0.05, 0.05, railLen, M.metalMid, sx, 0.62, -5.35, { rx: ang, collide: false });
    L.box(0.05, 1.0, 0.05, M.metalMid, sx, 0.55, -4.3, { collide: false });
    L.box(0.05, 1.0, 0.05, M.metalMid, sx, 0.05, -6.3, { collide: false });
  }
  // "VIA — MAINTENANCE ACCESS" sign at the stair entrance
  L.sign(L.signTex('VIA 1\nRESTRICTED ACCESS', '#c9c2ae', '#7a1f16'), 1.7, 0.55, stairX + 2.2, 1.6, -4.25, { ry: Math.PI });

  // ---------- catenary ----------
  for (const px of [-30, -19, -8, 3, 14, 25]) {
    L.box(0.16, 6.2, 0.16, M.metalDark, px, 3.1, -10.15, {});
    L.box(0.1, 0.1, 4.1, M.metalDark, px, 5.95, -8.1, { collide: false });
    const strut = L.box(0.07, 0.07, 2.1, M.metalDark, px, 5.35, -8.9, { collide: false });
    strut.rotation.x = -0.72;
    // isolador
    L.box(0.12, 0.12, 0.12, M.rubber, px, 5.85, -6.3, { collide: false });
  }
  // fios de contato
  for (const z of [-5.8, -7.3]) {
    const wire = new THREE.Mesh(
      new THREE.CylinderGeometry(0.015, 0.015, 68, 4),
      M.wire
    );
    wire.rotation.z = Math.PI / 2;
    wire.position.set(0, 5.78, z);
    L.group.add(wire);
  }

  // ---------- wagons ----------
  buildWagon(L, -15, 'A');
  buildWagon(L, 13, 'B');
}

// ============================================================
function buildWagon(L, cx, tag) {
  const { M } = L;
  const g = new THREE.Group();
  g.position.set(cx, 0, -6.55);
  L.group.add(g);

  const FLOOR = -0.05;      // wagon floor top
  const WALL_T = 0.12;
  const HZ = 1.45;          // metade da largura

  // piso + subchassi
  L.box(14, 0.5, 2.9, M.carFloor, 0, FLOOR - 0.25, 0, { parent: g, recv: true });
  L.box(13.6, 0.4, 2.3, M.carUnder, 0, -0.78, 0, { parent: g, collide: false });

  // bogies + rodas
  for (const bx of [-5, 5]) {
    L.box(2.3, 0.5, 2.1, M.carUnder, bx, -0.92, 0, { parent: g, collide: false });
    for (const wx of [-0.62, 0.62]) for (const wz of [-0.98, 0.98]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.12, 14), M.rail);
      wheel.rotation.x = Math.PI / 2;
      wheel.position.set(bx + wx, -0.79, wz);
      g.add(wheel);
    }
  }

  // side walls (lower band with door gaps, columns, glass, upper band)
  for (const side of [1, -1]) {
    const z = side * (HZ - WALL_T / 2);
    // lower band: two sections with center door (gap |x|<0.8)
    L.box(6.2, 1.1, WALL_T, M.carSkin, -3.9, FLOOR + 0.55, z, { parent: g, los: true, cast: true });
    L.box(6.2, 1.1, WALL_T, M.carSkin, 3.9, FLOOR + 0.55, z, { parent: g, los: true, cast: true });
    // banda superior
    L.box(14, 0.6, WALL_T, M.carSkin, 0, 2.25, z, { parent: g, los: true, cast: true });
    // colunas da janela
    for (const px of [-7, -5.45, -3.9, -2.35, -0.8, 0.8, 2.35, 3.9, 5.45, 7]) {
      L.box(0.14, 0.9, WALL_T, M.carSkin, px, 1.5, z, { parent: g, collide: false, cast: false });
    }
    // glass (between columns, except door gap)
    const posts = [-7, -5.45, -3.9, -2.35, -0.8, 0.8, 2.35, 3.9, 5.45, 7];
    for (let i = 0; i < posts.length - 1; i++) {
      if (posts[i] === -0.8) continue; // door gap
      const gw = posts[i + 1] - posts[i] - 0.14;
      const gx = (posts[i] + posts[i + 1]) / 2;
      L.box(gw, 0.88, 0.03, M.glass, gx, 1.5, z, { parent: g, collide: false });
    }
    // retracted sliding doors (decoration, outside the gap)
    for (const dx of [-1.35, 1.35]) {
      L.box(0.72, 1.95, 0.06, M.metalMid, dx, FLOOR + 0.98, side * (HZ + 0.05), { parent: g, collide: false });
      L.box(0.5, 0.55, 0.02, M.glass, dx, FLOOR + 1.45, side * (HZ + 0.09), { parent: g, collide: false });
    }
  }

  // paredes de extremidade
  for (const ex of [-7, 7]) {
    L.box(0.12, 2.6, 2.9, M.metalMid, ex, FLOOR + 1.3, 0, { parent: g, los: true, cast: true });
    // acoplamento
    L.box(0.5, 0.25, 0.25, M.carUnder, ex + Math.sign(ex) * 0.3, -0.55, 0, { parent: g, collide: false });
  }

  // teto + detalhes externos
  L.box(14, 0.14, 3.0, M.carRoof, 0, 2.62, 0, { parent: g, cast: true });
  for (const vx of [-4, 0, 4]) {
    L.box(0.9, 0.16, 0.7, M.metalDark, vx, 2.76, 0, { parent: g, collide: false });
  }
  L.box(1.7, 0.22, 1.3, M.metalDark, 0, 2.8, 0, { parent: g, collide: false });

  // letreiro de destino (plataforma side, +z local)
  const destTex = L.signTex(`CENTRAL · ${tag === 'A' ? '23:40' : '00:20'}`, '#ffb03a', '#120c02');
  L.sign(destTex, 1.9, 0.3, 0, 2.28, HZ + 0.08, { parent: g, ry: 0 });

  // ---------- interior ----------
  // assentos (6 fileiras por lado, exceto zona da porta)
  for (const side of [1, -1]) {
    for (const sx of [-5.7, -3.65, -1.6, 1.6, 3.65, 5.7]) {
      L.box(1.5, 0.12, 0.55, M.fabricSeat, sx, 0.42, side * 1.02, { parent: g });
      L.box(1.5, 0.78, 0.1, M.fabricSeat, sx, 0.86, side * 1.33, { parent: g });
      L.box(0.08, 0.48, 0.5, M.metalDark, sx - 0.7, 0.18, side * 1.02, { parent: g, collide: false });
      L.box(0.08, 0.48, 0.5, M.metalDark, sx + 0.7, 0.18, side * 1.02, { parent: g, collide: false });
      // colisor do banco (bloqueia passagem, topo abaixo do degrau)
      L.colBoxLocal(g, sx, 0.2, side * 1.05, 1.5, 0.55, 0.62);
    }
    // bagageiro
    L.box(12.6, 0.05, 0.42, M.metalMid, 0, 1.78, side * 1.16, { parent: g, collide: false });
    for (const sx of [-5.5, -2.5, 2.5, 5.5]) {
      L.box(0.04, 0.04, 0.42, M.metalMid, sx, 1.9, side * 1.24, { parent: g, collide: false });
    }
  }
  // luz interior + faixa luminosa
  L.box(9, 0.04, 0.16, M.tubeWarm, 0, 2.5, 0, { parent: g, collide: false });
  const interior = new THREE.PointLight(0xffd2a0, 10, 12, 2);
  interior.position.set(0, 2.1, 0);
  g.add(interior);
  L.addLight(interior);

  // bagagem esquecida (detalhe narrativo)
  L.box(0.52, 0.3, 0.22, M.crateDark, -4.6, 0.16, 0.55, { parent: g, ry: 0.4 });
  L.box(0.1, 0.16, 0.04, M.metalDark, -4.6, 0.38, 0.55, { parent: g, collide: false, ry: 0.4 });

  // wagon structural collision (world)
  L.colBoxLocal(g, 0, FLOOR - 0.25, 0, 14, 0.5, 2.9);          // piso
  for (const side of [1, -1]) {
    L.colBoxLocal(g, -3.9, FLOOR + 1.3, side * (HZ - 0.06), 6.2, 2.7, 0.12);
    L.colBoxLocal(g, 3.9, FLOOR + 1.3, side * (HZ - 0.06), 6.2, 2.7, 0.12);
  }
  L.colBoxLocal(g, -7, FLOOR + 1.3, 0, 0.12, 2.7, 2.9);        // extremidades
  L.colBoxLocal(g, 7, FLOOR + 1.3, 0, 0.12, 2.7, 2.9);
}
