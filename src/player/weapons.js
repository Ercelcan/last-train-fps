// ============================================================
// WEAPON SYSTEM — 3 weapons, full procedural animations:
// equipar/desequipar, disparo, recarga, inspecionar, ADS, recuo,
// spread, sway, headbob, muzzle flash, shell ejection
// ============================================================
import * as THREE from 'three';
import { buildViewModel } from './weaponmodels.js';

export const WEAPONS = [
  {
    id: 'pistol', name: 'PX-9', dmg: 34, headMult: 2.2, rpm: 340, auto: false, pellets: 1,
    magSize: 12, reserveMax: Infinity, startReserve: Infinity,
    spreadHip: 1.15, spreadAds: 0.3, spreadPerShot: 0.5, spreadMove: 0.55,
    reloadTime: 1.75, adsFov: 58, adsSens: 0.62,
    kickPitch: 0.017, kickYaw: 0.005, kickBack: 0.05,
    range: 70, falloffStart: 999, falloffEnd: 1000, sound: 'pistol',
  },
  {
    id: 'rifle', name: 'VK-47', dmg: 23, headMult: 2.0, rpm: 730, auto: true, pellets: 1,
    magSize: 30, reserveMax: 210, startReserve: 120,
    spreadHip: 1.8, spreadAds: 0.6, spreadPerShot: 0.4, spreadMove: 0.75,
    reloadTime: 2.25, adsFov: 52, adsSens: 0.55,
    kickPitch: 0.0135, kickYaw: 0.006, kickBack: 0.042,
    range: 95, falloffStart: 999, falloffEnd: 1000, sound: 'rifle',
  },
  {
    id: 'shotgun', name: 'TG-12', dmg: 12, headMult: 1.6, rpm: 80, auto: false, pellets: 9,
    magSize: 6, reserveMax: 48, startReserve: 24,
    spreadHip: 4.6, spreadAds: 3.1, spreadPerShot: 0.25, spreadMove: 0.4,
    reloadTime: 2.7, adsFov: 62, adsSens: 0.7,
    kickPitch: 0.052, kickYaw: 0.013, kickBack: 0.11,
    range: 45, falloffStart: 9, falloffEnd: 28, sound: 'shotgun',
  },
];

function kf(p, pts) {
  if (p <= pts[0][0]) return pts[0][1];
  for (let i = 0; i < pts.length - 1; i++) {
    if (p <= pts[i + 1][0]) {
      const [t0, v0] = pts[i], [t1, v1] = pts[i + 1];
      const q = (p - t0) / (t1 - t0);
      const s = q * q * (3 - 2 * q);
      return v0 + (v1 - v0) * s;
    }
  }
  return pts[pts.length - 1][1];
}
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export class WeaponSystem {
  constructor(engine, input, audio, effects, player) {
    this.engine = engine;
    this.input = input;
    this.audio = audio;
    this.effects = effects;
    this.player = player;

    // ---- cena da viewmodel (renderizada por cima, sem clipping em paredes) ----
    this.viewScene = new THREE.Scene();
    this.viewScene.environment = engine.scene.environment;
    this.viewScene.environmentIntensity = 1.35;
    this.viewCamera = new THREE.PerspectiveCamera(58, engine.camera.aspect, 0.01, 12);
    const hemi = new THREE.HemisphereLight(0x9aa8c8, 0x2a2018, 1.5);
    const key = new THREE.DirectionalLight(0xfff2e0, 2.8);
    key.position.set(0.6, 1, 0.8);
    const rim = new THREE.DirectionalLight(0x6a86c8, 1.3);
    rim.position.set(-0.8, 0.2, -0.5);
    const fill = new THREE.DirectionalLight(0xffe8cf, 1.3);
    fill.position.set(0, 0.25, 1);
    this.viewScene.add(hemi, key, rim, fill);
    this.viewLight = new THREE.PointLight(0xffc46e, 0, 2.5, 2);
    this.viewLight.position.set(0.1, -0.02, -0.5);
    this.viewScene.add(this.viewLight);

    this.models = WEAPONS.map(w => {
      const vm = buildViewModel(w.id);
      vm.group.visible = false;
      this.viewScene.add(vm.group);
      return vm;
    });

    // ---- ammo state ----
    this.ammo = WEAPONS.map(w => ({
      mag: w.magSize,
      reserve: w.startReserve,
    }));

    this.cur = 0;
    this.state = 'draw';       // draw | idle | holster
    this.stateT = 0;
    this.nextIdx = -1;

    this.fireCd = 0;
    this.pumpT = 0;
    this.bloom = 0;
    this.reloading = false;
    this.reloadT = 0;
    this.reloadStep = 0;
    this.inspectT = -1;
    this.adsT = 0;
    this.flashT = 0;
    this.slideT = 0;           // slide/bolt animation
    this._prevLeft = false;
    this._prevFire = false;

    // molas de recuo (viewmodel)
    this.rec = { z: 0, vz: 0, rx: 0, vrx: 0 };
    // sway suavizado
    this.sway = { x: 0, y: 0, px: 0, py: 0 };

    this.ray = new THREE.Raycaster();
    this.ray.far = 120;

    // callbacks definidos pelo jogo
    this.cb = {
      getTargets: () => [],
      hitEnemy: () => { },
      hitBarrel: () => { },
      onShot: () => { },
      onKill: () => { },
    };

    window.addEventListener('resize', () => {
      this.viewCamera.aspect = engine.camera.aspect;
      this.viewCamera.updateProjectionMatrix();
    });
  }

  get def() { return WEAPONS[this.cur]; }
  get ammoState() { return this.ammo[this.cur]; }

  reset() {
    this.ammo = WEAPONS.map(w => ({ mag: w.magSize, reserve: w.startReserve }));
    this.cur = 0;
    this.state = 'draw';
    this.stateT = 0;
    this.reloading = false;
    this.inspectT = -1;
    this.adsT = 0;
    this.bloom = 0;
    this.fireCd = 0;
    this.pumpT = 0;
    this.models.forEach((m, i) => { m.group.visible = i === 0; });
  }

  sensMul() {
    return 1 - this.adsT * (1 - this.def.adsSens);
  }

  currentSpreadDeg() {
    const d = this.def;
    const base = d.spreadHip + (d.spreadAds - d.spreadHip) * this.adsT;
    const movePen = this.player.speed2D * d.spreadMove * (1 - this.adsT * 0.55);
    const airPen = this.player.grounded ? 0 : 1.4;
    return base + this.bloom + movePen + airPen;
  }

  addReserve(id, n) {
    const i = WEAPONS.findIndex(w => w.id === id);
    if (i < 0) return 0;
    const w = WEAPONS[i], a = this.ammo[i];
    if (!isFinite(w.reserveMax)) return 0; // pistol uses no reserve
    const before = a.reserve;
    a.reserve = Math.min(w.reserveMax, a.reserve + n);
    return a.reserve - before;
  }

  giveRandomAmmo() {
    // gives ammo to the weapon with the least reserve (rifle/shotgun)
    const opts = [1, 2].filter(i => WEAPONS[i].reserveMax !== Infinity);
    const pick = opts[Math.floor(Math.random() * opts.length)];
    const w = WEAPONS[pick];
    const got = this.addReserve(w.id, pick === 1 ? 20 : 6);
    return got > 0 ? `${w.name} +${got}` : null;
  }

  switchTo(i) {
    if (i === this.cur || this.state === 'holster' || i < 0 || i >= WEAPONS.length) return;
    if (this.reloading) { this.reloading = false; }
    this.state = 'holster';
    this.stateT = 0;
    this.nextIdx = i;
    this.inspectT = -1;
  }

  startReload() {
    const a = this.ammoState, d = this.def;
    if (this.reloading || this.state !== 'idle') return;
    if (a.mag >= d.magSize) return;
    if (a.reserve <= 0) return;
    this.reloading = true;
    this.reloadT = 0;
    this.reloadStep = 0;
    this.inspectT = -1;
  }

  startInspect() {
    if (this.state !== 'idle' || this.reloading || this.adsT > 0.3) return;
    this.inspectT = 0;
  }

  // ---------------- update ----------------
  update(dt, ctx) {
    const { look = { dx: 0, dy: 0 }, moveEnabled = true, targets } = ctx;
    const input = this.input;
    const alive = this.player.alive;

    // ---------- actions ----------
    if (alive && moveEnabled) {
      if (input.pressed('Digit1')) this.switchTo(0);
      if (input.pressed('Digit2')) this.switchTo(1);
      if (input.pressed('Digit3')) this.switchTo(2);
      const wheel = input.consumeWheel();
      if (wheel !== 0) {
        const n = (this.cur + (wheel > 0 ? 1 : -1) + WEAPONS.length) % WEAPONS.length;
        this.switchTo(n);
      }
      if (input.pressed('KeyR')) this.startReload();
      if (input.pressed('KeyI')) this.startInspect();

      // disparo
      const left = input.mouse.left;
      const edge = left && !this._prevLeft;
      this._prevLeft = left;
      const wantFire = this.def.auto ? left : edge;
      if (wantFire && this.fireCd <= 0 && this.pumpT <= 0 && !this.reloading && this.state === 'idle') {
        if (this.ammoState.mag > 0) {
          this.fire();
        } else {
          if (edge) this.audio.dryFire();
          this.startReload();
        }
      }
    } else {
      this._prevLeft = input.mouse.left;
    }

    // ---------- timers ----------
    this.fireCd = Math.max(0, this.fireCd - dt);
    this.pumpT = Math.max(0, this.pumpT - dt);
    this.flashT = Math.max(0, this.flashT - dt);
    this.slideT = Math.max(0, this.slideT - dt * 6);
    this.bloom = Math.max(0, this.bloom - dt * 4.2);

    // mola de recuo
    const K = 210, C = 21;
    this.rec.vz += (-K * this.rec.z - C * this.rec.vz) * dt;
    this.rec.z += this.rec.vz * dt;
    this.rec.vrx += (-K * this.rec.rx - C * this.rec.vrx) * dt;
    this.rec.rx += this.rec.vrx * dt;

    // ADS
    const wantAds = alive && moveEnabled && input.mouse.right && !this.reloading && this.state === 'idle' && this.pumpT <= 0;
    this.adsT += ((wantAds ? 1 : 0) - this.adsT) * (1 - Math.exp(-dt * 13));
    if (this.adsT < 0.001) this.adsT = 0;

    // estados de troca/equipar
    this.stateT += dt;
    if (this.state === 'holster' && this.stateT >= 0.26) {
      this.models[this.cur].group.visible = false;
      this.cur = this.nextIdx;
      this.models[this.cur].group.visible = true;
      this.state = 'draw';
      this.stateT = 0;
      this.reloading = false;
    } else if (this.state === 'draw' && this.stateT >= 0.42) {
      this.state = 'idle';
    }

    // recarga
    if (this.reloading) {
      this.reloadT += dt;
      const p = this.reloadT / this.def.reloadTime;
      const steps = this.def.id === 'shotgun'
        ? [[0.14, 3], [0.42, 0], [0.66, 1], [0.86, 3]]
        : [[0.12, 0], [0.48, 1], [0.78, 2]];
      while (this.reloadStep < steps.length && p >= steps[this.reloadStep][0]) {
        this.audio.reloadSound(steps[this.reloadStep][1]);
        this.reloadStep++;
      }
      if (p >= 1) {
        const need = this.def.magSize - this.ammoState.mag;
        const take = Math.min(need, this.ammoState.reserve);
        this.ammoState.mag += take;
        if (isFinite(this.ammoState.reserve)) this.ammoState.reserve -= take;
        this.reloading = false;
      }
    }

    // inspect
    if (this.inspectT >= 0) {
      this.inspectT += dt;
      if (this.inspectT > 2.3) this.inspectT = -1;
    }

    // ---------- sway ----------
    const swayTargetY = clamp(-look.dx * 2.6, -0.07, 0.07);
    const swayTargetX = clamp(-look.dy * 2.6, -0.06, 0.06);
    const sw = 1 - Math.exp(-dt * 9);
    this.sway.x += (swayTargetX - this.sway.x) * sw;
    this.sway.y += (swayTargetY - this.sway.y) * sw;
    // lag por movimento
    const p = this.player;
    const lagX = clamp(-p.vel.x * 0.006, -0.03, 0.03);
    const lagY = clamp(p.speed2D * 0.004, 0, 0.02);
    this.sway.px += (lagX - this.sway.px) * sw;
    this.sway.py += (lagY - this.sway.py) * sw;

    this.poseModel(dt);

    // flash
    const vm = this.models[this.cur];
    vm.flash.visible = this.flashT > 0 && alive;
    this.viewLight.intensity = this.flashT > 0 ? 2.2 * (this.flashT / 0.055) : 0;
  }

  // ---------------- disparo ----------------
  fire() {
    const d = this.def, a = this.ammoState;
    a.mag--;
    this.fireCd = 60 / d.rpm;
    this.bloom = Math.min(3.4, this.bloom + d.spreadPerShot);
    this.audio.gunshot(d.sound);
    this.audio.shellDrop();

    // recuo
    this.rec.vz += d.kickBack * 30;
    this.rec.vrx += d.kickPitch * 42;
    this.player.addKick(d.kickPitch, (Math.random() - 0.5) * d.kickYaw * 2, (Math.random() - 0.5) * 0.006);
    this.effects.shake(d.id === 'shotgun' ? 0.28 : d.id === 'rifle' ? 0.1 : 0.12);

    // flash visual (viewmodel + mundo)
    this.flashT = 0.055;
    const vm = this.models[this.cur];
    vm.flash.rotation.z = Math.random() * Math.PI * 2;
    const s = 0.75 + Math.random() * 0.7;
    vm.flash.scale.set(s, s, s);
    this.slideT = 1;
    if (d.id === 'shotgun') this.pumpT = 0.62;

    // world position (approximated in front of the camera)
    const cam = this.engine.camera;
    const camPos = new THREE.Vector3();
    cam.getWorldPosition(camPos);
    const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.quaternion);
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(cam.quaternion);
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(cam.quaternion);
    const muzzleWorld = camPos.clone()
      .addScaledVector(dir, 0.55)
      .addScaledVector(right, 0.09)
      .addScaledVector(up, -0.08);

    this.effects.muzzleFlash(muzzleWorld, dir, d.id === 'shotgun' ? 0xffb46e : 0xffd9a0);
    this.effects.ejectShell(
      camPos.clone().addScaledVector(dir, 0.3).addScaledVector(right, 0.24).addScaledVector(up, -0.1),
      right, up, this.player.pos.y
    );

    // ---------- projectiles ----------
    const spread = this.currentSpreadDeg() * Math.PI / 180;
    const targets = this.cb.getTargets();
    this.ray.far = d.range + 5;
    let anyHit = false;

    for (let pellet = 0; pellet < d.pellets; pellet++) {
      // direction with cone spread
      const tanS = Math.tan(spread / 2);
      const pd = dir.clone();
      pd.x += (Math.random() - 0.5) * 2 * tanS;
      pd.y += (Math.random() - 0.5) * 2 * tanS;
      pd.z += (Math.random() - 0.5) * 2 * tanS;
      pd.normalize();

      this.ray.set(camPos, pd);
      const hits = this.ray.intersectObjects(targets, true);
      let endPoint = camPos.clone().addScaledVector(pd, d.range);
      let hitInfo = null;

      if (hits.length) {
        const h = hits[0];
        endPoint = h.point.clone();
        // walks up the hierarchy looking for enemy/barrel reference
        let obj = h.object;
        while (obj && !hitInfo) {
          if (obj.userData && obj.userData.enemyRef) {
            hitInfo = { enemy: obj.userData.enemyRef, part: obj.userData.part || 'body', point: h.point, dist: h.distance, dir: pd.clone() };
          } else if (obj.userData && obj.userData.barrelRef) {
            hitInfo = { barrel: obj.userData.barrelRef, point: h.point, dist: h.distance };
          }
          obj = obj.parent;
        }
        // normal em mundo
        let n = pd.clone().negate();
        if (h.face) {
          n = h.face.normal.clone().transformDirection(h.object.matrixWorld);
        }
        if (hitInfo && hitInfo.enemy) {
          let dmg = d.dmg;
          if (d.falloffStart < 900) {
            dmg *= clamp(1 - (h.distance - d.falloffStart) / (d.falloffEnd - d.falloffStart), 0.25, 1);
          }
          const head = hitInfo.part === 'head';
          if (head) dmg *= d.headMult;
          hitInfo.dmg = dmg;
          hitInfo.head = head;
          this.cb.hitEnemy(hitInfo);
          this.effects.impact(h.point, n, 'flesh');
          anyHit = true;
        } else if (hitInfo && hitInfo.barrel) {
          this.cb.hitBarrel(hitInfo);
          this.effects.impact(h.point, n, 'metal');
        } else {
          // impacto no mundo
          const mat = h.object.material;
          const metal = mat && (mat.metalness > 0.5);
          this.effects.impact(h.point, n, metal ? 'metal' : 'world');
        }
      }
      // tracer
      this.effects.tracer(muzzleWorld, endPoint, d.id === 'shotgun' ? 0xffc98a : 0xffe2b0);
    }

    this.cb.onShot(muzzleWorld, d);
  }

  // ---------------- pose da viewmodel ----------------
  poseModel(dt) {
    const vm = this.models[this.cur];
    const g = vm.group;
    const d = this.def;
    const ads = this.adsT;
    const adsE = ads * ads * (3 - 2 * ads); // smoothstep

    // base hip↔ads
    const pos = new THREE.Vector3().lerpVectors(vm.hip.pos, vm.ads.pos, adsE);
    const rot = new THREE.Euler(
      vm.hip.rot.x + (vm.ads.rot.x - vm.hip.rot.x) * adsE,
      vm.hip.rot.y + (vm.ads.rot.y - vm.hip.rot.y) * adsE,
      vm.hip.rot.z + (vm.ads.rot.z - vm.hip.rot.z) * adsE,
    );

    // sway/bob (reduzidos no ADS)
    const damp = 1 - adsE * 0.8;
    rot.y += this.sway.y * damp;
    rot.x += this.sway.x * damp;
    pos.x += this.sway.px * damp * 0.5;
    pos.y += this.sway.py * damp * 0.3;

    // headbob
    const p = this.player;
    const bobA = p.bobAmp * damp * (p.grounded ? 1 : 0.2);
    pos.y += Math.sin(p.bobPhase * 2) * 0.011 * bobA;
    pos.x += Math.sin(p.bobPhase) * 0.009 * bobA;
    rot.z += Math.sin(p.bobPhase) * 0.02 * bobA;
    rot.x += Math.sin(p.bobPhase * 2) * 0.006 * bobA;

    // idle breathing
    const t = performance.now() / 1000;
    pos.y += Math.sin(t * 1.4) * 0.0022 * damp;
    rot.x += Math.sin(t * 1.1) * 0.0028 * damp;

    // recuo (mola)
    pos.z += this.rec.z;
    rot.x -= this.rec.rx;

    // ---------- estados ----------
    if (this.state === 'draw') {
      const q = clamp(this.stateT / 0.42, 0, 1);
      const e = 1 - Math.pow(1 - q, 3);
      pos.y += (e - 1) * 0.4;
      pos.z += (e - 1) * 0.18;
      rot.x += (e - 1) * -1.0;
      rot.z += (e - 1) * 0.3;
    } else if (this.state === 'holster') {
      const q = clamp(this.stateT / 0.26, 0, 1);
      const e = q * q;
      pos.y -= e * 0.4;
      pos.z += e * 0.18;
      rot.x += e * 1.0;
    }

    // recarga
    if (this.reloading) {
      const rp = clamp(this.reloadT / d.reloadTime, 0, 1);
      const tilt = kf(rp, [[0, 0], [0.18, 1], [0.78, 1], [1, 0]]);
      rot.x += 0.4 * tilt;
      rot.z += -0.14 * tilt;
      pos.y += -0.05 * tilt;
      pos.x += 0.02 * tilt;

      if (d.id === 'shotgun') {
        // bomba: dois cursos
        const pump1 = kf(rp, [[0.1, 0], [0.2, 1], [0.3, 0], [0.82, 0], [0.9, 1], [0.98, 0]]);
        vm.parts.pump.position.z = pump1 * 0.085;
      } else {
        // carregador: sai e entra
        const mag = vm.parts.mag;
        if (rp < 0.3) {
          mag.visible = true;
          const q = kf(rp, [[0.12, 0], [0.3, 1]]);
          mag.position.y = vm.parts.magHome.y - q * 0.17;
          mag.position.z = vm.parts.magHome.z + q * 0.02;
        } else if (rp < 0.46) {
          mag.visible = false;
        } else {
          mag.visible = true;
          const q = kf(rp, [[0.46, 1], [0.62, 0]]);
          mag.position.y = vm.parts.magHome.y - q * 0.17;
          mag.position.z = vm.parts.magHome.z + q * 0.02;
        }
        // ferrolho (pistol) / batida (rifle)
        if (d.id === 'pistol' && vm.parts.slide) {
          const sl = kf(rp, [[0.8, 0], [0.86, 1], [0.92, 0]]);
          vm.parts.slide.position.z = -sl * 0.04;
        } else {
          const slap = kf(rp, [[0.62, 0], [0.68, 1], [0.74, 0]]);
          rot.x -= slap * 0.12;
        }
      }
    } else {
      // fora de recarga: parte do carregador volta
      if (vm.parts.mag) {
        vm.parts.mag.visible = true;
        vm.parts.mag.position.copy(vm.parts.magHome);
      }
      if (vm.parts.slide) vm.parts.slide.position.z = -this.slideT * 0.035;
      if (vm.parts.pump) {
        // pump animated after the shot
        const pp = this.pumpT > 0 ? 1 - this.pumpT / 0.62 : 1;
        const pv = this.pumpT > 0 ? Math.sin(clamp((pp - 0.15) / 0.7, 0, 1) * Math.PI) : 0;
        vm.parts.pump.position.z = pv * 0.085;
      }
    }

    // inspect
    if (this.inspectT >= 0) {
      const ip = this.inspectT / 2.3;
      rot.y += kf(ip, [[0, 0], [0.18, -1.05], [0.5, 0.55], [0.72, -0.4], [1, 0]]) * (1 - adsE);
      rot.x += kf(ip, [[0, 0], [0.2, 0.3], [0.55, -0.15], [1, 0]]) * (1 - adsE);
      rot.z += kf(ip, [[0, 0], [0.3, 0.5], [0.7, -0.25], [1, 0]]) * (1 - adsE);
      pos.y += kf(ip, [[0, 0], [0.25, 0.07], [0.75, 0.05], [1, 0]]) * (1 - adsE);
      pos.x += kf(ip, [[0, 0], [0.3, -0.09], [1, 0]]) * (1 - adsE);
    }

    // morte: arma afunda
    if (!p.alive) {
      const q = clamp(this.player.deathT / 1.2, 0, 1);
      pos.y -= q * 0.5;
      rot.z += q * 0.9;
      rot.x += q * 0.4;
    }

    g.position.copy(pos);
    g.rotation.copy(rot);
  }

  // ---------------- render da viewmodel (chamado pelo engine) ----------------
  renderView() {
    const r = this.engine.renderer;
    r.autoClear = false;
    r.clearDepth();
    r.render(this.viewScene, this.viewCamera);
    r.autoClear = true;
  }

  getHud() {
    const a = this.ammoState;
    return {
      name: this.def.name,
      mag: a.mag,
      reserve: isFinite(a.reserve) ? a.reserve : '∞',
      spread: this.currentSpreadDeg(),
      ads: this.adsT > 0.5,
      low: a.mag <= Math.ceil(this.def.magSize * 0.25),
      empty: a.mag === 0,
    };
  }
}
