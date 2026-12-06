// ============================================================
// REUSABLE PROPS — benches, bins, luminaires etc.
// ============================================================
import * as THREE from 'three';

// banco de plataforma (facing ±z apenas — colisor AABB)
export function bench(L, x, z, faceTrack = true) {
  const { M } = L;
  const ry = faceTrack ? Math.PI : 0; // encosto do lado oposto à via
  const dir = faceTrack ? -1 : 1;
  // pernas
  for (const lx of [-0.82, 0.82]) {
    L.box(0.09, 0.44, 0.5, M.metalDark, x + lx, 0.22, z, { collide: false });
  }
  // seat (3 slats)
  for (let i = 0; i < 3; i++) {
    L.box(1.9, 0.05, 0.15, M.wood, x, 0.46, z - 0.17 + i * 0.17, { collide: false });
  }
  // encosto
  for (let i = 0; i < 2; i++) {
    L.box(1.9, 0.11, 0.05, M.wood, x, 0.66 + i * 0.19, z + dir * 0.26, { collide: false });
  }
  // single collider
  L.colBox(x, 0.45, z, 1.95, 0.9, 0.62);
}

export function bin(L, x, z) {
  const { M } = L;
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.22, 0.72, 10), M.metalDark);
  body.position.set(x, 0.36, z);
  body.castShadow = true;
  L.group.add(body);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.025, 6, 14), M.chrome);
  rim.rotation.x = Math.PI / 2;
  rim.position.set(x, 0.72, z);
  L.group.add(rim);
  L.colBox(x, 0.36, z, 0.52, 0.72, 0.52);
}

export function planter(L, x, z) {
  const { M } = L;
  L.box(1.35, 0.55, 0.55, M.pot, x, 0.275, z, {});
  for (let i = 0; i < 3; i++) {
    const s = new THREE.Mesh(new THREE.IcosahedronGeometry(0.26 + Math.random() * 0.1, 0), M.foliage);
    s.position.set(x - 0.4 + i * 0.4, 0.68 + Math.random() * 0.12, z + (Math.random() - 0.5) * 0.15);
    s.rotation.set(Math.random(), Math.random(), Math.random());
    L.group.add(s);
  }
  L.colBox(x, 0.45, z, 1.4, 0.9, 0.6);
}

// vending machine (ry: 0 = front +z)
export function vending(L, x, z, ry = 0) {
  const { M } = L;
  L.box(0.95, 1.95, 0.8, M.metalDark, x, 0.975, z, { ry });
  const sw = Math.abs(Math.sin(ry)) > 0.5;
  L.colBox(x, 0.975, z, sw ? 0.8 : 0.95, 1.95, sw ? 0.95 : 0.8);
  // frente iluminada
  const fx = x + Math.sin(ry) * 0.41, fz = z + Math.cos(ry) * 0.41;
  L.box(0.7, 1.3, 0.04, M.screenOn, fx, 1.15, fz, { ry, collide: false });
  L.box(0.7, 0.18, 0.05, M.signGlow, fx, 1.86, fz, { ry, collide: false });
}

export function kiosk(L, x, z) {
  const { M } = L;
  L.box(2.3, 1.05, 0.75, M.woodLight, x, 0.525, z, {});
  L.box(2.4, 0.07, 0.85, M.metalDark, x, 1.09, z, { collide: false });
  // toldo
  const awn = L.box(2.4, 0.06, 1.15, M.redLamp, x, 2.35, z - 0.4, { collide: false });
  awn.material = new THREE.MeshStandardMaterial({ color: 0x7a2018, roughness: 0.8 });
  awn.rotation.x = 0.28;
  for (const px of [-1.05, 1.05]) {
    L.box(0.06, 1.3, 0.06, M.metalDark, x + px, 1.7, z - 0.85, { collide: false });
  }
  // CAFÉ 24H sign
  L.sign(L.signTex('CAFÉ · 24H', '#ffd9a0', '#241206'), 1.5, 0.42, x, 2.05, z - 0.44, { ry: Math.PI });
  L.box(1.6, 0.05, 0.05, M.tubeWarm, x, 1.14, z - 0.42, { collide: false });
  L.colBox(x, 0.6, z, 2.35, 1.2, 0.85);
}

// double-faced platform clock (z axis)
export function platformClock(L, x, y, z) {
  const { M } = L;
  const face = L.clockTex;
  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(0.44, 0.44, 0.12, 24),
    [M.metalDark, new THREE.MeshStandardMaterial({ map: face, emissiveMap: face, emissive: 0xffffff, emissiveIntensity: 0.55, roughness: 0.5 }),
     new THREE.MeshStandardMaterial({ map: face, emissiveMap: face, emissive: 0xffffff, emissiveIntensity: 0.55, roughness: 0.5 })]
  );
  body.rotation.x = Math.PI / 2;
  body.position.set(x, y, z);
  L.group.add(body);
  L.box(0.05, 6.0 - y - 0.4, 0.05, M.metalDark, x, (6.0 + y + 0.4) / 2 - 0.2, z, { collide: false });
}

// placa suspensa (dupla face) com hastes
export function hangingSign(L, tex, w, h, x, y, z, ceilY = 6) {
  const { M } = L;
  L.box(w + 0.1, h + 0.1, 0.07, M.metalDark, x, y, z, { collide: false });
  const mat = L.signMat(tex, 0.7);
  L.plane(w, h, mat, x, y, z + 0.045, {});
  L.plane(w, h, mat, x, y, z - 0.045, { ry: Math.PI });
  for (const hx of [-w * 0.35, w * 0.35]) {
    L.box(0.03, ceilY - y - h / 2, 0.03, M.metalDark, x + hx, (ceilY + y + h / 2) / 2, z, { collide: false });
  }
}

export function wallSign(L, tex, w, h, x, y, z, ry = 0) {
  const mat = L.signMat(tex, 0.55);
  L.plane(w, h, mat, x, y, z, { ry });
}

export function posterPlane(L, tex, w, h, x, y, z, ry = 0) {
  const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85 });
  L.plane(w, h, mat, x, y, z, { ry });
}

// pilha de caixotes (colisor = envolvente)
export function cratePile(L, x, z, layout = '321') {
  const { M } = L;
  let maxY = 0;
  const s = 0.62;
  for (let i = 0; i < layout.length; i++) {
    const lvl = parseInt(layout[i]);
    for (let j = 0; j < lvl; j++) {
      const cx = x + (j - (lvl - 1) / 2) * (s + 0.06);
      const cy = 0.05 + s / 2 + j * s;
      L.box(s, s, s, Math.random() < 0.5 ? M.crate : M.crateDark, cx, cy, z, { ry: (Math.random() - 0.5) * 0.3 });
      maxY = Math.max(maxY, cy + s / 2);
    }
  }
  L.colBox(x, maxY / 2, z, layout.length * (s + 0.06) + 0.3, maxY + 0.1, s + 0.25);
}

// explosive barrel — registered for area damage
export function barrel(L, x, z, y = 0) {
  const { M } = L;
  const g = new THREE.Group();
  g.position.set(x, y, z);
  L.group.add(g);
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.31, 0.92, 14), M.barrel);
  body.position.y = 0.46;
  body.castShadow = true;
  g.add(body);
  for (const ry of [0.24, 0.68]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.315, 0.02, 6, 16), M.metalDark);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = ry;
    g.add(ring);
  }
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.315, 0.315, 0.2, 14, 1, true), M.hazard);
  band.position.y = 0.46;
  g.add(band);
  const entry = { mesh: g, body, pos: new THREE.Vector3(x, y + 0.46, z), alive: true, radius: 5.5, damage: 95 };
  L.barrels.push(entry);
  g.traverse(o => { o.userData.barrelRef = entry; });
  entry.collider = L.colBox(x, y + 0.46, z, 0.62, 0.92, 0.62);
  entry.homeBox = entry.collider;
  return entry;
}

// ceiling luminaire (fluorescent tube) — with optional real light
export function tubeLight(L, x, y, z, len = 2.4, ry = 0, withLight = false, lightColor = 0xdfe8ff) {
  const { M } = L;
  L.box(len + 0.12, 0.1, 0.34, M.metalDark, x, y + 0.06, z, { ry, collide: false });
  const tube = L.box(len, 0.06, 0.22, M.tubeWhite.clone(), x, y, z, { ry, collide: false });
  if (withLight) {
    const pl = new THREE.PointLight(lightColor, 22, 15, 2);
    pl.position.set(x, y - 0.25, z);
    L.group.add(pl);
    L.addLight(pl);
    L.registerFlicker(pl, tube.material);
  }
  return tube;
}

// poste de luz de plataforma
export function lampPost(L, x, z) {
  const { M } = L;
  L.box(0.14, 5.4, 0.14, M.metalDark, x, 2.7, z, {});
  L.box(0.9, 0.08, 0.08, M.metalDark, x + 0.4, 5.35, z, { collide: false });
  const head = L.box(0.55, 0.12, 0.3, M.tubeWarm, x + 0.75, 5.26, z, { collide: false });
  const pl = new THREE.PointLight(0xffb46e, 26, 20, 2);
  pl.position.set(x + 0.75, 5.05, z);
  L.group.add(pl);
  L.addLight(pl);
  L.colBox(x, 2.7, z, 0.3, 5.4, 0.3);
  return head;
}

// emergency light box (pulses during waves)
export function emergencyLight(L, x, y, z, ry = 0) {
  const { M } = L;
  const boxMesh = L.box(0.34, 0.2, 0.14, M.metalDark, x, y, z, { ry, collide: false });
  const mat = M.redLamp.clone();
  const lens = L.box(0.26, 0.12, 0.05, mat, x + Math.sin(ry) * 0.09, y, z + Math.cos(ry) * 0.09, { ry, collide: false });
  const pl = new THREE.PointLight(0xff2a1a, 0, 13, 2);
  pl.position.set(x + Math.sin(ry) * 0.4, y, z + Math.cos(ry) * 0.4);
  L.group.add(pl);
  L.addLight(pl);
  L.registerEmergency(pl, mat);
  return boxMesh;
}

// security detector (gate)
export function detectorFrame(L, x, z) {
  const { M } = L;
  for (const s of [-0.55, 0.55]) {
    L.box(0.12, 2.05, 0.55, M.plasticBlue, x + s, 1.02, z, {});
  }
  L.box(1.35, 0.16, 0.55, M.plasticBlue, x, 2.12, z, {});
  L.box(0.2, 0.06, 0.2, M.signGlow, x, 2.02, z, { collide: false });
  L.colBox(x - 0.55, 1, z, 0.16, 2.05, 0.6);
  L.colBox(x + 0.55, 1, z, 0.16, 2.05, 0.6);
}

// painel de avisos com mapa
export function noticeBoard(L, x, y, z, ry = 0) {
  const { M } = L;
  L.box(1.7, 1.0, 0.08, M.metalDark, x, y, z, { ry, collide: false });
  L.plane(1.56, 0.86, L.signMat(L.mapTex, 0.4), x + Math.sin(ry) * 0.05, y, z + Math.cos(ry) * 0.05, { ry });
}

// estante industrial com caixotes
export function shelfUnit(L, x, z, ry = 0) {
  const { M } = L;
  const sw = Math.abs(Math.sin(ry)) > 0.5;
  const w = sw ? 0.7 : 2.6, d = sw ? 2.6 : 0.7;
  for (const cx of [-w / 2 + 0.05, w / 2 - 0.05]) for (const cz of [-d / 2 + 0.05, d / 2 - 0.05]) {
    L.box(0.07, 2.2, 0.07, M.metalMid, x + cx, 1.1, z + cz, { collide: false });
  }
  for (const sy of [0.35, 1.05, 1.75]) {
    L.box(w, 0.05, d, M.plate, x, sy, z, { collide: false });
    // random crates
    if (Math.random() < 0.8) {
      L.box(0.5, 0.4, 0.5, Math.random() < 0.5 ? M.crate : M.crateDark,
        x + (Math.random() - 0.5) * (w - 0.8), sy + 0.22, z + (Math.random() - 0.5) * (d - 0.8), { collide: false, ry });
    }
  }
  L.colBox(x, 1.1, z, w + 0.1, 2.2, d + 0.1);
}

// bancada de trabalho
export function workbench(L, x, z, ry = 0) {
  const { M } = L;
  L.box(2.4, 0.08, 0.7, M.woodLight, x, 0.9, z, { ry });
  for (const cx of [-1.1, 1.1]) {
    L.box(0.08, 0.86, 0.6, M.metalDark, x + Math.cos(ry) * cx, 0.43, z - Math.sin(ry) * cx, { collide: false });
  }
  L.box(0.3, 0.22, 0.25, M.metalMid, x + 0.7, 1.05, z, { ry, collide: false }); // morsa
  L.box(0.4, 0.12, 0.3, M.crateDark, x - 0.6, 1.0, z, { ry, collide: false });  // caixa ferramentas
  const sw = Math.abs(Math.sin(ry)) > 0.5;
  L.colBox(x, 0.5, z, sw ? 0.75 : 2.45, 1.0, sw ? 2.45 : 0.75);
}

// electrical panel with LEDs
export function electricalPanel(L, x, y, z, ry = 0) {
  const { M } = L;
  L.box(0.9, 1.2, 0.18, M.metalMid, x, y, z, { ry, collide: false });
  L.box(0.8, 1.1, 0.03, M.metalDark, x + Math.sin(ry) * 0.1, y, z + Math.cos(ry) * 0.1, { ry, collide: false });
  for (let i = 0; i < 4; i++) {
    const mat = new THREE.MeshStandardMaterial({
      color: 0x111111,
      emissive: i % 2 ? 0x39d353 : 0xffb03a,
      emissiveIntensity: 2,
    });
    L.box(0.05, 0.05, 0.02, mat, x + Math.sin(ry) * 0.12 - Math.cos(ry) * 0.25 + (i % 2) * 0.5 * Math.cos(ry),
      y + 0.35 - Math.floor(i / 2) * 0.15, z + Math.cos(ry) * 0.12 + Math.sin(ry) * 0.25 - (i % 2) * 0.5 * Math.sin(ry),
      { ry, collide: false });
  }
  // dutos
  L.box(0.08, y + 0.6 - 2.6, 0.08, M.metalDark, x, (y + 0.6 + 2.6) / 2 + 1.3, z - 0.1, { collide: false });
}

// hand ladder leaning on the wall
export function ladder(L, x, z, ry = 0) {
  const { M } = L;
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = ry;
  g.rotation.x = -0.18;
  L.group.add(g);
  for (const s of [-0.22, 0.22]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.05, 3.2, 0.05), M.metalMid);
    rail.position.set(s, 1.6, 0);
    g.add(rail);
  }
  for (let i = 0; i < 9; i++) {
    const rung = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.04, 0.04), M.metalMid);
    rung.position.set(0, 0.25 + i * 0.34, 0);
    g.add(rung);
  }
}

// mop bucket
export function mopBucket(L, x, z) {
  const { M } = L;
  L.box(0.34, 0.28, 0.24, M.plasticBlue, x, 0.14, z, { collide: false });
  const handle = L.box(0.03, 1.1, 0.03, M.wood, x + 0.1, 0.6, z, { collide: false });
  handle.rotation.z = 0.35;
}
