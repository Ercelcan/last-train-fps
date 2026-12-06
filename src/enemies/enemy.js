// ============================================================
// ENEMIES — procedural humanoid model with rig and animations
// (andar/correr, mirar, atirar, hit reaction, morte)
// O modelo olha para +Z local.
// ============================================================
import * as THREE from 'three';

const GEO = {
  capsuleArm: null,
};

function std(color, rough = 0.8, metal = 0.1) {
  return new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
}

export const TYPES = {
  grunt: {
    hp: 100, walk: 1.7, run: 4.1, scale: 1.0, score: 100,
    dmg: 5, burst: [2, 4], burstGap: [0.09, 0.12], attackCd: [1.8, 3.2],
    aimTime: 0.6, accuracy: 0.045, range: 32, preferred: [10, 22],
    drop: 0.34,
  },
  rusher: {
    hp: 75, walk: 2.1, run: 5.4, scale: 0.94, score: 150,
    meleeDmg: 9, meleeRange: 2.35, meleeWindup: 0.42,
    drop: 0.3,
  },
  heavy: {
    hp: 340, walk: 1.35, run: 2.7, scale: 1.14, score: 300,
    dmg: 8, burst: [4, 7], burstGap: [0.1, 0.13], attackCd: [2.2, 3.6],
    aimTime: 0.85, accuracy: 0.065, range: 36, preferred: [7, 16],
    armor: 0.72, drop: 0.55,
  },
};

// ------------------------------------------------------------
export function createEnemyModel(type) {
  const T = TYPES[type];
  const root = new THREE.Group();
  const mats = [];

  // ---- paleta por tipo ----
  const pal = type === 'grunt'
    ? { uni: 0x565f4c, vest: 0x3a3f46, accent: 0xc23b2e, skin: 0x2e3134, armor: 0x474d55 }
    : type === 'rusher'
      ? { uni: 0x4d3a5e, vest: 0x372c44, accent: 0x9a4bdd, skin: 0x2b2436, armor: 0x413452 }
      : { uni: 0x4a5158, vest: 0x31363c, accent: 0xd97a1f, skin: 0x2c2f33, armor: 0x6b5c48 };

  const mk = (color, rough = 0.8, metal = 0.1) => {
    const m = std(color, rough, metal);
    mats.push(m);
    return m;
  };
  const matUni = mk(pal.uni, 0.9, 0.05);
  const matVest = mk(pal.vest, 0.75, 0.15);
  const matArmor = mk(pal.armor, 0.5, 0.45);
  const matSkin = mk(pal.skin, 0.95, 0.02);
  const matAccent = new THREE.MeshStandardMaterial({
    color: 0x111111, emissive: pal.accent, emissiveIntensity: 1.6, roughness: 0.4,
  });
  mats.push(matAccent);
  const matGun = mk(0x1d2024, 0.45, 0.75);
  const matGunDark = mk(0x121417, 0.55, 0.6);

  const box = (w, h, d, m, x = 0, y = 0, z = 0) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    return mesh;
  };
  const cap = (r, len, m) => {
    const mesh = new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 3, 8), m);
    mesh.castShadow = true;
    return mesh;
  };

  // ---- quadril ----
  const hips = new THREE.Group();
  hips.position.y = 0.94 * T.scale;
  root.add(hips);
  hips.add(box(0.34, 0.24, 0.23, matVest, 0, 0, 0));
  hips.add(box(0.36, 0.06, 0.25, matArmor, 0, 0.08, 0)); // cinto

  // ---- torso ----
  const torso = new THREE.Group();
  torso.position.y = 0.1;
  hips.add(torso);
  torso.add(box(0.36, 0.24, 0.22, matUni, 0, 0.12, 0));      // abdome
  const chest = box(0.44, 0.34, 0.26, matUni, 0, 0.38, 0);   // peito
  torso.add(chest);
  torso.add(box(0.46, 0.3, 0.28, matVest, 0, 0.4, 0));       // colete
  if (type === 'heavy') {
    torso.add(box(0.5, 0.34, 0.1, matArmor, 0, 0.4, 0.16));  // placa frontal
    torso.add(box(0.5, 0.34, 0.08, matArmor, 0, 0.4, -0.16));
    // ombreiras
    for (const s of [-1, 1]) {
      const pad = box(0.16, 0.12, 0.24, matArmor, s * 0.28, 0.55, 0);
      pad.rotation.z = s * -0.3;
      torso.add(pad);
    }
  }
  // pouches no colete
  for (const px of [-0.12, 0, 0.12]) {
    torso.add(box(0.09, 0.12, 0.06, matVest, px, 0.32, 0.16));
  }
  // accent stripe (arm/shoulder)
  torso.add(box(0.1, 0.05, 0.1, matAccent, 0.24, 0.52, 0));
  if (type === 'grunt' || type === 'heavy') {
    torso.add(box(0.3, 0.36, 0.14, matVest, 0, 0.4, -0.2));  // mochila
  }

  // ---- head ----
  const headG = new THREE.Group();
  headG.position.y = 0.62;
  torso.add(headG);
  headG.add(box(0.09, 0.08, 0.09, matSkin, 0, -0.04, 0));   // neck
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.115, 12, 10), matSkin);
  head.position.y = 0.09;
  head.castShadow = true;
  headG.add(head);
  if (type === 'rusher') {
    // capuz
    const hood = new THREE.Mesh(new THREE.SphereGeometry(0.145, 10, 8), matUni);
    hood.position.y = 0.1;
    hood.scale.set(1, 1.08, 1.05);
    headG.add(hood);
    headG.add(box(0.1, 0.09, 0.06, matSkin, 0, 0.06, 0.1));
  } else {
    // capacete
    const helmet = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), matArmor);
    helmet.position.y = 0.1;
    helmet.castShadow = true;
    headG.add(helmet);
    headG.add(box(0.24, 0.02, 0.1, matArmor, 0, 0.115, 0.08)); // aba
  }
  // visor emissivo (cor do tipo)
  const visor = box(0.17, 0.05, 0.03, matAccent, 0, 0.085, 0.115);
  headG.add(visor);

  // ---- arms ----
  const arms = {};
  for (const s of [-1, 1]) {
    const shoulder = new THREE.Group();
    shoulder.position.set(s * 0.27, 0.5, 0);
    torso.add(shoulder);
    const upper = cap(0.055, 0.24, matUni);
    upper.position.y = -0.16;
    shoulder.add(upper);
    const elbow = new THREE.Group();
    elbow.position.y = -0.32;
    shoulder.add(elbow);
    const fore = cap(0.048, 0.22, type === 'heavy' ? matArmor : matSkin);
    fore.position.y = -0.14;
    elbow.add(fore);
    const hand = box(0.07, 0.09, 0.08, matSkin, 0, -0.29, 0);
    elbow.add(hand);
    arms[s === 1 ? 'R' : 'L'] = { shoulder, elbow, hand };
  }

  // ---- pernas ----
  const legs = {};
  for (const s of [-1, 1]) {
    const hipJ = new THREE.Group();
    hipJ.position.set(s * 0.115, -0.06, 0);
    hips.add(hipJ);
    const thigh = cap(0.075, 0.3, matUni);
    thigh.position.y = -0.21;
    hipJ.add(thigh);
    const knee = new THREE.Group();
    knee.position.y = -0.42;
    hipJ.add(knee);
    const shin = cap(0.06, 0.3, type === 'heavy' ? matArmor : matUni);
    shin.position.y = -0.19;
    knee.add(shin);
    const foot = box(0.11, 0.075, 0.26, matGunDark, 0, -0.4, 0.05);
    knee.add(foot);
    legs[s === 1 ? 'R' : 'L'] = { hipJ, knee, foot };
  }

  // ---- arma ----
  const gun = new THREE.Group();
  if (type === 'rusher') {
    // espingarda curta
    gun.add(box(0.06, 0.09, 0.42, matGun, 0, 0, 0.1));
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.3, 8), matGunDark);
    b.rotation.x = Math.PI / 2;
    b.position.set(0, 0.02, 0.4);
    gun.add(b);
    gun.add(box(0.05, 0.07, 0.16, matGunDark, 0, -0.02, -0.16));
  } else {
    // rifle / LMG
    const len = type === 'heavy' ? 0.72 : 0.6;
    gun.add(box(0.06, 0.1, len, matGun, 0, 0, len / 2 - 0.1));
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.34, 8), matGunDark);
    b.rotation.x = Math.PI / 2;
    b.position.set(0, 0.025, len + 0.02);
    gun.add(b);
    gun.add(box(0.05, 0.16, 0.08, matGunDark, 0, -0.11, 0.06)); // carregador
    if (type === 'heavy') {
      const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.05, 12), matGunDark);
      drum.rotation.z = Math.PI / 2;
      drum.position.set(0.02, -0.12, 0.02);
      gun.add(drum);
    }
    gun.add(box(0.05, 0.09, 0.2, matGunDark, 0, -0.02, -0.2)); // coronha
    gun.add(box(0.03, 0.05, 0.1, matAccent, 0, 0.07, len / 2)); // tactical sight? accent
  }
  const muzzle = new THREE.Object3D();
  muzzle.position.set(0, 0.02, type === 'rusher' ? 0.58 : 0.82);
  gun.add(muzzle);
  // initial pose: gun in right hand, resting (hip height)
  gun.position.set(0.16, 0.98, 0.3);
  gun.rotation.set(0.62, 0, 0);
  root.add(gun);

  // ---- hitboxes (invisible, raycastable) ----
  const hbMat = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
  const hbHead = new THREE.Mesh(new THREE.SphereGeometry(0.17 * T.scale, 8, 6), hbMat);
  hbHead.position.set(0, 0.72, 0);
  hbHead.userData.part = 'head';
  torso.add(hbHead);
  const hbBody = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.62, 0.4), hbMat);
  hbBody.position.set(0, 0.36, 0);
  hbBody.userData.part = 'body';
  torso.add(hbBody);
  const hbLegs = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.86, 0.36), hbMat);
  hbLegs.position.set(0, -0.5, 0);
  hbLegs.userData.part = 'body';
  hips.add(hbLegs);

  root.scale.setScalar(T.scale);
  root.traverse(o => { if (o.isMesh) o.frustumCulled = false; });

  return {
    root, hips, torso, headG, chest, arms, legs, gun, muzzle, visor,
    hitboxes: [hbHead, hbBody, hbLegs],
    mats, matAccent,
  };
}

// ------------------------------------------------------------
// Animations — called every frame with state parameters
export class EnemyRig {
  constructor(model) {
    this.m = model;
    this.walkPhase = Math.random() * 10;
    this.aimT = 0;         // 0 repouso, 1 mirando
    this.fireKick = 0;
    this.hurtT = -1;
    this.deathT = -1;
    this.deathAxis = new THREE.Vector3(1, 0, 0);
    this.deathFrom = new THREE.Euler();
    this.idleT = Math.random() * 10;
    this.limpSeed = Math.random() * 100;
  }

  // speed01: 0..1 (andar→correr); aiming: 0..1; pitch: mira
  animate(dt, speed01, aiming, pitch, moving) {
    const m = this.m;
    this.idleT += dt;

    // ---- morte ----
    if (this.deathT >= 0) {
      this.deathT += dt;
      const t = Math.min(this.deathT / 0.75, 1);
      const e = 1 - Math.pow(1 - t, 3);
      // tombar
      m.root.quaternion.setFromAxisAngle(this.deathAxis, e * Math.PI * 0.52);
      m.root.position.y = -e * 0.42;
      // corpo amolece
      m.hips.rotation.x = e * 0.25;
      m.torso.rotation.x = e * 0.2;
      m.headG.rotation.x = e * 0.5;
      const s = this.limpSeed;
      m.arms.L.shoulder.rotation.x = e * (0.6 + Math.sin(s) * 0.4);
      m.arms.R.shoulder.rotation.x = e * (0.4 + Math.cos(s) * 0.3);
      m.arms.L.shoulder.rotation.z = -e * 0.8;
      m.arms.R.shoulder.rotation.z = e * 0.7;
      m.legs.L.hipJ.rotation.x = e * 0.5;
      m.legs.R.hipJ.rotation.x = -e * 0.25;
      m.legs.L.knee.rotation.x = e * 0.9;
      m.legs.R.knee.rotation.x = e * 0.3;
      m.gun.rotation.x = 0.5 + e * 1.1;
      m.gun.position.y = 0.1 - e * 0.08;
      return;
    }

    // ---- locomotion ----
    const sp = speed01;
    if (moving && sp > 0.05) {
      this.walkPhase += dt * (4.2 + sp * 5.6);
    }
    const ph = this.walkPhase;
    const swing = (0.5 + sp * 0.55) * Math.min(sp * 2.2, 1);

    const legAmp = Math.sin(ph) * swing;
    const legB = Math.sin(ph + Math.PI) * swing;
    m.legs.L.hipJ.rotation.x = legAmp * 0.85;
    m.legs.R.hipJ.rotation.x = legB * 0.85;
    m.legs.L.knee.rotation.x = Math.max(0, -Math.sin(ph - 0.6)) * swing * 1.15 + 0.06;
    m.legs.R.knee.rotation.x = Math.max(0, -Math.sin(ph + Math.PI - 0.6)) * swing * 1.15 + 0.06;
    // hips sway
    m.hips.position.y = 0.94 - Math.abs(Math.sin(ph)) * 0.035 * sp - 0.0;
    m.hips.rotation.z = Math.sin(ph) * 0.045 * sp;
    m.hips.rotation.y = Math.sin(ph) * 0.08 * sp;
    m.torso.rotation.y = -Math.sin(ph) * 0.1 * sp;
    m.torso.rotation.x = 0.06 + sp * 0.12;

    // ---- arms ----
    this.aimT += (aiming - this.aimT) * Math.min(1, dt * 9);
    const a = this.aimT;
    // rest: swing opposite to the legs
    const restL = Math.sin(ph + Math.PI) * swing * 0.5;
    const restR = Math.sin(ph) * swing * 0.5;
    // aim: both arms forward pointing
    const aimPitch = -pitch;
    // direito (gatilho)
    m.arms.R.shoulder.rotation.x = THREE.MathUtils.lerp(restR * (1 - a), -1.42 + aimPitch * 0.8, a) + this.fireKick * 0.5;
    m.arms.R.shoulder.rotation.z = THREE.MathUtils.lerp(0.08, -0.12, a);
    m.arms.R.elbow.rotation.x = THREE.MathUtils.lerp(-0.25, -0.12 + aimPitch * 0.4, a);
    // esquerdo (suporte) — sobe à frente do receiver
    m.arms.L.shoulder.rotation.x = THREE.MathUtils.lerp(restL * (1 - a), -1.25 + aimPitch * 0.9, a);
    m.arms.L.shoulder.rotation.z = THREE.MathUtils.lerp(-0.08, 0.5, a);
    m.arms.L.elbow.rotation.x = THREE.MathUtils.lerp(-0.25, -0.55, a);
    m.arms.L.elbow.rotation.z = THREE.MathUtils.lerp(0, 0.35, a);

    // gun: rest (in hand, hip) vs aligned to torso while aiming
    m.gun.rotation.x = THREE.MathUtils.lerp(0.62 + (moving ? Math.sin(ph) * 0.06 : 0), aimPitch * 0.9, a);
    m.gun.rotation.y = THREE.MathUtils.lerp(0, 0, a);
    m.gun.position.set(
      THREE.MathUtils.lerp(0.16, 0.1, a),
      THREE.MathUtils.lerp(0.98, 1.38, a) + Math.sin(ph * 2) * 0.012 * sp * (1 - a),
      THREE.MathUtils.lerp(0.3, 0.45, a)
    );

    // idle breathing
    if (!moving && a < 0.5) {
      m.torso.rotation.x += Math.sin(this.idleT * 1.7) * 0.015;
      m.headG.rotation.y = Math.sin(this.idleT * 0.6) * 0.12;
    } else {
      m.headG.rotation.y = 0;
    }
    m.headG.rotation.x = -pitch * a * 0.6 + (this.hurtT >= 0 ? Math.sin(this.hurtT * 30) * 0.2 : 0);

    // ---- hit reaction ----
    if (this.hurtT >= 0) {
      this.hurtT += dt;
      const h = this.hurtT;
      if (h > 0.32) { this.hurtT = -1; }
      else {
        const fl = Math.sin(h / 0.32 * Math.PI);
        m.torso.rotation.x -= fl * 0.22;                       // bends backwards
        m.torso.rotation.y += fl * 0.1 * Math.sin(this.limpSeed); // subtle twist
        m.headG.rotation.x -= fl * 0.3;
      }
    }

    // ---- fire kick ----
    if (this.fireKick > 0) {
      this.fireKick = Math.max(0, this.fireKick - dt * 7);
      const fk = Math.sin(this.fireKick * Math.PI);
      m.gun.rotation.x -= fk * 0.22;
      m.gun.position.z -= fk * 0.05;
    }
  }

  hurt() { this.hurtT = 0; }

  die(fromDirWorld, rootYaw) {
    // fall axis perpendicular to the shot direction (in root space)
    const local = fromDirWorld && fromDirWorld.isVector3
      ? fromDirWorld.clone()
      : new THREE.Vector3(
        (fromDirWorld && fromDirWorld.x) || 0,
        (fromDirWorld && fromDirWorld.y) || 0,
        (fromDirWorld && fromDirWorld.z) || 1);
    const cos = Math.cos(-rootYaw), sin = Math.sin(-rootYaw);
    const lx = local.x * cos - local.z * sin;
    const lz = local.x * sin + local.z * cos;
    // tombar para longe da fonte: eixo = up × dirLocal
    this.deathAxis.set(lz, 0, -lx).normalize();
    if (this.deathAxis.lengthSq() < 0.01) this.deathAxis.set(1, 0, 0);
    this.deathT = 0;
  }
}
