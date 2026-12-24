import { describe, expect, it } from 'vitest';
import { COUNT, LAST, makeCrowd, placeAt, progressFor, stepAt, STUBBORN } from './crowd';

const crowd = makeCrowd();
const onFor = (t: number) => crowd.filter((p) => placeAt(p, t).u < 0).length;

describe('the crowd', () => {
  it('is the same every time', () => expect(makeCrowd()).toEqual(crowd));
  it('has everyone standing clear of the line, on their own spot, between arguments', () => {
    for (let t = 0; t <= LAST; t++) {
      const spots = crowd.map((p) => placeAt(p, t));
      expect(spots.every((s) => Math.abs(s.u) > 0.12 && s.walk === 0)).toBe(true);
      expect(new Set(spots.map((s) => `${s.u},${s.v}`)).size).toBe(COUNT);
    }
  });
  it('splits differently after each argument', () => {
    const counts = Array.from({ length: LAST }, (_, t) => onFor(t));
    expect(new Set(counts).size).toBe(LAST);
  });
  it('has people who set off and turn back', () => {
    const wavering = crowd.filter((p) => [0, 1, 2, 3].some((k) => {
      const a = placeAt(p, k), b = placeAt(p, k + 1), far = placeAt(p, k + 0.5);
      return a.u === b.u && a.v === b.v && far.u !== a.u;
    }));
    expect(wavering.length).toBeGreaterThan(4);
  });
  it('has one person who never moves', () => {
    const p = crowd[STUBBORN];
    for (let t = 0; t <= LAST; t += 0.1) expect(placeAt(p, t).u).toBe(p.keys[0].u);
  });
  it('sends each button to its own argument', () => {
    for (let s = 0; s <= LAST; s++) expect(stepAt(progressFor(s))).toBe(s);
  });
});
