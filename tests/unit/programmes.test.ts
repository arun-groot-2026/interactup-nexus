import { describe, expect, it } from 'vitest';
import { obstacles, programmes } from '../../src/data/site';
import { rank, readObstacle, summary, withObstacle } from '../../src/components/programmes/order';

describe('rank', () => {
  it('keeps source order with no obstacle', () => {
    expect(rank(programmes, null).map((r) => r.programme)).toEqual(programmes);
  });
  it.each(obstacles.map((o) => o.id))('orders strong, partial, rest for %s and drops nothing', (id) => {
    const ranked = rank(programmes, id);
    const weight = { strong: 0, partial: 1, rest: 2 };
    const weights = ranked.map((r) => weight[r.strength!]);
    expect(weights).toEqual([...weights].sort());
    expect(weights[0]).toBe(0);
    expect(new Set(ranked.map((r) => r.programme.id)).size).toBe(programmes.length);
    for (const { programme, strength } of ranked) {
      expect(strength).toBe(programme.helps[0] === id ? 'strong' : programme.helps.includes(id) ? 'partial' : 'rest');
    }
  });
  it('keeps source order inside a group and does not change its input', () => {
    const before = programmes.map((p) => p.id);
    const strong = rank(programmes, 'freeze').filter((r) => r.strength === 'strong').map((r) => r.programme.id);
    expect(strong).toEqual(before.filter((id) => strong.includes(id)));
    expect(programmes.map((p) => p.id)).toEqual(before);
  });
});

describe('the ?for= value', () => {
  it('reads known values and ignores others', () => {
    expect(readObstacle('?for=freeze')).toBe('freeze');
    for (const s of ['', '?for=', '?for=nope', '?for=FREEZE', '?for=toString']) expect(readObstacle(s)).toBeNull();
  });
  it('writes and clears without losing other parameters', () => {
    expect(withObstacle('https://x.test/p/?ref=a#pitch', 'idea')).toBe('https://x.test/p/?ref=a&for=idea');
    expect(withObstacle('https://x.test/p/?for=idea', null)).toBe('https://x.test/p/');
  });
});

describe('summary', () => {
  it('counts matches in plain words', () => {
    expect(summary(rank(programmes, null))).toBe(`Showing all ${programmes.length} programmes.`);
    expect(summary(rank(programmes, 'freeze'))).toBe('3 programmes fit best, and 1 more can help. The others follow.');
    const one = programmes.filter((p) => p.id === 'startup');
    expect(summary(rank(one, 'idea'))).toBe('1 programme fits best. The others follow.');
  });
});
