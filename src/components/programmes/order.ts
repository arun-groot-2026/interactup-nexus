import { obstacles, type Obstacle, type Programme } from '../../data/site';

export type Strength = 'strong' | 'partial' | 'rest';
export type Ranked = { programme: Programme; strength: Strength | null };

/** Strongest matches first, then partial, then the rest. Source order is kept inside each group. */
export function rank(programmes: Programme[], obstacle: Obstacle | null): Ranked[] {
  if (!obstacle) return programmes.map((programme) => ({ programme, strength: null }));
  const strengthOf = (p: Programme): Strength =>
    p.helps[0] === obstacle ? 'strong' : p.helps.includes(obstacle) ? 'partial' : 'rest';
  const ranked = programmes.map((programme) => ({ programme, strength: strengthOf(programme) }));
  return (['strong', 'partial', 'rest'] as const).flatMap((s) => ranked.filter((r) => r.strength === s));
}

/** Read ?for= from a query string. Unknown or missing values mean "show everything". */
export function readObstacle(search: string): Obstacle | null {
  const value = new URLSearchParams(search).get('for');
  return obstacles.find((o) => o.id === value)?.id ?? null;
}

/** The same URL with the choice written into it. Other parameters stay; the hash goes. */
export function withObstacle(href: string, obstacle: Obstacle | null): string {
  const url = new URL(href);
  if (obstacle) url.searchParams.set('for', obstacle);
  else url.searchParams.delete('for');
  url.hash = '';
  return url.href;
}

export function summary(ranked: Ranked[]): string {
  const count = (s: Strength) => ranked.filter((r) => r.strength === s).length;
  const strong = count('strong');
  const partial = count('partial');
  if (strong + partial === 0) return `Showing all ${ranked.length} programmes.`;
  const first = `${strong} ${strong === 1 ? 'programme fits' : 'programmes fit'} best`;
  if (partial === 0) return `${first}. The others follow.`;
  return `${first}, and ${partial} more can help. The others follow.`;
}
