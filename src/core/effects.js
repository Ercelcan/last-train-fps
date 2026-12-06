// ============================================================
// EFFECTS — particles (2 Points fields), tracers, ejected shells,
// impact decals, shot/explosion lights, camera shake,
// poeira ambiente e chuva.
// ============================================================
import * as THREE from 'three';

function softCircleTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.4, 'rgba(255,255,255,0.65)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

function smokeTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d');
  // smoke: irregular circle
  for (let i = 0; i < 26; i++) {
    const a = Math.random() * Math.PI * 2, r = Math.random() * 16;
    const gx = 32 + Math.cos(a) * r, gy = 32 + Math.sin(a) * r;
    const g = x.createRadialGradient(gx, gy, 0, gx, gy, 14 + Math.random() * 10);
    g.addColorStop(0, 'rgba(255,255,255,0.16)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g;
    x.fillRect(0, 0, 64, 64);
  }
  return new THREE.CanvasTexture(c);
}

function decalTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(32, 32, 2, 32, 32, 30);
  g.addColorStop(0, 'rgba(8,8,10,0.95)');
  g.addColorStop(0.55, 'rgba(20,18,16,0.7)');
  g.addColorStop(1, 'rgba(30,28,26,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 64, 64);
  // rachaduras
  x.strokeStyle = 'rgba(10,10,12,0.8)';
  for (let i = 0; i < 7; i++) {
    x.lineWidth = Math.random() * 1.6 + 0.4;
    x.beginPath();
    x.moveTo(32, 32);
    const a = Math.random() * Math.PI * 2, l = 12 + Math.random() * 18;
    x.lineTo(32 + Math.cos(a) * l, 32 + Math.sin(a) * l);
    x.stroke();
  }
  return new THREE.CanvasTexture(c);
}

// ---------- particle field ----------
class ParticleField {
  constructor(scene, capacity, texture, blending, texture2 = null) {
    this.cap = capacity;
    this.count = 0;
    this.pos = new Float32Array(capacity * 3);
    this.col = new Float32Array(capacity * 3);
    this.size = new Float32Array(capacity);
    this.alpha = new Float32Array(capacity);
    // dados CPU
    this.vel = new Float32Array(capacity * 3);
    this.life = new Float32Array(capacity);
    this.maxLife = new Float32Array(capacity);
    this.size0 = new Float32Array(capacity);
    this.size1 = new Float32Array(capacity);
    this.grav = new Float32Array(capacity);
    this.drag = new Float32Array(capacity);
    this.col0 = new Float32Array(capacity * 3);
    this.col1 = new Float32Array(capacity * 3);
    this.free = [];
    for (let i = capacity - 1; i >= 0; i--) this.free.push(i);

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    geo.setAttribute('pcolor', new THREE.BufferAttribute(this.col, 3));
    geo.setAttribute('psize', new THREE.BufferAttribute(this.size, 1));
    geo.setAttribute('palpha', new THREE.BufferAttribute(this.alpha, 1));
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 500);

    const mat = new THREE.ShaderMaterial({
      uniforms: { uTex: { value: texture }, uScale: { value: 420 } },
      vertexShader: `
        attribute vec3 pcolor; attribute float psize; attribute float palpha;
        varying vec3 vColor; varying float vAlpha;
        uniform float uScale;
        void main(){
          vColor = pcolor; vAlpha = palpha;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = clamp(psize * (uScale / -mv.z), 1.0, 220.0);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        uniform sampler2D uTex;
        varying vec3 vColor; varying float vAlpha;
        void main(){
          vec4 t = texture2D(uTex, gl_PointCoord);
          if (t.a * vAlpha < 0.01) discard;
          gl_FragColor = vec4(vColor, t.a * vAlpha);
        }`,
      transparent: true,
      depthWrite: false,
      blending,
    });
    this.points = new THREE.Points(geo, mat);
    this.points.frustumCulled = false;
    this.geo = geo;
    scene.add(this.points);
  }

  spawn(o) {
    if (!this.free.length) return -1;
    const i = this.free.pop();
    const i3 = i * 3;
    this.pos[i3] = o.x; this.pos[i3 + 1] = o.y; this.pos[i3 + 2] = o.z;
    this.vel[i3] = o.vx; this.vel[i3 + 1] = o.vy; this.vel[i3 + 2] = o.vz;
    this.life[i] = 0;
    this.maxLife[i] = o.life;
    this.size0[i] = o.size0;
    this.size1[i] = o.size1 !== undefined ? o.size1 : o.size0 * 0.2;
    this.grav[i] = o.gravity || 0;
    this.drag[i] = o.drag !== undefined ? o.drag : 1.6;
    this.col0[i3] = o.c0[0]; this.col0[i3 + 1] = o.c0[1]; this.col0[i3 + 2] = o.c0[2];
    const c1 = o.c1 || o.c0;
    this.col1[i3] = c1[0]; this.col1[i3 + 1] = c1[1]; this.col1[i3 + 2] = c1[2];
    this.count++;
    return i;
  }

  update(dt) {
    let anyAlive = false;
    for (let i = 0; i < this.cap; i++) {
      if (this.life[i] >= this.maxLife[i]) {
        if (this.alpha[i] !== 0) { this.alpha[i] = 0; anyAlive = true; }
        continue;
      }
      anyAlive = true;
      this.life[i] += dt;
      const t = Math.min(this.life[i] / this.maxLife[i], 1);
      const i3 = i * 3;
      const dr = Math.max(0, 1 - this.drag[i] * dt);
      this.vel[i3] *= dr;
      this.vel[i3 + 1] = this.vel[i3 + 1] * dr - this.grav[i] * dt;
      this.vel[i3 + 2] *= dr;
      this.pos[i3] += this.vel[i3] * dt;
      this.pos[i3 + 1] += this.vel[i3 + 1] * dt;
      this.pos[i3 + 2] += this.vel[i3 + 2] * dt;
      this.col[i3] = this.col0[i3] + (this.col1[i3] - this.col0[i3]) * t;
      this.col[i3 + 1] = this.col0[i3 + 1] + (this.col1[i3 + 1] - this.col0[i3 + 1]) * t;
      this.col[i3 + 2] = this.col0[i3 + 2] + (this.col1[i3 + 2] - this.col0[i3 + 2]) * t;
      this.size[i] = this.size0[i] + (this.size1[i] - this.size0[i]) * t;
      // fast fade in, smooth fade out
      const aIn = Math.min(this.life[i] / 0.04, 1);
      const aOut = 1 - t * t;
      this.alpha[i] = aIn * aOut;
      if (this.life[i] >= this.maxLife[i]) {
        this.alpha[i] = 0;
        this.free.push(i);
      }
    }
    if (anyAlive) {
      this.geo.attributes.position.needsUpdate = true;
      this.geo.attributes.pcolor.needsUpdate = true;
      this.geo.attributes.psize.needsUpdate = true;
      this.geo.attributes.palpha.needsUpdate = true;
    }
  }
}

// ---------- sistema principal ----------
export class Effects {
  constructor(scene, world) {
    this.scene = scene;
    this.world = world; // CollisionWorld (for shell bounces)
    this.time = 0;

    this.sparks = new ParticleField(scene, 1400, softCircleTexture(), THREE.AdditiveBlending);
    this.smoke = new ParticleField(scene, 900, smokeTexture(), THREE.NormalBlending);

    // reusable shot light (always in scene: avoid shader recompiles)
    this.flashLight = new THREE.PointLight(0xffc46e, 0, 16, 2);
    scene.add(this.flashLight);
    this._flashT = 0;

    this.boomLight = new THREE.PointLight(0xff8a3a, 0, 34, 1.6);
    scene.add(this.boomLight);
    this._boomT = 0;

    // tracers
    this.tracers = [];
    const tracerGeo = new THREE.CylinderGeometry(0.014, 0.014, 1, 5, 1, true);
    tracerGeo.translate(0, 0.5, 0);
    tracerGeo.rotateX(Math.PI / 2); // aponta +Z
    for (let i = 0; i < 28; i++) {
      const m = new THREE.Mesh(tracerGeo, new THREE.MeshBasicMaterial({
        color: 0xffd9a0, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false,
      }));
      m.visible = false;
      m.frustumCulled = false;
      scene.add(m);
      this.tracers.push({ mesh: m, life: 0, max: 0.07 });
    }
    this._tracerIdx = 0;

    // ejected shells
    this.shells = [];
    const shellGeo = new THREE.CylinderGeometry(0.011, 0.011, 0.045, 6);
    shellGeo.rotateZ(Math.PI / 2);
    const shellMat = new THREE.MeshStandardMaterial({ color: 0xc9a24b, metalness: 0.9, roughness: 0.35 });
    for (let i = 0; i < 26; i++) {
      const m = new THREE.Mesh(shellGeo, shellMat);
      m.visible = false;
      scene.add(m);
      this.shells.push({ mesh: m, vel: new THREE.Vector3(), rot: new THREE.Vector3(), life: 0, floorY: 0, active: false });
    }
    this._shellIdx = 0;

    // decalques
    this.decals = [];
    const decalGeo = new THREE.PlaneGeometry(0.16, 0.16);
    const decalMat = new THREE.MeshBasicMaterial({
      map: decalTexture(), transparent: true, depthWrite: false,
      polygonOffset: true, polygonOffsetFactor: -4,
    });
    for (let i = 0; i < 56; i++) {
      const m = new THREE.Mesh(decalGeo, decalMat);
      m.visible = false;
      scene.add(m);
      this.decals.push(m);
    }
    this._decalIdx = 0;

    // poeira ambiente
    this._initDust();
    // chuva (opcional)
    this._initRain();

    // tremor
    this.trauma = 0;
    this.shakeEnabled = true;
    this._shakeT = 0;
    this._shakeOffset = new THREE.Euler();
  }

  _initDust() {
    const N = 340;
    const pos = new Float32Array(N * 3);
    this._dustVel = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 90;
      pos[i * 3 + 1] = Math.random() * 7;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 70 + 5;
      this._dustVel[i * 3] = (Math.random() - 0.5) * 0.12;
      this._dustVel[i * 3 + 1] = -0.02 - Math.random() * 0.05;
      this._dustVel[i * 3 + 2] = (Math.random() - 0.5) * 0.12;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xbba888, size: 0.035, transparent: true, opacity: 0.4,
      depthWrite: false, sizeAttenuation: true,
    });
    this.dust = new THREE.Points(geo, mat);
    this.dust.frustumCulled = false;
    this.scene.add(this.dust);
  }

  _initRain() {
    const N = 2600;
    const pos = new Float32Array(N * 3);
    this._rainPos = pos;
    this._rainN = N;
    for (let i = 0; i < N; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 100;
      pos[i * 3 + 1] = Math.random() * 26;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 90;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.ShaderMaterial({
      uniforms: {},
      vertexShader: `
        void main(){
          vec4 mv = modelViewMatrix * vec4(position,1.0);
          gl_PointSize = 26.0 * (60.0 / -mv.z);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        void main(){
          vec2 uv = gl_PointCoord;
          float streak = smoothstep(0.06, 0.0, abs(uv.x - 0.5)) * smoothstep(1.0, 0.25, uv.y) * 0.5;
          if (streak < 0.02) discard;
          gl_FragColor = vec4(0.62, 0.68, 0.78, streak);
        }`,
      transparent: true, depthWrite: false,
    });
    this.rain = new THREE.Points(geo, mat);
    this.rain.frustumCulled = false;
    this.rain.visible = false;
    this.scene.add(this.rain);
  }

  setQuality(q) {
    this.rain.visible = q >= 2;
    this.dust.visible = q >= 1;
  }

  // ---------- API de eventos ----------
  muzzleFlash(pos, dir, color = 0xffc46e) {
    this.flashLight.position.copy(pos).addScaledVector(dir, 0.3);
    this.flashLight.color.setHex(color);
    this.flashLight.intensity = 26;
    this._flashT = 0.055;
    // muzzle sparks
    for (let i = 0; i < 7; i++) {
      const sp = 5 + Math.random() * 9;
      const d = new THREE.Vector3(
        dir.x + (Math.random() - 0.5) * 0.5,
        dir.y + (Math.random() - 0.5) * 0.5,
        dir.z + (Math.random() - 0.5) * 0.5
      ).normalize();
      this.sparks.spawn({
        x: pos.x, y: pos.y, z: pos.z,
        vx: d.x * sp, vy: d.y * sp, vz: d.z * sp,
        life: 0.05 + Math.random() * 0.09,
        size0: 0.09, size1: 0.01,
        c0: [1, 0.85, 0.5], c1: [1, 0.4, 0.1],
        gravity: 2, drag: 5,
      });
    }
    // smoke (subtle: near the camera it must not become a cloud)
    for (let i = 0; i < 2; i++) {
      this.smoke.spawn({
        x: pos.x + dir.x * 0.45, y: pos.y + dir.y * 0.45, z: pos.z + dir.z * 0.45,
        vx: dir.x * 0.8 + (Math.random() - 0.5) * 0.4,
        vy: 0.5 + Math.random() * 0.4,
        vz: dir.z * 0.8 + (Math.random() - 0.5) * 0.4,
        life: 0.3 + Math.random() * 0.25,
        size0: 0.05, size1: 0.2,
        c0: [0.45, 0.42, 0.4], c1: [0.3, 0.29, 0.28],
        gravity: -0.4, drag: 2.2,
      });
    }
  }

  tracer(from, to, color = 0xffd9a0) {
    const tr = this.tracers[this._tracerIdx];
    this._tracerIdx = (this._tracerIdx + 1) % this.tracers.length;
    const dir = new THREE.Vector3().subVectors(to, from);
    const len = dir.length();
    if (len < 0.1) return;
    dir.divideScalar(len);
    tr.mesh.position.copy(from);
    tr.mesh.lookAt(to);
    tr.mesh.scale.set(1, 1, len);
    tr.mesh.material.color.setHex(color);
    tr.mesh.material.opacity = 0.9;
    tr.mesh.visible = true;
    tr.life = 0;
  }

  ejectShell(pos, right, up, floorY = 0) {
    const s = this.shells[this._shellIdx];
    this._shellIdx = (this._shellIdx + 1) % this.shells.length;
    s.mesh.position.copy(pos);
    s.vel.set(
      right.x * (1.6 + Math.random()) + (Math.random() - 0.5) * 0.4,
      1.4 + Math.random() * 0.8 + up.y * 0.4,
      right.z * (1.6 + Math.random()) + (Math.random() - 0.5) * 0.4
    );
    s.rot.set(Math.random() * 14, Math.random() * 14, Math.random() * 14);
    s.life = 0;
    s.floorY = floorY;
    s.active = true;
    s.mesh.visible = true;
  }

  impact(point, normal, kind = 'world') {
    // kind: world | metal | flesh
    if (kind === 'flesh') {
      for (let i = 0; i < 9; i++) {
        this.smoke.spawn({
          x: point.x, y: point.y, z: point.z,
          vx: (Math.random() - 0.5) * 2.6, vy: Math.random() * 2.2, vz: (Math.random() - 0.5) * 2.6,
          life: 0.3 + Math.random() * 0.35,
          size0: 0.07, size1: 0.14,
          c0: [0.55, 0.04, 0.05], c1: [0.3, 0.02, 0.03],
          gravity: 7, drag: 1.4,
        });
      }
      return;
    }
    const isMetal = kind === 'metal';
    // sparks
    const n = isMetal ? 12 : 7;
    for (let i = 0; i < n; i++) {
      const sp = 2.5 + Math.random() * 6;
      const d = new THREE.Vector3(
        normal.x + (Math.random() - 0.5) * 1.3,
        normal.y + (Math.random() - 0.5) * 1.3 + 0.3,
        normal.z + (Math.random() - 0.5) * 1.3
      ).normalize();
      this.sparks.spawn({
        x: point.x, y: point.y, z: point.z,
        vx: d.x * sp, vy: d.y * sp, vz: d.z * sp,
        life: 0.18 + Math.random() * 0.3,
        size0: isMetal ? 0.05 : 0.035, size1: 0.005,
        c0: [1, 0.9, 0.55], c1: [1, 0.35, 0.08],
        gravity: 9, drag: 1.2,
      });
    }
    // poeira do impacto
    for (let i = 0; i < 4; i++) {
      this.smoke.spawn({
        x: point.x, y: point.y, z: point.z,
        vx: normal.x * 0.8 + (Math.random() - 0.5) * 0.7,
        vy: normal.y * 0.8 + Math.random() * 0.5,
        vz: normal.z * 0.8 + (Math.random() - 0.5) * 0.7,
        life: 0.4 + Math.random() * 0.4,
        size0: 0.08, size1: 0.4,
        c0: [0.5, 0.47, 0.43], c1: [0.4, 0.38, 0.36],
        gravity: -0.3, drag: 2.4,
      });
    }
    this.decal(point, normal);
  }

  decal(point, normal) {
    const m = this.decals[this._decalIdx];
    this._decalIdx = (this._decalIdx + 1) % this.decals.length;
    m.position.copy(point).addScaledVector(normal, 0.012);
    const up = new THREE.Vector3(0, 1, 0);
    if (Math.abs(normal.y) > 0.9) up.set(1, 0, 0);
    m.lookAt(point.x + normal.x, point.y + normal.y, point.z + normal.z);
    m.rotateZ(Math.random() * Math.PI * 2);
    m.visible = true;
  }

  explosion(pos, radius = 6) {
    this.boomLight.position.copy(pos).add(new THREE.Vector3(0, 0.6, 0));
    this.boomLight.intensity = 260;
    this.boomLight.visible = true;
    this._boomT = 0.35;
    // fogo
    for (let i = 0; i < 34; i++) {
      const a = Math.random() * Math.PI * 2, el = Math.random() * Math.PI * 0.5;
      const sp = 3 + Math.random() * 11;
      this.sparks.spawn({
        x: pos.x, y: pos.y + 0.3, z: pos.z,
        vx: Math.cos(a) * Math.cos(el) * sp,
        vy: Math.sin(el) * sp * 0.9 + 2,
        vz: Math.sin(a) * Math.cos(el) * sp,
        life: 0.3 + Math.random() * 0.5,
        size0: 0.35 + Math.random() * 0.3, size1: 0.05,
        c0: [1, 0.85, 0.35], c1: [1, 0.2, 0.02],
        gravity: 3, drag: 2.6,
      });
    }
    // dark smoke
    for (let i = 0; i < 22; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 1 + Math.random() * 4;
      this.smoke.spawn({
        x: pos.x + (Math.random() - 0.5), y: pos.y + 0.4 + Math.random(), z: pos.z + (Math.random() - 0.5),
        vx: Math.cos(a) * sp, vy: 1.6 + Math.random() * 2.4, vz: Math.sin(a) * sp,
        life: 1.2 + Math.random() * 1.3,
        size0: 0.5, size1: 2.6,
        c0: [0.16, 0.14, 0.13], c1: [0.3, 0.29, 0.28],
        gravity: -0.8, drag: 1.3,
      });
    }
    // debris
    for (let i = 0; i < 16; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 5 + Math.random() * 9;
      this.sparks.spawn({
        x: pos.x, y: pos.y + 0.3, z: pos.z,
        vx: Math.cos(a) * sp, vy: 3 + Math.random() * 7, vz: Math.sin(a) * sp,
        life: 0.7 + Math.random() * 0.7,
        size0: 0.05, size1: 0.03,
        c0: [0.9, 0.5, 0.2], c1: [0.4, 0.2, 0.1],
        gravity: 12, drag: 0.4,
      });
    }
    this.shake(0.85);
  }

  bloodBurst(pos, dir) {
    for (let i = 0; i < 6; i++) {
      this.smoke.spawn({
        x: pos.x, y: pos.y, z: pos.z,
        vx: dir.x * 1.4 + (Math.random() - 0.5) * 2,
        vy: (Math.random() * 1.6),
        vz: dir.z * 1.4 + (Math.random() - 0.5) * 2,
        life: 0.25 + Math.random() * 0.3,
        size0: 0.06, size1: 0.1,
        c0: [0.5, 0.03, 0.04], c1: [0.28, 0.02, 0.03],
        gravity: 8, drag: 1.2,
      });
    }
  }

  shake(amount) {
    if (!this.shakeEnabled) return;
    this.trauma = Math.min(this.trauma + amount, 1.4);
  }

  update(dt, camera) {
    this.time += dt;
    this.sparks.update(dt);
    this.smoke.update(dt);

    // flash de disparo
    if (this._flashT > 0) {
      this._flashT -= dt;
      this.flashLight.intensity *= Math.pow(0.0001, dt / 0.055);
      if (this._flashT <= 0) { this.flashLight.intensity = 0; }
    }
    if (this._boomT > 0) {
      this._boomT -= dt;
      this.boomLight.intensity *= Math.pow(0.001, dt / 0.35);
      if (this._boomT <= 0) { this.boomLight.intensity = 0; }
    }

    // tracers
    for (const tr of this.tracers) {
      if (!tr.mesh.visible) continue;
      tr.life += dt;
      if (tr.life >= tr.max) { tr.mesh.visible = false; continue; }
      tr.mesh.material.opacity = 0.9 * (1 - tr.life / tr.max);
    }

    // shells
    for (const s of this.shells) {
      if (!s.active) continue;
      s.life += dt;
      if (s.life > 2.6) { s.active = false; s.mesh.visible = false; continue; }
      s.vel.y -= 11 * dt;
      s.mesh.position.addScaledVector(s.vel, dt);
      s.mesh.rotation.x += s.rot.x * dt;
      s.mesh.rotation.y += s.rot.y * dt;
      s.mesh.rotation.z += s.rot.z * dt;
      if (s.mesh.position.y <= s.floorY + 0.012) {
        s.mesh.position.y = s.floorY + 0.012;
        if (Math.abs(s.vel.y) > 0.6) {
          s.vel.y = -s.vel.y * 0.35;
          s.vel.x *= 0.6; s.vel.z *= 0.6;
          s.rot.multiplyScalar(0.5);
        } else {
          s.vel.set(0, 0, 0);
          s.rot.set(0, 0, 0);
          s.mesh.rotation.x = 0; s.mesh.rotation.z = 0;
        }
      }
    }

    // poeira
    if (this.dust.visible) {
      const p = this.dust.geometry.attributes.position.array;
      const v = this._dustVel;
      for (let i = 0; i < p.length / 3; i++) {
        const i3 = i * 3;
        p[i3] += (v[i3] + Math.sin(this.time * 0.4 + i) * 0.02) * dt;
        p[i3 + 1] += v[i3 + 1] * dt;
        p[i3 + 2] += (v[i3 + 2] + Math.cos(this.time * 0.3 + i * 0.7) * 0.02) * dt;
        if (p[i3 + 1] < 0.1) p[i3 + 1] = 7;
        if (Math.abs(p[i3]) > 48) p[i3] *= -0.98;
        if (p[i3 + 2] > 42 || p[i3 + 2] < -32) p[i3 + 2] *= -0.98;
      }
      this.dust.geometry.attributes.position.needsUpdate = true;
    }

    // chuva
    if (this.rain.visible) {
      const p = this._rainPos;
      for (let i = 0; i < this._rainN; i++) {
        const i3 = i * 3;
        p[i3 + 1] -= 21 * dt;
        p[i3] += 2.4 * dt;
        if (p[i3 + 1] < 0) {
          p[i3 + 1] = 24 + Math.random() * 3;
          p[i3] = camera.position.x + (Math.random() - 0.5) * 90;
          p[i3 + 2] = camera.position.z + (Math.random() - 0.5) * 80;
        }
      }
      this.rain.geometry.attributes.position.needsUpdate = true;
    }

    // camera shake
    if (this.trauma > 0) {
      this.trauma = Math.max(0, this.trauma - dt * 1.7);
      const s = this.trauma * this.trauma;
      this._shakeT += dt * 34;
      const t = this._shakeT;
      this._shakeOffset.set(
        Math.sin(t * 1.3) * 0.035 * s + Math.sin(t * 3.7) * 0.02 * s,
        Math.cos(t * 1.7) * 0.035 * s + Math.cos(t * 4.3) * 0.02 * s,
        Math.sin(t * 2.1) * 0.02 * s
      );
    } else {
      this._shakeOffset.set(0, 0, 0);
    }
  }

  applyShake(camera) {
    camera.rotateX(this._shakeOffset.x);
    camera.rotateY(this._shakeOffset.y);
    camera.rotateZ(this._shakeOffset.z);
  }
}
