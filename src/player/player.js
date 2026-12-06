// ============================================================
// PLAYER — FPS controller: movement, collision, camera, flashlight
// ============================================================
import * as THREE from 'three';

const EYE_STAND = 1.62, EYE_CROUCH = 0.98;
const H_STAND = 1.8, H_CROUCH = 1.2;
const RADIUS = 0.38;
const WALK = 4.6, SPRINT = 7.3, CROUCH_SPD = 2.4;
const GRAVITY = 17.5, JUMP_V = 5.5;

export class Player {
  constructor(engine, input, audio, effects) {
    this.engine = engine;
    this.input = input;
    this.audio = audio;
    this.effects = effects;
    this.world = engine.world;

    this.pos = new THREE.Vector3();      // feet
    this.vel = new THREE.Vector3();
    this.yaw = 0;
    this.pitch = 0;
    this.hp = 100;
    this.maxHp = 100;
    this.alive = true;

    this.grounded = true;
    this.crouching = false;
    this.eye = EYE_STAND;
    this.height = H_STAND;
    this.speed2D = 0;

    this.bobPhase = 0;
    this.bobAmp = 0;
    this._lastStepSign = 1;
    this.landDip = 0;
    this.kickPitch = 0; this.kickYaw = 0; this.kickRoll = 0;
    this.deathT = -1;
    this.onFootstep = null;
    this.onLand = null;

    // lanterna
    this.flashlight = new THREE.SpotLight(0xfff0d8, 0, 36, 0.46, 0.55, 1.3);
    // sempre visível na cena: alternar `visible` muda a contagem de luzes
    // e força recompilação de shaders (travadas). Só a intensidade muda.
    this.flashlight.visible = true;
    this.flashOn = false;
    const cam = engine.camera;
    cam.rotation.order = 'YXZ';
    this._flashTarget = new THREE.Object3D();
    this._flashTarget.position.set(0, 0, -1);
    cam.add(this.flashlight);
    cam.add(this._flashTarget);
    this.flashlight.position.set(0.15, -0.12, 0.02);
    this.flashlight.target = this._flashTarget;
  }

  spawn(sp) {
    this.pos.set(sp.x, sp.y, sp.z);
    this.vel.set(0, 0, 0);
    this.yaw = sp.yaw || 0;
    this.pitch = 0;
    this.hp = this.maxHp;
    this.alive = true;
    this.deathT = -1;
    this.grounded = true;
    this.crouching = false;
    this.kickPitch = this.kickYaw = this.kickRoll = 0;
  }

  toggleFlashlight() {
    this.flashOn = !this.flashOn;
    this.flashlight.intensity = this.flashOn ? 60 : 0;
    if (this.audio.ready) this.audio.uiClick();
    return this.flashOn;
  }

  addKick(pitch, yaw, roll = 0) {
    this.kickPitch += pitch;
    this.kickYaw += yaw;
    this.kickRoll += roll;
  }

  damage(amount, fromPos) {
    if (!this.alive) return null;
    this.hp -= amount;
    this.effects.shake(0.3 + amount * 0.012);
    this.audio.playerHurt();
    let dir = null;
    if (fromPos) {
      dir = Math.atan2(fromPos.x - this.pos.x, -(fromPos.z - this.pos.z)) - this.yaw;
    }
    if (this.hp <= 0) {
      this.hp = 0;
      this.alive = false;
      this.deathT = 0;
    }
    return dir;
  }

  heal(n) { this.hp = Math.min(this.maxHp, this.hp + n); }

  update(dt, ctx = {}) {
    const { look = { dx: 0, dy: 0 }, moveEnabled = true } = ctx;
    const input = this.input;

    // ---------- death: camera collapses ----------
    if (!this.alive) {
      this.deathT += dt;
      const t = Math.min(this.deathT / 1.1, 1);
      const e = t * t;
      this.eye = EYE_STAND + (0.32 - EYE_STAND) * e;
      const cam = this.engine.camera;
      cam.position.set(this.pos.x, this.pos.y + this.eye, this.pos.z);
      cam.rotation.set(this.pitch - 0.25 * e, this.yaw, 1.25 * e);
      return;
    }

    // ---------- olhar ----------
    if (moveEnabled) {
      const mul = ctx.lookMul !== undefined ? ctx.lookMul : 1;
      this.yaw -= look.dx * mul;
      this.pitch -= look.dy * mul;
      this.pitch = Math.max(-1.52, Math.min(1.52, this.pitch));
    }

    // ---------- movement intent ----------
    let ix = 0, iz = 0;
    if (moveEnabled) {
      if (input.down('KeyW')) iz -= 1;
      if (input.down('KeyS')) iz += 1;
      if (input.down('KeyA')) ix -= 1;
      if (input.down('KeyD')) ix += 1;
    }
    const moving = (ix !== 0 || iz !== 0);
    if (moving) {
      const l = Math.hypot(ix, iz);
      ix /= l; iz /= l;
    }

    // agachar
    const wantCrouch = moveEnabled && (input.down('ControlLeft') || input.down('ControlRight') || input.down('KeyC'));
    if (wantCrouch !== this.crouching) {
      this.crouching = wantCrouch;
      this.height = wantCrouch ? H_CROUCH : H_STAND;
    }
    const eyeTarget = this.crouching ? EYE_CROUCH : EYE_STAND;
    this.eye += (eyeTarget - this.eye) * Math.min(1, dt * 12);

    // sprint
    const forwardKey = input.down('KeyW');
    const sprinting = moveEnabled && input.down('ShiftLeft') && forwardKey && !this.crouching && (ctx.adsT || 0) < 0.3;
    const maxSpd = this.crouching ? CROUCH_SPD : (sprinting ? SPRINT : WALK);
    this.sprinting = sprinting && moving;

    // desired velocity (world space)
    const sin = Math.sin(this.yaw), cos = Math.cos(this.yaw);
    // camera forward on XZ: (-sin, -cos)
    const tx = (-sin * -iz + cos * ix) * maxSpd;
    const tz = (-cos * -iz - sin * ix) * maxSpd;

    const accel = this.grounded ? 42 : 9;
    this.vel.x += (tx - this.vel.x) * Math.min(1, accel * dt / Math.max(maxSpd, 1) * (moving ? 1 : 1.6));
    this.vel.z += (tz - this.vel.z) * Math.min(1, accel * dt / Math.max(maxSpd, 1) * (moving ? 1 : 1.6));
    if (!moving && this.grounded) {
      const fr = Math.max(0, 1 - 11 * dt);
      this.vel.x *= fr; this.vel.z *= fr;
    }

    // pulo
    if (moveEnabled && input.down('Space') && this.grounded && !this.crouching) {
      this.vel.y = JUMP_V;
      this.grounded = false;
    }

    // ---------- horizontal integration + collision ----------
    this.pos.x += this.vel.x * dt;
    this.pos.z += this.vel.z * dt;
    this.world.resolve(this.pos, RADIUS, this.height);

    // ---------- vertical ----------
    this.vel.y -= GRAVITY * dt;
    this.pos.y += this.vel.y * dt;

    if (this.vel.y <= 0) {
      const gy = this.world.groundY(this.pos.x, this.pos.z, this.pos.y, this.grounded ? 0.5 : 0.35);
      if (gy > -Infinity && this.pos.y <= gy + 0.02) {
        if (!this.grounded) {
          this.landDip = Math.min(0.16, Math.abs(this.vel.y) * 0.014);
          if (this.onLand) this.onLand();
        }
        this.pos.y = gy;
        this.vel.y = 0;
        this.grounded = true;
      } else {
        this.grounded = false;
      }
    } else {
      this.grounded = false;
    }

    // ---------- headbob + passos ----------
    this.speed2D = Math.hypot(this.vel.x, this.vel.z);
    if (this.grounded && this.speed2D > 0.6) {
      const freq = this.sprinting ? 2.0 : (this.crouching ? 1.2 : 1.55);
      this.bobPhase += dt * this.speed2D * freq;
      this.bobAmp += (Math.min(this.speed2D / WALK, 1.25) - this.bobAmp) * Math.min(1, dt * 8);
      const s = Math.sign(Math.sin(this.bobPhase * 2));
      if (s !== this._lastStepSign) {
        this._lastStepSign = s;
        // metal surface? (track or wagon interior)
        const metal = this.pos.y < -0.5 ||
          (this.pos.z > -8.1 && this.pos.z < -5.0 && Math.abs(this.pos.x + 15) < 7.2) ||
          (this.pos.z > -8.1 && this.pos.z < -5.0 && Math.abs(this.pos.x - 13) < 7.2);
        this.audio.footstep(metal);
      }
    } else {
      this.bobAmp += (0 - this.bobAmp) * Math.min(1, dt * 7);
    }
    this.landDip = Math.max(0, this.landDip - dt * 0.55);

    // ---------- kick (recovery) ----------
    const kd = Math.exp(-9 * dt);
    this.kickPitch *= kd; this.kickYaw *= kd; this.kickRoll *= kd;

    // ---------- camera ----------
    const bobY = Math.sin(this.bobPhase * 2) * 0.032 * this.bobAmp;
    const bobX = Math.sin(this.bobPhase) * 0.022 * this.bobAmp;
    // strafe lean
    const rightX = cos, rightZ = -sin;
    const strafe = this.vel.x * rightX + this.vel.z * rightZ;
    const roll = -strafe * 0.0042 + Math.sin(this.bobPhase) * 0.008 * this.bobAmp + this.kickRoll;

    const cam = this.engine.camera;
    // lateral bob in camera space
    cam.position.set(
      this.pos.x + bobX * rightX * 0.5,
      this.pos.y + this.eye + bobY - this.landDip,
      this.pos.z + bobX * rightZ * 0.5
    );
    cam.rotation.set(
      this.pitch + this.kickPitch + Math.sin(this.bobPhase * 2) * 0.004 * this.bobAmp,
      this.yaw + this.kickYaw,
      roll
    );

    // dynamic FOV
    const targetFov = ctx.targetFov !== undefined ? ctx.targetFov : (this.sprinting ? 81 : 75);
    if (Math.abs(cam.fov - targetFov) > 0.05) {
      cam.fov += (targetFov - cam.fov) * Math.min(1, dt * 9);
      cam.updateProjectionMatrix();
    }
  }
}
