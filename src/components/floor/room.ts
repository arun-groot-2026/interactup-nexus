import { LAST, makeCrowd, placeAt, random, STUBBORN, type Place } from './crowd';
import { drawPerson, type Stance } from './figure';

const SECONDS_PER_ARGUMENT = 4.6;
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (x: number) => { const k = clamp(x); return k * k * (3 - 2 * k); };

export interface Room { setStep(step: number): void; destroy(): void }

/** Draws the room and runs the only animation loop. The loop sleeps when everyone has settled or the room is off screen. */
export function openRoom(canvas: HTMLCanvasElement, floor: HTMLCanvasElement, still: boolean, onSettle: (settled: boolean) => void): Room {
  const c = canvas.getContext('2d')!;
  const people = makeCrowd();
  const style = getComputedStyle(canvas);
  const FOR = style.getPropertyValue('--for').trim(), AGAINST = style.getPropertyValue('--against').trim();
  const INK = style.getPropertyValue('--ink').trim(), PAGE = style.getPropertyValue('--page').trim();
  const notice = new Float32Array(people.length);
  const greet = new Float32Array(people.length);
  const at = people.map(() => ({ x: 0, y: 0, h: 0 }));
  let w = 0, h = 0, portrait = false, size = 80, ratio = 1, full = 1, brisk = 1;
  let t = 0, target = 0, way = 1;
  let grudge = 0, grudgeTo = 0;
  let pointer: { x: number; y: number } | null = null;
  let frame = 0, last = 0, clock = 0, visible = true;

  const lineShift = (y: number) => (0.5 - y / h) * Math.min(46, w * 0.03);
  const project = (u: number, v: number) => {
    if (portrait) return { x: w * (0.055 + v * 0.89), y: h * 0.5 + size * 0.3 + u * (h * 0.5 - size * (u < 0 ? 0.75 : 0.66)) };
    const y = size * 1.02 + v * (h - size * 1.02 - 46);
    return { x: w / 2 + lineShift(y) + u * w * 0.478 * (0.87 + 0.13 * (y / h)), y };
  };

  // The floor lies on its own canvas underneath and is painted once per resize.
  const paintFloor = (dpr: number) => {
    floor.width = Math.round(w * dpr); floor.height = Math.round(h * dpr);
    const g = floor.getContext('2d')!;
    g.scale(dpr, dpr);
    const r = random(5);
    const wobble = (a: [number, number], b: [number, number], amt: number) => {
      const n = Math.max(4, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 70));
      return Array.from({ length: n + 1 }, (_, i) => [a[0] + (b[0] - a[0]) * i / n + (r() - 0.5) * amt, a[1] + (b[1] - a[1]) * i / n + (r() - 0.5) * amt] as [number, number]);
    };
    const trace = (pts: [number, number][]) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); };
    const fill = (pts: [number, number][], color: string) => { g.fillStyle = color; trace(pts); g.fill(); };
    const topY = portrait ? 0 : size * 0.62, inset = portrait ? 0 : w * 0.045;
    const line = portrait ? wobble([-4, h * 0.5 + 5], [w + 4, h * 0.5 - 5], 4) : wobble([w / 2 + lineShift(topY), topY], [w / 2 + lineShift(h), h + 4], 5);
    if (portrait) {
      fill([[0, 0], [w, 0], ...[...line].reverse()], FOR);
      fill([...line, [w, h], [0, h]], AGAINST);
    } else {
      fill([...wobble([-6, h], [inset, topY], 5), ...line, [0, h]], FOR);
      fill([...line, ...wobble([w + 6, h], [w - inset, topY], 5)], AGAINST);
      // The back wall meets the floor in one pen stroke with a gap where the hand lifted.
      g.strokeStyle = INK; g.lineWidth = 2; g.lineCap = 'round';
      for (const [a, b] of [[inset - 14, w * 0.61], [w * 0.6, w - inset + 9]]) { trace(wobble([a, topY], [b, topY + 1], 3)); g.stroke(); }
    }
    g.strokeStyle = PAGE; g.lineWidth = portrait ? 7 : 10; g.lineCap = 'round'; g.lineJoin = 'round';
    trace(line); g.stroke();
    g.font = `700 ${portrait ? 20 : 27}px 'Anek Latin Variable', system-ui, sans-serif`;
    g.fillStyle = INK; g.fillText('For', portrait ? 14 : 24, portrait ? 23 : h - 14);
    g.fillStyle = '#ffffff'; g.textAlign = 'right'; g.fillText('Against', w - (portrait ? 14 : 24), h - (portrait ? 8 : 14));
  };

  const resize = () => {
    const box = canvas.getBoundingClientRect();
    if (!box.width || !box.height) return;
    w = box.width; h = box.height;
    portrait = w < 700 && h > w * 0.7;
    size = portrait ? clamp(h * 0.135, 40, 62) : clamp(Math.min(h * 0.2, w * 0.085), 40, 112);
    full = Math.min(window.devicePixelRatio || 1, 2);
    // Enough pixels for people on the move. Phones are small enough to stay sharp throughout.
    brisk = Math.min(full, Math.max(1, Math.sqrt(1.15e6 / (w * h))));
    paintFloor(full);
    ratio = 0;
    sharpen(t === target ? full : brisk);
    draw();
  };
  const sharpen = (to: number) => {
    if (ratio === to || !w) return;
    ratio = to;
    canvas.width = Math.round(w * ratio); canvas.height = Math.round(h * ratio);
    c.setTransform(ratio, 0, 0, ratio, 0, 0);
  };

  const placeOf = (i: number): Place => {
    const p = people[i];
    if (i !== STUBBORN) return placeAt(p, t);
    const a = p.keys[0], du = 0.37, dv = -0.04, q = clamp((grudge - 0.14) / 0.86);
    const going = q > 0 && q < 1 && grudge !== grudgeTo;
    return { u: a.u + du * q, v: a.v + dv * q, du: going ? Math.sign(grudgeTo - grudge) : 0, dv: 0, walk: going ? Math.min(1, q * 7, (1 - q) * 7) : 0, dist: Math.sign(grudgeTo - grudge) * q * du, dither: 0 };
  };

  // Every person is a paper cut-out. Standing people are redrawn only when they turn. Walkers slide smoothly but
  // take a new pose about 15 times a second, a few of them each frame, like drawings on successive cels.
  const cutouts = people.map(() => ({ key: '', art: document.createElement('canvas') }));
  const show = (i: number, key: string, s: Stance) => {
    const cut = cutouts[i];
    const W = Math.ceil(s.h * 1.24), T = Math.ceil(s.h * 1.2), foot = Math.ceil(s.h * 0.12);
    const full = `${key} ${ratio}`;
    if (cut.key !== full) {
      cut.key = full;
      const pw = Math.ceil(W * ratio), ph = Math.ceil((T + foot) * ratio), g = cut.art.getContext('2d')!;
      if (cut.art.width !== pw || cut.art.height !== ph) { cut.art.width = pw; cut.art.height = ph; }
      g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, pw, ph); g.setTransform(ratio, 0, 0, ratio, 0, 0);
      drawPerson(g, people[i], { ...s, x: W / 2, y: T });
    }
    // Whole device pixels keep the ink sharp.
    c.drawImage(cut.art, Math.round((s.x - W / 2) * ratio) / ratio, Math.round((s.y - T) * ratio) / ratio, cut.art.width / ratio, cut.art.height / ratio);
  };

  const draw = () => {
    if (!w) return;
    c.clearRect(0, 0, w, h);
    const places = people.map((_, i) => placeOf(i));
    const spots = places.map((q) => project(q.u, q.v));
    let sum = 0, walkers = 0;
    places.forEach((q, i) => { if (q.walk > 0.3) { sum += spots[i].x; walkers++; } });
    const boil = still ? 0 : Math.floor(clock * 7) % 6;
    const order = spots.map((_, i) => i).sort((a, b) => spots[a].y - spots[b].y);
    for (const i of order) {
      const p = people[i], q = places[i], s = spots[i];
      const H = size * p.height * (portrait ? 0.9 + 0.2 * (s.y / h) : 0.8 + 0.34 * (s.y / h));
      at[i] = { x: s.x, y: s.y, h: H };
      const reverse = i === STUBBORN ? 1 : way;
      // Direction of travel on screen, not in room space, so the turned room still walks the right way.
      const e = project(q.u + q.du * 0.05, q.v + q.dv * 0.05);
      const len = Math.hypot(e.x - s.x, e.y - s.y) || 1;
      const mx = (e.x - s.x) / len * reverse, my = (e.y - s.y) / len * reverse;
      // At rest, people half-turn to whoever is across the line. At the end they turn to the visitor.
      const end = smooth((t - 4.25 - p.gazeLag * 0.35) / 0.3);
      const across = portrait ? 0.5 - q.v + (p.gazeLag - 0.5) : -Math.sign(q.u) * (0.35 + p.gazeLag * 0.6);
      const sulk = p.stubborn && grudge < 0.5;
      const rest = clamp(sulk ? -0.8 : across, -0.95, 0.95) * (sulk ? 1 : 1 - end);
      let look = rest;
      if (walkers && !p.stubborn && p.pose !== 'phone') look = clamp((sum / walkers - s.x) / (size * 2), -0.9, 0.9) * 0.8 * (1 - end) + rest * 0.2;
      if (q.dither) look = Math.sin(q.dither * Math.PI * 3) * 0.95;
      const k = q.walk;
      const dx = rest * (1 - k) + mx * k, dy = (1 - Math.abs(rest) * 0.7) * (1 - k) + my * k;
      let headX = look * (1 - k) + mx * k, headY = 1 - k + my * k;
      const n = smooth(notice[i]);
      if (n > 0) { const to = pointer ? clamp((pointer.x - s.x) / (H * 0.8), -0.9, 0.9) : 0; headX += (to - headX) * n; headY += (1 - headY) * n; }
      // Offended first, then on the move.
      if (p.stubborn && grudge > 0 && grudge < 0.14) headX = Math.sin(grudge * 90) * 0.8;
      const hop = greet[i] > 0.55 ? Math.abs(Math.sin(greet[i] * 14)) * (greet[i] - 0.55) * H * 0.3 : 0;
      if (k === 0 && n === 0 && !greet[i] && headY >= 0) {
        const turn = Math.round(dx * 10) / 10, face = Math.round(headX * 6) / 6;
        show(i, `${H.toFixed(1)} ${turn} ${face}`, { x: s.x, y: s.y, h: H, dx: turn, dy: 1 - Math.abs(turn) * 0.7, headX: face, headY: 1, phase: 0, walk: 0, boil: 0, wave: 0, raise: 0 });
        continue;
      }
      show(i, `cel ${Math.floor(clock * 15 + i * 0.37)}`, {
        x: s.x, y: s.y - hop, h: H, dx, dy, headX, headY, walk: k, boil, raise: n, wave: greet[i],
        phase: q.dist * (portrait ? h * 0.42 : w * 0.45) * reverse / (H * 0.155 * p.stride) + p.gazeLag * 6,
      });
    }
  };

  const near = (i: number) => !!pointer && Math.hypot(pointer.x - at[i].x, pointer.y - at[i].y + at[i].h * 0.55) < at[i].h * 0.75;
  const tick = (now: number) => {
    frame = 0;
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
    last = now; clock += dt;
    let busy = false;
    const gap = target - t;
    if (gap) {
      sharpen(brisk);
      const move = dt / SECONDS_PER_ARGUMENT * Math.max(1, Math.abs(gap) * 1.7);
      way = Math.sign(gap);
      t = Math.abs(gap) <= move ? target : t + way * move;
      if (t === target) { way = 1; sharpen(full); onSettle(true); } else busy = true;
    }
    if (grudge !== grudgeTo) {
      const step = dt / 2.6, g = grudgeTo - grudge;
      grudge = Math.abs(g) <= step ? grudgeTo : grudge + Math.sign(g) * step;
      busy = true;
    }
    for (let i = 0; i < people.length; i++) {
      const want = greet[i] > 0 || near(i) ? 1 : 0;
      if (greet[i] > 0) { greet[i] = Math.max(0, greet[i] - dt / 1.7); busy = true; }
      const d = dt * (want ? 6 : 2.2), g = want - notice[i];
      if (g) { notice[i] = Math.abs(g) <= d ? want : notice[i] + Math.sign(g) * d; busy = true; }
    }
    draw();
    if (busy) wake(); else last = 0;
  };
  const wake = () => { if (!frame && visible) frame = requestAnimationFrame(tick); };
  const react = () => {
    if (!still) { wake(); return; }
    people.forEach((_, i) => { notice[i] = near(i) ? 1 : 0; });
    draw();
  };

  const nearest = (x: number, y: number) => {
    let best = -1, d = 1e9;
    at.forEach((a, i) => { const k = Math.hypot(x - a.x, (y - a.y + a.h * 0.5) * 0.6); if (k < Math.max(24, a.h * 0.4) && k < d) { d = k; best = i; } });
    return best;
  };
  const local = (e: MouseEvent) => { const b = canvas.getBoundingClientRect(); return { x: e.clientX - b.left, y: e.clientY - b.top }; };
  const onMove = (e: PointerEvent) => {
    if (e.pointerType === 'touch') return;
    pointer = local(e);
    canvas.style.cursor = nearest(pointer.x, pointer.y) >= 0 ? 'pointer' : '';
    react();
  };
  const onLeave = () => { pointer = null; react(); };
  const onTap = (e: MouseEvent) => {
    const q = local(e), i = nearest(q.x, q.y);
    if (i < 0) return;
    if (i === STUBBORN) { grudgeTo = grudgeTo ? 0 : 1; if (still) grudge = grudgeTo; }
    if (still) { notice.fill(0); notice[i] = 1; draw(); return; }
    if (i !== STUBBORN) greet[i] = 1;
    wake();
  };
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerleave', onLeave);
  canvas.addEventListener('click', onTap);
  const sizes = new ResizeObserver(resize);
  sizes.observe(canvas);
  const seen = new IntersectionObserver((list) => {
    visible = list[list.length - 1].isIntersecting;
    if (visible) wake(); else { cancelAnimationFrame(frame); frame = 0; last = 0; }
  });
  seen.observe(canvas);
  let open = true;
  document.fonts?.ready.then(() => { if (open) resize(); });

  return {
    setStep(step) {
      target = clamp(step, 0, LAST);
      if (still) { t = target; draw(); onSettle(true); return; }
      if (t !== target) { onSettle(false); wake(); }
    },
    destroy() {
      open = false; cancelAnimationFrame(frame); sizes.disconnect(); seen.disconnect();
      canvas.removeEventListener('pointermove', onMove); canvas.removeEventListener('pointerleave', onLeave); canvas.removeEventListener('click', onTap);
    },
  };
}
