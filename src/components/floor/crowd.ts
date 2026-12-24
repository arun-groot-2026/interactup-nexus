/**
 * Who stands where, and who gets up when. Pure and seeded, so every visit gets the same room.
 * u runs across the room (negative is FOR, positive is AGAINST, 0 is the line); v runs along the line.
 * t is the position in the debate: 0 before anyone speaks, 1 to 4 after each argument, 5 the end.
 */
export type Side = -1 | 1;
export interface Spot { u: number; v: number }
interface Key extends Spot { t: number }
export type Garment = 'shirt' | 'kurta' | 'skirt' | 'hoodie' | 'coat';
export type Hair = 'short' | 'bun' | 'long' | 'curly' | 'cap' | 'turban' | 'scarf' | 'bald' | 'pony';
export type Pose = 'loose' | 'crossed' | 'hips' | 'chin' | 'phone' | 'pockets' | 'cup' | 'behind' | 'bill';
export interface Person {
  id: number; height: number; girth: number; garment: Garment; hair: Hair; pose: Pose;
  top: number; bottom: number; stripes: boolean; glasses: boolean; beard: boolean; bag: boolean; stick: boolean; wheels: boolean;
  mouth: number; stride: number; swing: number; knee: number; lean: number; bend: number; gazeLag: number;
  keys: Key[]; stubborn: boolean;
}
export interface Place extends Spot { du: number; dv: number; walk: number; dist: number; dither: number }

export const COUNT = 60;
export const LAST = 5;
export const STUBBORN = 7;

export function random(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let x = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

/** Per argument: how many cross toward the speaker, how many go the other way, how many set off and think better of it. */
const plan = [
  { to: -1, cross: 9, contrary: 1, turnBack: 2 },
  { to: 1, cross: 19, contrary: 2, turnBack: 1 },
  { to: -1, cross: 6, contrary: 3, turnBack: 4 },
  { to: 1, cross: 5, contrary: 9, turnBack: 3 },
  { to: -1, cross: 2, contrary: 1, turnBack: 1 },
] as const;

export function makeCrowd(seed = 24): Person[] {
  const r = random(seed);
  const pick = <T,>(list: readonly T[]): T => list[Math.floor(r() * list.length)];
  const between = (a: number, b: number) => a + r() * (b - a);

  // Loose, human spacing: each new spot is the roomiest of a few random tries.
  const spots: Record<string, Spot[]> = { '-1': [], '1': [] };
  for (const side of [-1, 1] as const) {
    const list: Spot[] = side === -1 ? [{ u: -0.17, v: 0.9 }] : [{ u: 0.2, v: 0.86 }];
    while (list.length < 58) {
      let best: Spot = { u: 0, v: 0 }, room = -1;
      for (let i = 0; i < 9; i++) {
        const s = { u: side * between(0.13, 0.97), v: between(0.02, 0.98) };
        const d = Math.min(...list.map((o) => Math.hypot((o.u - s.u) * 1.15, o.v - s.v)));
        if (d > room) { room = d; best = s; }
      }
      list.push(best);
    }
    spots[side] = list;
  }

  const garments: Garment[] = ['shirt', 'shirt', 'shirt', 'kurta', 'kurta', 'skirt', 'hoodie', 'coat'];
  const hairs: Hair[] = ['short', 'short', 'short', 'bun', 'long', 'long', 'curly', 'cap', 'turban', 'scarf', 'bald', 'pony'];
  const poses: Pose[] = ['loose', 'loose', 'crossed', 'hips', 'chin', 'phone', 'pockets', 'cup', 'behind', 'bill'];
  const seat: number[] = [];
  const side: Side[] = [];
  const people: Person[] = [];
  const taken = new Set<string>(['-1:0', '1:0']);

  for (let id = 0; id < COUNT; id++) {
    const stubborn = id === STUBBORN;
    const s: Side = stubborn ? -1 : id % 9 < 5 ? 1 : -1;
    let n = 0;
    if (!stubborn) { do n = 1 + Math.floor(r() * 57); while (taken.has(`${s}:${n}`)); taken.add(`${s}:${n}`); }
    seat.push(n); side.push(s);
    const wheels = id === 22;
    const garment = wheels ? 'hoodie' : stubborn ? 'coat' : pick(garments);
    const hair = stubborn ? 'bald' : pick(hairs);
    people.push({
      id, stubborn, wheels, garment, hair, keys: [{ t: 0, ...spots[s][n] }],
      height: stubborn ? 1.08 : between(0.8, 1.16), girth: stubborn ? 1.35 : between(0.78, 1.4),
      pose: stubborn ? 'crossed' : pick(poses), top: stubborn ? 1 : Math.floor(r() * 4), bottom: Math.floor(r() * 3),
      stripes: !stubborn && r() < 0.24, glasses: r() < 0.24 || stubborn, beard: (hair === 'short' || hair === 'turban' || hair === 'bald') && !stubborn && r() < 0.45,
      bag: !stubborn && r() < 0.2, stick: id === 31, mouth: Math.floor(r() * 4),
      stride: between(0.72, 1.2), swing: between(0.35, 1.15), knee: between(0.45, 1.3), lean: between(-0.03, 0.12), bend: between(-0.09, 0.09), gazeLag: r(),
    });
  }

  plan.forEach((step, k) => {
    const free = new Set(taken);
    const used = new Set<number>([STUBBORN]);
    // People closer to the line are likelier to be tempted.
    const choose = (from: Side, n: number) => {
      const pool = people.filter((p) => side[p.id] === from && !used.has(p.id))
        .map((p) => ({ p, w: Math.abs(p.keys[p.keys.length - 1].u) * 0.7 + r() })).sort((a, b) => a.w - b.w).slice(0, n);
      pool.forEach(({ p }) => used.add(p.id));
      return pool.map(({ p }) => p);
    };
    const go = (p: Person, late: number) => {
      const from = p.keys[p.keys.length - 1];
      const dest = -side[p.id] as Side;
      const open = spots[dest].map((s, n) => ({ s, n })).filter(({ n }) => !free.has(`${dest}:${n}`))
        .sort((a, b) => Math.hypot(a.s.u - from.u, a.s.v - from.v) - Math.hypot(b.s.u - from.u, b.s.v - from.v));
      const { s, n } = open[Math.floor(r() * Math.min(16, open.length))];
      free.add(`${dest}:${n}`); taken.add(`${dest}:${n}`); taken.delete(`${side[p.id]}:${seat[p.id]}`);
      seat[p.id] = n; side[p.id] = dest;
      const start = k + Math.min(0.42, 0.03 + late * 0.05 + r() * 0.1);
      const end = Math.min(k + 0.97, start + between(0.42, 0.54));
      p.keys.push({ t: start, u: from.u, v: from.v });
      if (r() < 0.3) { // stops on the line for a second thought, then goes through with it
        const at = { u: from.u * 0.14, v: (from.v + s.v) / 2 };
        p.keys.push({ t: start + (end - start) * 0.42, ...at }, { t: start + (end - start) * 0.62, ...at });
      } else p.keys.push({ t: (start + end) / 2, u: (from.u + s.u) / 2, v: Math.min(0.99, Math.max(0.01, (from.v + s.v) / 2 + between(-0.09, 0.09))) });
      p.keys.push({ t: end, ...s });
    };
    const to = step.to as Side;
    const crossing = choose(-to as Side, step.cross);
    const turning = choose(-to as Side, step.turnBack);
    const contrary = choose(to, step.contrary);
    crossing.forEach((p, i) => go(p, i * 0.5));
    contrary.forEach((p) => go(p, 5 + r() * 2));
    turning.forEach((p) => {
      const from = p.keys[p.keys.length - 1];
      const at = { u: from.u * between(-0.12, 0.2), v: Math.min(0.97, from.v + between(-0.04, 0.12)) };
      const start = k + between(0.08, 0.25);
      p.keys.push({ t: start, u: from.u, v: from.v }, { t: start + 0.27, ...at }, { t: start + 0.42, ...at }, { t: start + 0.7, u: from.u, v: from.v });
    });
  });
  return people;
}

export function placeAt(p: Person, t: number): Place {
  const k = p.keys;
  let dist = 0;
  for (let i = 1; i < k.length; i++) {
    const a = k[i - 1], b = k[i];
    const du = b.u - a.u, dv = b.v - a.v, len = Math.hypot(du, dv);
    if (t < b.t) {
      if (t <= a.t || len < 1e-4) {
        // Standing still in the middle of a walk: this person is having second thoughts.
        const before = i > 1 && Math.hypot(a.u - k[i - 2].u, a.v - k[i - 2].v) > 1e-4;
        return { u: a.u, v: a.v, du: 0, dv: 0, walk: 0, dist, dither: before && Math.abs(a.u) < 0.2 && b.t - a.t < 0.25 ? (t - a.t) / (b.t - a.t) : 0 };
      }
      const f = (t - a.t) / (b.t - a.t);
      const before = i > 1 && Math.hypot(a.u - k[i - 2].u, a.v - k[i - 2].v) > 1e-4;
      const after = i < k.length - 1 && Math.hypot(k[i + 1].u - b.u, k[i + 1].v - b.v) > 1e-4;
      const walk = Math.min(1, before ? 1 : f * 7, after ? 1 : (1 - f) * 7);
      return { u: a.u + du * f, v: a.v + dv * f, du: du / len, dv: dv / len, walk, dist: dist + len * f, dither: 0 };
    }
    dist += len;
  }
  const z = k[k.length - 1];
  return { u: z.u, v: z.v, du: 0, dv: 0, walk: 0, dist, dither: 0 };
}

/** Which argument the scroll position belongs to. */
export const thresholds = [0.06, 0.27, 0.48, 0.69, 0.9];
export const stepAt = (progress: number) => thresholds.filter((x) => progress >= x).length;
export const progressFor = (step: number) => step <= 0 ? 0 : step >= LAST ? 0.97 : (thresholds[step - 1] + thresholds[step]) / 2;
