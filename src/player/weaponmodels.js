// ============================================================
// MODELOS DE ARMAS (viewmodels procedurais, detalhados)
// Axis: gun points to -Z (camera forward)
// ============================================================
import * as THREE from 'three';

function mat(color, metalness, roughness, extra = {}) {
  return new THREE.MeshStandardMaterial({ color, metalness, roughness, ...extra });
}

const MATS = {
  gunmetal: mat(0x24272d, 0.88, 0.36),
  gunDark: mat(0x15171b, 0.72, 0.5),
  polymer: mat(0x1d1f24, 0.08, 0.88),
  wood: mat(0x5d4527, 0.05, 0.72),
  steel: mat(0x3a3f47, 0.92, 0.3),
  brass: mat(0xb08d3e, 0.9, 0.35),
  red: mat(0x7a1f16, 0.3, 0.6),
  sightDot: new THREE.MeshStandardMaterial({ color: 0x0a0f0a, emissive: 0x86ff9f, emissiveIntensity: 2.4 }),
};

function box(w, h, d, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  mesh.position.set(x, y, z);
  mesh.rotation.set(rx, ry, rz);
  return mesh;
}

function cyl(r, len, m, x = 0, y = 0, z = 0, seg = 10) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, seg), m);
  mesh.rotation.x = Math.PI / 2;
  mesh.position.set(x, y, z);
  return mesh;
}

// flash de disparo (cruz de planos aditivos)
function makeFlash() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 30);
  g.addColorStop(0, 'rgba(255,240,200,1)');
  g.addColorStop(0.35, 'rgba(255,190,90,0.8)');
  g.addColorStop(1, 'rgba(255,140,40,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  const m = new THREE.MeshBasicMaterial({
    map: tex, transparent: true, blending: THREE.AdditiveBlending,
    depthWrite: false, side: THREE.DoubleSide,
  });
  const grp = new THREE.Group();
  const p1 = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.22), m);
  const p2 = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.1), m);
  const p3 = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.3), m);
  p2.position.z = -0.06; p3.position.z = -0.06;
  grp.add(p1, p2, p3);
  grp.visible = false;
  return grp;
}

// ============================================================
// PX-9 — pistola
// ============================================================
function buildPistol() {
  const g = new THREE.Group();
  const parts = {};

  // ferrolho (move no disparo/recarga)
  const slide = new THREE.Group();
  slide.add(box(0.04, 0.046, 0.195, MATS.gunmetal, 0, 0.036, -0.05));
  // serras do ferrolho
  for (let i = 0; i < 5; i++) {
    slide.add(box(0.042, 0.03, 0.004, MATS.gunDark, 0, 0.036, 0.028 + i * 0.009));
  }
  // mira traseira
  slide.add(box(0.03, 0.012, 0.008, MATS.gunDark, 0, 0.064, 0.03));
  slide.add(box(0.007, 0.008, 0.009, MATS.sightDot, -0.011, 0.066, 0.03));
  slide.add(box(0.007, 0.008, 0.009, MATS.sightDot, 0.011, 0.066, 0.03));
  // cano
  slide.add(cyl(0.011, 0.03, MATS.steel, 0, 0.036, -0.155));
  g.add(slide);
  parts.slide = slide;

  // frame
  g.add(box(0.036, 0.03, 0.155, MATS.polymer, 0, 0.002, -0.035));
  // gatilho + guarda
  g.add(box(0.008, 0.026, 0.01, MATS.gunDark, 0, -0.026, -0.045));
  g.add(box(0.012, 0.006, 0.055, MATS.polymer, 0, -0.042, -0.055));
  g.add(box(0.012, 0.02, 0.006, MATS.polymer, 0, -0.033, -0.082));
  // empunhadura
  const grip = box(0.034, 0.1, 0.048, MATS.polymer, 0, -0.05, 0.028, 0.32);
  g.add(grip);
  // textura da empunhadura
  for (let i = 0; i < 4; i++) {
    g.add(box(0.036, 0.006, 0.04, MATS.gunDark, 0, -0.03 - i * 0.018, 0.032 + i * 0.006, 0.32));
  }
  // safety / lever
  g.add(box(0.042, 0.008, 0.014, MATS.steel, 0, 0.012, 0.012));

  // carregador (separa na recarga)
  const mag = new THREE.Group();
  mag.add(box(0.028, 0.085, 0.04, MATS.steel, 0, -0.05, 0.03, 0.32));
  mag.add(box(0.032, 0.008, 0.045, MATS.gunDark, 0, -0.094, 0.043, 0.32));
  g.add(mag);
  parts.mag = mag;
  parts.magHome = mag.position.clone();

  // mira dianteira
  g.add(box(0.008, 0.014, 0.008, MATS.gunDark, 0, 0.066, -0.135));
  g.add(box(0.005, 0.006, 0.009, MATS.sightDot, 0, 0.07, -0.135));

  // trilho da coronha
  g.add(box(0.02, 0.008, 0.05, MATS.gunDark, 0, -0.016, -0.09));

  return {
    group: g, parts,
    muzzle: new THREE.Object3D(),
    eject: new THREE.Object3D(),
    flash: makeFlash(),
    hip: { pos: new THREE.Vector3(0.15, -0.15, -0.42), rot: new THREE.Euler(0.02, 0.06, 0) },
    ads: { pos: new THREE.Vector3(0, -0.075, -0.58), rot: new THREE.Euler(0, 0, 0) },
    flashOffset: new THREE.Vector3(0, 0.036, -0.17),
    ejectOffset: new THREE.Vector3(0.03, 0.05, -0.06),
    scale: 1.0,
  };
}

// ============================================================
// VK-47 — rifle de assalto
// ============================================================
function buildRifle() {
  const g = new THREE.Group();
  const parts = {};

  // receiver
  g.add(box(0.052, 0.075, 0.36, MATS.gunmetal, 0, 0.005, -0.1));
  // topo flat com trilho Picatinny
  g.add(box(0.03, 0.012, 0.3, MATS.gunDark, 0, 0.048, -0.1));
  for (let i = 0; i < 9; i++) {
    g.add(box(0.034, 0.006, 0.012, MATS.steel, 0, 0.056, -0.23 + i * 0.032));
  }
  // ejection port
  g.add(box(0.01, 0.03, 0.07, MATS.gunDark, 0.028, 0.012, -0.08));
  // punho de carga
  g.add(box(0.03, 0.014, 0.02, MATS.steel, 0.035, 0.03, -0.03));

  // handguard com ranhuras
  g.add(box(0.048, 0.055, 0.24, MATS.polymer, 0, 0.005, -0.38));
  for (let i = 0; i < 5; i++) {
    g.add(box(0.05, 0.008, 0.03, MATS.gunDark, 0, 0.02 - (i % 2) * 0.03, -0.3 - i * 0.04));
  }
  // barrel + gas block + front sight
  g.add(cyl(0.0125, 0.34, MATS.steel, 0, 0.012, -0.5));
  g.add(box(0.028, 0.04, 0.045, MATS.gunDark, 0, 0.03, -0.5));
  g.add(cyl(0.008, 0.06, MATS.gunmetal, 0, 0.045, -0.47));
  // frebo-jogo (supressor de coice)
  const brake = cyl(0.018, 0.06, MATS.gunDark, 0, 0.012, -0.665);
  g.add(brake);
  for (let i = 0; i < 3; i++) {
    g.add(box(0.04, 0.006, 0.008, MATS.steel, 0, 0.012 + (i - 1) * 0.012, -0.65 + i * 0.012));
  }

  // coronha
  g.add(box(0.042, 0.075, 0.2, MATS.polymer, 0, -0.012, 0.17, -0.05));
  g.add(box(0.036, 0.03, 0.09, MATS.polymer, 0, 0.035, 0.13, -0.05)); // apoio de bochecha
  g.add(box(0.045, 0.09, 0.02, MATS.gunDark, 0, -0.015, 0.275));     // coronha final
  // punho pistola
  g.add(box(0.032, 0.095, 0.042, MATS.polymer, 0, -0.07, 0.005, 0.38));
  // gatilho
  g.add(box(0.008, 0.03, 0.012, MATS.gunDark, 0, -0.045, -0.035));
  g.add(box(0.012, 0.006, 0.06, MATS.polymer, 0, -0.062, -0.05));

  // carregador curvo (AK-like)
  const mag = new THREE.Group();
  mag.add(box(0.034, 0.1, 0.075, MATS.gunDark, 0, -0.055, 0, 0.18));
  mag.add(box(0.034, 0.09, 0.075, MATS.gunDark, 0, -0.135, 0.028, 0.42));
  mag.add(box(0.038, 0.012, 0.08, MATS.steel, 0, -0.178, 0.055, 0.42));
  mag.position.set(0, -0.03, -0.115);
  g.add(mag);
  parts.mag = mag;
  parts.magHome = mag.position.clone();

  // miras: dianteira + traseira
  g.add(box(0.01, 0.03, 0.012, MATS.gunDark, 0, 0.062, -0.585));
  g.add(box(0.005, 0.008, 0.008, MATS.sightDot, 0, 0.076, -0.585));
  g.add(box(0.036, 0.022, 0.014, MATS.gunDark, 0, 0.062, -0.02));
  g.add(box(0.006, 0.01, 0.012, MATS.sightDot, -0.012, 0.07, -0.02));
  g.add(box(0.006, 0.01, 0.012, MATS.sightDot, 0.012, 0.07, -0.02));

  // carry handle? no. tactical side light
  g.add(box(0.02, 0.025, 0.06, MATS.gunDark, -0.032, -0.01, -0.36));

  return {
    group: g, parts,
    muzzle: new THREE.Object3D(),
    eject: new THREE.Object3D(),
    flash: makeFlash(),
    hip: { pos: new THREE.Vector3(0.16, -0.16, -0.4), rot: new THREE.Euler(0.015, 0.05, 0) },
    ads: { pos: new THREE.Vector3(0, -0.07, -0.55), rot: new THREE.Euler(0, 0, 0) },
    flashOffset: new THREE.Vector3(0, 0.012, -0.7),
    ejectOffset: new THREE.Vector3(0.04, 0.03, -0.08),
    scale: 0.92,
  };
}

// ============================================================
// TG-12 — espingarda pump-action
// ============================================================
function buildShotgun() {
  const g = new THREE.Group();
  const parts = {};

  // receiver
  g.add(box(0.052, 0.08, 0.3, MATS.gunmetal, 0, 0.005, -0.08));
  // ejection port
  g.add(box(0.01, 0.035, 0.09, MATS.gunDark, 0.028, 0.015, -0.07));
  // cano
  g.add(cyl(0.0165, 0.46, MATS.steel, 0, 0.025, -0.44));
  // tubo do magazim
  g.add(cyl(0.0145, 0.42, MATS.gunDark, 0, -0.012, -0.42));
  // trava do tubo
  g.add(box(0.03, 0.05, 0.03, MATS.gunmetal, 0, 0.006, -0.62));
  // bomba (movimenta no pump)
  const pump = new THREE.Group();
  pump.add(box(0.052, 0.05, 0.13, MATS.wood, 0, -0.012, -0.36));
  for (let i = 0; i < 5; i++) {
    pump.add(box(0.054, 0.006, 0.012, MATS.gunDark, 0, -0.012, -0.31 - i * 0.024));
  }
  g.add(pump);
  parts.pump = pump;
  parts.pumpHome = pump.position.clone();

  // coronha de madeira
  g.add(box(0.045, 0.085, 0.22, MATS.wood, 0, -0.025, 0.16, -0.07));
  g.add(box(0.048, 0.1, 0.022, MATS.gunDark, 0, -0.035, 0.275));
  // punho
  g.add(box(0.034, 0.08, 0.045, MATS.wood, 0, -0.06, 0.035, 0.42));
  // gatilho
  g.add(box(0.008, 0.03, 0.012, MATS.gunDark, 0, -0.045, -0.02));
  g.add(box(0.012, 0.006, 0.055, MATS.gunmetal, 0, -0.06, -0.035));

  // mira contas (bead)
  g.add(new THREE.Mesh(new THREE.SphereGeometry(0.005, 8, 6), MATS.sightDot));
  g.children[g.children.length - 1].position.set(0, 0.045, -0.655);
  // calha da mira
  g.add(box(0.014, 0.012, 0.02, MATS.gunDark, 0, 0.048, -0.2));

  // saddle shotgun (cartuchos na lateral)
  const shellGeo = new THREE.CylinderGeometry(0.011, 0.011, 0.05, 8);
  shellGeo.rotateZ(Math.PI / 2);
  for (let i = 0; i < 4; i++) {
    const sh = new THREE.Mesh(shellGeo, i % 2 ? MATS.red : MATS.gunDark);
    sh.position.set(-0.03, 0.02, -0.02 + i * 0.032);
    g.add(sh);
  }
  g.add(box(0.012, 0.05, 0.16, MATS.polymer, -0.028, 0.005, 0.02)); // base do saddle

  return {
    group: g, parts,
    muzzle: new THREE.Object3D(),
    eject: new THREE.Object3D(),
    flash: makeFlash(),
    hip: { pos: new THREE.Vector3(0.17, -0.165, -0.4), rot: new THREE.Euler(0.02, 0.055, 0) },
    ads: { pos: new THREE.Vector3(0, -0.065, -0.58), rot: new THREE.Euler(0, 0, 0) },
    flashOffset: new THREE.Vector3(0, 0.025, -0.68),
    ejectOffset: new THREE.Vector3(0.04, 0.03, -0.07),
    scale: 0.95,
  };
}

export function buildViewModel(id) {
  const built = id === 'pistol' ? buildPistol() : id === 'rifle' ? buildRifle() : buildShotgun();
  const { group } = built;
  group.scale.setScalar(built.scale);
  // pontos de origem
  built.muzzle.position.copy(built.flashOffset);
  built.eject.position.copy(built.ejectOffset);
  built.flash.position.copy(built.flashOffset);
  group.add(built.muzzle, built.eject, built.flash);
  return built;
}

export { MATS as WEAPON_MATS };
