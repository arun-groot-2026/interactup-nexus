/** Pure measuring logic for the round. Times are seconds from the start of one side. */
export type Sample = { t: number; on: boolean };
export type Segment = { start: number; end: number };
export type SideResult = { segments: Segment[]; speaking: number; longestPause: number | null; firstWord: number | null };

/** Level above which sound counts as speech, from the room noise heard during calibration. */
export function speechThreshold(noise: number[]): number {
  if (!noise.length) return 0.015;
  const sorted = [...noise].sort((a, b) => a - b);
  const loud = sorted[Math.floor((sorted.length - 1) * 0.8)];
  return Math.min(0.12, Math.max(0.01, loud * 2));
}

/**
 * Turn on/off samples into speech segments. A sample holds until the next one.
 * Gaps up to `join` are breaths inside a sentence; bursts under `min` are clicks and bumps.
 */
export function toSegments(samples: Sample[], duration: number, { join = 0.3, min = 0.12, ignoreBefore = 0 } = {}): Segment[] {
  const raw: Segment[] = [];
  samples.forEach(({ t, on }, i) => {
    const start = Math.max(t, ignoreBefore);
    const end = Math.min(samples[i + 1]?.t ?? duration, duration);
    if (!on || end <= start) return;
    const last = raw.at(-1);
    if (last && start - last.end <= join) last.end = end;
    else raw.push({ start, end });
  });
  return raw.filter((s) => s.end - s.start >= min);
}

export const speakingTime = (segments: Segment[]) => segments.reduce((sum, s) => sum + s.end - s.start, 0);

export const firstWord = (segments: Segment[]) => segments[0]?.start ?? null;

/** Longest silence between two stretches of speech. Silence before the first or after the last does not count. Null when nothing was said. */
export function longestPause(segments: Segment[]): number | null {
  if (!segments.length) return null;
  return Math.max(0, ...segments.slice(1).map((s, i) => s.start - segments[i].end));
}

/**
 * True when speech was already running as the ignored time after the bell ended, give or take a breath.
 * The real start is then unknown, so it must not be reported as a number.
 */
export const tooFastToTime = (segments: Segment[], ignoredUntil: number, breath = 0.3) =>
  ignoredUntil > 0 && segments.length > 0 && segments[0].start <= ignoredUntil + breath;

export function measure(samples: Sample[], duration: number, options?: Parameters<typeof toSegments>[2]): SideResult {
  const segments = toSegments(samples, duration, options);
  return { segments, speaking: speakingTime(segments), longestPause: longestPause(segments), firstWord: firstWord(segments) };
}

/** "2.8 seconds", "1 second" */
export function seconds(value: number): string {
  const n = Number(value.toFixed(1));
  return `${n} ${n === 1 ? 'second' : 'seconds'}`;
}
