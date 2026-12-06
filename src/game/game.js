// ============================================================
// GAME — state machine, waves, scoring, pickups,
// barris explosivos, HUD e telas
// ============================================================
import * as THREE from 'three';
import { Enemy } from '../enemies/ai.js';
import { WAVES, SCORE } from '../world/level-data.js';

const $ = (id) => document.getElementById(id);
const rnd = (a, b) => a + Math.random() * (b - a);

const LS_SET = 'ultimotrem.settings.v1';
const LS_BEST = 'ultimotrem.best.v1';

const ENEMY_LABEL = { grunt: 'Infantry', rusher: 'Rusher', heavy: 'Heavy' };

export class Game {
  constructor(engine, input, audio, player, weapons, level) {
    this.engine = engine;
    this.input = input;
    this.audio = audio;
    this.player = player;
    this.weapons = weapons;
    this.level = level;
    this.scene = engine.scene;

    this.state = 'menu';        // menu | playing | paused | over | victory
    this.enemies = [];
    this.hitboxes = [];
    this.pickups = [];
    this.fuses = [];
    this.menuEnemies = [];

    this.score = 0;
    this.kills = 0;
    this.heads = 0;
    this.shotsFired = 0;
    this.hitsLanded = 0;
    this.wave = 0;
    this.waveState = 'idle';    // idle | inter | combat
    this.spawnQueue = [];
    this.spawnT = 0;
    this.waveT = 0;
    this.interT = 0;
    this.deathTimer = 0;
    this.victoryTimer = 0;
    this.menuCamT = 0;
    this._lastAlertSnd = 0;
    this._bannerTO = null;
    this._msgTO = null;

    this.best = parseInt(localStorage.getItem(LS_BEST) || '0') || 0;

    this.settings = { sens: 1, vol: 80, quality: 1, invertY: false, shake: true };
    try { Object.assign(this.settings, JSON.parse(localStorage.getItem(LS_SET) || '{}')); } catch (e) { /* use defaults */ }

    this._dummyPlayer = { pos: new THREE.Vector3(0, -80, 0), alive: false };

    this._wireUI();
    this._wireWeapons();
    this._wireInput();
    this._applySettings();
    this._spawnMenuEnemies();

    engine.onPostRender = () => {
      if (this.state === 'playing' || this.state === 'paused') this.weapons.renderView();
    };
  }

  // ================= UI / MENUS =================
  _wireUI() {
    $('btn-start').addEventListener('click', () => this._tryStart());
    $('btn-help').addEventListener('click', () => this._screen('menu-help'));
    $('btn-help-back').addEventListener('click', () => this._screen('menu-main'));
    $('btn-settings').addEventListener('click', () => this._screen('menu-settings'));
    $('btn-settings-back').addEventListener('click', () => this._screen('menu-main'));
    $('btn-resume').addEventListener('click', () => this._tryResume());
    $('btn-restart').addEventListener('click', () => this._tryRestart());
    $('btn-quit').addEventListener('click', () => this.toMenu());
    $('btn-end-restart').addEventListener('click', () => this._tryRestart());
    $('btn-end-menu').addEventListener('click', () => this.toMenu());

    // settings
    const sens = $('set-sens'), vol = $('set-vol');
    sens.value = this.settings.sens;
    vol.value = this.settings.vol;
    $('val-sens').textContent = Number(this.settings.sens).toFixed(1);
    $('val-vol').textContent = this.settings.vol;
    $('set-invert').checked = this.settings.invertY;
    $('set-shake').checked = this.settings.shake;
    for (const b of $('set-quality').children) {
      b.classList.toggle('on', parseInt(b.dataset.q) === this.settings.quality);
      b.addEventListener('click', () => {
        this.settings.quality = parseInt(b.dataset.q);
        for (const b2 of $('set-quality').children) b2.classList.toggle('on', b2 === b);
        this._applySettings();
      });
    }
    sens.addEventListener('input', () => {
      this.settings.sens = parseFloat(sens.value);
      $('val-sens').textContent = this.settings.sens.toFixed(1);
      this._applySettings();
    });
    vol.addEventListener('input', () => {
      this.settings.vol = parseInt(vol.value);
      $('val-vol').textContent = this.settings.vol;
      this._applySettings();
    });
    $('set-invert').addEventListener('change', (e) => { this.settings.invertY = e.target.checked; this._applySettings(); });
    $('set-shake').addEventListener('change', (e) => { this.settings.shake = e.target.checked; this._applySettings(); });

    // clique no canvas durante pausa → retomar
    $('app').addEventListener('click', () => {
      this.audio.init(); this.audio.resume();
      if (this.state === 'paused') this._tryResume();
    });
  }

  _screen(id) {
    for (const s of ['menu-main', 'menu-help', 'menu-settings', 'menu-pause', 'menu-end']) {
      $(s).classList.toggle('hidden', s !== id);
    }
    this.audio.uiClick();
  }

  _tryStart() {
    this.audio.init(); this.audio.resume();
    this.audio.startMusic(false);
    this._pendingLock = 'start';
    this.input.requestLock();
  }

  _tryResume() {
    this.audio.uiClick();
    this._pendingLock = 'resume';
    this.input.requestLock();
  }

  _tryRestart() {
    this.audio.uiClick();
    if (this.input.locked) { this.beginGame(); }
    else { this._pendingLock = 'start'; this.input.requestLock(); }
  }

  _wireInput() {
    this.input.onLockChange = (locked) => {
      if (locked) {
        if (this._pendingLock === 'start') { this._pendingLock = null; this.beginGame(); }
        else if (this._pendingLock === 'resume') { this._pendingLock = null; this.resumeGame(); }
      } else {
        if (this.state === 'playing') this.pauseGame();
      }
    };
    this.input.onKeyPress = (code) => {
      if (code === 'KeyP' && this.state === 'playing') this.pauseGame();
    };
    this.input.onMouseDown = () => { this.audio.init(); this.audio.resume(); };
  }

  _applySettings() {
    const s = this.settings;
    this.input.sensitivity = s.sens;
    this.input.invertY = s.invertY;
    this.audio.setVolume(s.vol / 100);
    this.engine.setQuality(s.quality);
    this.engine.effects.shakeEnabled = s.shake;
    try { localStorage.setItem(LS_SET, JSON.stringify(s)); } catch (e) { /* ok */ }
  }

  // ================= FLUXO DE PARTIDA =================
  beginGame() {
    for (const s of ['menu-main', 'menu-help', 'menu-settings', 'menu-pause', 'menu-end']) $(s).classList.add('hidden');
    $('hud').classList.remove('hidden');
    this._clearMenuEnemies();
    this._clearWorld();

    this.state = 'playing';
    this.score = 0; this.kills = 0; this.heads = 0;
    this.shotsFired = 0; this.hitsLanded = 0;
    this.wave = 0;
    this.deathTimer = 0; this.victoryTimer = 0;

    this.player.spawn(this.level.playerSpawn);
    this.weapons.reset();
    this._resetBarrels();
    this.audio.startAmbient();
    this.audio.startMusic(false);

    this._banner('NIGHT SHIFT', 'Survive the waves at Central Station');
    $('hint-bar').innerHTML = '<b>WASD</b> move · <b>F</b> flashlight · <b>Right Click</b> aim · <b>R</b> reload · <b>1/2/3</b> weapons · <b>I</b> inspect';
    $('hint-bar').classList.remove('hidden');
    clearTimeout(this._hintTO);
    this._hintTO = setTimeout(() => $('hint-bar').classList.add('hidden'), 11000);

    this._startIntermission(6);
  }

  pauseGame() {
    if (this.state !== 'playing') return;
    this.state = 'paused';
    this.input.exitLock();
    $('pause-stats').innerHTML =
      `Score <b>${this.score}</b> &nbsp;·&nbsp; Wave <b>${Math.max(1, this.wave)}</b> &nbsp;·&nbsp; Kills <b>${this.kills}</b>`;
    this._screen('menu-pause');
  }

  resumeGame() {
    if (this.state !== 'paused') return;
    $('menu-pause').classList.add('hidden');
    this.state = 'playing';
  }

  toMenu() {
    this.audio.uiClick();
    this.input.exitLock();
    this.state = 'menu';
    this._clearWorld();
    $('hud').classList.add('hidden');
    this._spawnMenuEnemies();
    this._screen('menu-main');
  }

  gameOver() {
    if (this.state !== 'playing') return;
    this.state = 'over';
    this.input.exitLock();
    this.audio.stopAmbient();
    this.audio.stopMusic();
    const isRecord = this._saveBest();
    $('end-title').textContent = 'SHIFT OVER';
    $('end-title').className = 'dead';
    $('end-sub').textContent = 'The station has fallen to the invaders.';
    $('end-stats').innerHTML = this._statsHTML(isRecord);
    this._screen('menu-end');
  }

  victory() {
    if (this.state !== 'playing') return;
    this.state = 'victory';
    this.input.exitLock();
    this.audio.stopAmbient();
    this.audio.stopMusic();
    this.audio.killConfirm();
    const isRecord = this._saveBest();
    $('end-title').textContent = 'STATION LIBERATED';
    $('end-title').className = '';
    $('end-sub').textContent = 'You survived every wave. The last train leaves at dawn.';
    $('end-stats').innerHTML = this._statsHTML(isRecord);
    this._screen('menu-end');
  }

  _saveBest() {
    if (this.score > this.best) {
      this.best = this.score;
      try { localStorage.setItem(LS_BEST, String(this.best)); } catch (e) { /* ok */ }
      $('best').textContent = this.best;
      return true;
    }
    return false;
  }

  _statsHTML(record) {
    const acc = this.shotsFired ? Math.round(100 * this.hitsLanded / this.shotsFired) : 0;
    return `Score <b>${this.score}</b>${record ? ' <b class="newrecord">★ NEW RECORD</b>' : ''}<br>` +
      `Waves cleared <b>${this.state === 'victory' ? WAVES.length : Math.max(0, this.wave - 1)}</b> · ` +
      `Kills <b>${this.kills}</b> · Headshots <b>${this.heads}</b><br>` +
      `Accuracy <b>${acc}%</b> · Best <b>${this.best}</b>`;
  }

  _clearWorld() {
    for (const e of this.enemies) {
      this.scene.remove(e.root);
      this.scene.remove(e.laser);
    }
    for (const p of this.pickups) this.scene.remove(p.mesh);
    this.enemies = [];
    this.pickups = [];
    this.fuses = [];
    this.hitboxes = [];
    this.spawnQueue = [];
    this.waveState = 'idle';
    this.waveT = 0;
  }

  _clearMenuEnemies() {
    for (const e of this.menuEnemies) {
      this.scene.remove(e.root);
      this.scene.remove(e.laser);
    }
    this.menuEnemies = [];
  }

  _spawnMenuEnemies() {
    this._clearMenuEnemies();
    const mk = (type, x, y, z, routeIdx) => {
      const e = new Enemy(type, this.scene, this.audio, this.engine.effects);
      e.spawnAt(new THREE.Vector3(x, y, z), this.level.routes[routeIdx]);
      this.menuEnemies.push(e);
    };
    mk('grunt', -20, 0, 2, 0);
    mk('rusher', -10, 0, -13, 3);
    mk('heavy', 6, 0, 20, 2);
  }

  // ================= ARMAS → callbacks =================
  _wireWeapons() {
    const w = this.weapons;
    w.cb.getTargets = () => {
      const t = [this.level.group];
      for (const hb of this.hitboxes) t.push(hb);
      return t;
    };
    w.cb.hitEnemy = (info) => {
      const e = info.enemy;
      if (e.dead) return;
      this.hitsLanded++;
      const killed = e.takeDamage(info.dmg, info.dir, info.head);
      this._hitmarker(info.head, killed);
      if (killed) this._onKill(e, info.head);
    };
    w.cb.hitBarrel = (info) => {
      const b = info.barrel;
      if (!b.alive) return;
      b.alive = false;
      this.fuses.push({ entry: b, t: 0.14 });
    };
    w.cb.onShot = (pos, def) => {
      this.shotsFired += def.pellets;
      // hearing: nearby enemies hear the shot
      for (const e of this.enemies) {
        if (e.dead) continue;
        if (e.pos.distanceTo(this.player.pos) < 55) e.hearShot(this.player.pos);
      }
      for (const e of this.menuEnemies) e.hearShot(this.player.pos);
    };
  }

  _onKill(e, head) {
    this.kills++;
    if (head) this.heads++;
    const pts = Math.round(SCORE[e.type] * (head ? 1.5 : 1));
    this.score += pts;
    this.audio.killConfirm();
    this._addKillFeed(`${ENEMY_LABEL[e.type]} neutralized`, head, `+${pts}`);
    // drop
    if (Math.random() < e.T.drop) {
      this._spawnPickup(Math.random() < 0.32 ? 'health' : 'ammo', e.pos);
    }
  }

  _hitmarker(head, killed) {
    const hm = $('hitmarker');
    hm.classList.remove('show', 'kill', 'head');
    void hm.offsetWidth; // restarts animation
    if (killed) hm.classList.add('kill');
    else if (head) hm.classList.add('head');
    hm.classList.add('show');
    if (!killed) this.audio.hitmarker(head);
  }

  _addKillFeed(text, head, pts) {
    const feed = $('killfeed');
    const div = document.createElement('div');
    div.className = 'kf-item';
    div.innerHTML = `${head ? '<span class="head">HEADSHOT</span> ' : ''}<b>${text}</b> ${pts || ''}`;
    feed.prepend(div);
    while (feed.children.length > 5) feed.lastChild.remove();
    setTimeout(() => div.remove(), 4600);
  }

  // ================= ONDAS =================
  _startIntermission(t) {
    this.waveState = 'inter';
    this.interT = t;
    $('intermission').classList.remove('hidden');
    $('objective-text').textContent = 'Get ready — resupplying';
    $('enemies-left').textContent = '';
    if (this.wave > 0) {
      this.player.heal(35);
      this.weapons.addReserve('rifle', 15);
      this.weapons.addReserve('shotgun', 4);
    }
  }

  _startWave() {
    this.wave++;
    const def = WAVES[this.wave - 1];
    if (!def) { this.victory(); return; }
    this.waveState = 'combat';
    $('intermission').classList.add('hidden');
    $('wave-num').textContent = this.wave;
    $('objective-text').textContent = 'Eliminate the invaders';
    this.audio.siren();
    this._banner(`WAVE ${this.wave}`, this.wave === WAVES.length ? 'Final wave — hold the line!' : 'Survive!');
    // monta fila de spawn
    this.spawnQueue = [];
    for (const type of ['grunt', 'rusher', 'heavy']) {
      for (let i = 0; i < (def[type] || 0); i++) this.spawnQueue.push(type);
    }
    // embaralha
    for (let i = this.spawnQueue.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [this.spawnQueue[i], this.spawnQueue[j]] = [this.spawnQueue[j], this.spawnQueue[i]];
    }
    this.spawnT = 1.0;
  }

  _waveCleared() {
    if (this.waveState !== 'combat') return; // avoids repeated call during victory timer
    const bonus = 200 * this.wave;
    this.score += bonus;
    this.audio.killConfirm();
    if (this.wave >= WAVES.length) {
      this.waveState = 'done';
      this.victoryTimer = 2.2;
      this._banner('STATION CLEARED', 'All invaders eliminated');
    } else {
      this._banner(`WAVE ${this.wave} CLEARED`, `+${bonus} points · next wave incoming`);
      this._startIntermission(10);
    }
  }

  _maxAlive() { return Math.min(5 + Math.floor(this.wave * 1.5), 12); }

  _waveLogic(dt) {
    if (this.waveState === 'inter') {
      this.interT -= dt;
      $('inter-time').textContent = Math.max(0, Math.ceil(this.interT));
      if (this.interT <= 0) this._startWave();
      return;
    }
    if (this.waveState !== 'combat') return;

    // pressão de onda: acumula tempo e faz inimigos parados virem até o
    // jogador (sem isso, quem spawnou longe patrulha para sempre e a
    // sensação é de "inimigo que não aparece / não atira")
    this.waveT += dt;
    for (const e of this.enemies) {
      if (!e.dead && !e.forced && e.state === 'patrol' &&
          this.waveT - e.bornT > e.aggroDelay) {
        e.forceChase();
      }
    }

    // spawn
    const alive = this.enemies.filter(e => !e.dead).length;
    if (this.spawnQueue.length && alive < this._maxAlive()) {
      this.spawnT -= dt;
      if (this.spawnT <= 0) {
        this._spawnEnemy(this.spawnQueue.shift());
        this.spawnT = rnd(0.8, 1.8) * Math.max(0.45, 1 - this.wave * 0.07);
      }
    }
    // fim da onda?
    if (!this.spawnQueue.length && this.enemies.every(e => e.dead || e.despawn)) {
      this._waveCleared();
    }
  }

  _spawnEnemy(type) {
    // escolhe ponto de spawn: liberado para esta onda (minWave),
    // afastado do jogador e fora de geometria sólida
    const all = this.level.spawns;
    const pool = all.filter(sp => (sp.minWave || 1) <= this.wave);
    const list = pool.length ? pool : all;
    let s = null;
    for (let tries = 0; tries < 12; tries++) {
      // sorteio ponderado
      let total = 0;
      for (const sp of list) total += sp.w;
      let r = Math.random() * total;
      let chosen = list[0];
      for (const sp of list) {
        r -= sp.w;
        if (r <= 0) { chosen = sp; break; }
      }
      if (chosen.pos.distanceTo(this.player.pos) > 10) { s = chosen; break; }
      s = chosen;
    }
    const e = new Enemy(type, this.scene, this.audio, this.engine.effects);
    const w = Math.max(0, this.wave - 1);
    e.dmgMul = 1 + w * 0.05;
    e.accMul = 1 + w * 0.06;
    e.rateMul = 1 + w * 0.04;
    e.bornT = this.waveT;
    e.aggroDelay = rnd(5, 13);
    const jitter = new THREE.Vector3(rnd(-0.6, 0.6), 0, rnd(-0.6, 0.6));
    let pos = s.pos.clone().add(jitter);
    // nunca nasce dentro de parede/móvel: tenta o ponto exato, senão o jitter
    const torso = new THREE.Vector3();
    const blocked = (v) => this.engine.world.pointInside(torso.set(v.x, v.y + 0.9, v.z));
    if (blocked(pos)) pos = s.pos.clone();
    e.spawnAt(pos, this.level.routes[this.level.spawnRoute[all.indexOf(s)]]);
    this.enemies.push(e);
    this.hitboxes.push(...e.model.hitboxes);
  }

  _rebuildHitboxes() {
    this.hitboxes = [];
    for (const e of this.enemies) {
      if (!e.despawn) this.hitboxes.push(...e.model.hitboxes);
    }
  }

  // ================= PICKUPS =================
  _spawnPickup(type, pos) {
    if (this.pickups.length > 12) {
      const old = this.pickups.shift();
      this.scene.remove(old.mesh);
    }
    const g = new THREE.Group();
    if (type === 'ammo') {
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.22, 0.26),
        new THREE.MeshStandardMaterial({ color: 0x3d4a2c, roughness: 0.6, metalness: 0.3 }));
      body.position.y = 0.11;
      g.add(body);
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.37, 0.05, 0.27),
        new THREE.MeshStandardMaterial({ color: 0x111111, emissive: 0xffb03a, emissiveIntensity: 1.4 }));
      stripe.position.y = 0.14;
      g.add(stripe);
    } else {
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.2, 0.22),
        new THREE.MeshStandardMaterial({ color: 0xd8dcd8, roughness: 0.4 }));
      body.position.y = 0.1;
      g.add(body);
      const cMat = new THREE.MeshStandardMaterial({ color: 0x111111, emissive: 0xff3b30, emissiveIntensity: 1.6 });
      const c1 = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.05, 0.05), cMat);
      c1.position.y = 0.21;
      const c2 = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.16), cMat);
      c2.position.y = 0.21;
      g.add(c1, c2);
    }
    const gy = this.engine.world.groundY(pos.x, pos.z, pos.y + 0.6, 0.8);
    const y = gy > -Infinity ? gy : pos.y;
    g.position.set(pos.x, y + 0.05, pos.z);
    this.scene.add(g);
    this.pickups.push({ mesh: g, type, t: Math.random() * 10, baseY: y + 0.05 });
  }

  _updatePickups(dt) {
    const p = this.player;
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const pk = this.pickups[i];
      pk.t += dt;
      pk.mesh.rotation.y += dt * 1.6;
      pk.mesh.position.y = pk.baseY + 0.06 + Math.sin(pk.t * 2.4) * 0.05;
      if (!p.alive) continue;
      const dx = pk.mesh.position.x - p.pos.x;
      const dz = pk.mesh.position.z - p.pos.z;
      const dy = pk.mesh.position.y - (p.pos.y + 0.6);
      if (dx * dx + dz * dz < 1.7 && Math.abs(dy) < 1.6) {
        if (pk.type === 'health') {
          if (p.hp >= p.maxHp) continue;
          p.heal(35);
          this._msg('MED KIT +35');
        } else {
          const got = this.weapons.giveRandomAmmo();
          this._msg(got ? `AMMO  ${got}` : 'AMMO');
        }
        this.audio.pickupSound();
        this.scene.remove(pk.mesh);
        this.pickups.splice(i, 1);
      }
    }
  }

  _msg(text) {
    const el = $('center-msg');
    el.innerHTML = text;
    el.classList.remove('hidden');
    el.style.fontSize = '18px';
    clearTimeout(this._msgTO);
    this._msgTO = setTimeout(() => { el.classList.add('hidden'); el.style.fontSize = ''; }, 1400);
  }

  _banner(title, sub) {
    const el = $('center-msg');
    el.innerHTML = `${title}<small>${sub || ''}</small>`;
    el.classList.remove('hidden');
    el.style.fontSize = '';
    clearTimeout(this._bannerTO);
    this._bannerTO = setTimeout(() => el.classList.add('hidden'), 2600);
  }

  // ================= BARRIS =================
  _updateFuses(dt) {
    for (let i = this.fuses.length - 1; i >= 0; i--) {
      const f = this.fuses[i];
      f.t -= dt;
      if (f.t <= 0) {
        this.fuses.splice(i, 1);
        this._explodeBarrel(f.entry);
      }
    }
  }

  _resetBarrels() {
    for (const b of this.level.barrels) {
      b.alive = true;
      b.mesh.visible = true;
      if (!b.collider && b.homeBox) {
        this.engine.world.addBox3(b.homeBox);
        b.collider = b.homeBox;
      }
    }
  }

  _explodeBarrel(entry) {
    const pos = entry.pos;
    entry.mesh.visible = false;
    if (entry.collider) {
      this.engine.world.removeBox(entry.collider);
      entry.collider = null;
    }
    this.engine.effects.explosion(pos, entry.radius);
    this.audio.explosion(pos.distanceTo(this.player.pos));

    // dano em inimigos
    for (const e of this.enemies) {
      if (e.dead) continue;
      const d = e.pos.distanceTo(pos);
      if (d < entry.radius + 1) {
        const dmg = entry.damage * (1 - d / (entry.radius + 1) * 0.65);
        const dir = e.pos.clone().sub(pos).setY(0.3).normalize();
        const killed = e.takeDamage(dmg, dir, false);
        if (killed) this._onKill(e, false);
      }
    }
    // dano no jogador
    const pd = this.player.pos.distanceTo(pos);
    if (pd < entry.radius && this.player.alive) {
      const dmg = 55 * (1 - pd / entry.radius);
      this._onPlayerHit(Math.max(8, dmg), pos);
    }
    // cadeia
    for (const b of this.level.barrels) {
      if (!b.alive || b === entry) continue;
      if (b.pos.distanceTo(pos) < 7) {
        b.alive = false;
        this.fuses.push({ entry: b, t: 0.18 + Math.random() * 0.2 });
      }
    }
    // marca de queimado
    this.engine.effects.decal(
      new THREE.Vector3(pos.x, Math.max(0.02, pos.y - 0.4), pos.z),
      new THREE.Vector3(0, 1, 0)
    );
  }

  // ================= PLAYER HIT =================
  _onPlayerHit(dmg, fromPos) {
    if (!this.player.alive) return null;
    const dir = this.player.damage(dmg, fromPos);
    // vignette
    const v = $('vignette');
    v.style.opacity = '0.95';
    setTimeout(() => { v.style.opacity = '0'; }, 90);
    // direction arrow
    if (dir !== null && dir !== undefined) {
      const a = document.createElement('div');
      a.className = 'dmg-arrow';
      a.style.transform = `rotate(${dir * 180 / Math.PI}deg)`;
      $('damage-dir').appendChild(a);
      setTimeout(() => a.remove(), 1000);
    }
    return dir;
  }

  // ================= UPDATE PRINCIPAL =================
  update(dt) {
    this.level.update(dt, this.waveState === 'combat' && this.state === 'playing');

    switch (this.state) {
      case 'menu':
        this._updateMenu(dt);
        break;
      case 'playing':
        this._simulate(dt);
        break;
      case 'paused':
        break;
      case 'over':
      case 'victory':
        break;
    }
    if (this.state === 'playing' || this.state === 'paused') this._updateHUD();
    this.input.endFrame();
  }

  _updateMenu(dt) {
    // cinematic camera over the track
    this.menuCamT += dt * 0.055;
    const k = (Math.sin(this.menuCamT) + 1) / 2;
    const cam = this.engine.camera;
    cam.position.set(25 - 15 * k, 2.35 - 0.25 * k + Math.sin(this.menuCamT * 2.3) * 0.06, -13.4 + 2.2 * k);
    cam.lookAt(-9 + 5 * k, 1.75, -1.5);
    // inimigos patrulhando ao fundo
    const ctx = this._enemyCtx(this._dummyPlayer);
    for (const e of this.menuEnemies) e.update(dt, ctx);
  }

  _enemyCtx(playerLike) {
    return {
      player: playerLike,
      rays: this.engine.rays,
      world: this.engine.world,
      level: this.level,
      scene: this.scene,
      onSpot: (e) => this._propagateAlert(e),
      onPlayerHit: (dmg, from) => this._onPlayerHit(dmg, from),
    };
  }

  _propagateAlert(e) {
    const now = performance.now() / 1000;
    for (const o of this.enemies) {
      if (o.dead || o === e) continue;
      if (o.pos.distanceTo(e.pos) < 15) o.hearShot(this.player.pos);
    }
    if (now - this._lastAlertSnd > 2.5) {
      this._lastAlertSnd = now;
      this.audio.enemyAlert();
    }
  }

  _simulate(dt) {
    const look = this.input.consumeLook();
    const p = this.player;
    const moveEnabled = p.alive;

    if (this.input.pressed('KeyF') && p.alive) p.toggleFlashlight();

    // FOV alvo (ADS/sprint)
    const base = p.sprinting ? 81 : 75;
    const ads = this.weapons.adsT;
    const targetFov = base + (this.weapons.def.adsFov - base) * ads;

    p.update(dt, { look, moveEnabled, lookMul: this.weapons.sensMul(), targetFov });
    this.weapons.update(dt, { look, moveEnabled });

    // morte → fim de jogo
    if (!p.alive) {
      this.deathTimer += dt;
      if (this.deathTimer > 2.1) { this.gameOver(); return; }
    }
    if (this.victoryTimer > 0) {
      this.victoryTimer -= dt;
      if (this.victoryTimer <= 0) { this.victory(); return; }
    }

    // inimigos
    const ctx = this._enemyCtx(p);
    for (const e of this.enemies) e.update(dt, ctx);
    // enemy-enemy separation
    for (let i = 0; i < this.enemies.length; i++) {
      const a = this.enemies[i];
      if (a.dead) continue;
      for (let j = i + 1; j < this.enemies.length; j++) {
        const b = this.enemies[j];
        if (b.dead) continue;
        const dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z;
        const d2 = dx * dx + dz * dz;
        const minD = 0.75;
        if (d2 < minD * minD && d2 > 1e-6) {
          const d = Math.sqrt(d2);
          const push = (minD - d) / d * 0.5;
          a.pos.x -= dx * push; a.pos.z -= dz * push;
          b.pos.x += dx * push; b.pos.z += dz * push;
        }
      }
    }
    // removal of faded corpses
    let needRebuild = false;
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      if (this.enemies[i].despawn) {
        this.enemies.splice(i, 1);
        needRebuild = true;
      }
    }
    if (needRebuild) this._rebuildHitboxes();

    this._updatePickups(dt);
    this._updateFuses(dt);
    this._waveLogic(dt);
  }

  // ================= HUD =================
  _updateHUD() {
    const p = this.player, w = this.weapons;
    const hud = w.getHud();

    // vida
    const hp = Math.max(0, Math.round(p.hp));
    $('health-num').textContent = hp;
    const fill = $('health-fill');
    fill.style.width = (hp / p.maxHp * 100) + '%';
    fill.className = hp > 60 ? 'high' : (hp > 30 ? 'mid' : '');
    $('lowhp-vignette').classList.toggle('pulse', hp <= 30 && p.alive);

    // ammo
    $('ammo-mag').textContent = hud.mag;
    $('ammo-res').textContent = hud.reserve;
    $('ammo-wrap').classList.toggle('low', hud.low || hud.empty);
    $('weapon-name').textContent = hud.name;
    for (const slot of $('weapon-slots').children) {
      slot.classList.toggle('active', parseInt(slot.dataset.w) === this.weapons.cur);
    }

    // dynamic crosshair
    document.documentElement.style.setProperty('--ch-gap', (4 + hud.spread * 7.0) + 'px');
    $('crosshair').classList.toggle('ads', hud.ads);
    $('crosshair').style.opacity = p.alive ? '1' : '0';

    // placar / onda
    $('score').textContent = this.score;
    if (this.waveState === 'combat') {
      const left = this.spawnQueue.length + this.enemies.filter(e => !e.dead).length;
      $('enemies-left').textContent = `${left} remaining`;
    }

    // chips
    $('chip-flash').classList.toggle('hidden', !p.flashOn);
    $('chip-sprint').classList.toggle('hidden', !p.sprinting);
  }
}
