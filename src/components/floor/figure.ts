import type { Person } from './crowd';

/** Everything needed to draw one person this frame. (dx, dy) is where the body points: dy 1 faces the visitor, -1 faces away. */
export interface Stance {
  x: number; y: number; h: number;
  dx: number; dy: number; headX: number; headY: number;
  phase: number; walk: number; boil: number; wave: number; raise: number;
}
const PAGE = '#edf1ef', INK = '#17211b', WHITE = '#ffffff', GREY = '#b4beb8', SLATE = '#4a5750';
const tops = [WHITE, INK, GREY, SLATE];
const bottoms = [INK, SLATE, WHITE];
type P = [number, number];

export function drawPerson(c: CanvasRenderingContext2D, p: Person, s: Stance) {
  const { h, dx, dy, walk } = s;
  const f = dx >= 0 ? 1 : -1;
  const side = Math.min(1, Math.abs(dx));
  const front = 1 - side * 0.72;
  const line = Math.max(1, h * 0.019);
  // The wobble of a hand that never draws the same line twice.
  let n = p.id * 131 + s.boil * 977;
  const j = () => { n = (Math.imul(n, 1103515245) + 12345) & 0x7fffffff; return ((n >> 8) % 1000 / 1000 - 0.5) * h * 0.017; };

  let halo = true;
  const limb = (pts: P[], w: number, fill: string) => {
    c.beginPath();
    pts.forEach(([x, y], i) => (i ? c.lineTo(x + j(), y + j()) : c.moveTo(x, y)));
    if (halo) { c.strokeStyle = PAGE; c.lineWidth = w + line * 5; c.stroke(); return; }
    c.strokeStyle = INK; c.lineWidth = w + line * 2; c.stroke();
    if (fill !== INK) { c.strokeStyle = fill; c.lineWidth = w; c.stroke(); }
  };
  const blob = (pts: P[], fill: string, soft = true) => {
    const q = pts.map(([x, y]) => [x + j(), y + j()] as P);
    c.beginPath();
    if (soft) {
      const l = q[q.length - 1];
      c.moveTo((l[0] + q[0][0]) / 2, (l[1] + q[0][1]) / 2);
      q.forEach((a, i) => { const b = q[(i + 1) % q.length]; c.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); });
    } else q.forEach((a, i) => (i ? c.lineTo(a[0], a[1]) : c.moveTo(a[0], a[1])));
    c.closePath();
    if (halo) { c.strokeStyle = PAGE; c.lineWidth = line * 5; c.stroke(); return; }
    c.fillStyle = fill; c.fill(); c.strokeStyle = INK; c.lineWidth = line; c.stroke();
  };
  const pen = (pts: P[], w = line, color = INK) => {
    if (halo) return;
    c.strokeStyle = color; c.lineWidth = w; c.beginPath();
    pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke();
  };
  const ring = (x: number, y: number, r: number, squash = 1): P[] =>
    Array.from({ length: 8 }, (_, i) => [x + Math.cos(i * Math.PI / 4) * r * 1.07 * squash, y + Math.sin(i * Math.PI / 4) * r * 1.07] as P);

  // Legs come first: hips ride on whichever foot is planted, which is what gives each walk its bounce.
  const thigh = h * 0.215, shin = h * 0.225, hip = h * 0.05 * p.girth;
  const leg = (ph: number, out: number) => {
    const a = Math.sin(ph) * (0.42 + p.stride * 0.14) * walk;
    const b = Math.max(0, Math.cos(ph)) * p.knee * walk + 0.04;
    const kf = Math.sin(a) * thigh, kd = Math.cos(a) * thigh;
    const ff = kf + Math.sin(a - b) * shin, fd = kd + Math.cos(a - b) * shin;
    const o = out * hip * (0.35 + front);
    return { k: [o + kf * dx, kd + kf * dy * 0.3] as P, f: [o * 1.15 + ff * dx, fd + ff * dy * 0.3] as P, d: fd };
  };
  const A = leg(s.phase, -1), B = leg(s.phase + Math.PI, 1);
  const hipY = p.wheels ? -h * 0.3 : -Math.max(A.d, B.d);
  const lean = (p.lean * walk * 2.2 * dx + p.bend * 0.5) * h * 0.5;
  const shY = hipY - h * 0.31, shX = lean;
  const headR = h * 0.092;
  const hx = shX + lean * 0.3 + dx * h * 0.02, hy = shY - headR * 1.42;
  const wide = h * 0.098 * p.girth * (0.72 + 0.28 * front);
  const legW = h * 0.052, armW = h * 0.043;
  const top = tops[p.top], bottom = p.garment === 'skirt' ? WHITE : bottoms[p.bottom];
  const back = s.headY < -0.3;

  const arm = (o: number, ph: number) => {
    const x0 = shX + o * wide * 0.92, y0 = shY + h * 0.035;
    const swing = Math.sin(ph) * p.swing * 0.75 * walk;
    let e: P = [x0 + Math.sin(swing) * h * 0.14 * dx + o * h * 0.018, y0 + h * 0.14];
    let w: P = [e[0] + Math.sin(swing + 0.35 * walk) * h * 0.13 * dx, e[1] + Math.cos(swing + 0.5 * walk) * h * 0.13];
    const set = (ex: number, ey: number, wx: number, wy: number) => {
      const q = 1 - walk;
      e = [e[0] + (ex - e[0]) * q, e[1] + (ey - e[1]) * q]; w = [w[0] + (wx - w[0]) * q, w[1] + (wy - w[1]) * q];
    };
    const near = o === f;
    const holding = p.pose === 'phone' || p.pose === 'cup' || p.pose === 'bill';
    if (p.pose === 'crossed') set(x0 + o * h * 0.03, y0 + h * 0.12, shX - o * wide * 0.55, y0 + h * (near ? 0.1 : 0.125));
    if (p.pose === 'hips') set(x0 + o * h * 0.095, y0 + h * 0.13, shX + o * wide * 0.95, hipY - h * 0.03);
    if (p.pose === 'pockets') set(x0 + o * h * 0.05, y0 + h * 0.14, shX + o * wide * 0.9, hipY + h * 0.02);
    if (p.pose === 'behind') set(x0 + o * h * 0.025, y0 + h * 0.14, shX + o * wide * 0.3, hipY - h * 0.03);
    if (p.pose === 'chin' && near) set(x0 + o * h * 0.01, y0 + h * 0.13, hx + dx * headR * 0.6, hy + headR * 1.15);
    if (p.pose === 'chin' && !near) set(x0 + o * h * 0.02, y0 + h * 0.12, shX + f * wide * 0.5, y0 + h * 0.13);
    if (holding && near) { e = [x0 + o * h * 0.01, y0 + h * 0.13]; w = [e[0] + (dx * 0.8 + o * 0.25) * h * 0.09, e[1] - h * 0.06]; }
    if (p.wheels) { e = [x0 + o * h * 0.05, y0 + h * 0.12]; w = [x0 + Math.sin(ph) * walk * h * 0.07 * f, hipY + h * 0.03]; }
    if (s.wave > 0.02 && near) {
      const q = Math.min(1, s.wave * 1.6);
      e = [e[0] + (x0 + o * h * 0.1 - e[0]) * q, e[1] + (y0 + h * 0.02 - e[1]) * q];
      w = [w[0] + (x0 + o * h * (0.13 + Math.sin(s.wave * 21) * 0.05) - w[0]) * q, w[1] + (y0 - h * 0.14 - w[1]) * q];
    }
    limb([[x0, y0], e, w], armW, top);
    if (!back && near && p.pose === 'bill') { // a dinner bill of worrying length
      const curl = Math.sin(s.phase) * walk * h * 0.015;
      blob([[w[0] - h * 0.042, w[1] - h * 0.05], [w[0] + h * 0.042, w[1] - h * 0.05], [w[0] + h * 0.042 + curl, w[1] + h * 0.26], [w[0] - h * 0.042 + curl, w[1] + h * 0.275]], WHITE, false);
      for (let i = 0; i < 6; i++) pen([[w[0] - h * 0.024, w[1] + i * h * 0.038], [w[0] + h * (i % 2 ? 0.024 : 0.004), w[1] + i * h * 0.038]], line * 0.7);
    }
    if (halo) return;
    c.fillStyle = WHITE; c.strokeStyle = INK; c.lineWidth = line; c.beginPath(); c.arc(w[0], w[1], h * 0.023, 0, 7); c.fill(); c.stroke();
    if (p.pose === 'phone' && near && !back) { c.fillStyle = INK; c.fillRect(w[0] - h * 0.014, w[1] - h * 0.055, h * 0.03, h * 0.052); }
    if (p.pose === 'cup' && near) blob([[w[0] - h * 0.022, w[1] - h * 0.06], [w[0] + h * 0.022, w[1] - h * 0.06], [w[0] + h * 0.015, w[1]], [w[0] - h * 0.015, w[1]]], WHITE, false);
    if (p.stick && near) pen([w, [w[0] + f * h * 0.03, 0]], line * 1.8);
  };

  const legs = () => {
    if (p.wheels) {
      const kx = f * h * 0.17, ax = -f * h * 0.02, ay = -h * 0.17;
      limb([[0, hipY + h * 0.02], [kx, hipY + h * 0.03], [kx + f * h * 0.03, -h * 0.05]], legW, bottom);
      pen([[kx, -h * 0.03], [kx + f * h * 0.09, -h * 0.03]], line * 1.6);
      blob(ring(ax, ay, h * 0.165), PAGE);
      for (let i = 0; i < 4; i++) {
        const q = s.phase * 0.6 * f + i * 0.785, cx = Math.cos(q) * h * 0.16, cy = Math.sin(q) * h * 0.16;
        pen([[ax + cx, ay + cy], [ax - cx, ay - cy]], line * 0.7);
      }
      pen([[-f * h * 0.12, hipY - h * 0.17], [-f * h * 0.12, hipY + h * 0.05]], line * 2);
      return;
    }
    for (const [l, o] of (f > 0 ? [[A, -1], [B, 1]] : [[B, 1], [A, -1]]) as [typeof A, number][]) {
      const foot: P = [l.f[0], hipY + l.f[1]];
      limb([[o * hip * (0.35 + front) * 0.7, hipY], [l.k[0], hipY + l.k[1]], foot], legW, bottom);
      limb([[foot[0] - dx * h * 0.01, foot[1]], [foot[0] + (dx * 0.055 + o * front * 0.02) * h, foot[1] + h * 0.004 + Math.max(0, dy) * h * 0.012]], h * 0.026, INK);
    }
  };

  const torso = () => {
    const w0 = wide, w1 = wide * (p.girth > 1.15 ? 1.12 : 0.86);
    const hem = p.garment === 'kurta' ? hipY + h * 0.15 : p.garment === 'coat' ? hipY + h * 0.12 : p.garment === 'skirt' ? hipY + h * 0.25 : hipY + h * 0.03;
    const flare = p.garment === 'skirt' ? 1.55 : p.garment === 'kurta' ? 1.18 : 1.05;
    const sway = Math.sin(s.phase) * walk * h * 0.018;
    const low = p.wheels ? hipY + h * 0.03 : hem;
    blob([[shX - w0 * 0.55, shY - h * 0.012], [shX + w0 * 0.55, shY - h * 0.012], [shX + w0, shY + h * 0.03], [w1, hipY - h * 0.05], [w1 * flare + sway, low], [-w1 * flare + sway, low], [-w1, hipY - h * 0.05], [shX - w0, shY + h * 0.03]], top, false);
    if (halo) return;
    const mark = p.top === 0 || p.top === 2 ? INK : PAGE;
    if (p.stripes) for (let i = 1; i < 5; i++) { const y = shY + (hipY - shY) * i / 5; pen([[shX * (1 - i / 5) - w1 * 0.86, y + j()], [shX * (1 - i / 5) + w1 * 0.86, y + j()]], line, mark); }
    else if (!back && (p.garment === 'coat' || p.garment === 'kurta')) pen([[shX + dx * w0 * 0.5, shY], [dx * w1 * 0.5 + sway, p.garment === 'kurta' ? shY + h * 0.14 : low]], line, mark);
    if (p.garment === 'skirt') { pen([[-w1, hipY - h * 0.05], [w1, hipY - h * 0.05]], line, mark); for (const q of [-0.5, 0.1, 0.6]) pen([[q * w1, hipY + h * 0.02], [q * w1 * 1.4 + sway, low - h * 0.02]], line * 0.8, mark); }
    if (p.garment === 'hoodie' && !back) pen([[shX - w0 * 0.4, shY + h * 0.01], [shX + dx * w0 * 0.4, shY + h * 0.05], [shX + w0 * 0.4, shY + h * 0.01]], line, mark);
    if (p.bag) { pen([[shX - f * w0 * 0.6, shY], [f * w1 * 0.9, hipY - h * 0.02]], line * 1.7, mark); blob([[f * w1 * 0.7, hipY - h * 0.04], [f * w1 * 0.7 + f * h * 0.075, hipY - h * 0.035], [f * w1 * 0.7 + f * h * 0.07, hipY + h * 0.055], [f * w1 * 0.7, hipY + h * 0.05]], WHITE, false); }
  };

  const head = () => {
    const X = s.headX, r = headR, q = -X * r * 0.3;
    const away = X >= 0 ? -1 : 1;
    if (p.hair === 'long') blob([[hx + q - r, hy - r * 0.6], [hx + q + r, hy - r * 0.6], [hx + q + r * 1.12, hy + r * 1.7], [hx + q - r * 1.12, hy + r * 1.7]], INK, false);
    if (p.hair === 'scarf') blob([[hx + q - r * 1.1, hy - r], [hx + q + r * 1.1, hy - r], [hx + q + r * 1.45, hy + r * 1.8], [hx + q - r * 1.45, hy + r * 1.8]], p.top === 1 ? WHITE : SLATE);
    if (p.hair === 'pony') { const sw = Math.sin(s.phase * 2) * walk * r * 0.3; blob([[hx + away * r * 0.7, hy - r * 0.6], [hx + away * r * 1.9, hy - r * 0.4 + sw], [hx + away * r * 1.7, hy + r * 1.1 + sw], [hx + away * r * 1.1, hy + r * 0.2]], INK); }
    if (p.hair === 'bun') blob(ring(hx + away * Math.abs(X) * r * 0.7, hy - r * 1.25, r * 0.48), INK);
    limb([[shX, shY], [hx, hy + r * 0.7]], h * 0.04, WHITE);
    if (p.hair === 'curly') for (let i = 0; i < 6; i++) { const a = Math.PI * (1.02 + i * 0.19); blob(ring(hx + q * 0.7 + Math.cos(a) * r * 0.95, hy - r * 0.05 + Math.sin(a) * r * 0.95, r * 0.42), INK); }
    blob(ring(hx, hy, r, 0.94), WHITE);
    if (halo) return;
    if (!back) {
      const ex = hx + X * r * 0.46, gap = r * 0.36 * (1 - Math.abs(X) * 0.35), ey = hy + r * 0.02;
      const far = Math.abs(X) > 0.85 ? (X > 0 ? 1 : -1) : 0;
      for (const o of [-1, 1]) {
        if (o === far) continue;
        c.fillStyle = INK; c.beginPath(); c.arc(ex + o * gap, ey, Math.max(0.8, r * 0.125), 0, 7); c.fill();
        if (p.glasses) { c.strokeStyle = INK; c.lineWidth = line * 0.8; c.beginPath(); c.arc(ex + o * gap, ey, r * 0.3, 0, 7); c.stroke(); }
        const up = s.raise * r * 0.22;
        if (p.stubborn) pen([[ex + o * gap * 1.7, ey - r * 0.5 - up], [ex + o * gap * 0.5, ey - r * 0.3 - up]], line * 1.2);
        else if (s.raise > 0.1) pen([[ex + o * gap - r * 0.16, ey - r * 0.36 - up], [ex + o * gap + r * 0.16, ey - r * 0.4 - up]], line);
      }
      if (Math.abs(X) > 0.45) pen([[hx + X * r * 0.88, hy + r * 0.02], [hx + X * r * 1.2, hy + r * 0.22], [hx + X * r * 0.85, hy + r * 0.3]], line);
      if (p.beard) blob([[hx - r * 0.8 + X * r * 0.15, hy + r * 0.25], [hx + X * r * 0.4, hy + r * 0.5], [hx + r * 0.8 + X * r * 0.15, hy + r * 0.25], [hx + r * 0.5, hy + r * 1.1], [hx - r * 0.5, hy + r * 1.1]], INK);
      else {
        const mx = hx + X * r * 0.5, my = hy + r * 0.52, m = r * 0.24;
        if (!p.stubborn && (s.wave > 0.05 || s.raise > 0.6)) { c.fillStyle = INK; c.beginPath(); c.arc(mx, my, m * 0.6, 0, 7); c.fill(); }
        else { const curve = p.stubborn ? -0.16 : [0.16, 0, -0.08, 0.12][p.mouth]; c.strokeStyle = INK; c.lineWidth = line; c.beginPath(); c.moveTo(mx - m, my - curve * r); c.quadraticCurveTo(mx, my + curve * r * 2, mx + m, my - curve * r); c.stroke(); }
      }
    }
    if (p.hair === 'bald') { if (back) pen([[hx - r * 0.5, hy + r * 0.4], [hx + r * 0.5, hy + r * 0.4]], line * 1.6); else for (const o of [-1, 1]) if (o * X < 0.4) pen([[hx + o * r * 0.86 + q, hy - r * 0.3], [hx + o * r * 0.92 + q, hy + r * 0.12]], line * 1.8); return; }
    if (back) { blob(ring(hx, hy, r * 1.04), p.hair === 'turban' ? GREY : p.hair === 'scarf' ? SLATE : INK); return; }
    if (p.hair === 'turban') {
      blob([[hx - r * 1.15, hy - r * 0.25], [hx - r * 1.05, hy - r * 1.15], [hx, hy - r * 1.75], [hx + r * 1.05, hy - r * 1.15], [hx + r * 1.15, hy - r * 0.25], [hx + X * r * 0.3, hy - r * 0.7]], GREY);
      pen([[hx - r * 0.8, hy - r * 0.5], [hx + r * 0.3, hy - r * 1.35]]); pen([[hx + r * 0.8, hy - r * 0.5], [hx - r * 0.1, hy - r * 1.1]]);
    } else if (p.hair === 'cap') {
      blob([[hx - r * 1.05, hy - r * 0.3], [hx - r * 0.95, hy - r * 1.15], [hx + r * 0.95, hy - r * 1.15], [hx + r * 1.05, hy - r * 0.3]], p.top === 1 ? WHITE : INK);
      limb([[hx + X * r * 0.5 - r * 0.4 * (1 - Math.abs(X)), hy - r * 0.42], [hx + X * r * 1.6 + r * 0.4 * (1 - Math.abs(X)), hy - r * 0.38]], r * 0.12, INK);
    } else {
      const fall = p.hair === 'short' ? 0.1 : 0.35;
      blob([[hx + q - r * 1.05, hy + r * fall], [hx + q - r * 1.12, hy - r * 0.8], [hx + q * 0.6, hy - r * 1.42], [hx + q + r * 1.12, hy - r * 0.8], [hx + q + r * 1.05, hy + r * fall], [hx + q + r * 0.72, hy - r * 0.42], [hx + X * r * 0.5, hy - r * 0.62], [hx + q - r * 0.72, hy - r * 0.42]], p.hair === 'scarf' ? (p.top === 1 ? WHITE : SLATE) : INK);
    }
  };

  c.save();
  c.translate(s.x, s.y);
  c.lineCap = 'round'; c.lineJoin = 'round';
  const both = () => { arm(1, s.phase); arm(-1, s.phase + Math.PI); };
  for (const pass of [true, false]) {
    halo = pass;
    if (!p.wheels) legs();
    if (!back) arm(-f, s.phase + (f < 0 ? 0 : Math.PI));
    else if (p.pose !== 'behind') both();
    torso();
    if (p.wheels) legs();
    if (back && p.pose === 'behind') both();
    head();
    if (!back) arm(f, s.phase + (f > 0 ? 0 : Math.PI));
  }
  c.restore();
}
