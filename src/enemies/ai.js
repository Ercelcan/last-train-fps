// ============================================================
// ENEMY AI — patrol, perception (vision/hearing),
// chase, cover usage, burst fire, melee,
// hit reaction e morte.
// ============================================================
import * as THREE from 'three';
import { createEnemyModel, EnemyRig, TYPES } from './enemy.js';

const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _eye = new THREE.Vector3();
const _pEye = new THREE.Vector3();

const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

export class Enemy {
  constructor(type, scene, audio, effects) {
    this.type = type;
    this.T = TYPES[type];
    this.audio = audio;
    this.effects = effects;

    this.model = createEnemyModel(type);
    this.rig = new EnemyRig(this.model);
    this.root = this.model.root;
    this.root.userData.enemyRef = this;
    for (const hb of this.model.hitboxes) hb.userData.enemyRef = this;
    scene.add(this.root);

    this.pos = new THREE.Vector3();
    this.yaw = 0;
    this.vel = new THREE.Vector3();
    this.hp = this.T.hp;
    this.maxHp = this.T.hp;
    this.state = 'patrol';
    this.stateT = 0;
    this.speed01 = 0;
    this.moving = false;
    this.dead = false;
    this.despawn = false;
    this.removeT = -1;
    this.pitch = 0;
    this.aimBlend = 0;

    // perception
    this.seesPlayer = false;
    this.hasLastSeen = false;
    this.lastSeen = new THREE.Vector3();
    this.perceptT = Math.random() * 0.2;
    this.searchT = 0;

    // patrulha
    this.route = null;
    this.wpIdx = 0;
    this.waitT = 0;
    this.scanT = 0;

    // combate
    this.attackCd = rnd(0.8, 2);
    this.aimT = 0;
    this.burstLeft = 0;
    this.burstT = 0;
    this.preferred = rnd(this.T.preferred ? this.T.preferred[0] : 0, this.T.preferred ? this.T.preferred[1] : 0);

    // cobertura
    this.coverPoint = null;
    this.coverT = 0;
    this.peeking = false;
    this.peekT = rnd(0.6, 1.4);
    this.coverLife = 0;

    // mobilidade
    this.strafeDir = Math.random() < 0.5 ? 1 : -1;
    this.strafeT = rnd(1, 2.5);
    this.stuckT = 0;
    this._lastMoveCheck = new THREE.Vector3();
    this._checkT = 0;
    // perseguição forçada (pressão de onda): avança ao jogador mesmo sem vê-lo
    this.forced = false;
    this.bornT = 0;
    this.aggroDelay = 8;

    // melee
    this.meleeT = -1;
    this.meleeDone = false;

    // flash de dano
    this.flashT = 0;
    this._matBase = this.model.mats.map(m => ({ m, e: m.emissive.getHex(), i: m.emissiveIntensity }));

    // mira laser
    const lg = new THREE.BufferGeometry();
    lg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
    this.laser = new THREE.Line(lg, new THREE.LineBasicMaterial({
      color: 0xff3322, transparent: true, opacity: 0.55, depthWrite: false,
    }));
    this.laser.visible = false;
    this.laser.frustumCulled = false;
    scene.add(this.laser);

    // escala de dificuldade (definida pelo jogo)
    this.dmgMul = 1;
    this.accMul = 1;
    this.rateMul = 1;
  }

  spawnAt(p, route) {
    this.pos.copy(p);
    this.root.position.copy(p);
    this.route = route;
    this.wpIdx = 0;
    this.yaw = Math.random() * Math.PI * 2;
    this._lastMoveCheck.copy(p);
    this.forced = false;
  }

  // pressão de onda: para de patrulhar e vem até o jogador
  forceChase() {
    if (this.dead || this.state !== 'patrol') return;
    this.forced = true;
    this.state = 'chase';
    this.stateT = 0;
    this.searchT = 0;
    this.hasLastSeen = false;
  }

  get eye() { return _eye.set(this.pos.x, this.pos.y + 1.5 * this.T.scale, this.pos.z); }

  // ---------------- dano ----------------
  takeDamage(dmg, dirWorld, head) {
    if (this.dead) return false;
    let d = dmg;
    if (this.T.armor && !head) d *= this.T.armor;
    this.hp -= d;
    this.flashT = 0.14;
    // hit reaction
    if (Math.random() < (this.type === 'heavy' ? 0.22 : 0.4)) this.rig.hurt();
    // pequeno knockback
    this.vel.x += dirWorld.x * 0.7;
    this.vel.z += dirWorld.z * 0.7;
    // reacts: knows where the shooter is
    this.alertNear(dirWorld);
    if (this.hp <= 0) {
      this.die(dirWorld);
      return true;
    }
    return false;
  }

  alertNear(dirWorld) {
    if (this.dead) return;
    if (this.state === 'patrol' || this.state === 'alert') {
      this.state = 'alert';
      this.stateT = 0;
      this.waitT = 0.55;
      this.hasLastSeen = true;
      this.lastSeen.copy(this.pos).addScaledVector(dirWorld, -8);
      // dirWorld points from the shooter? we assume dir = shot direction
    } else if (this.state !== 'chase') {
      this.state = 'chase';
      this.stateT = 0;
    }
  }

  hearShot(shooterPos) {
    if (this.dead) return;
    if (this.state === 'patrol' || this.state === 'alert') {
      this.state = 'alert';
      this.stateT = 0;
      this.waitT = 0.5;
      this.hasLastSeen = true;
      this.lastSeen.copy(shooterPos);
    }
  }

  die(dirWorld) {
    this.dead = true;
    this.state = 'dead';
    this.removeT = 13;
    this.rig.die(dirWorld, this.yaw);
    this.laser.visible = false;
    this.audio.enemyDeath();
  }

  // ---------------- perception ----------------
  perceive(ctx) {
    const p = ctx.player;
    const rays = ctx.rays;
    this.seesPlayer = false;
    if (!p || !p.alive) return;
    const dist = this.pos.distanceTo(p.pos);
    if (dist > 42) return;
    _pEye.set(p.pos.x, p.pos.y + 1.5, p.pos.z);
    const toP = Math.atan2(p.pos.x - this.pos.x, p.pos.z - this.pos.z);
    let dYaw = Math.abs(toP - this.yaw);
    if (dYaw > Math.PI) dYaw = Math.PI * 2 - dYaw;
    if (dist > 6 && dYaw > 1.15) return; // outside the vision cone
    if (dist > 38) return;
    if (rays.hasLOS(this.eye, _pEye)) {
      const first = !this.seesPlayer && this.state !== 'chase';
      this.seesPlayer = true;
      this.hasLastSeen = true;
      this.lastSeen.copy(p.pos);
      // só reseta o timer de reação na PRIMEIRA visão (saindo de patrol);
      // se resetasse a cada tick em 'alert', o timer nunca expiraria e o
      // inimigo ficaria congelado olhando o jogador para sempre
      if (first && this.state === 'patrol') {
        this.state = 'alert';
        this.stateT = 0;
        this.waitT = 0.35 + Math.random() * 0.3; // reaction time before engaging
        if (this.type !== 'heavy') this.audio.enemyAlert();
        ctx.onSpot && ctx.onSpot(this);
      }
    }
  }

  // ---------------- movimento ----------------
  moveToward(tx, tz, speed, dt, ctx) {
    const dx = tx - this.pos.x, dz = tz - this.pos.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.05) { this.moving = false; return true; }
    let dirX = dx / dist, dirZ = dz / dist;
    const rawX = dirX, rawZ = dirZ; // direção original (antes da desvia de obstáculos)

    // obstacle avoidance: tests rotated directions
    const clear = (ax, az) => {
      _v1.set(this.pos.x + ax * 1.05, this.pos.y + 1.0, this.pos.z + az * 1.05);
      if (ctx.world.pointInside(_v1)) return false;
      // ledge? check ground ahead
      const gy = ctx.world.groundY(this.pos.x + ax * 1.3, this.pos.z + az * 1.3, this.pos.y, 0.6);
      if (gy > -Infinity && this.pos.y - gy > 1.35) return false;
      return true;
    };
    if (!clear(dirX, dirZ)) {
      const offsets = [0.55, -0.55, 1.1, -1.1, 1.7, -1.7];
      let found = false;
      for (const off of offsets) {
        const c = Math.cos(off), s = Math.sin(off);
        const nx = dirX * c - dirZ * s, nz = dirX * s + dirZ * c;
        if (clear(nx, nz)) { dirX = nx; dirZ = nz; found = true; break; }
      }
      if (!found) { dirX = -dirX; dirZ = -dirZ; }
    }

    // integra
    this.pos.x += dirX * speed * dt;
    this.pos.z += dirZ * speed * dt;
    ctx.world.resolve(this.pos, 0.42, 1.65 * this.T.scale);
    this.moving = true;
    this.speed01 = Math.min(speed / this.T.run, 1);

    // gravity/ground
    this.vel.y -= 17.5 * dt;
    this.pos.y += this.vel.y * dt;
    if (this.vel.y <= 0) {
      // step climb: se há superfície subível à frente (borda de plataforma,
      // vagão, caixote), sobe e avança por cima em vez de ficar preso embaixo
      // — antes o inimigo caía na via e nunca subia de volta. O probe usa a
      // direção ORIGINAL (a desvia de obstáculos afasta a direção da parede).
      let st = -Infinity, sdx = rawX, sdz = rawZ;
      for (const off of [0, 0.5, -0.5]) {
        const c = Math.cos(off), s = Math.sin(off);
        const px = rawX * c - rawZ * s, pz = rawX * s + rawZ * c;
        const t = ctx.world.stepTop(this.pos.x + px * 0.55, this.pos.z + pz * 0.55, this.pos.y, 1.3);
        if (t > st) { st = t; sdx = px; sdz = pz; }
      }
      if (st > -Infinity && st > this.pos.y + 0.02) {
        const rise = Math.min(st - this.pos.y, 5.0 * dt);
        this.pos.y += rise;
        const adv = rise * 1.5; // avança sobre a borda na proporção que sobe
        this.pos.x += sdx * adv;
        this.pos.z += sdz * adv;
        this.vel.y = 0;
        if (st - this.pos.y < 0.05) {
          // assentou no topo: empurra o centro para dentro da borda,
          // senão o resolve() devolve o inimigo para fora da parede
          this.pos.y = st;
          this.pos.x += sdx * 0.6;
          this.pos.z += sdz * 0.6;
        }
      } else {
        const gy = ctx.world.groundY(this.pos.x, this.pos.z, this.pos.y, 0.55);
        if (gy > -Infinity && this.pos.y <= gy + 0.03) {
          this.pos.y = gy;
          this.vel.y = 0;
        }
      }
    }

    // trava: emperrou?
    this._checkT += dt;
    if (this._checkT > 0.9) {
      const moved = this.pos.distanceTo(this._lastMoveCheck);
      if (moved < 0.35 && speed > 0.5) {
        this.stuckT += this._checkT;
        if (this.stuckT > 1.0) {
          // desvia aleatoriamente
          const a = Math.atan2(dirZ, dirX) + (Math.random() < 0.5 ? 1.2 : -1.2);
          this.pos.x += Math.cos(a) * 0.5;
          this.pos.z += Math.sin(a) * 0.5;
          this.stuckT = 0;
        }
      } else this.stuckT = 0;
      this._lastMoveCheck.copy(this.pos);
      this._checkT = 0;
    }

    // yaw encara movimento
    const targetYaw = Math.atan2(dirX, dirZ);
    this.yaw = angleLerp(this.yaw, targetYaw, 1 - Math.exp(-dt * 8));
    return false;
  }

  facePoint(px, pz, dt, rate = 10) {
    const targetYaw = Math.atan2(px - this.pos.x, pz - this.pos.z);
    this.yaw = angleLerp(this.yaw, targetYaw, 1 - Math.exp(-dt * rate));
  }

  // ---------------- estados ----------------
  update(dt, ctx) {
    if (this.despawn) return;
    const p = ctx.player;

    // death: animation + fade + removal
    if (this.dead) {
      this.rig.animate(dt, 0, 0, 0, false);
      this.root.position.copy(this.pos);
      this.root.rotation.y = this.yaw;
      if (this.removeT > 0) {
        this.removeT -= dt;
        if (this.removeT <= 2.2 && this.removeT + dt > 2.2) {
          for (const { m } of this._matBase) { m.transparent = true; }
        }
        if (this.removeT <= 2.2) {
          const o = Math.max(0, this.removeT / 2.2);
          for (const { m } of this._matBase) m.opacity = o;
        }
        if (this.removeT <= 0) {
          this.despawn = true;
          ctx.scene.remove(this.root);
          ctx.scene.remove(this.laser);
        }
      }
      return;
    }

    // void guard: caiu do mapa? recupera para o spawn seguro mais próximo
    // (sem isso a onda nunca termina — o corpo cai para sempre)
    if (this.pos.y < -7) {
      let best = null, bd = Infinity;
      for (const sp of ctx.level.spawns) {
        const d = sp.pos.distanceToSquared(this.pos);
        if (d < bd) { bd = d; best = sp; }
      }
      if (best) this.pos.copy(best.pos); else this.pos.set(0, 0, 8);
      this.vel.set(0, 0, 0);
      this._lastMoveCheck.copy(this.pos);
      this.state = 'chase';
      this.stateT = 0;
      this.forced = true;
      this.coverPoint = null;
      this.peeking = false;
    }

    // throttled perception
    this.perceptT -= dt;
    if (this.perceptT <= 0) {
      this.perceptT = 0.16 + Math.random() * 0.1;
      this.perceive(ctx);
    }

    this.stateT += dt;
    this.attackCd -= dt * this.rateMul;
    this.coverT -= dt;
    this.strafeT -= dt;
    this.flashT = Math.max(0, this.flashT - dt);

    const distP = p ? this.pos.distanceTo(p.pos) : 999;
    // mira (pitch para o jogador)
    if (p) {
      const dy = (p.pos.y + 1.35) - (this.pos.y + 1.4 * this.T.scale);
      this.pitch = Math.atan2(dy, Math.max(distP, 0.5));
    }

    this.moving = false;

    switch (this.state) {
      case 'patrol': this.updatePatrol(dt, ctx); break;
      case 'alert': this.updateAlert(dt, ctx); break;
      case 'chase': this.updateChase(dt, ctx, distP); break;
      case 'attack': this.updateAttack(dt, ctx, distP); break;
      case 'cover': this.updateCover(dt, ctx, distP); break;
      case 'melee': this.updateMelee(dt, ctx, distP); break;
    }

    // animation
    this.root.position.copy(this.pos);
    this.root.rotation.y = this.yaw;
    const aimBlend = (this.state === 'attack' || this.state === 'cover' && this.peeking ||
      (this.state === 'chase' && this.seesPlayer && distP < this.T.range)) ? 1 : 0;
    this.rig.animate(dt, this.moving ? this.speed01 : 0, aimBlend, this.pitch, this.moving);
    this.updateFlash();
    this.updateLaser(ctx);
  }

  updateFlash() {
    if (this.flashT > 0) {
      const f = Math.min(this.flashT / 0.14, 1);
      for (const { m, e, i } of this._matBase) {
        m.emissive.setRGB(f * 0.9, f * 0.12, f * 0.08);
      }
    } else {
      for (const { m, e, i } of this._matBase) {
        m.emissive.setHex(e);
        m.emissiveIntensity = i;
      }
    }
  }

  updateLaser(ctx) {
    const show = !this.dead && (this.state === 'attack' || (this.state === 'cover' && this.peeking) || this.state === 'melee' && this.meleeT >= 0);
    this.laser.visible = show && !!ctx.player;
    if (!this.laser.visible) return;
    this.model.muzzle.updateWorldMatrix(true, false);
    this.model.muzzle.getWorldPosition(_v1);
    const p = ctx.player;
    _v2.set(p.pos.x, p.pos.y + 1.3, p.pos.z);
    _v2.x += (Math.random() - 0.5) * 0.25;
    _v2.y += (Math.random() - 0.5) * 0.25;
    const arr = this.laser.geometry.attributes.position.array;
    arr[0] = _v1.x; arr[1] = _v1.y; arr[2] = _v1.z;
    arr[3] = _v2.x; arr[4] = _v2.y; arr[5] = _v2.z;
    this.laser.geometry.attributes.position.needsUpdate = true;
  }

  updatePatrol(dt, ctx) {
    if (this.waitT > 0) {
      this.waitT -= dt;
      // olha em volta
      this.scanT += dt;
      this.yaw += Math.sin(this.scanT * 0.8) * dt * 0.8;
      return;
    }
    if (!this.route || !this.route.length) {
      this.scanT += dt;
      this.yaw += Math.sin(this.scanT * 0.5) * dt * 0.5;
      return;
    }
    const wp = this.route[this.wpIdx];
    const arrived = this.moveToward(wp.x, wp.z, this.T.walk, dt, ctx);
    if (arrived || this.pos.distanceTo(wp) < 0.9) {
      this.wpIdx = (this.wpIdx + 1) % this.route.length;
      this.waitT = rnd(0.8, 2.6);
      this.scanT = 0;
    }
  }

  updateAlert(dt, ctx) {
    this.waitT -= dt;
    if (this.hasLastSeen) this.facePoint(this.lastSeen.x, this.lastSeen.z, dt, 6);
    if (this.seesPlayer && this.waitT <= 0) { this.state = 'chase'; this.stateT = 0; return; }
    if (this.waitT <= 0) {
      this.state = 'chase';
      this.stateT = 0;
      this.coverT = 0;
    }
  }

  updateChase(dt, ctx, distP) {
    const p = ctx.player;
    const T = this.T;
    if (!p || !p.alive) { this.state = 'patrol'; return; }

    if (this.seesPlayer) {
      this.lastSeen.copy(p.pos);
      this.searchT = 0;
    } else {
      this.searchT += dt;
      if (this.searchT > 7 && !this.forced) {
        this.state = 'patrol';
        this.hasLastSeen = false;
        return;
      }
    }

    // rusher sempre vai pro corpo-a-corpo
    if (this.type === 'rusher') {
      const tgt = this.seesPlayer ? p.pos : (this.hasLastSeen ? this.lastSeen : p.pos);
      if (this.moveToward(tgt.x, tgt.z, T.run, dt, ctx)) { /* chegou */ }
      if (distP < T.meleeRange + 0.6 && this.seesPlayer) {
        this.state = 'melee';
        this.meleeT = T.meleeWindup;
        this.meleeDone = false;
      }
      return;
    }

    // keeps preferred distance
    let tx, tz, spd = T.run * 0.8;
    if (this.seesPlayer) {
      if (distP > this.preferred[1] || distP > T.range * 0.8) {
        tx = p.pos.x; tz = p.pos.z;
      } else if (distP < this.preferred[0] - 3) {
        // recua
        _v1.subVectors(this.pos, p.pos).setY(0).normalize();
        tx = this.pos.x + _v1.x * 5; tz = this.pos.z + _v1.z * 5;
        spd = T.walk * 1.4;
      } else {
        // orbita/strafe
        if (this.strafeT <= 0) { this.strafeDir *= -1; this.strafeT = rnd(1.4, 3); }
        _v1.subVectors(p.pos, this.pos).setY(0).normalize();
        tx = this.pos.x + -_v1.z * this.strafeDir * 3 + _v1.x * 0.5;
        tz = this.pos.z + _v1.x * this.strafeDir * 3 + _v1.z * 0.5;
        spd = T.walk * 1.3;
      }
      // decide ir para cobertura
      if (this.coverT <= 0 && distP > 7 && Math.random() < 0.5) {
        this.coverT = rnd(2.5, 4.5);
        const c = this.pickCover(ctx);
        if (c) {
          this.coverPoint = c;
          this.state = 'cover';
          this.stateT = 0;
          this.coverLife = 0;
          this.peekT = rnd(0.4, 1);
          return;
        }
      }
      // abre fogo
      if (this.attackCd <= 0 && distP < T.range && this.seesPlayer) {
        this.state = 'attack';
        this.stateT = 0;
        this.aimT = T.aimTime / this.rateMul;
        this.burstLeft = 0;
        this.burstT = 0;
        return;
      }
    } else if (this.hasLastSeen) {
      tx = this.lastSeen.x; tz = this.lastSeen.z;
      spd = T.run * 0.7;
      if (Math.hypot(tx - this.pos.x, tz - this.pos.z) < 1.5) {
        this.hasLastSeen = false;
        this.searchT = 0;
      }
    } else {
      tx = p.pos.x; tz = p.pos.z;
    }
    if (tx !== undefined) this.moveToward(tx, tz, spd, dt, ctx);
  }

  pickCover(ctx) {
    const p = ctx.player;
    let best = null, bestScore = -1e9;
    for (const c of ctx.level.covers) {
      const dSelf = c.pos.distanceTo(this.pos);
      if (dSelf > 20) continue;
      const dPlayer = c.pos.distanceTo(p.pos);
      if (dPlayer < 5.5 || dPlayer > 30) continue;
      // precisa estar oculta
      _v1.set(c.pos.x, c.pos.y + 1.4, c.pos.z);
      _v2.set(p.pos.x, p.pos.y + 1.4, p.pos.z);
      const hidden = !ctx.rays.hasLOS(_v1, _pEye.copy(_v2));
      let score = -Math.abs(dSelf - 6) - Math.abs(dPlayer - 14) * 0.8;
      if (hidden) score += 30;
      if (score > bestScore) { bestScore = score; best = c; }
    }
    return bestScore > 5 ? best : null;
  }

  updateCover(dt, ctx, distP) {
    const p = ctx.player;
    this.coverLife += dt;
    if (!p || !p.alive || distP < 4.5 || this.coverLife > 11) {
      this.coverPoint = null;
      this.state = 'chase';
      this.attackCd = rnd(0.3, 0.8);
      return;
    }
    if (!this.coverPoint) { this.state = 'chase'; return; }

    if (!this.peeking) {
      // repositions behind cover
      const back = _v1.copy(this.coverPoint.pos).addScaledVector(this.coverPoint.dir, -0.35);
      this.moveToward(back.x, back.z, this.T.walk * 1.2, dt, ctx);
      this.facePoint(p.pos.x, p.pos.z, dt, 5);
      this.peekT -= dt;
      if (this.peekT <= 0 && this.seesPlayer) {
        this.peeking = true;
        this.peekDur = rnd(0.9, 1.6);
        this.aimT = this.T.aimTime * 0.6 / this.rateMul;
      } else if (this.peekT <= -3) {
        // sees nothing: switches cover
        this.coverPoint = this.pickCover(ctx);
        this.coverLife = 0;
        this.peekT = rnd(0.5, 1);
      }
    } else {
      // peeking: steps out a bit and fires
      const open = _v1.copy(this.coverPoint.pos).addScaledVector(this.coverPoint.dir, 0.42);
      this.moveToward(open.x, open.z, this.T.walk * 1.6, dt, ctx);
      this.facePoint(p.pos.x, p.pos.z, dt, 8);
      this.peekDur -= dt;
      if (this.seesPlayer && this.attackCd <= 0 && distP < this.T.range) {
        this.state = 'attack';
        this.stateT = 0;
        this.aimT = this.T.aimTime * 0.55 / this.rateMul;
        this.burstLeft = 0;
        this.burstT = 0;
        this._fromCover = true;
        return;
      }
      if (this.peekDur <= 0) {
        this.peeking = false;
        this.peekT = rnd(0.8, 1.8);
      }
    }
  }

  updateAttack(dt, ctx, distP) {
    const p = ctx.player;
    const T = this.T;
    if (!p || !p.alive) { this.state = 'chase'; return; }

    this.facePoint(p.pos.x, p.pos.z, dt, 9);
    // keeps distance if too close
    if (distP < this.preferred[0] - 4) {
      _v1.subVectors(this.pos, p.pos).setY(0).normalize();
      this.moveToward(this.pos.x + _v1.x * 3, this.pos.z + _v1.z * 3, T.walk, dt, ctx);
    }

    if (this.aimT > 0) {
      // mirando (telegrafo com laser)
      this.aimT -= dt;
      if (!this.seesPlayer && this.stateT > 0.3) {
        this.endAttack(ctx);
        return;
      }
      if (this.aimT <= 0) {
        this.burstLeft = Math.round(rnd(T.burst[0], T.burst[1]));
        this.burstT = 0;
      }
      return;
    }

    // rajada
    if (this.burstLeft > 0) {
      this.burstT -= dt;
      if (this.burstT <= 0) {
        this.shootAtPlayer(ctx);
        this.burstLeft--;
        this.burstT = rnd(T.burstGap[0], T.burstGap[1]);
        if (this.burstLeft <= 0) this.endAttack(ctx);
      }
      return;
    }
  }

  endAttack(ctx) {
    const wasCover = this._fromCover;
    this._fromCover = false;
    this.attackCd = rnd(this.T.attackCd[0], this.T.attackCd[1]);
    if (wasCover) {
      this.state = 'cover';
      this.peeking = false;
      this.peekT = rnd(0.7, 1.5);
    } else {
      this.state = 'chase';
    }
    this.stateT = 0;
  }

  shootAtPlayer(ctx) {
    const p = ctx.player;
    if (!p) return;
    this.model.muzzle.updateWorldMatrix(true, false);
    this.model.muzzle.getWorldPosition(_v1);
    _v2.set(p.pos.x, p.pos.y + 1.3, p.pos.z);
    const dist = _v1.distanceTo(_v2);
    _v3.subVectors(_v2, _v1).normalize();
    // accuracy
    const acc = this.T.accuracy / this.accMul;
    _v3.x += (Math.random() - 0.5) * 2 * acc;
    _v3.y += (Math.random() - 0.5) * 2 * acc;
    _v3.z += (Math.random() - 0.5) * 2 * acc;
    _v3.normalize();

    this.audio.gunshot('enemy', dist);
    this.effects.muzzleFlash(_v1, _v3, 0xff9966);
    this.rig.fireKick = 1;

    // parede no caminho?
    const block = ctx.rays.blockDistance(_v1, _v3, dist + 1.5);
    const playerDist = this.pos.distanceTo(p.pos);
    if (block < dist - 0.4) {
      // erro: acerta a parede
      const hitP = _v1.clone().addScaledVector(_v3, block);
      this.effects.tracer(_v1, hitP, 0xff9966);
      const n = _v3.clone().negate();
      this.effects.impact(hitP, n, 'world');
      return;
    }
    this.effects.tracer(_v1, _v2.clone().addScaledVector(_v3, 0.4), 0xff9966);
    // acerto no jogador
    const dmg = this.T.dmg * this.dmgMul;
    const dir = ctx.onPlayerHit ? ctx.onPlayerHit(dmg, this.pos) : null;
  }

  updateMelee(dt, ctx, distP) {
    const p = ctx.player;
    const T = this.T;
    if (!p || !p.alive) { this.state = 'patrol'; return; }
    if (this.meleeT >= 0) {
      // investida
      this.meleeT -= dt;
      this.facePoint(p.pos.x, p.pos.z, dt, 12);
      if (this.meleeT <= 0 && !this.meleeDone) {
        this.meleeDone = true;
        if (distP < T.meleeRange + 0.7) {
          ctx.onPlayerHit && ctx.onPlayerHit(T.meleeDmg * this.dmgMul, this.pos);
          this.effects.shake(0.3);
        }
        this.attackCd = 0;
        this.meleeT = -1;
      }
      return;
    }
    this.attackCd -= dt;
    if (this.seesPlayer && distP > T.meleeRange) {
      this.moveToward(p.pos.x, p.pos.z, T.run, dt, ctx);
    } else if (distP <= T.meleeRange && this.attackCd <= 0) {
      this.meleeT = T.meleeWindup;
      this.meleeDone = false;
      this.attackCd = rnd(0.8, 1.4);
    } else if (!this.seesPlayer) {
      const tgt = this.hasLastSeen ? this.lastSeen : p.pos;
      this.moveToward(tgt.x, tgt.z, T.run * 0.8, dt, ctx);
      if (this.state === 'melee' && !this.seesPlayer && this.stateT > 8) this.state = 'chase';
    }
  }
}

function angleLerp(a, b, t) {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}
