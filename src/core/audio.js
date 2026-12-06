// ============================================================
// PROCEDURAL AUDIO — all sounds synthesized via WebAudio
// ============================================================

export class AudioSys {
  constructor() {
    this.ctx = null;
    this.ready = false;
    this.volume = 0.8;
    this._noiseBuf = null;
    this._brownBuf = null;
    this._ambientNodes = [];
    this._musicNodes = [];
    this._creakTimer = null;
  }

  init() {
    if (this.ready) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    const comp = this.ctx.createDynamicsCompressor();
    comp.threshold.value = -18;
    comp.knee.value = 24;
    comp.ratio.value = 8;
    comp.attack.value = 0.002;
    comp.release.value = 0.18;
    this.master = this.ctx.createGain();
    this.master.gain.value = this.volume;
    this.master.connect(comp);
    comp.connect(this.ctx.destination);

    // noise buffers
    const sr = this.ctx.sampleRate;
    this._noiseBuf = this.ctx.createBuffer(1, sr * 1.2, sr);
    const d = this._noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;

    this._brownBuf = this.ctx.createBuffer(1, sr * 3, sr);
    const b = this._brownBuf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < b.length; i++) {
      const w = Math.random() * 2 - 1;
      last = (last + 0.02 * w) / 1.02;
      b[i] = last * 3.2;
    }
    this.ready = true;
  }

  resume() { if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume(); }
  setVolume(v) { this.volume = v; if (this.master) this.master.gain.value = v; }
  get t() { return this.ctx.currentTime; }

  _noiseSrc(buf, rate = 1) {
    const s = this.ctx.createBufferSource();
    s.buffer = buf || this._noiseBuf;
    s.loop = true;
    s.playbackRate.value = rate;
    return s;
  }

  _env(gain, t0, a, peak, dec) {
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(peak, t0 + a);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + a + dec);
  }

  _distGain(dist, ref = 8) {
    // simple distance attenuation
    return ref / Math.max(ref, dist);
  }

  // ---------- ARMAS ----------
  gunshot(kind = 'pistol', dist = 0) {
    if (!this.ready) return;
    const t0 = this.t;
    const g = this._distGain(dist, 14);
    const out = this.ctx.createGain();
    out.gain.value = g;
    out.connect(this.master);

    const cfg = {
      pistol:  { dur: 0.16, lp: 5200, hp: 380, thump: 190, amp: 0.85, tail: 0.05 },
      rifle:   { dur: 0.22, lp: 4200, hp: 300, thump: 130, amp: 1.0,  tail: 0.09 },
      shotgun: { dur: 0.42, lp: 2600, hp: 160, thump: 90,  amp: 1.25, tail: 0.2 },
      enemy:   { dur: 0.2,  lp: 3400, hp: 340, thump: 150, amp: 0.8,  tail: 0.07 },
    }[kind];

    // click (filtered noise)
    const n = this._noiseSrc();
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'lowpass'; bp.frequency.setValueAtTime(cfg.lp, t0);
    bp.frequency.exponentialRampToValueAtTime(Math.max(400, cfg.lp * 0.25), t0 + cfg.dur);
    const hpf = this.ctx.createBiquadFilter();
    hpf.type = 'highpass'; hpf.frequency.value = cfg.hp;
    const ng = this.ctx.createGain();
    this._env(ng, t0, 0.001, cfg.amp, cfg.dur);
    n.connect(hpf); hpf.connect(bp); bp.connect(ng); ng.connect(out);
    n.start(t0); n.stop(t0 + cfg.dur + 0.1);

    // corpo (thump senoidal caindo)
    const o = this.ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(cfg.thump * 2.2, t0);
    o.frequency.exponentialRampToValueAtTime(cfg.thump * 0.5, t0 + 0.09);
    const og = this.ctx.createGain();
    this._env(og, t0, 0.001, cfg.amp * 0.9, 0.12);
    o.connect(og); og.connect(out);
    o.start(t0); o.stop(t0 + 0.2);

    // cauda/eco distante
    if (cfg.tail > 0.02) {
      const n2 = this._noiseSrc(this._brownBuf, 0.8);
      const lp2 = this.ctx.createBiquadFilter();
      lp2.type = 'lowpass'; lp2.frequency.value = 900;
      const g2 = this.ctx.createGain();
      this._env(g2, t0 + 0.01, 0.02, cfg.amp * 0.3, cfg.tail + 0.25);
      n2.connect(lp2); lp2.connect(g2); g2.connect(out);
      n2.start(t0); n2.stop(t0 + cfg.tail + 0.5);
    }
  }

  dryFire() {
    if (!this.ready) return;
    const t0 = this.t;
    const o = this.ctx.createOscillator();
    o.type = 'square'; o.frequency.value = 2400;
    const g = this.ctx.createGain();
    this._env(g, t0, 0.001, 0.12, 0.03);
    o.connect(g); g.connect(this.master);
    o.start(t0); o.stop(t0 + 0.05);
  }

  reloadSound(step = 0) {
    if (!this.ready) return;
    const t0 = this.t;
    const cfg = [
      { f: 900, amp: 0.3, dur: 0.05, type: 'click' },     // magazine out
      { f: 500, amp: 0.35, dur: 0.07, type: 'thud' },      // magazine in
      { f: 1600, amp: 0.3, dur: 0.05, type: 'click' },     // slide/bolt
      { f: 700, amp: 0.32, dur: 0.06, type: 'click' },     // pump
    ][step % 4];
    if (cfg.type === 'click') {
      const n = this._noiseSrc();
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass'; bp.frequency.value = cfg.f * 2; bp.Q.value = 2;
      const g = this.ctx.createGain();
      this._env(g, t0, 0.001, cfg.amp, cfg.dur);
      n.connect(bp); bp.connect(g); g.connect(this.master);
      n.start(t0); n.stop(t0 + 0.1);
      const o = this.ctx.createOscillator();
      o.type = 'triangle'; o.frequency.value = cfg.f;
      const og = this.ctx.createGain();
      this._env(og, t0, 0.001, cfg.amp * 0.6, 0.06);
      o.connect(og); og.connect(this.master);
      o.start(t0); o.stop(t0 + 0.08);
    } else {
      const o = this.ctx.createOscillator();
      o.type = 'sine'; o.frequency.setValueAtTime(cfg.f, t0);
      o.frequency.exponentialRampToValueAtTime(cfg.f * 0.4, t0 + cfg.dur);
      const g = this.ctx.createGain();
      this._env(g, t0, 0.001, cfg.amp, cfg.dur + 0.04);
      o.connect(g); g.connect(this.master);
      o.start(t0); o.stop(t0 + 0.15);
    }
  }

  shellDrop() {
    if (!this.ready) return;
    const t0 = this.t + 0.25 + Math.random() * 0.2;
    const o = this.ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.setValueAtTime(3800 + Math.random() * 1400, t0);
    o.frequency.exponentialRampToValueAtTime(2200, t0 + 0.09);
    const g = this.ctx.createGain();
    this._env(g, t0, 0.001, 0.1, 0.1);
    o.connect(g); g.connect(this.master);
    o.start(t0); o.stop(t0 + 0.14);
  }

  // ---------- FEEDBACK ----------
  hitmarker(head = false) {
    if (!this.ready) return;
    const t0 = this.t;
    const o = this.ctx.createOscillator();
    o.type = 'sine'; o.frequency.value = head ? 1900 : 1250;
    const g = this.ctx.createGain();
    this._env(g, t0, 0.001, 0.22, 0.05);
    o.connect(g); g.connect(this.master);
    o.start(t0); o.stop(t0 + 0.07);
  }

  killConfirm() {
    if (!this.ready) return;
    const t0 = this.t;
    [880, 1320].forEach((f, i) => {
      const o = this.ctx.createOscillator();
      o.type = 'sine'; o.frequency.value = f;
      const g = this.ctx.createGain();
      this._env(g, t0 + i * 0.06, 0.001, 0.16, 0.09);
      o.connect(g); g.connect(this.master);
      o.start(t0 + i * 0.06); o.stop(t0 + i * 0.06 + 0.12);
    });
  }

  playerHurt() {
    if (!this.ready) return;
    const t0 = this.t;
    const n = this._noiseSrc(this._brownBuf, 1.2);
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 420;
    const g = this.ctx.createGain();
    this._env(g, t0, 0.005, 0.7, 0.22);
    n.connect(lp); lp.connect(g); g.connect(this.master);
    n.start(t0); n.stop(t0 + 0.3);
  }

  footstep(onMetal = false) {
    if (!this.ready) return;
    const t0 = this.t;
    const n = this._noiseSrc();
    const f = this.ctx.createBiquadFilter();
    f.type = onMetal ? 'bandpass' : 'lowpass';
    f.frequency.value = onMetal ? 2600 : 750;
    f.Q.value = onMetal ? 3 : 1;
    const g = this.ctx.createGain();
    this._env(g, t0, 0.002, onMetal ? 0.12 : 0.16, 0.07);
    n.connect(f); f.connect(g); g.connect(this.master);
    n.start(t0); n.stop(t0 + 0.1);
  }

  pickupSound() {
    if (!this.ready) return;
    const t0 = this.t;
    [660, 990].forEach((f, i) => {
      const o = this.ctx.createOscillator();
      o.type = 'triangle'; o.frequency.value = f;
      const g = this.ctx.createGain();
      this._env(g, t0 + i * 0.07, 0.002, 0.18, 0.1);
      o.connect(g); g.connect(this.master);
      o.start(t0 + i * 0.07); o.stop(t0 + i * 0.07 + 0.14);
    });
  }

  explosion(dist = 0) {
    if (!this.ready) return;
    const t0 = this.t;
    const g = this.ctx.createGain();
    g.gain.value = this._distGain(dist, 20);
    g.connect(this.master);
    const n = this._noiseSrc(this._brownBuf, 0.7);
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1400, t0);
    lp.frequency.exponentialRampToValueAtTime(120, t0 + 0.9);
    const ng = this.ctx.createGain();
    this._env(ng, t0, 0.005, 1.5, 1.0);
    n.connect(lp); lp.connect(ng); ng.connect(g);
    n.start(t0); n.stop(t0 + 1.3);
    const o = this.ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(120, t0);
    o.frequency.exponentialRampToValueAtTime(28, t0 + 0.5);
    const og = this.ctx.createGain();
    this._env(og, t0, 0.005, 1.2, 0.6);
    o.connect(og); og.connect(g);
    o.start(t0); o.stop(t0 + 0.8);
  }

  siren() {
    if (!this.ready) return;
    const t0 = this.t;
    for (let i = 0; i < 2; i++) {
      const o = this.ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(440, t0 + i * 1.1);
      o.frequency.linearRampToValueAtTime(660, t0 + i * 1.1 + 0.5);
      o.frequency.linearRampToValueAtTime(440, t0 + i * 1.1 + 1.0);
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass'; lp.frequency.value = 1200;
      const g = this.ctx.createGain();
      this._env(g, t0 + i * 1.1, 0.08, 0.14, 1.0);
      o.connect(lp); lp.connect(g); g.connect(this.master);
      o.start(t0 + i * 1.1); o.stop(t0 + i * 1.1 + 1.15);
    }
  }

  enemyAlert() {
    if (!this.ready) return;
    const t0 = this.t;
    const o = this.ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(300, t0);
    o.frequency.exponentialRampToValueAtTime(520, t0 + 0.12);
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 1600;
    const g = this.ctx.createGain();
    this._env(g, t0, 0.01, 0.12, 0.2);
    o.connect(lp); lp.connect(g); g.connect(this.master);
    o.start(t0); o.stop(t0 + 0.3);
  }

  enemyDeath() {
    if (!this.ready) return;
    const t0 = this.t;
    const o = this.ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(220 + Math.random() * 60, t0);
    o.frequency.exponentialRampToValueAtTime(55, t0 + 0.45);
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 700;
    const g = this.ctx.createGain();
    this._env(g, t0, 0.015, 0.2, 0.5);
    o.connect(lp); lp.connect(g); g.connect(this.master);
    o.start(t0); o.stop(t0 + 0.6);
    const n = this._noiseSrc(this._brownBuf, 1);
    const lp2 = this.ctx.createBiquadFilter();
    lp2.type = 'lowpass'; lp2.frequency.value = 500;
    const g2 = this.ctx.createGain();
    this._env(g2, t0, 0.02, 0.3, 0.35);
    n.connect(lp2); lp2.connect(g2); g2.connect(this.master);
    n.start(t0); n.stop(t0 + 0.5);
  }

  uiClick() {
    if (!this.ready) return;
    const t0 = this.t;
    const o = this.ctx.createOscillator();
    o.type = 'triangle'; o.frequency.value = 1400;
    const g = this.ctx.createGain();
    this._env(g, t0, 0.001, 0.12, 0.04);
    o.connect(g); g.connect(this.master);
    o.start(t0); o.stop(t0 + 0.06);
  }

  // ---------- AMBIENTE ----------
  startAmbient() {
    if (!this.ready || this._ambientNodes.length) return;
    // continuous low rumble (filtered brown noise)
    const n = this._noiseSrc(this._brownBuf, 0.5);
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 110;
    const g = this.ctx.createGain(); g.gain.value = 0.16;
    n.connect(lp); lp.connect(g); g.connect(this.master);
    n.start();
    this._ambientNodes.push(n, g);

    // vento/uivo sutil
    const n2 = this._noiseSrc(this._noiseBuf, 0.3);
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass'; bp.frequency.value = 320; bp.Q.value = 0.7;
    const g2 = this.ctx.createGain(); g2.gain.value = 0.02;
    // LFO no vento
    const lfo = this.ctx.createOscillator();
    lfo.type = 'sine'; lfo.frequency.value = 0.07;
    const lfoG = this.ctx.createGain(); lfoG.gain.value = 0.012;
    lfo.connect(lfoG); lfoG.connect(g2.gain);
    lfo.start();
    n2.connect(bp); bp.connect(g2); g2.connect(this.master);
    n2.start();
    this._ambientNodes.push(n2, g2, lfo, lfoG);

    // random metallic creaks
    const creak = () => {
      if (!this._ambientNodes.length) return;
      const t0 = this.t + Math.random() * 2;
      const o = this.ctx.createOscillator();
      o.type = 'sawtooth';
      const f = 90 + Math.random() * 260;
      o.frequency.setValueAtTime(f, t0);
      o.frequency.linearRampToValueAtTime(f * (0.7 + Math.random() * 0.6), t0 + 0.8);
      const bp2 = this.ctx.createBiquadFilter();
      bp2.type = 'bandpass'; bp2.frequency.value = f * 2.4; bp2.Q.value = 8;
      const g3 = this.ctx.createGain();
      this._env(g3, t0, 0.2, 0.05, 0.9);
      o.connect(bp2); bp2.connect(g3); g3.connect(this.master);
      o.start(t0); o.stop(t0 + 1.4);
      this._creakTimer = setTimeout(creak, 6000 + Math.random() * 14000);
    };
    this._creakTimer = setTimeout(creak, 4000);
  }

  stopAmbient() {
    clearTimeout(this._creakTimer);
    for (const nd of this._ambientNodes) { try { nd.stop && nd.stop(); nd.disconnect(); } catch (e) { /* already stopped */ } }
    this._ambientNodes = [];
  }

  // ---------- MUSIC (drone) ----------
  startMusic(intense = false) {
    if (!this.ready || this._musicNodes.length) return;
    const base = intense ? 55 : 41.2;
    const notes = [base, base * 1.5, base * 2, base * 3.01];
    const g = this.ctx.createGain();
    g.gain.value = 0;
    g.gain.linearRampToValueAtTime(intense ? 0.05 : 0.075, this.t + 3);
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = intense ? 500 : 340;
    g.connect(lp); lp.connect(this.master);
    notes.forEach((f, i) => {
      const o = this.ctx.createOscillator();
      o.type = i % 2 ? 'triangle' : 'sine';
      o.frequency.value = f * (1 + (Math.random() - 0.5) * 0.004);
      const og = this.ctx.createGain();
      og.gain.value = 0.5 / (i + 1);
      // batimento lento
      const lfo = this.ctx.createOscillator();
      lfo.frequency.value = 0.05 + i * 0.017;
      const lg = this.ctx.createGain(); lg.gain.value = og.gain.value * 0.5;
      lfo.connect(lg); lg.connect(og.gain);
      lfo.start();
      o.connect(og); og.connect(g);
      o.start();
      this._musicNodes.push(o, og, lfo, lg);
    });
    this._musicNodes.push(g, lp);
    this._musicGain = g;
  }

  stopMusic() {
    if (this._musicGain) {
      try { this._musicGain.gain.linearRampToValueAtTime(0.0001, this.t + 0.8); } catch (e) { /* ok */ }
    }
    const nodes = this._musicNodes;
    setTimeout(() => {
      for (const nd of nodes) { try { nd.stop && nd.stop(); nd.disconnect(); } catch (e) { /* ok */ } }
    }, 900);
    this._musicNodes = [];
  }
}
