// ============================================================
// TEXTURAS PROCEDURAIS — tudo gerado em canvas (sem assets externos)
// ============================================================
import * as THREE from 'three';

function cv(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d')];
}

function tex(canvas, rx = 1, ry = 1) {
  const t = new THREE.CanvasTexture(canvas);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// soft salt-and-pepper noise
function grain(ctx, w, h, amount, alpha = 0.08) {
  for (let i = 0; i < amount; i++) {
    const x = Math.random() * w, y = Math.random() * h;
    const s = Math.random() * 2.5 + 0.5;
    const v = Math.random() * 255 | 0;
    ctx.fillStyle = `rgba(${v},${v},${v},${alpha * Math.random()})`;
    ctx.fillRect(x, y, s, s);
  }
}

// manchas grandes (sujeira/umidade)
function stains(ctx, w, h, n, color, maxR = 60) {
  for (let i = 0; i < n; i++) {
    const x = Math.random() * w, y = Math.random() * h;
    const r = Math.random() * maxR + 10;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
}

function scratches(ctx, w, h, n, color = 'rgba(0,0,0,0.25)') {
  ctx.strokeStyle = color;
  for (let i = 0; i < n; i++) {
    ctx.lineWidth = Math.random() * 1.4 + 0.3;
    ctx.beginPath();
    const x = Math.random() * w, y = Math.random() * h;
    ctx.moveTo(x, y);
    ctx.lineTo(x + (Math.random() - 0.5) * 90, y + (Math.random() - 0.5) * 30);
    ctx.stroke();
  }
}

// ---------- Pisos ----------
export function floorTiles(rx = 6, ry = 6, base = '#8d8a82', line = '#6b6862') {
  const [c, x] = cv(512, 512);
  x.fillStyle = base; x.fillRect(0, 0, 512, 512);
  // per-tile tone variation (4x4)
  const ts = 128;
  for (let ty = 0; ty < 4; ty++) for (let tx = 0; tx < 4; tx++) {
    const v = (Math.random() * 16 - 8) | 0;
    x.fillStyle = `rgba(${128 + v},${125 + v},${118 + v},0.16)`;
    x.fillRect(tx * ts, ty * ts, ts, ts);
  }
  x.strokeStyle = line; x.lineWidth = 3;
  for (let i = 0; i <= 4; i++) {
    x.beginPath(); x.moveTo(i * ts, 0); x.lineTo(i * ts, 512); x.stroke();
    x.beginPath(); x.moveTo(0, i * ts); x.lineTo(512, i * ts); x.stroke();
  }
  grain(x, 512, 512, 2600, 0.06);
  stains(x, 512, 512, 7, 'rgba(40,36,30,0.13)', 80);
  scratches(x, 512, 512, 14);
  return tex(c, rx, ry);
}

export function concrete(rx = 4, ry = 4, base = '#7d7f82') {
  const [c, x] = cv(512, 512);
  x.fillStyle = base; x.fillRect(0, 0, 512, 512);
  grain(x, 512, 512, 5200, 0.09);
  stains(x, 512, 512, 10, 'rgba(30,32,36,0.16)', 90);
  stains(x, 512, 512, 5, 'rgba(120,120,110,0.10)', 70);
  // expansion joints
  x.strokeStyle = 'rgba(0,0,0,0.28)'; x.lineWidth = 4;
  x.beginPath(); x.moveTo(0, 256); x.lineTo(512, 256); x.stroke();
  x.beginPath(); x.moveTo(256, 0); x.lineTo(256, 512); x.stroke();
  scratches(x, 512, 512, 10, 'rgba(0,0,0,0.18)');
  return tex(c, rx, ry);
}

export function gravel(rx = 10, ry = 10) {
  const [c, x] = cv(256, 256);
  x.fillStyle = '#3a3a3e'; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2600; i++) {
    const v = 40 + Math.random() * 70 | 0;
    x.fillStyle = `rgb(${v},${v - 3},${v + 2})`;
    const s = Math.random() * 4 + 1.5;
    x.fillRect(Math.random() * 256, Math.random() * 256, s, s);
  }
  return tex(c, rx, ry);
}

export function asphalt(rx = 8, ry = 8) {
  const [c, x] = cv(256, 256);
  x.fillStyle = '#26262a'; x.fillRect(0, 0, 256, 256);
  grain(x, 256, 256, 3400, 0.1);
  stains(x, 256, 256, 6, 'rgba(0,0,0,0.3)', 60);
  return tex(c, rx, ry);
}

// ---------- Paredes ----------
export function wallPaint(rx = 3, ry = 1, top = '#c9c2ae', bottom = '#41564a') {
  // two-tone wall: dark green wainscot + light upper (classic station)
  const [c, x] = cv(512, 512);
  x.fillStyle = top; x.fillRect(0, 0, 512, 300);
  x.fillStyle = bottom; x.fillRect(0, 300, 512, 212);
  // friso
  x.fillStyle = '#2c3a32'; x.fillRect(0, 292, 512, 12);
  grain(x, 512, 512, 3800, 0.07);
  stains(x, 512, 512, 9, 'rgba(50,45,35,0.14)', 80);
  // peeling near the floor
  for (let i = 0; i < 26; i++) {
    x.fillStyle = 'rgba(90,85,70,0.2)';
    x.fillRect(Math.random() * 512, 440 + Math.random() * 70, Math.random() * 30 + 6, Math.random() * 8 + 2);
  }
  scratches(x, 512, 512, 12);
  return tex(c, rx, ry);
}

export function wallTile(rx = 4, ry = 2) {
  const [c, x] = cv(512, 256);
  x.fillStyle = '#b9bdb6'; x.fillRect(0, 0, 512, 256);
  const tw = 64, th = 32;
  x.strokeStyle = '#8b8f88'; x.lineWidth = 2;
  for (let row = 0; row < 8; row++) {
    const off = (row % 2) * (tw / 2);
    for (let col = -1; col < 9; col++) {
      x.strokeRect(col * tw + off, row * th, tw, th);
      const v = Math.random() * 14 - 7 | 0;
      x.fillStyle = `rgba(${150 + v},${155 + v},${148 + v},0.25)`;
      x.fillRect(col * tw + off + 1, row * th + 1, tw - 2, th - 2);
    }
  }
  grain(x, 512, 256, 1800, 0.05);
  stains(x, 512, 256, 5, 'rgba(60,55,45,0.15)', 50);
  return tex(c, rx, ry);
}

export function ceilingPanels(rx = 6, ry = 6) {
  const [c, x] = cv(256, 256);
  x.fillStyle = '#565a60'; x.fillRect(0, 0, 256, 256);
  x.strokeStyle = '#3c4046'; x.lineWidth = 5;
  x.strokeRect(4, 4, 248, 248);
  // acoustic perforations
  x.fillStyle = 'rgba(0,0,0,0.25)';
  for (let i = 0; i < 320; i++) x.fillRect(Math.random() * 246 + 5, Math.random() * 246 + 5, 2, 2);
  grain(x, 256, 256, 900, 0.06);
  return tex(c, rx, ry);
}

// ---------- Metais ----------
export function metalPlate(rx = 2, ry = 2, base = '#71767c') {
  const [c, x] = cv(256, 256);
  x.fillStyle = base; x.fillRect(0, 0, 256, 256);
  // losangas
  for (let gy = 0; gy < 8; gy++) for (let gx = 0; gx < 8; gx++) {
    const cx = gx * 32 + 16 + (gy % 2) * 16, cy = gy * 32 + 16;
    x.save(); x.translate(cx % 272, cy); x.rotate(Math.PI / 4);
    const g = x.createLinearGradient(-8, -8, 8, 8);
    g.addColorStop(0, 'rgba(255,255,255,0.28)');
    g.addColorStop(0.5, 'rgba(0,0,0,0.05)');
    g.addColorStop(1, 'rgba(255,255,255,0.18)');
    x.fillStyle = g; x.fillRect(-8, -4, 16, 8);
    x.restore();
  }
  grain(x, 256, 256, 1200, 0.07);
  stains(x, 256, 256, 5, 'rgba(60,40,20,0.14)', 40);
  return tex(c, rx, ry);
}

export function rustedMetal(rx = 2, ry = 2) {
  const [c, x] = cv(256, 256);
  x.fillStyle = '#5d5348'; x.fillRect(0, 0, 256, 256);
  stains(x, 256, 256, 16, 'rgba(122,62,22,0.5)', 44);
  stains(x, 256, 256, 10, 'rgba(160,84,30,0.4)', 30);
  stains(x, 256, 256, 8, 'rgba(30,24,20,0.5)', 36);
  grain(x, 256, 256, 2600, 0.12);
  scratches(x, 256, 256, 16, 'rgba(20,14,10,0.4)');
  return tex(c, rx, ry);
}

export function paintedMetal(rx = 2, ry = 1, base = '#3d4c63') {
  const [c, x] = cv(256, 256);
  x.fillStyle = base; x.fillRect(0, 0, 256, 256);
  grain(x, 256, 256, 1500, 0.06);
  stains(x, 256, 256, 6, 'rgba(0,0,0,0.18)', 50);
  scratches(x, 256, 256, 10, 'rgba(255,255,255,0.10)');
  return tex(c, rx, ry);
}

// ---------- Madeira ----------
export function wood(rx = 1, ry = 1, base = '#7a5230') {
  const [c, x] = cv(256, 256);
  x.fillStyle = base; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 60; i++) {
    x.strokeStyle = `rgba(${40 + Math.random() * 40 | 0},${26 + Math.random() * 24 | 0},12,${0.1 + Math.random() * 0.25})`;
    x.lineWidth = Math.random() * 2.5 + 0.5;
    x.beginPath();
    const y = Math.random() * 256;
    x.moveTo(0, y);
    for (let px = 0; px <= 256; px += 32) x.lineTo(px, y + Math.sin(px * 0.05 + i) * 4 + (Math.random() - 0.5) * 3);
    x.stroke();
  }
  stains(x, 256, 256, 4, 'rgba(30,18,8,0.25)', 40);
  return tex(c, rx, ry);
}

// ---------- Signage ----------
export function signBoard(lines, opts = {}) {
  // lines: [{text, size, color, glow}] — station sign
  const w = opts.w || 512, h = opts.h || 128;
  const [c, x] = cv(w, h);
  x.fillStyle = opts.bg || '#123055'; x.fillRect(0, 0, w, h);
  if (opts.border !== false) {
    x.strokeStyle = opts.borderColor || '#e8e4da'; x.lineWidth = 5;
    x.strokeRect(6, 6, w - 12, h - 12);
  }
  let y = h / lines.length * 0.5 + 6;
  for (const ln of lines) {
    x.font = `${ln.weight || 700} ${ln.size || 34}px "Segoe UI", Arial`;
    x.textAlign = 'center'; x.textBaseline = 'middle';
    if (ln.glow) { x.shadowColor = ln.glow; x.shadowBlur = 14; }
    x.fillStyle = ln.color || '#ffffff';
    x.fillText(ln.text, w / 2, y);
    x.shadowBlur = 0;
    y += h / lines.length;
  }
  if (opts.arrow) {
    x.fillStyle = opts.borderColor || '#fff';
    const s = h * 0.3, ax = opts.arrow === 'left' ? h * 0.32 : w - h * 0.32, ay = h / 2;
    x.save(); x.translate(ax, ay);
    if (opts.arrow === 'left') x.scale(-1, 1);
    x.beginPath();
    x.moveTo(-s * 0.5, -s * 0.18); x.lineTo(s * 0.1, -s * 0.18); x.lineTo(s * 0.1, -s * 0.5);
    x.lineTo(s * 0.7, 0); x.lineTo(s * 0.1, s * 0.5); x.lineTo(s * 0.1, s * 0.18); x.lineTo(-s * 0.5, s * 0.18);
    x.closePath(); x.fill(); x.restore();
  }
  const t = tex(c, 1, 1); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

export function departureBoard(rx = 1) {
  const [c, x] = cv(512, 256);
  x.fillStyle = '#0a0c10'; x.fillRect(0, 0, 512, 256);
  x.strokeStyle = '#2a2e36'; x.lineWidth = 6; x.strokeRect(3, 3, 506, 250);
  const rows = [
    ['23:40', 'LAST TRAIN', '1', 'SOON'],
    ['23:55', 'NIGHT LINE', '2', 'DELAYED'],
    ['00:20', 'MAINTENANCE', '—', 'CANCELLED'],
    ['00:45', 'DEPOT', '3', 'WAITING'],
  ];
  x.font = '700 26px "Consolas", monospace'; x.textBaseline = 'middle';
  rows.forEach((r, i) => {
    const y = 42 + i * 52;
    x.fillStyle = '#ffb03a'; x.fillText(r[0], 22, y);
    x.fillStyle = '#ffd9a0'; x.fillText(r[1], 110, y);
    x.fillStyle = '#59d7ff'; x.fillText(r[2], 372, y);
    x.fillStyle = i === 0 ? '#ff5f52' : '#8a8f98';
    x.font = '700 18px "Consolas", monospace';
    x.fillText(r[3], 402, y);
    x.font = '700 26px "Consolas", monospace';
  });
  // linhas de varredura
  x.fillStyle = 'rgba(0,0,0,0.25)';
  for (let y = 0; y < 256; y += 4) x.fillRect(0, y, 512, 2);
  const t = tex(c, 1, 1); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

export function clockFace() {
  const [c, x] = cv(256, 256);
  x.fillStyle = '#10141c'; x.beginPath(); x.arc(128, 128, 126, 0, 7); x.fill();
  x.fillStyle = '#f2eee2'; x.beginPath(); x.arc(128, 128, 112, 0, 7); x.fill();
  x.strokeStyle = '#1a1d24'; x.lineWidth = 4;
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6;
    x.beginPath();
    x.moveTo(128 + Math.cos(a) * 96, 128 + Math.sin(a) * 96);
    x.lineTo(128 + Math.cos(a) * 106, 128 + Math.sin(a) * 106);
    x.stroke();
  }
  x.lineCap = 'round';
  // 23:50
  const drawHand = (ang, len, w2, col) => {
    x.strokeStyle = col; x.lineWidth = w2;
    x.beginPath(); x.moveTo(128, 128);
    x.lineTo(128 + Math.cos(ang) * len, 128 + Math.sin(ang) * len); x.stroke();
  };
  drawHand(-Math.PI / 2 - 0.17, 58, 9, '#1a1d24');   // hora ~23
  drawHand(-Math.PI / 2 + 50 * Math.PI / 30 * (Math.PI / 6) * (6 / Math.PI) * 0 + Math.PI * 2 * (50 / 60) - Math.PI / 2, 88, 6, '#1a1d24'); // min 50
  drawHand(Math.PI * 2 * (10 / 60) - Math.PI / 2, 96, 2.5, '#c0392b'); // seg
  x.fillStyle = '#1a1d24'; x.beginPath(); x.arc(128, 128, 7, 0, 7); x.fill();
  const t = tex(c, 1, 1); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

export function poster(kind = 0) {
  const [c, x] = cv(256, 384);
  const pals = [
    ['#123a63', '#59d7ff', '#f2eee2', 'TRAVEL\nWITH US'],
    ['#5a1f16', '#ffb03a', '#f2eee2', 'CENTRAL\nSTATION'],
    ['#1d3a24', '#7ef08a', '#f2eee2', 'THE 23:40\nTRAIN'],
  ];
  const p = pals[kind % 3];
  const g = x.createLinearGradient(0, 0, 256, 384);
  g.addColorStop(0, p[0]); g.addColorStop(1, '#0a0c10');
  x.fillStyle = g; x.fillRect(0, 0, 256, 384);
  // decorative sun/circle
  x.fillStyle = p[1]; x.globalAlpha = 0.85;
  x.beginPath(); x.arc(128, 150, 70, 0, 7); x.fill();
  x.globalAlpha = 1;
  // silhueta de trem
  x.fillStyle = '#0a0c10';
  x.fillRect(38, 210, 180, 46);
  x.fillRect(58, 186, 60, 30);
  x.beginPath(); x.arc(78, 262, 14, 0, 7); x.arc(178, 262, 14, 0, 7); x.fill();
  x.fillStyle = p[2];
  x.font = '800 34px "Segoe UI", Arial'; x.textAlign = 'center';
  const words = p[3].split('\n');
  words.forEach((wd, i) => x.fillText(wd, 128, 310 + i * 38));
  grain(x, 256, 384, 900, 0.08);
  stains(x, 256, 384, 4, 'rgba(0,0,0,0.3)', 50);
  const t = tex(c, 1, 1); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

export function mapBoard() {
  const [c, x] = cv(512, 256);
  x.fillStyle = '#14243c'; x.fillRect(0, 0, 512, 256);
  x.strokeStyle = '#59d7ff'; x.lineWidth = 2;
  // malha do mapa
  for (let i = 0; i < 9; i++) {
    x.globalAlpha = 0.25 + Math.random() * 0.3;
    x.beginPath();
    x.moveTo(Math.random() * 512, 0);
    x.lineTo(Math.random() * 512, 256);
    x.stroke();
  }
  x.globalAlpha = 1;
  x.strokeStyle = '#ffb03a'; x.lineWidth = 4;
  x.beginPath(); x.moveTo(30, 200); x.bezierCurveTo(180, 190, 300, 90, 490, 60); x.stroke();
  x.strokeStyle = '#ff5f52';
  x.beginPath(); x.moveTo(20, 70); x.bezierCurveTo(160, 80, 340, 210, 500, 220); x.stroke();
  x.fillStyle = '#f2eee2'; x.font = '700 24px "Segoe UI"'; x.textAlign = 'center';
  x.fillText('NETWORK MAP', 256, 34);
  x.fillStyle = '#59d7ff';
  [[150, 196], [300, 128], [430, 74]].forEach(p2 => {
    x.beginPath(); x.arc(p2[0], p2[1], 6, 0, 7); x.fill();
  });
  const t = tex(c, 1, 1); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

export function hazardStripes(rx = 4, ry = 1) {
  const [c, x] = cv(128, 64);
  x.fillStyle = '#e8b53a'; x.fillRect(0, 0, 128, 64);
  x.fillStyle = '#1c1c1e';
  for (let i = -2; i < 6; i++) {
    x.save(); x.translate(i * 32, 0); x.rotate(0);
    x.beginPath(); x.moveTo(0, 0); x.lineTo(16, 0); x.lineTo(16 - 64, 64); x.lineTo(-64, 64);
    x.closePath(); x.fill(); x.restore();
  }
  grain(x, 128, 64, 300, 0.1);
  return tex(c, rx, ry);
}

export function tactileStrip(rx = 8) {
  const [c, x] = cv(128, 128);
  x.fillStyle = '#d9a520'; x.fillRect(0, 0, 128, 128);
  x.fillStyle = 'rgba(0,0,0,0.25)';
  for (let gy = 0; gy < 8; gy++) for (let gx = 0; gx < 8; gx++) {
    x.beginPath(); x.arc(gx * 16 + 8, gy * 16 + 8, 4.5, 0, 7); x.fill();
  }
  grain(x, 128, 128, 500, 0.1);
  stains(x, 128, 128, 3, 'rgba(0,0,0,0.2)', 30);
  return tex(c, rx, 1);
}

// ---------- Wagon ----------
export function carriageSkin(rx = 4, ry = 1) {
  const [c, x] = cv(512, 128);
  // lataria com vincos + faixa
  x.fillStyle = '#7d8a99'; x.fillRect(0, 0, 512, 128);
  const g = x.createLinearGradient(0, 0, 0, 128);
  g.addColorStop(0, 'rgba(255,255,255,0.14)');
  g.addColorStop(0.5, 'rgba(0,0,0,0.05)');
  g.addColorStop(1, 'rgba(0,0,0,0.28)');
  x.fillStyle = g; x.fillRect(0, 0, 512, 128);
  // faixa vermelha
  x.fillStyle = '#a33127'; x.fillRect(0, 84, 512, 16);
  x.fillStyle = '#c9c2ae'; x.fillRect(0, 80, 512, 4);
  // vertical creases (doors/panels)
  x.strokeStyle = 'rgba(0,0,0,0.35)'; x.lineWidth = 2;
  for (let i = 0; i < 8; i++) {
    const px = 32 + i * 64;
    x.beginPath(); x.moveTo(px, 0); x.lineTo(px, 128); x.stroke();
  }
  // sujeira embaixo + ferrugem
  stains(x, 512, 128, 12, 'rgba(80,45,18,0.4)', 34);
  stains(x, 512, 128, 8, 'rgba(20,20,24,0.45)', 50);
  grain(x, 512, 128, 1400, 0.09);
  scratches(x, 512, 128, 10, 'rgba(255,255,255,0.12)');
  return tex(c, rx, ry);
}

export function trainInterior(rx = 4) {
  const [c, x] = cv(256, 256);
  x.fillStyle = '#4a4640'; x.fillRect(0, 0, 256, 256);
  grain(x, 256, 256, 1600, 0.08);
  stains(x, 256, 256, 6, 'rgba(20,16,12,0.3)', 50);
  return tex(c, rx, rx);
}

// ---------- Vidro ----------
export function dirtyGlass(rx = 2, ry = 1) {
  const [c, x] = cv(256, 256);
  x.fillStyle = '#20262e'; x.fillRect(0, 0, 256, 256);
  stains(x, 256, 256, 8, 'rgba(120,130,140,0.10)', 60);
  scratches(x, 256, 256, 18, 'rgba(200,210,220,0.08)');
  const t = tex(c, rx, ry);
  return t;
}

// ---------- Sky gradient (environment + background) ----------
export function skyGradient() {
  const [c, x] = cv(64, 512);
  const g = x.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0.0, '#04060e');
  g.addColorStop(0.42, '#0a1226');
  g.addColorStop(0.55, '#1a2440');
  g.addColorStop(0.62, '#3d3a52');   // brilho do horizonte (cidade ao fundo)
  g.addColorStop(0.68, '#22202e');
  g.addColorStop(1.0, '#0a0a10');
  x.fillStyle = g; x.fillRect(0, 0, 64, 512);
  // distant orange light (light pollution?)
  const rg = x.createRadialGradient(20, 300, 0, 20, 300, 90);
  rg.addColorStop(0, 'rgba(255,140,60,0.5)');
  rg.addColorStop(1, 'rgba(255,140,60,0)');
  x.fillStyle = rg; x.fillRect(0, 180, 64, 240);
  const t = new THREE.CanvasTexture(c);
  t.mapping = THREE.EquirectangularReflectionMapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
